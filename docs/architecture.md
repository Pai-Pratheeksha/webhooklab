# System Architecture

## Overview

WebhookLab separates event ingestion, job publishing, and webhook delivery into independent processes.

This allows the API to accept events without waiting for external webhook endpoints to respond.

## Core Components

| Component | Responsibility |
|---|---|
| Developer Dashboard | Browser-based authentication and management interface |
| REST API | Authentication, configuration, ingestion and monitoring |
| PostgreSQL | Authoritative application and delivery state |
| Outbox Publisher | Publishes committed delivery jobs to Redis |
| Redis and BullMQ | Asynchronous job scheduling and execution |
| Delivery Worker | Executes signed HTTPS requests and records outcomes |
| Reconciliation | Recovers missing or invalid queue jobs |

## Event Processing Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API
    participant P as PostgreSQL
    participant O as Outbox Publisher
    participant Q as Redis
    participant W as Worker
    participant E as Endpoint

    C->>A: Publish event
    A->>P: Transaction - event, deliveries, outbox
    P-->>A: Commit
    A-->>C: 202 Accepted
    O->>P: Claim outbox entries
    O->>Q: Publish delivery jobs
    O->>P: Mark entries published
    Q->>W: Execute job
    W->>P: Claim delivery lease
    W->>E: Signed HTTPS request
    E-->>W: HTTP response
    W->>P: Record attempt and delivery outcome
```

## Database Entities

| Entity | Purpose |
|---|---|
| User | Account and authentication information |
| AuthSession | Persistent sessions, refresh token hashes and revocation |
| Project | Ownership and resource isolation |
| ApiKey | Project-scoped ingestion credentials |
| Endpoint | Webhook destination and subscriptions |
| Event | Accepted event and payload |
| Delivery | Delivery lifecycle for an event and endpoint |
| DeliveryAttempt | Individual execution history |
| OutboxEntry | Durable queue publication record |

## Delivery Lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> PROCESSING
    RETRYING --> PROCESSING
    PROCESSING --> SUCCEEDED
    PROCESSING --> RETRYING
    PROCESSING --> FAILED
    PROCESSING --> DEAD_LETTER
    PROCESSING --> CANCELLED
```

- PENDING: Awaiting execution.
- PROCESSING: Claimed by a worker.
- SUCCEEDED: Endpoint returned a successful response.
- RETRYING: Another attempt is scheduled.
- FAILED: Permanent delivery failure.
- DEAD_LETTER: Retry attempts exhausted.
- CANCELLED: Delivery cancelled by processing eligibility checks.

Replay creates a new delivery record instead of modifying the original failed delivery.

## Reliability Mechanisms

### Transactional Outbox

Events, delivery records and outbox entries are committed in one database transaction.

Redis availability is not required to persist an accepted event.

### Idempotency

Clients can provide an Idempotency-Key header.

Repeated requests with the same project, key and equivalent event content return the existing event. Reusing the key with different content produces a conflict.

### Retry Policy

- Default maximum attempts: 5
- Initial retry delay: 5 seconds
- Exponential backoff
- Positive jitter to reduce synchronized retries
- Maximum retry delay: 300 seconds
- Webhook request timeout: 10 seconds

HTTP 2xx responses are successful.

HTTP 408, 425, 429 and 5xx responses are retryable. Other non-success HTTP responses are treated as permanent failures.

Transport errors are classified according to whether retrying is appropriate.

### Lease Recovery

Delivery and outbox processing use time-limited leases.

Expired leases can be recovered. Lease tokens and dispatch validation prevent stale workers from overwriting newer database state.

### Queue Reconciliation

PostgreSQL remains the source of truth when Redis jobs are lost.

Reconciliation detects eligible deliveries whose published jobs are missing or no longer executable and creates a new dispatch.

### Delivery Semantics

WebhookLab provides at-least-once delivery semantics for eligible deliveries, subject to retry limits and endpoint availability.

