"""
DMS Document Service
- Upload documents to S3
- Save metadata to PostgreSQL
- Produce Kafka messages on document creation
"""

from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import Optional, List
import boto3
import psycopg2
import psycopg2.extras
import json
import uuid
import os
from datetime import datetime
from kafka import KafkaProducer
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="DMS Document Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Config ────────────────────────────────────────
S3_BUCKET        = os.getenv("S3_BUCKET", "dms-documents")
S3_ENDPOINT      = os.getenv("S3_ENDPOINT", "http://minio:9000")   # MinIO in dev / AWS S3 in prod
AWS_ACCESS_KEY   = os.getenv("AWS_ACCESS_KEY_ID", "minioadmin")
AWS_SECRET_KEY   = os.getenv("AWS_SECRET_ACCESS_KEY", "minioadmin")
AWS_REGION       = os.getenv("AWS_REGION", "us-east-1")
DATABASE_URL     = os.getenv("DATABASE_URL", "postgresql://dms:dms@postgres:5432/dms")
KAFKA_BOOTSTRAP  = os.getenv("KAFKA_BOOTSTRAP_SERVERS", "kafka:9092")

# ─── S3 Client ─────────────────────────────────────
s3 = boto3.client(
    "s3",
    endpoint_url=S3_ENDPOINT,
    aws_access_key_id=AWS_ACCESS_KEY,
    aws_secret_access_key=AWS_SECRET_KEY,
    region_name=AWS_REGION,
)

# ─── Kafka Producer ────────────────────────────────
def get_kafka_producer():
    try:
        return KafkaProducer(
            bootstrap_servers=KAFKA_BOOTSTRAP,
            value_serializer=lambda v: json.dumps(v).encode("utf-8"),
            retries=5,
        )
    except Exception as e:
        logger.warning(f"Kafka not available: {e}")
        return None

producer = get_kafka_producer()

# ─── DB Helper ─────────────────────────────────────
def get_db():
    conn = psycopg2.connect(DATABASE_URL)
    try:
        yield conn
    finally:
        conn.close()

# ─── Schemas ───────────────────────────────────────
class DocumentOut(BaseModel):
    id: str
    title: str
    category: str
    department: str
    owner: str
    size: str
    s3_key: str
    s3_url: str
    tags: List[str]
    version: int
    status: str
    created: str
    updated: str

    class Config:
        json_encoders = {__import__('datetime').datetime: lambda v: v.isoformat()}

# ─── Routes ────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok", "service": "document-service"}


@app.post("/documents", response_model=DocumentOut, status_code=201)
async def upload_document(
    title: str       = Form(...),
    category: str    = Form(...),
    department: str  = Form(...),
    owner: str       = Form(...),
    tags: str        = Form(""),          # comma-separated
    status: str      = Form("draft"),
    file: UploadFile = File(...),
    db=Depends(get_db),
):
    doc_id   = str(uuid.uuid4())
    ext      = file.filename.rsplit(".", 1)[-1] if "." in file.filename else "bin"
    s3_key   = f"documents/{doc_id}/{file.filename}"
    contents = await file.read()
    size_mb  = f"{len(contents) / 1_048_576:.1f} MB"

    # ── Upload to S3 / MinIO ─────────────────────
    try:
        s3.put_object(
            Bucket=S3_BUCKET,
            Key=s3_key,
            Body=contents,
            ContentType=file.content_type or "application/octet-stream",
        )
        s3_url = f"{S3_ENDPOINT}/{S3_BUCKET}/{s3_key}"
    except Exception as e:
        logger.error(f"S3 upload failed: {e}")
        raise HTTPException(status_code=500, detail=f"S3 upload failed: {str(e)}")

    # ── Persist metadata to PostgreSQL ───────────
    tag_list = [t.strip() for t in tags.split(",") if t.strip()]
    now      = datetime.utcnow().isoformat()

    try:
        with db.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                """
                INSERT INTO documents
                    (id, title, category, department, owner, size, s3_key, s3_url,
                     tags, version, status, created_at, updated_at)
                VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                RETURNING *
                """,
                (doc_id, title, category, department, owner, size_mb,
                 s3_key, s3_url, tag_list, 1, status, now, now),
            )
            row = cur.fetchone()
            db.commit()
    except Exception as e:
        logger.error(f"DB insert failed: {e}")
        raise HTTPException(status_code=500, detail=f"DB error: {str(e)}")

    doc = DocumentOut(
        id=row["id"], title=row["title"], category=row["category"],
        department=row["department"], owner=row["owner"], size=row["size"],
        s3_key=row["s3_key"], s3_url=row["s3_url"], tags=row["tags"],
        version=row["version"], status=row["status"],
        created=row["created_at"], updated=row["updated_at"],
    )

    # ── Publish Kafka event ───────────────────────
    if producer:
        event = {
            "event":       "document.created",
            "document_id": doc_id,
            "title":       title,
            "category":    category,
            "department":  department,
            "owner":       owner,
            "s3_key":      s3_key,
            "size":        size_mb,
            "timestamp":   now,
        }
        producer.send("document-events", value=event)
        producer.flush()
        logger.info(f"Kafka event sent: document.created for {doc_id}")

    return doc


