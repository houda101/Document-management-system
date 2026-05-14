# DMS Backend – Full Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                        React Frontend (Vite)                        │
│                        localhost:5173                               │
└───────────────────────────────┬─────────────────────────────────────┘
                                │  HTTP (JWT in Authorization header)
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    API Gateway  :8080  (FastAPI)                    │
│  • JWT auth  • Request routing  • CORS                              │
└──────┬─────────────┬──────────────────┬────────────────────────────┘
       │             │                  │
       ▼             ▼                  ▼
┌──────────┐  ┌──────────────┐  ┌──────────────┐
│ Document │  │   Comment    │  │  AI Service  │
│ Service  │  │   Service    │  │  (Python)    │
│  :8081   │  │    :8082     │  │    :8084     │
└────┬─────┘  └──────┬───────┘  └──────┬───────┘
     │               │                 │  (Kafka Consumer)
     │  Kafka event  │                 │
     └───────────────┼─────────────────┘
                     ▼
          ┌──────────────────┐
          │  Kafka  :9092    │  topic: document-events
          └──────────────────┘
                     │
       ┌─────────────┴──────────────┐
       ▼                            ▼
┌─────────────┐            ┌──────────────────┐
│ PostgreSQL  │            │  MinIO (S3)      │
│   :5432     │            │  :9000           │
│  documents  │            │  bucket: dms-docs│
│  comments   │            └──────────────────┘
│  ai_results │
└─────────────┘
```

## Services

| Service           | Port  | Language | Responsibility                                  |
|-------------------|-------|----------|-------------------------------------------------|
| API Gateway       | 8080  | Python   | JWT auth, routing, CORS                        |
| Document Service  | 8081  | Python   | Upload to S3, save metadata, publish to Kafka  |
| Comment Service   | 8082  | Python   | CRUD comments per document                     |
| AI Service        | 8084  | Python   | Kafka consumer + OpenAI summarise/translate    |

## Message-Driven Architecture

When a document is uploaded:
1. **Document Service** stores the file in MinIO/S3 and metadata in PostgreSQL
2. It publishes a `document.created` event to Kafka topic `document-events`
3. **AI Service** consumes the event, fetches the file from S3, and calls OpenAI
4. Summary and keywords are stored in `ai_results` table for the frontend to display

## Quick Start (Docker Compose)

```bash
# 1. Clone and enter directory
cd dms-backend

# 2. Set your OpenAI key (optional – AI features work without it but return placeholder)
echo "OPENAI_API_KEY=sk-..." > .env

# 3. Start everything
docker compose up -d

# 4. Check all services are healthy
docker compose ps

# Services:
#   Gateway    → http://localhost:8080
#   MinIO UI   → http://localhost:9001  (minioadmin / minioadmin)
#   Kafka UI   → http://localhost:8888
```

## Frontend Integration

Copy `frontend-api-client.js` to your React project as `src/api.js`.

Then in `App.jsx`, replace mock data with real API calls:

```jsx
import { login, logout, listDocuments, uploadDocument,
         listComments, addComment } from './api';

// Login
const user = await login(email, password);

// Load documents
const docs = await listDocuments();

// Upload
const newDoc = await uploadDocument(file, {
  title, category, department, owner: user.name, tags, status: 'draft'
});

// Comments
const comments = await listComments(docId);
await addComment(docId, user.name, user.avatar, commentText);
```

Add this to your `.env` in the React project:
```
VITE_API_URL=http://localhost:8080
```

## Kubernetes Deployment

```bash
# Build and push images (replace with your registry)
docker build -t your-registry/dms-gateway:latest        ./gateway
docker build -t your-registry/dms-document-service:latest ./document-service
docker build -t your-registry/dms-comment-service:latest  ./comment-service
docker build -t your-registry/dms-ai-service:latest       ./ai-service

docker push your-registry/dms-gateway:latest
# ... push others

# Update image names in k8s/04-services.yaml, then:
kubectl apply -f k8s/00-namespace-config.yaml
kubectl apply -f k8s/01-postgres.yaml
kubectl apply -f k8s/02-minio.yaml
kubectl apply -f k8s/03-kafka.yaml
kubectl apply -f k8s/04-services.yaml

# Watch pods come up
kubectl get pods -n dms -w
```

## API Reference

### Auth
| Method | Path         | Body                     | Description          |
|--------|--------------|--------------------------|----------------------|
| POST   | /auth/login  | `{email, password}`      | Returns JWT token    |
| GET    | /auth/me     | –                        | Current user info    |

### Documents (all require JWT)
| Method | Path                          | Description                    |
|--------|-------------------------------|--------------------------------|
| GET    | /documents                    | List all documents              |
| POST   | /documents                    | Upload document (multipart)    |
| GET    | /documents/{id}               | Get document metadata          |
| PATCH  | /documents/{id}/status        | Update status (admin only)     |
| GET    | /documents/{id}/download-url  | Presigned S3 URL (1hr)         |

### Comments
| Method | Path                         | Description              |
|--------|------------------------------|--------------------------|
| POST   | /comments                    | Add comment to document  |
| GET    | /comments/{doc_id}           | List comments for doc    |
| PATCH  | /comments/{id}/resolve       | Mark comment resolved    |
| DELETE | /comments/{id}               | Delete comment           |

### AI
| Method | Path                    | Body                            | Description                 |
|--------|-------------------------|---------------------------------|-----------------------------|
| POST   | /ai/summarise           | `{text}`                        | Summarise text via OpenAI   |
| POST   | /ai/translate           | `{text, target_language}`       | Translate text              |
| POST   | /ai/keywords            | `{text}`                        | Extract top keywords        |
| GET    | /ai/results/{doc_id}    | –                               | Get stored AI results       |

## Environment Variables

| Variable                | Used by          | Default          |
|-------------------------|------------------|------------------|
| `OPENAI_API_KEY`        | ai-service       | (empty – disables AI) |
| `JWT_SECRET`            | gateway          | `supersecret-change-in-prod` |
| `DATABASE_URL`          | all services     | `postgresql://dms:dms@postgres:5432/dms` |
| `KAFKA_BOOTSTRAP_SERVERS` | doc + ai service | `kafka:9092` |
| `S3_BUCKET`             | doc + ai service | `dms-documents` |
| `S3_ENDPOINT`           | doc + ai service | `http://minio:9000` |
| `AWS_ACCESS_KEY_ID`     | doc + ai service | `minioadmin` |
| `AWS_SECRET_ACCESS_KEY` | doc + ai service | `minioadmin` |