Exactly-once execution is not guaranteed. Receivers should implement idempotent processing.

## Security

- Short-lived JWT access tokens
- Persistent database-backed authentication sessions
- Rotating refresh tokens stored as SHA-256 hashes
- HttpOnly refresh cookies with SameSite=Strict
- CSRF protection for cookie-based authentication requests
- Server-side session revocation
- Argon2id password hashing
- Hashed project API keys
- AES-256-GCM encrypted signing secrets
- HMAC-SHA256 webhook signatures
- Project ownership authorization
- HTTPS-only webhook destinations
- DNS validation and public IP restrictions
- DNS-pinned outbound connections
- Redirects disabled
- Authentication rate limiting
- Explicit CORS origin allowlist
- Request and response size limits

## Authentication Architecture

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as REST API
    participant D as PostgreSQL

    B->>A: Login credentials
    A->>D: Validate user and create session
    D-->>A: Session created
    A-->>B: Access token and HttpOnly refresh cookie
    B->>A: Authenticated API request
    A->>D: Verify session remains active
    A-->>B: Protected resource
    B->>A: Refresh session
    A->>D: Rotate refresh token hash
    A-->>B: New access token and refresh cookie
    B->>A: Logout
    A->>D: Revoke session
    A-->>B: Clear refresh cookie
