# API Reference

## Base URL

http://127.0.0.1:4000/api/v1

## Authentication

Dashboard and project management requests require:

```http
Authorization: Bearer <access_token>
```

External event ingestion requires:

```http
X-API-Key: <project_api_key>
```

JSON requests use:

```http
Content-Type: application/json
```

## Response Format

Successful JSON responses:

```json
{
  "success": true,
  "data": {}
}
```

Error responses:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Error description"
  }
}
```

Successful deletion and revocation operations return HTTP 204 without a response body.

## Authentication APIs

| Method | Path | Purpose |
|---|---|---|
| POST | /auth/register | Register account |
| POST | /auth/login | Authenticate account |
| POST | /auth/refresh | Rotate refresh token and renew access token |
| POST | /auth/logout | Revoke authentication session |
| GET | /auth/me | Get authenticated user |

Registration:

```json
{
  "name": "Developer",
  "email": "developer@example.com",
  "password": "secure-password-example"
}
```

Login:

```json
{
  "email": "developer@example.com",
  "password": "secure-password-example"
}
```

Registration, login and refresh return:

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "<user_id>",
      "name": "Developer",
      "email": "developer@example.com",
      "createdAt": "<timestamp>"
    },
    "accessToken": "<jwt>"
  }
}
```

Registration returns HTTP 201. Login and refresh return HTTP 200.

The refresh token is returned through the `webhooklab_refresh` HttpOnly cookie, not the JSON response.

### Session Configuration

| Setting | Default |
|---|---|
| Access token lifetime | 900 seconds |
| Absolute session lifetime | 86400 seconds |
| Cookie path | /api/v1/auth |
| HttpOnly | Enabled |
| SameSite | Strict |
| Secure | Enabled in production |

### CSRF Protection

All POST authentication routes require:

```http
X-CSRF-Protection: 1
```

Browser requests must include credentials and originate from an allowed frontend origin.

### Refresh

POST /auth/refresh

Uses the refresh cookie to issue a new access token and rotate the refresh token. No request body is required.

Refresh does not extend the absolute session expiration.

Invalid, expired, revoked or previously rotated refresh tokens return HTTP 401.

### Logout

POST /auth/logout

Revokes the intended session using a signed bearer token or the refresh cookie. Returns HTTP 204.

Expired signed access tokens may identify sessions for revocation but cannot authenticate protected API requests.

When a bearer token identifies a different session from the current refresh cookie, the bearer session is revoked without intentionally clearing the other session's cookie.

### Authentication Errors

| Code | Meaning |
|---|---|
| AUTH_REQUIRED | Missing authentication |
| INVALID_AUTH_HEADER | Malformed authorization header |
| INVALID_TOKEN | Invalid access token |
| TOKEN_EXPIRED | Expired access token |
| INVALID_SESSION | Invalid, expired or revoked session |
| INVALID_CREDENTIALS | Incorrect login credentials |
| EMAIL_ALREADY_EXISTS | Email already registered |
| CSRF_VALIDATION_FAILED | Missing or invalid CSRF header |
| INVALID_ORIGIN | Disallowed request origin |

Successful authentication responses use Cache-Control: no-store.

## Project APIs

All routes require JWT authentication.

| Method | Path | Purpose |
|---|---|---|
| POST | /projects | Create project |
| GET | /projects | List projects |
| GET | /projects/:id | Get project |
| PATCH | /projects/:id | Update project |
| DELETE | /projects/:id | Soft-delete project |

### Project listing and search

`GET /projects` accepts the following query parameters:

| Parameter | Default | Validation |
| --- | --- | --- |
| page | 1 | Integer from 1 to 10000 |
| limit | 10 | Integer from 1 to 100 |
| search | Optional | Trimmed string, maximum 100 characters |

Example:

`GET /projects?page=1&limit=10&search=commerce`

Search matches project names and descriptions using case-insensitive substring matching.

SQL pattern characters are treated as literal search text. Only non-deleted projects owned by the authenticated user are returned.

Pagination totals reflect the filtered result set. Results are ordered by creation time descending, with project ID as a deterministic tie-breaker.

Example creation body:

```json
{
  "name": "Commerce Platform",
  "description": "Order processing webhooks"
}
```

## API Key Management

All routes require JWT authentication.

| Method | Path | Purpose |
|---|---|---|
| POST | /projects/:projectId/api-keys | Create key |
| GET | /projects/:projectId/api-keys | List keys |
| DELETE | /projects/:projectId/api-keys/:keyId | Revoke key |

Example creation body:

```json
{
  "name": "Commerce Integration"
}
```

The raw API key is returned only during creation.

Store it securely. Subsequent list requests do not return the raw key.

### API Key Expiration

API keys may be created with an optional expiration timestamp.

Example:

```json
{
  "name": "Temporary Integration",
  "expiresAt": "2027-01-31T12:00:00.000Z"
}
```

The expiration timestamp must be a valid ISO 8601 datetime in the future. Omitting expiresAt creates a key without an expiration date.

