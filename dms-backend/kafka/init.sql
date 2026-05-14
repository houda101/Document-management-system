-- DMS Database Schema
-- Run once on first startup via init container or Flyway

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Documents ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS documents (
    id          TEXT PRIMARY KEY,
    title       TEXT        NOT NULL,
    category    TEXT        NOT NULL,
    department  TEXT        NOT NULL,
    owner       TEXT        NOT NULL,
    size        TEXT        NOT NULL,
    s3_key      TEXT        NOT NULL,
    s3_url      TEXT        NOT NULL,
    tags        TEXT[]      DEFAULT '{}',
    version     INTEGER     DEFAULT 1,
    status      TEXT        DEFAULT 'draft'
                            CHECK (status IN ('draft','published','review')),
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_documents_category   ON documents(category);
CREATE INDEX IF NOT EXISTS idx_documents_status     ON documents(status);
CREATE INDEX IF NOT EXISTS idx_documents_department ON documents(department);

-- ── Comments ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS comments (
    id           TEXT PRIMARY KEY,
    document_id  TEXT        NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    user_name    TEXT        NOT NULL,
    user_avatar  TEXT        NOT NULL DEFAULT '',
    text         TEXT        NOT NULL,
    resolved     BOOLEAN     DEFAULT FALSE,
    created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comments_document ON comments(document_id);

-- ── AI Results ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS ai_results (
    id           TEXT PRIMARY KEY,
    document_id  TEXT        NOT NULL,
    result_type  TEXT        NOT NULL,   -- 'summary' | 'keywords' | 'translation'
    result       TEXT        NOT NULL,
    created_at   TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (document_id, result_type)
);

CREATE INDEX IF NOT EXISTS idx_ai_results_document ON ai_results(document_id);
