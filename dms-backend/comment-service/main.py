"""
DMS Comment Service
- Add comments to documents
- Retrieve comments per document
- Mark comments as resolved
"""

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import psycopg2
import psycopg2.extras
import uuid
import os
from datetime import datetime
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="DMS Comment Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://dms:dms@postgres:5432/dms")


def get_db():
    conn = psycopg2.connect(DATABASE_URL)
    try:
        yield conn
    finally:
        conn.close()


# ─── Schemas ───────────────────────────────────────
class CommentCreate(BaseModel):
    document_id: str
    user_name: str
    user_avatar: str
    text: str


class CommentOut(BaseModel):
    id: str
    document_id: str
    user_name: str
    user_avatar: str
    text: str
    resolved: bool
    created_at: str


class ResolveBody(BaseModel):
    resolved: bool


# ─── Routes ────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok", "service": "comment-service"}


@app.post("/comments", response_model=CommentOut, status_code=201)
def add_comment(body: CommentCreate, db=Depends(get_db)):
    comment_id = str(uuid.uuid4())
    now        = datetime.utcnow().isoformat()

    with db.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
        cur.execute(
            """
            INSERT INTO comments (id, document_id, user_name, user_avatar, text, resolved, created_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            RETURNING *
            """,
            (comment_id, body.document_id, body.user_name, body.user_avatar,
             body.text, False, now),
        )
        row = cur.fetchone()
        db.commit()

    return CommentOut(
        id=row["id"], document_id=row["document_id"],
        user_name=row["user_name"], user_avatar=row["user_avatar"],
        text=row["text"], resolved=row["resolved"], created_at=row["created_at"].isoformat() if hasattr(row["created_at"], "isoformat") else str(row["created_at"]),
    )


@app.get("/comments/{document_id}", response_model=List[CommentOut])
def get_comments(document_id: str, db=Depends(get_db)):
    with db.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
        cur.execute(
            "SELECT * FROM comments WHERE document_id = %s ORDER BY created_at ASC",
            (document_id,),
        )
        rows = cur.fetchall()

    return [
        CommentOut(
            id=r["id"], document_id=r["document_id"],
            user_name=r["user_name"], user_avatar=r["user_avatar"],
            text=r["text"], resolved=r["resolved"], created_at=r["created_at"].isoformat() if hasattr(r["created_at"], "isoformat") else str(r["created_at"]),
        )
        for r in rows
    ]


@app.patch("/comments/{comment_id}/resolve")
def resolve_comment(comment_id: str, body: ResolveBody, db=Depends(get_db)):
    with db.cursor() as cur:
        cur.execute(
            "UPDATE comments SET resolved = %s WHERE id = %s",
            (body.resolved, comment_id),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Comment not found")
        db.commit()
    return {"id": comment_id, "resolved": body.resolved}


@app.delete("/comments/{comment_id}", status_code=204)
def delete_comment(comment_id: str, db=Depends(get_db)):
    with db.cursor() as cur:
        cur.execute("DELETE FROM comments WHERE id = %s", (comment_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Comment not found")
        db.commit()
