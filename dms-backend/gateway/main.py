"""
DMS API Gateway  (port 8080)
============================
• JWT authentication
• Request routing to downstream microservices
• Single entry point for the React frontend
"""

from fastapi import FastAPI, HTTPException, Depends, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
import httpx
import jwt
import os
import logging
from datetime import datetime, timedelta
from typing import Optional

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="DMS API Gateway", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Config ────────────────────────────────────────
JWT_SECRET        = os.getenv("JWT_SECRET", "supersecret-change-in-prod")
JWT_ALGORITHM     = "HS256"
JWT_EXPIRE_HOURS  = 8

DOCUMENT_SERVICE  = os.getenv("DOCUMENT_SERVICE_URL",  "http://document-service:8081")
COMMENT_SERVICE   = os.getenv("COMMENT_SERVICE_URL",   "http://comment-service:8082")
AI_SERVICE        = os.getenv("AI_SERVICE_URL",        "http://ai-service:8084")

# ─── Demo Users (replace with DB in production) ────
USERS_DB = {
    "nour@dms.com":    {"pw": "admin123", "role": "admin",  "name": "Mahfoudia Nour el houda", "avatar": "MN"},
    "semhane@dms.com": {"pw": "admin123", "role": "admin",  "name": "Kheffache Semhane",        "avatar": "KS"},
    "imene@dms.com":   {"pw": "user123",  "role": "user",   "name": "Mahfoudia Imene",          "avatar": "MI"},
    "maroua@dms.com":  {"pw": "user123",  "role": "user",   "name": "Souak Maroua",             "avatar": "SM"},
    "hadil@dms.com":   {"pw": "user123",  "role": "admin",  "name": "Hattabi Hadil",            "avatar": "HH"},
    "rania@dms.com":   {"pw": "user123",  "role": "user",   "name": "Rania",                    "avatar": "R"},
    "hamid@dms.com":   {"pw": "user123",  "role": "admin",  "name": "Hamid",                    "avatar": "H"},
}

security = HTTPBearer(auto_error=False)


# ─── JWT Helpers ───────────────────────────────────
def create_token(email: str, role: str, name: str, avatar: str) -> str:
    payload = {
        "sub":    email,
        "role":   role,
        "name":   name,
        "avatar": avatar,
        "exp":    datetime.utcnow() + timedelta(hours=JWT_EXPIRE_HOURS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


def get_current_user(creds: Optional[HTTPAuthorizationCredentials] = Depends(security)):
    if not creds:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return decode_token(creds.credentials)


def require_admin(user=Depends(get_current_user)):
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


# ─── Auth Routes ───────────────────────────────────
class LoginRequest(BaseModel):
    email: str
    password: str


@app.get("/health")
def health():
    return {"status": "ok", "service": "gateway"}


@app.post("/auth/login")
def login(body: LoginRequest):
    u = USERS_DB.get(body.email.lower())
    if not u or u["pw"] != body.password:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_token(body.email, u["role"], u["name"], u["avatar"])
    return {
        "token": token,
        "user": {"email": body.email, "role": u["role"],
                 "name": u["name"], "avatar": u["avatar"]},
    }


@app.get("/auth/me")
def me(user=Depends(get_current_user)):
    return user


# ─── Proxy Helper ──────────────────────────────────
async def proxy(request: Request, target_url: str):
    """Forward request to a downstream service and return its response."""
    async with httpx.AsyncClient(timeout=60) as client:
        # Stream body for file uploads
        body = await request.body()
        resp = await client.request(
            method=request.method,
            url=target_url,
            headers={k: v for k, v in request.headers.items()
                     if k.lower() not in ("host", "content-length")},
            content=body,
            params=request.query_params,
        )
    return JSONResponse(
        content=resp.json() if resp.headers.get("content-type", "").startswith("application/json") else resp.text,
        status_code=resp.status_code,
    )


# ─── Document Routes ───────────────────────────────
@app.api_route("/documents", methods=["GET"])
async def list_docs(request: Request, _=Depends(get_current_user)):
    return await proxy(request, f"{DOCUMENT_SERVICE}/documents")


@app.api_route("/documents", methods=["POST"])
async def upload_doc(request: Request, _=Depends(get_current_user)):
    # Multipart – stream the raw request body through to document-service
    async with httpx.AsyncClient(timeout=120) as client:
        body = await request.body()
        resp = await client.post(
            f"{DOCUMENT_SERVICE}/documents",
            content=body,
            headers={k: v for k, v in request.headers.items()
                     if k.lower() not in ("host",)},
        )
    return JSONResponse(content=resp.json(), status_code=resp.status_code)


@app.api_route("/documents/{doc_id}", methods=["GET"])
async def get_doc(doc_id: str, request: Request, _=Depends(get_current_user)):
    return await proxy(request, f"{DOCUMENT_SERVICE}/documents/{doc_id}")


@app.api_route("/documents/{doc_id}/status", methods=["PATCH"])
async def update_doc_status(doc_id: str, request: Request, _=Depends(require_admin)):
    return await proxy(request, f"{DOCUMENT_SERVICE}/documents/{doc_id}/status")


@app.api_route("/documents/{doc_id}/download-url", methods=["GET"])
async def download_url(doc_id: str, request: Request, _=Depends(get_current_user)):
    return await proxy(request, f"{DOCUMENT_SERVICE}/documents/{doc_id}/download-url")


# ─── Comment Routes ────────────────────────────────
@app.api_route("/comments", methods=["POST"])
async def add_comment(request: Request, _=Depends(get_current_user)):
    return await proxy(request, f"{COMMENT_SERVICE}/comments")


@app.api_route("/comments/{document_id}", methods=["GET"])
async def get_comments(document_id: str, request: Request, _=Depends(get_current_user)):
    return await proxy(request, f"{COMMENT_SERVICE}/comments/{document_id}")


@app.api_route("/comments/{comment_id}/resolve", methods=["PATCH"])
async def resolve_comment(comment_id: str, request: Request, _=Depends(get_current_user)):
    return await proxy(request, f"{COMMENT_SERVICE}/comments/{comment_id}/resolve")


@app.api_route("/comments/{comment_id}", methods=["DELETE"])
async def delete_comment(comment_id: str, request: Request, _=Depends(get_current_user)):
    return await proxy(request, f"{COMMENT_SERVICE}/comments/{comment_id}")


# ─── AI Routes ─────────────────────────────────────
@app.api_route("/ai/{path:path}", methods=["GET", "POST"])
async def ai_proxy(path: str, request: Request, _=Depends(get_current_user)):
    return await proxy(request, f"{AI_SERVICE}/ai/{path}")