```

Access tokens are stored in browser memory rather than persistent browser storage. Refresh tokens are stored in HttpOnly cookies, with only their hashes retained in PostgreSQL.

Sessions expire after 24 hours by default. Refresh token rotation does not extend the absolute session lifetime.

The frontend coordinates authentication operations using Web Locks where supported. BroadcastChannel and storage events synchronize authentication changes between tabs.

The API performs session cleanup at startup and periodically thereafter. Expired or revoked sessions are eligible for deletion after seven days.

## Operational Defaults

| Setting | Default |
|---|---|
| Access token lifetime | 900 seconds |
| Authentication session lifetime | 86400 seconds |
| Session cleanup interval | 60 minutes |
| Invalidated session retention | 7 days |
| Worker concurrency | 5 |
| Outbox publishing concurrency | 5 |
| Outbox batch size | 25 |
| Delivery lease duration | 60 seconds |
| Outbox lease duration | 60 seconds |
| Delivery recovery interval | 10 seconds |
| Reconciliation interval | 15 seconds |
| Reconciliation grace period | 60 seconds |
| Maximum captured response body | 8 KiB |

These defaults are intended for the current application workload. They are not maximum capacity guarantees.

## Observability

The system records request IDs, event IDs, delivery IDs, attempt numbers, response status codes, execution durations and delivery outcomes.

Liveness and readiness endpoints support infrastructure monitoring.

See backend-validation.md for validation results and known limitations.

## Frontend Project Workspace

The protected dashboard uses a shared ProjectProvider to expose the active project across feature pages.

Project selection is persisted in localStorage using an account-specific storage key. Only the project ID is stored; authentication credentials are not stored by this provider.

The selected project is retrieved through the authenticated project API. Backend ownership authorization remains the security boundary.

The project switcher displays the ten most recent projects. All projects remain accessible through the searchable, paginated Projects page.

Deleting the active project clears its selection. Projects that become inaccessible are treated as unavailable when their details are fetched again.

TanStack Query manages server-state caching and mutation invalidation. Dashboard monitoring data will be integrated in subsequent development stages.

## Endpoint Management Architecture

The frontend provides a project-scoped endpoint workspace backed by TanStack Query for server-state management. Endpoint creation, editing, activation, deactivation and deletion are performed through authenticated backend APIs.

### Signing Secret Management

Signing secrets are generated during endpoint creation and encrypted before database storage. The raw signing secret is returned only during creation and is excluded from subsequent endpoint retrieval and listing responses.

The frontend provides a one-time signing-secret dialog with reveal, hide, copy and acknowledgment controls.

### Endpoint Configuration Consistency

Endpoint creation, configuration updates and deletion acquire a project-level database row lock to serialize configuration changes.

Duplicate detection compares normalized destination URLs and event subscription sets within the same project. Subscription ordering, endpoint names and active status do not affect duplicate detection. Soft-deleted endpoints are excluded.

Endpoint destination URLs cannot be changed after delivery history exists, preserving the association between historical deliveries and their destinations.

### Statistics and Pagination

Endpoint statistics and paginated records are retrieved within a repeatable-read transaction to maintain a consistent view of project-wide endpoint data.

The frontend displays total, active and inactive endpoint counts independently of the current page. Successful mutations invalidate the relevant endpoint queries so that listings and statistics remain synchronized.

### Design Limitations

Duplicate prevention is enforced through backend service methods rather than a database uniqueness constraint. Different subscription sets may overlap, and existing duplicate records are not automatically removed.

## API Key Management Architecture

### Credential Lifecycle

API keys are generated using cryptographically secure random bytes. Only the SHA-256 hash and non-secret credential metadata are retained in PostgreSQL.

The raw API key is returned only during creation. The dashboard provides a one-time disclosure dialog with masking, reveal, copy and acknowledgment controls.

API keys may have an optional expiration timestamp. Revocation permanently invalidates a credential while preserving its database record.

API key authentication checks credential validity, expiration, revocation and project availability. Event ingestion revalidates the credential within the database transaction before accepting an event.

### Statistics and Server-State Management

API key records and project-wide statistics are retrieved within a repeatable-read transaction. A single reference timestamp is used to classify active, expired and revoked credentials consistently.

The frontend uses TanStack Query for API key metadata, pagination and mutation invalidation. Periodic refetching updates expiration-related statistics while the workspace is active.

Revoked credentials are counted exclusively as revoked, even when their expiration timestamp has passed.

## Event Publishing Architecture

### Independent Ingestion Authentication

Dashboard management operations use JWT authentication, while external event ingestion uses project-scoped API keys.

The event publishing interface acts as a client of the existing external ingestion API. It does not introduce a separate dashboard-specific event ingestion endpoint.

The supplied API key determines the destination project. Dashboard project selection provides workspace context but does not override API key authentication.

### Publishing Workflow

1. The user enters an API key, event type, optional idempotency key and JSON payload.
2. The frontend validates the credential format, event type, idempotency key and JSON object payload.
3. A dedicated ingestion client submits the request without dashboard bearer authentication.
4. The backend authenticates the API key and determines its associated project.
5. The event, matching deliveries and outbox entries are persisted transactionally.
6. The API returns the accepted event or an existing idempotent event.
7. The dashboard displays the event identifier, HTTP status and delivery count.
8. The publisher and worker process eligible deliveries asynchronously.

### Frontend Credential Handling

Raw API keys used for event publishing are held temporarily in the publishing form rather than persistent browser storage.

Event publishing uses a separate HTTP client without dashboard authentication renewal or automatic request retries.

Credential-related errors are presented without intentionally exposing raw API keys or sensitive request configuration.

The API key field is cleared after successful publishing. Switching the selected project clears the publishing form and previous results.

### Publishing Semantics

HTTP 202 indicates that a new event has been accepted. HTTP 200 indicates that an existing idempotent event has been returned.

A successful ingestion response does not guarantee successful webhook delivery. Delivery execution remains asynchronous and is monitored separately.

An event may be accepted with zero deliveries when no active endpoint matches its event type.

### Design Limitations

- API key masking is a visual privacy control rather than protection against browser developer tools or compromised browser scripts.
- The dashboard cannot guarantee that a manually entered API key belongs to the currently selected project.
- Expiration statistics may briefly lag behind credential expiration between frontend refetches.
- Event and delivery history interfaces are integrated in subsequent development stages.