# WebhookLab

A reliable webhook delivery and event processing platform built around asynchronous processing, fault tolerance, security, and delivery observability.

WebhookLab enables developers to publish events, configure webhook endpoints, monitor delivery attempts, and replay failed deliveries without managing their own delivery infrastructure.

## Features

- User authentication and project management
- Project-scoped API keys
- Webhook endpoint management and event subscriptions
- Idempotent event ingestion
- Transactional outbox and asynchronous delivery
- Automatic retries with exponential backoff and jitter
- Dead-letter handling and manual replay
- Delivery history and attempt-level monitoring
- HMAC-SHA256 webhook signatures
- Encrypted webhook signing secrets
- SSRF protection and DNS-pinned HTTPS requests
- Queue-loss reconciliation and expired lease recovery
- Structured logging and graceful shutdown

## Technology Stack

| Layer | Technology |
|---|---|
| Backend | Node.js, TypeScript, Express.js |
| Database | PostgreSQL, Prisma ORM |
| Queue | Redis, BullMQ |
| Infrastructure | Docker Compose |
| Security | JWT, Argon2id, AES-256-GCM, HMAC-SHA256 |
| Validation | Zod |
| Logging | Pino |
| Testing | Vitest, Supertest |
| Frontend (planned) | React, Vite, TypeScript |

## Architecture

```mermaid
flowchart LR
    Client[External Application] --> API[REST API]
    Dashboard[Developer Dashboard - Planned] --> API
    API --> DB[(PostgreSQL)]
    DB --> Publisher[Outbox Publisher]
    Publisher --> Queue[(Redis / BullMQ)]
    Queue --> Worker[Delivery Worker]
    Worker --> Endpoint[Webhook Endpoint]
    Worker --> DB
```

PostgreSQL is the authoritative source of delivery state. Redis provides asynchronous job execution, while the transactional outbox and reconciliation mechanisms support recovery from queue failures.

## Local Development

### Prerequisites

- Node.js 22
- Docker and Docker Compose
- Git

### Quick Start

1. Configure the root `.env` using `.env.example`.
2. Start PostgreSQL and Redis.

```bash
docker compose up -d
```

3. Configure `backend/.env` using `backend/.env.example`.
4. Install dependencies and prepare the database.

```bash
cd backend
npm ci
npm run db:generate
npm run db:deploy
npm run build
```

5. Start the following processes in separate terminals from `backend/`.

```bash
npm start
```

```bash
npm run start:publisher
```

```bash
npm run start:worker
```

API base URL: `http://127.0.0.1:4000/api/v1`

## Documentation

- [System Architecture](docs/architecture.md)
- [API Reference](docs/api-reference.md)
- [Backend Setup](docs/backend-setup.md)
- [Backend Validation](docs/backend-validation.md)

## Project Status

- [x] Backend infrastructure
- [x] Authentication and project management
- [x] Event ingestion and asynchronous delivery
- [x] Retry, dead-letter and replay mechanisms
- [x] Delivery monitoring APIs
- [x] Reliability and security hardening
- [x] Local backend validation
- [ ] Developer dashboard
- [ ] Frontend integration
- [ ] Production deployment

The backend has passed 89 automated regression tests and local end-to-end validation. Production deployment and frontend development are upcoming milestones.