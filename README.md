
# WebhookLab

A reliable webhook delivery and event processing platform built around asynchronous processing, fault tolerance, security, and delivery observability.

WebhookLab enables developers to publish events, configure webhook endpoints, monitor delivery attempts, and replay failed deliveries without managing their own delivery infrastructure.

## Features

- Secure authentication with persistent sessions
- Automatic token renewal and cross-tab session synchronization
- Responsive developer dashboard with light and dark themes
- Project management with search, pagination and persistent project selection
- Project-scoped API key management with expiration and revocation
- One-time API key disclosure and secure credential handling
- Project-wide API key statistics and paginated listings
- Dashboard-based event publishing with JSON payload editing
- Event publishing results and idempotency conflict handling
- Webhook endpoint management with creation, editing, activation, deactivation and soft deletion
- Event subscriptions and one-time signing-secret disclosure
- Duplicate endpoint configuration prevention with concurrency protection
- Project-wide endpoint statistics and paginated listings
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
| Frontend | React, TypeScript, Vite |
| UI | Tailwind CSS, shadcn/ui, Lucide |
| Client State | TanStack Query, React Context |
| HTTP Client | Axios |
| Backend | Node.js, TypeScript, Express.js |
| Database | PostgreSQL, Prisma ORM |
| Queue | Redis, BullMQ |
| Infrastructure | Docker Compose |
| Security | JWT, Argon2id, AES-256-GCM, HMAC-SHA256 |
| Validation | Zod |
| Logging | Pino |
| Testing | Vitest, Supertest |

## Architecture

```mermaid
flowchart LR
    Client[External Application] --> API[REST API]
    Dashboard[Developer Dashboard] --> API
    API --> DB[(PostgreSQL)]
    DB --> Publisher[Outbox Publisher]
    Publisher --> Queue[(Redis / BullMQ)]
    Queue --> Worker[Delivery Worker]
    Worker --> Endpoint[Webhook Endpoint]
    Worker --> DB
```

PostgreSQL is the authoritative source of application and delivery state. Redis provides asynchronous job execution, while the transactional outbox and reconciliation mechanisms support recovery from queue failures.

## Local Development

### Prerequisites

- Node.js 22
- Docker and Docker Compose
- Git

### Infrastructure

Configure the root `.env` using `.env.example`.

```bash
docker compose up -d
```

### Backend

Configure `backend/.env` using `backend/.env.example`.

```bash
cd backend
npm ci
npm run db:generate
npm run db:deploy
npm run build
```

Start each process in a separate terminal from `backend/`.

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

### Frontend

From the repository root:

```bash
cd frontend
cp .env.example .env
npm ci
npm run dev
```

Dashboard: `http://127.0.0.1:5173`

Use the same hostname for both the frontend and backend during local development.

## Authentication

- Short-lived JWT access tokens
- Rotating refresh tokens stored in HttpOnly cookies
- Persistent sessions with a default 24-hour absolute lifetime
- Automatic background token renewal
- Server-side session revocation
- Cross-tab authentication synchronization
- Periodic expired-session cleanup


## Validation

- 134 automated backend tests passed across 12 test files
- Backend TypeScript validation and frontend production build passed
- Frontend ESLint validation passed
- Browser session persistence and concurrency checks passed
- Project, endpoint and API key management interfaces passed functional validation
- Duplicate endpoint prevention and concurrent creation protection verified
- API key expiration, revocation and project isolation verified
- Dashboard event publishing and end-to-end signed webhook delivery verified
- Idempotent event publishing and conflict handling verified

## Documentation

- [System Architecture](docs/architecture.md)
- [API Reference](docs/api-reference.md)
- [Backend Setup](docs/backend-setup.md)
- [Backend Validation](docs/backend-validation.md)
- [Frontend Setup](frontend/README.md)

## Project Status

- [x] Backend infrastructure
- [x] Authentication and project management APIs
- [x] Event ingestion and asynchronous delivery
- [x] Retry, dead-letter and replay mechanisms
- [x] Delivery monitoring APIs
- [x] Reliability and security hardening
- [x] Local backend validation
- [x] Developer dashboard foundation
- [x] Frontend authentication integration
- [x] Project management UI with search and pagination
- [x] Persistent project selection and project-specific overview
- [x] Endpoint management UI
- [x] API key management UI
- [x] Event publishing UI
- [ ] Event and delivery monitoring UI
- [ ] Production deployment

The backend, frontend authentication, project management, endpoint management, API key management and event publishing interfaces are implemented and locally validated. Event history, delivery monitoring, dashboard observability and production deployment remain upcoming milestones.