@app.get("/documents", response_model=List[DocumentOut])
def list_documents(
    category: Optional[str] = None,
    status:   Optional[str] = None,
    db=Depends(get_db),
):
    query  = "SELECT * FROM documents WHERE 1=1"
    params = []
    if category:
        query += " AND category = %s"; params.append(category)
    if status:
        query += " AND status = %s";   params.append(status)
    query += " ORDER BY created_at DESC"

    with db.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
        cur.execute(query, params)
        rows = cur.fetchall()

    return [
        DocumentOut(
            id=r["id"], title=r["title"], category=r["category"],
            department=r["department"], owner=r["owner"], size=r["size"],
            s3_key=r["s3_key"], s3_url=r["s3_url"], tags=r["tags"] or [],
            version=r["version"], status=r["status"],
            created=r["created_at"], updated=r["updated_at"],
        )
        for r in rows
    ]


@app.get("/documents/{doc_id}", response_model=DocumentOut)
def get_document(doc_id: str, db=Depends(get_db)):
    with db.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
        cur.execute("SELECT * FROM documents WHERE id = %s", (doc_id,))
        r = cur.fetchone()
    if not r:
        raise HTTPException(status_code=404, detail="Document not found")
    return DocumentOut(
        id=r["id"], title=r["title"], category=r["category"],
        department=r["department"], owner=r["owner"], size=r["size"],
        s3_key=r["s3_key"], s3_url=r["s3_url"], tags=r["tags"] or [],
        version=r["version"], status=r["status"],
        created=r["created_at"], updated=r["updated_at"],
    )


@app.patch("/documents/{doc_id}/status")
def update_status(doc_id: str, body: dict, db=Depends(get_db)):
    new_status = body.get("status")
    if new_status not in ("draft", "published", "review"):
        raise HTTPException(status_code=400, detail="Invalid status")
    now = datetime.utcnow().isoformat()
    with db.cursor() as cur:
        cur.execute(
            "UPDATE documents SET status=%s, updated_at=%s WHERE id=%s",
            (new_status, now, doc_id),
        )
        db.commit()
    return {"id": doc_id, "status": new_status}


@app.get("/documents/{doc_id}/download-url")
def get_download_url(doc_id: str, db=Depends(get_db)):
    with db.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
        cur.execute("SELECT s3_key FROM documents WHERE id=%s", (doc_id,))
        r = cur.fetchone()
    if not r:
        raise HTTPException(status_code=404, detail="Document not found")
    url = s3.generate_presigned_url(
        "get_object",
        Params={"Bucket": S3_BUCKET, "Key": r["s3_key"]},
        ExpiresIn=3600,
    )
    return {"url": url}
