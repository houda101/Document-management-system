/**
 * DMS API Client
 * Connects the React frontend to the backend gateway (port 8080).
 * Drop this file into src/api.js and import it in App.jsx.
 */

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

// ─── Token management ────────────────────────────
let _token = localStorage.getItem("dms_token") || "";

export function setToken(t) {
  _token = t;
  localStorage.setItem("dms_token", t);
}

export function clearToken() {
  _token = "";
  localStorage.removeItem("dms_token");
}

function authHeaders(extra = {}) {
  return {
    ...(extra),
    ..._token ? { Authorization: `Bearer ${_token}` } : {},
  };
}

async function handle(res) {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }
  return res.json();
}

// ─── Auth ────────────────────────────────────────
export async function login(email, password) {
  const data = await handle(
    await fetch(`${BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    })
  );
  setToken(data.token);
  return data.user;
}

export function logout() {
  clearToken();
}

// ─── Documents ───────────────────────────────────
export async function listDocuments(params = {}) {
  const qs = new URLSearchParams(params).toString();
  return handle(
    await fetch(`${BASE_URL}/documents${qs ? "?" + qs : ""}`, {
      headers: authHeaders(),
    })
  );
}

export async function getDocument(id) {
  return handle(
    await fetch(`${BASE_URL}/documents/${id}`, { headers: authHeaders() })
  );
}

/**
 * Upload a document with its file and metadata.
 * @param {File}   file
 * @param {object} meta  { title, category, department, owner, tags, status }
 */
export async function uploadDocument(file, meta) {
  const form = new FormData();
  form.append("file",       file);
  form.append("title",      meta.title);
  form.append("category",   meta.category);
  form.append("department", meta.department);
  form.append("owner",      meta.owner);
  form.append("tags",       (meta.tags || []).join(","));
  form.append("status",     meta.status || "draft");

  return handle(
    await fetch(`${BASE_URL}/documents`, {
      method:  "POST",
      headers: authHeaders(),   // no Content-Type: let browser set multipart boundary
      body:    form,
    })
  );
}

export async function updateDocumentStatus(id, status) {
  return handle(
    await fetch(`${BASE_URL}/documents/${id}/status`, {
      method:  "PATCH",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body:    JSON.stringify({ status }),
    })
  );
}

export async function getDownloadUrl(id) {
  const { url } = await handle(
    await fetch(`${BASE_URL}/documents/${id}/download-url`, {
      headers: authHeaders(),
    })
  );
  return url;
}

// ─── Comments ────────────────────────────────────
export async function listComments(documentId) {
  return handle(
    await fetch(`${BASE_URL}/comments/${documentId}`, {
      headers: authHeaders(),
    })
  );
}

export async function addComment(documentId, userName, userAvatar, text) {
  return handle(
    await fetch(`${BASE_URL}/comments`, {
      method:  "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body:    JSON.stringify({
        document_id: documentId,
        user_name:   userName,
        user_avatar: userAvatar,
        text,
      }),
    })
  );
}

export async function resolveComment(commentId, resolved = true) {
  return handle(
    await fetch(`${BASE_URL}/comments/${commentId}/resolve`, {
      method:  "PATCH",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body:    JSON.stringify({ resolved }),
    })
  );
}

// ─── AI ──────────────────────────────────────────
export async function summariseText(text) {
  return handle(
    await fetch(`${BASE_URL}/ai/summarise`, {
      method:  "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body:    JSON.stringify({ text }),
    })
  );
}

export async function translateText(text, targetLanguage) {
  return handle(
    await fetch(`${BASE_URL}/ai/translate`, {
      method:  "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body:    JSON.stringify({ text, target_language: targetLanguage }),
    })
  );
}

export async function extractKeywords(text) {
  return handle(
    await fetch(`${BASE_URL}/ai/keywords`, {
      method:  "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body:    JSON.stringify({ text }),
    })
  );
}

export async function getAiResults(documentId) {
  return handle(
    await fetch(`${BASE_URL}/ai/results/${documentId}`, {
      headers: authHeaders(),
    })
  );
}
