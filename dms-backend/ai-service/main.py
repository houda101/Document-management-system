"""
DMS AI Service (Python)
======================
• Kafka Consumer  – listens to 'document-events' topic
• On document.created  → downloads file from S3, summarises it via OpenAI
• REST endpoints        → translate / summarise / keyword-extract on demand
"""

import os
import json
import logging
import threading
import boto3
import openai
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from kafka import KafkaConsumer
import psycopg2
import psycopg2.extras
import uuid
from datetime import datetime

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="DMS AI Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware, allow_origins=["*"],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
)

# ─── Config ────────────────────────────────────────
OPENAI_API_KEY   = os.getenv("OPENAI_API_KEY", "")
KAFKA_BOOTSTRAP  = os.getenv("KAFKA_BOOTSTRAP_SERVERS", "kafka:9092")
S3_BUCKET        = os.getenv("S3_BUCKET", "dms-documents")
S3_ENDPOINT      = os.getenv("S3_ENDPOINT", "http://minio:9000")
AWS_ACCESS_KEY   = os.getenv("AWS_ACCESS_KEY_ID", "minioadmin")
AWS_SECRET_KEY   = os.getenv("AWS_SECRET_ACCESS_KEY", "minioadmin")
DATABASE_URL     = os.getenv("DATABASE_URL", "postgresql://dms:dms@postgres:5432/dms")

openai.api_key   = OPENAI_API_KEY

s3 = boto3.client(
    "s3",
    endpoint_url=S3_ENDPOINT,
    aws_access_key_id=AWS_ACCESS_KEY,
    aws_secret_access_key=AWS_SECRET_KEY,
)


def get_db():
    return psycopg2.connect(DATABASE_URL)


# ─── AI Helpers ────────────────────────────────────
def call_openai(system_prompt: str, user_content: str, max_tokens=500) -> str:
    """Single wrapper around ChatCompletion. Raises on failure."""
    if not OPENAI_API_KEY:
        return "[AI service: OPENAI_API_KEY not set – configure it to enable AI features]"
    response = openai.chat.completions.create(
        model="gpt-4o-mini",
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user",   "content": user_content},
        ],
        max_tokens=max_tokens,
        temperature=0.3,
    )
    return response.choices[0].message.content.strip()


def summarise_text(text: str) -> str:
    return call_openai(
        system_prompt=(
            "You are a document analyst. Produce a concise executive summary "
            "(3–5 sentences) of the document excerpt provided."
        ),
        user_content=text[:4000],
        max_tokens=300,
    )


def translate_text(text: str, target_language: str) -> str:
    return call_openai(
        system_prompt=f"Translate the following text accurately into {target_language}.",
        user_content=text[:4000],
        max_tokens=1000,
    )


def extract_keywords(text: str) -> str:
    return call_openai(
        system_prompt=(
            "Extract the 10 most important keywords or key phrases from this document. "
            "Return them as a JSON array of strings only, no explanation."
        ),
        user_content=text[:4000],
        max_tokens=200,
    )


def fetch_s3_text(s3_key: str) -> str:
    """Download a file from S3/MinIO and return its text content (best effort)."""
    try:
        obj = s3.get_object(Bucket=S3_BUCKET, Key=s3_key)
        raw = obj["Body"].read()
        # Try plain UTF-8 decode (works for .txt, .md, .csv …)
        return raw.decode("utf-8", errors="replace")[:6000]
    except Exception as e:
        logger.warning(f"S3 fetch failed for {s3_key}: {e}")
        return ""


def store_ai_result(document_id: str, result_type: str, result: str):
    """Persist AI result to PostgreSQL for the frontend to query."""
    db = get_db()
    try:
        with db.cursor() as cur:
            cur.execute(
                """
                INSERT INTO ai_results (id, document_id, result_type, result, created_at)
                VALUES (%s, %s, %s, %s, %s)
                ON CONFLICT (document_id, result_type)
                DO UPDATE SET result = EXCLUDED.result, created_at = EXCLUDED.created_at
                """,
                (str(uuid.uuid4()), document_id, result_type, result,
                 datetime.utcnow().isoformat()),
            )
            db.commit()
    finally:
        db.close()


# ─── Kafka Consumer (background thread) ────────────
def kafka_consumer_loop():
    logger.info("Starting Kafka consumer loop …")
    try:
        consumer = KafkaConsumer(
            "document-events",
            bootstrap_servers=KAFKA_BOOTSTRAP,
            auto_offset_reset="earliest",
            enable_auto_commit=True,
            group_id="ai-service-group",
            value_deserializer=lambda m: json.loads(m.decode("utf-8")),
        )
        logger.info("Kafka consumer connected. Waiting for messages …")
        for message in consumer:
            event = message.value
            logger.info(f"Received Kafka event: {event.get('event')} for doc {event.get('document_id')}")

            if event.get("event") == "document.created":
                doc_id  = event["document_id"]
                s3_key  = event.get("s3_key", "")
                text    = fetch_s3_text(s3_key) if s3_key else event.get("title", "")

                if text:
                    summary  = summarise_text(text)
                    keywords = extract_keywords(text)
                    store_ai_result(doc_id, "summary",  summary)
                    store_ai_result(doc_id, "keywords", keywords)
                    logger.info(f"AI processing done for document {doc_id}")
                else:
                    logger.warning(f"No text content available for {doc_id}, skipping AI.")

    except Exception as e:
        logger.error(f"Kafka consumer error: {e}")


@app.on_event("startup")
def startup_event():
    t = threading.Thread(target=kafka_consumer_loop, daemon=True)
    t.start()
    logger.info("AI service started – Kafka consumer thread launched.")


# ─── REST Endpoints ────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok", "service": "ai-service"}


class SummariseRequest(BaseModel):
    text: str


class TranslateRequest(BaseModel):
    text: str
    target_language: str


class KeywordsRequest(BaseModel):
    text: str


@app.post("/ai/summarise")
def api_summarise(body: SummariseRequest):
    if not body.text.strip():
        raise HTTPException(status_code=400, detail="text is required")
    result = summarise_text(body.text)
    return {"summary": result}


@app.post("/ai/translate")
def api_translate(body: TranslateRequest):
    if not body.text.strip():
        raise HTTPException(status_code=400, detail="text is required")
    result = translate_text(body.text, body.target_language)
    return {"translation": result, "target_language": body.target_language}


@app.post("/ai/keywords")
def api_keywords(body: KeywordsRequest):
    if not body.text.strip():
        raise HTTPException(status_code=400, detail="text is required")
    raw = extract_keywords(body.text)
    try:
        keywords = json.loads(raw)
    except Exception:
        keywords = [k.strip() for k in raw.split(",") if k.strip()]
    return {"keywords": keywords}


@app.get("/ai/results/{document_id}")
def get_ai_results(document_id: str):
    db = get_db()
    try:
        with db.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                "SELECT result_type, result, created_at FROM ai_results WHERE document_id = %s",
                (document_id,),
            )
            rows = cur.fetchall()
    finally:
        db.close()
    return {r["result_type"]: {"result": r["result"], "created_at": r["created_at"]} for r in rows}
