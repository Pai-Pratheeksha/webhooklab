# Backend Setup

## Requirements

- Node.js 22
- npm
- Docker
- Docker Compose
- Git

## 1. Infrastructure

From the repository root:

```bash
cp .env.example .env
```

Configure the PostgreSQL credentials in the root .env.

Start the infrastructure:

```bash
docker compose up -d
docker compose ps
```

Default local services:

| Service | Address |
|---|---|
| PostgreSQL | 127.0.0.1:5433 |
| Redis | 127.0.0.1:6379 |
| API | 127.0.0.1:4000 |

PostgreSQL and Redis use persistent Docker volumes.

## 2. Backend Configuration

```bash
cd backend
cp .env.example .env
npm ci
```

Configure the database URL using the credentials from the root environment file.

Generate a JWT secret:

```bash
node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"
```

Generate a separate webhook encryption key:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Store the generated values in backend/.env.

Never commit environment files or expose generated credentials.

## Environment Variables

| Variable | Purpose |
|---|---|
| NODE_ENV | Runtime environment |
| HOST | API bind address |
| PORT | API port |
| LOG_LEVEL | Logging verbosity |
| CORS_ALLOWED_ORIGINS | Comma-separated frontend origins |
| DATABASE_URL | PostgreSQL connection URL |
| DATABASE_POOL_MAX | Maximum database connections per pool |
| DATABASE_CONNECTION_TIMEOUT_MS | Connection timeout |
| DATABASE_QUERY_TIMEOUT_MS | Database query timeout |
| REDIS_URL | Redis connection URL |
| JWT_SECRET | 128-character hexadecimal JWT secret |
| JWT_EXPIRES_IN_SECONDS | Access token lifetime |
| AUTH_SESSION_EXPIRES_IN_SECONDS | Absolute session lifetime; default 86400 |
| WEBHOOK_ENCRYPTION_KEY | 64-character hexadecimal encryption key |

Preserve the webhook encryption key across restarts. Replacing it without migrating existing encrypted secrets prevents their decryption.

## 3. Database Initialization

```bash
npm run db:generate
npm run db:deploy
npx prisma validate
```

Use npm run db:migrate when developing new schema migrations.

## 4. Development Mode

Run each command in a separate terminal from backend/.

API:

```bash
npm run dev
```

Publisher:

```bash
npm run dev:publisher
```

Worker:

```bash
npm run dev:worker
```

## 5. Compiled Execution

```bash
npm run build
```

Start three separate processes:

```bash
npm start
```

```bash
npm run start:publisher
```

```bash
npm run start:worker
```

All three processes are required for complete webhook processing.

## 6. Health Verification

```bash
curl http://127.0.0.1:4000/health/live
curl http://127.0.0.1:4000/health/ready
```

Readiness should report PostgreSQL and Redis as up.

## 7. Test Environment

Automated tests use an isolated database and Redis logical database.

Create the test database from the repository root:

```bash
docker compose exec postgres psql -U webhooklab -d postgres -c "CREATE DATABASE webhooklab_test;"
```

Run this only if the database does not already exist.

Create backend/.env.test with:

- NODE_ENV=test
- PORT=4001
- LOG_LEVEL=silent
- DATABASE_URL pointing to webhooklab_test on port 5433
- REDIS_URL=redis://127.0.0.1:6379/1
- A separate JWT_SECRET
- JWT_EXPIRES_IN_SECONDS=900
- AUTH_SESSION_EXPIRES_IN_SECONDS=86400
- A separate WEBHOOK_ENCRYPTION_KEY

Apply migrations to the test database from backend/:

```bash
node --env-file=.env.test node_modules/prisma/build/index.js migrate deploy
```

Run validation:

```bash
npm run typecheck
npm test
npm run build
npx prisma validate
npm audit
npm audit --omit=dev
```

Additional verification scripts:

```bash
npm run test:db
npm run test:auth
npm run test:projects
npm run test:api-keys
npm run test:encryption
npm run test:webhook-url
```

## 8. Test Webhook Receiver

The repository includes a development receiver at:

tools/webhook-receiver/server.mjs

From the repository root:

```bash
WEBHOOK_SIGNING_SECRET="<endpoint_signing_secret>" node tools/webhook-receiver/server.mjs
```

The receiver listens on port 5000 and verifies webhook signatures.

For end-to-end testing, expose it through a temporary public HTTPS tunnel and register that URL as an endpoint.

The receiver is intended for development testing, not production use.

Deactivate temporary endpoints and close tunnels after testing.

## Authentication Configuration

The default access token lifetime is 15 minutes. The default absolute session lifetime is 24 hours.

Refresh cookies require HTTPS in production.

During local development, use 127.0.0.1 consistently for the frontend and backend.

Configure CORS_ALLOWED_ORIGINS to include the frontend origin.

Session cleanup runs automatically inside the API process. No additional cleanup service is required.

## 9. Shutdown

Stop the API, publisher and worker using Ctrl+C.

Stop infrastructure from the repository root when it is no longer needed:

```bash
docker compose stop
```

Do not use docker compose down -v unless intentionally deleting persisted database and Redis data.