Expired and revoked API keys cannot authenticate event ingestion requests.

### API Key Listing and Pagination

`GET /projects/:projectId/api-keys` accepts the following query parameters:

| Parameter | Default | Validation |
| --- | --- | --- |
| page | 1 | Integer from 1 to 10000 |
| limit | 10 | Integer from 1 to 100 |

Example:

`GET /projects/:projectId/api-keys?page=1&limit=9`

Example response:

```json
{
  "success": true,
  "data": {
    "keys": [
      {
        "id": "<api_key_id>",
        "projectId": "<project_id>",
        "name": "Development Integration",
        "keyPrefix": "whl_a1b2c3d4",
        "lastUsedAt": null,
        "expiresAt": null,
        "revokedAt": null,
        "createdAt": "<timestamp>"
      }
    ],
    "statistics": {
      "total": 1,
      "active": 1,
      "expired": 0,
      "revoked": 0
    },
    "pagination": {
      "page": 1,
      "limit": 9,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

Only keys belonging to the specified project are returned. Results are ordered by creation time descending, with API key ID as a deterministic tie-breaker.

Raw API keys and key hashes are excluded from listing responses.

### API Key Statistics

| Field | Description |
| --- | --- |
| statistics.total | Total number of API key records |
| statistics.active | Non-revoked keys that have not expired |
| statistics.expired | Expired keys that have not been revoked |
| statistics.revoked | Revoked keys regardless of expiration |

Statistics represent the entire project rather than only the current page.

The status categories are mutually exclusive. Revocation takes precedence over expiration.

### API Key Revocation

`DELETE /projects/:projectId/api-keys/:keyId`

Revocation returns HTTP 204 and permanently invalidates the credential.

Both active and expired keys can be revoked. Revoked records remain visible in subsequent listing responses.

Revocation prevents future authenticated ingestion requests but does not cancel previously accepted events or their deliveries.

## Endpoint Management

All routes require JWT authentication.

| Method | Path | Purpose |
|---|---|---|
| POST | /projects/:projectId/endpoints | Create endpoint |
| GET | /projects/:projectId/endpoints | List endpoints |
| GET | /projects/:projectId/endpoints/:endpointId | Get endpoint |
| PATCH | /projects/:projectId/endpoints/:endpointId | Update endpoint |
| DELETE | /projects/:projectId/endpoints/:endpointId | Soft-delete endpoint |

Example creation body:

```json
{
  "name": "Order Receiver",
  "url": "https://your-service.example/webhook",
  "eventTypes": ["order.created"],
  "isActive": true
}
```

Replace the example URL with a publicly reachable HTTPS endpoint.

An empty eventTypes array subscribes to all event types.

The signing secret is returned during endpoint creation and must be stored securely.

Endpoint URLs cannot be changed after delivery history exists.

Deactivate an endpoint using:

```json
{
  "isActive": false
}
```

### Endpoint Listing and Pagination

`GET /projects/:projectId/endpoints` accepts the following query parameters:

| Parameter | Default | Validation |
| --- | --- | --- |
| page | 1 | Integer from 1 to 10000 |
| limit | 10 | Integer from 1 to 100 |

Example:

`GET /projects/:projectId/endpoints?page=1&limit=9`

Only non-deleted endpoints belonging to the specified project are returned. Results are ordered by creation time descending, with endpoint ID as a deterministic tie-breaker.

Example response:

```json
{
  "success": true,
  "data": {
    "endpoints": [
      {
        "id": "<endpoint_id>",
        "projectId": "<project_id>",
        "name": "Order Service",
        "url": "https://your-service.example/webhook",
        "eventTypes": ["order.created"],
        "isActive": true,
        "createdAt": "<timestamp>",
        "updatedAt": "<timestamp>"
      }
    ],
    "statistics": {
      "total": 1,
      "active": 1,
      "inactive": 0
    },
    "pagination": {
      "page": 1,
      "limit": 9,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

### Endpoint Statistics

| Field | Description |
| --- | --- |
| statistics.total | Total number of non-deleted endpoints |
| statistics.active | Number of active endpoints |
| statistics.inactive | Number of inactive endpoints |

Statistics represent the entire project rather than only the current page. Soft-deleted endpoints are excluded from all statistics.

### Duplicate Endpoint Configuration

An endpoint configuration is considered a duplicate when another non-deleted endpoint in the same project has the same normalized destination URL and identical event subscriptions.

- Event subscription ordering does not affect duplicate detection.
- Event subscription matching is case-sensitive.
- Endpoint names and active status do not affect duplicate detection.
- The same destination URL may be used with different event subscriptions.
- Identical configurations are permitted in different projects.
- Soft-deleted configurations may be registered again.
- Concurrent creation requests are serialized to prevent duplicate configurations.

Duplicate creation or configuration updates return HTTP 409 with the error code `DUPLICATE_ENDPOINT`.

Example error response:

```json
{
  "success": false,
  "error": {
    "code": "DUPLICATE_ENDPOINT",
    "message": "An endpoint with the same destination URL and event subscriptions already exists in this project"
  }
}
```


## Event Ingestion

POST /events

Authentication: project API key.

The supplied API key determines the destination project. External applications do not need to provide a project ID, project name or dashboard access token.

The dashboard event publishing interface uses the same ingestion API as external applications. The selected dashboard project does not override the project associated with the supplied API key.

The request body accepts an event type and a JSON object payload. Unknown top-level request fields are rejected.

Optional header:

```http
Idempotency-Key: order-1001-created
```

Idempotency keys must contain between 1 and 255 visible ASCII characters without spaces.

Idempotency is scoped to the authenticated project. Reusing the same key with equivalent event content returns the original event and its original delivery count. Reusing the key with different content returns HTTP 409.

Events without matching active endpoints are accepted with a delivery count of zero.

Request:

```json
{
  "type": "order.created",
  "payload": {
    "orderId": "1001",
    "amount": 1500,
    "currency": "INR"
  }
}
```

Example response:

```json
{
  "success": true,
  "data": {
    "event": {
      "id": "<event_id>",
      "type": "order.created",
      "createdAt": "<timestamp>"
    },
    "deliveryCount": 1,
    "duplicate": false
  }
}
```

| Status | Meaning |
|---|---|
| 202 | New event accepted |
| 200 | Existing idempotent event returned |
| 400 | Invalid request |
| 401 | Invalid or missing API key |
| 409 | Idempotency conflict |
| 413 | Request body too large |

Acceptance does not mean that delivery has already succeeded.

## Event Monitoring

All routes require JWT authentication.

| Method | Path | Purpose |
|---|---|---|
| GET | /projects/:projectId/events | List events |
| GET | /projects/:projectId/events/:eventId | Get event details |

List query parameters:

- page
- limit
- type

## Delivery Monitoring

All routes require JWT authentication.

| Method | Path | Purpose |
|---|---|---|
| GET | /projects/:projectId/deliveries | List deliveries |
| GET | /projects/:projectId/deliveries/:deliveryId | Get delivery |
| GET | /projects/:projectId/deliveries/:deliveryId/attempts | List attempts |
| POST | /projects/:projectId/deliveries/:deliveryId/replay | Replay delivery |

Delivery list filters:

- page
- limit
- status
- eventId
- endpointId

Supported delivery statuses:

- PENDING
- PROCESSING
- SUCCEEDED
- RETRYING
- FAILED
- DEAD_LETTER
- CANCELLED

Delivery attempt records include execution status, HTTP status code, captured response body, error message, duration and timestamps.

Replay is permitted for eligible FAILED or DEAD_LETTER deliveries.

Only the latest delivery in a replay sequence can be replayed. The endpoint must remain active.

A successful replay request returns HTTP 202 and creates a new delivery.

## Pagination

Paginated list endpoints support page and limit query parameters.

| Resource | Default Page | Default Limit | Maximum Limit |
| --- | ---: | ---: | ---: |
| Projects | 1 | 10 | 100 |
| API Keys | 1 | 10 | 100 |
| Endpoints | 1 | 10 | 100 |
| Events | 1 | 20 | 100 |
| Deliveries | 1 | 20 | 100 |

Resource-specific filters and validation rules are documented in their respective API sections.

## Outbound Webhook Format

WebhookLab sends an HTTPS POST request with a JSON body.

Example:

```json
{
  "id": "<event_id>",
  "type": "order.created",
  "createdAt": "<timestamp>",
  "data": {
    "orderId": "1001"
  }
}
```

Webhook headers include:

| Header | Purpose |
|---|---|
| X-Webhook-Id | Event identifier |
| X-Webhook-Delivery-Id | Delivery identifier |
| X-Webhook-Attempt | Attempt number |
| X-Webhook-Replay-Number | Replay sequence number |
| X-Webhook-Timestamp | Signature timestamp |
| X-Webhook-Signature | HMAC-SHA256 signature |

The signature is calculated over:

```text
timestamp + "." + raw_request_body
```

The signature header uses the format:

```text
v1=<hex_encoded_hmac>
```

Receivers should validate the signature using their signing secret, compare signatures in constant time, reject stale timestamps and handle duplicate deliveries safely.

## Health Endpoints

These routes are outside the /api/v1 prefix.

| Method | Path | Purpose |
|---|---|---|
| GET | /health/live | Process liveness |
| GET | /health/ready | PostgreSQL and Redis readiness |

Readiness returns HTTP 503 when required infrastructure is unavailable.

## Browser Integration

Default allowed development origins:

- http://localhost:5173
- http://127.0.0.1:5173

CORS supports Authorization, Content-Type, X-API-Key, Idempotency-Key and X-CSRF-Protection headers.

Cookie credentials are enabled for explicitly allowed origins.

X-Request-ID is exposed for client-side request tracing.

Configure CORS_ALLOWED_ORIGINS explicitly for deployment.

CORS does not replace authentication or authorization.
