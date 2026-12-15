# WebhookLab

A reliable webhook delivery and event processing platform designed around asynchronous processing, fault tolerance, and delivery observability.

## Technology Stack

- **Backend:** Node.js, TypeScript, Express.js
- **Database:** PostgreSQL
- **Queue Infrastructure:** Redis
- **Infrastructure:** Docker Compose
- **Logging:** Pino
- **Validation:** Zod

## Current Features

- Environment configuration validation
- Structured logging and request tracing
- PostgreSQL connection pooling
- Redis connectivity and automatic reconnection
- Liveness and readiness health checks
- Graceful application shutdown
- Containerized infrastructure

## Local Development

### Prerequisites

- Node.js 22
- Docker and Docker Compose
- Git

### Setup

1. Copy the root `.env.example` to `.env`.
2. Configure the PostgreSQL password.
3. Start the infrastructure using `docker compose up -d`.
4. Navigate to the `backend` directory.
5. Copy `.env.example` to `.env` and configure the matching database credentials.
6. Install dependencies using `npm ci`.
7. Start the backend using `npm run dev`.

### Health Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health/live` | Application liveness |
| GET | `/health/ready` | Infrastructure readiness |

## Project Status

Under active development. The backend and infrastructure foundation is implemented. Webhook delivery, asynchronous workers, retry mechanisms, and the developer dashboard are planned.