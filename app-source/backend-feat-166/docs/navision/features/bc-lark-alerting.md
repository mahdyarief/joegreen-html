# Lark Technical Alerting

## Purpose

This document is the current source of truth for JoeGreen backend and worker
technical alerts delivered to Lark.

The alerting feature gives the technical team timely, low-noise failure signals.
It does not replace application logs, infrastructure monitoring, or the BC
Integration Log Center.

## AI Read Me First

- Read this file before changing Lark alert behavior in the backend or worker.
- Do not full-scan either repository by default; follow the file pointers below.
- Keep alert delivery fire-and-forget and independent from business outcomes.
- Do not add MySQL queries, schema changes, or a notification queue for alerting.
- Preserve sanitization, duplicate suppression, and storm protection.
- The Log Center is durable BC audit history; Lark is notification transport only.

## TL;DR

- The worker alerts after any registered BullMQ job reaches a final or unrecoverable failure.
- The backend alerts for failed BC enqueue operations and final direct BC technical failures.
- Expected business validation and intermediate retry failures do not alert.
- Delivery uses a Lark Custom Bot webhook directly, with one bounded transport retry.
- Redis provides atomic cooldown and storm limiting, with a bounded in-memory fallback.
- Alert delivery failure never changes the original request, job, or integration-run result.
- Diagnostic context is allow-listed and sanitized before delivery.

## Responsibilities

| Component | Responsibility |
| --- | --- |
| Backend | Alert BC enqueue failures and final direct BC technical failures |
| Worker | Alert final or unrecoverable failures from every registered queue |
| Lark | Deliver operational notifications to the configured technical group |
| Log Center | Provide durable BC integration run history and safe retry actions |
| External monitoring | Detect server, container, Redis, MySQL, and worker availability |

The backend and worker own small local implementations. A shared package is not
used because only two independently deployed services currently need the behavior.

## Alert Events

| Event | Producer | Trigger | Log Center Link |
| --- | --- | --- | --- |
| `WORKER_JOB_FINAL_FAILURE` | Worker | A registered job exhausts retries or fails with an unrecoverable error | BC jobs only, using exact `RUN_ID` or legacy `QUEUE_JOB_ID` search |
| `BC_QUEUE_ENQUEUE_FAILED` | Backend | A persisted BC integration run cannot be enqueued | Yes, using exact `RUN_ID` search |
| `BACKEND_BC_REQUEST_FAILED` | Backend | A direct BC request reaches a final eligible technical failure | No persisted run is created only for alerting |
| `BACKEND_DEPENDENCY_FAILED` | Backend | Redis token-cache access prevents a direct BC operation | No |

All current events use `HIGH` severity.

## Coverage

Worker coverage includes every queue registered through the shared `QueueWorker`,
including BC and non-BC queues. BC queue coverage includes customer and item pull
or import, BSO pull, production-order pull, SO staging push, and production output
push.

Direct backend BC coverage includes customer, item, and BSO searches, BSO status
checks, and BSO line availability checks. Eligible final failures include:

- OAuth or token generation failures;
- network errors and timeouts;
- HTTP `401`, `403`, `404`, `429`, and `5xx` responses;
- Redis token-cache failures that stop the direct BC operation.

The following conditions do not alert:

- intermediate BullMQ retry attempts;
- failures recovered by a later retry;
- errors caught without failing the job;
- skipped rows and mapping conflicts recorded as normal integration results;
- malformed user input and expected domain outcomes;
- business validation HTTP `400` and `422` responses.

## Delivery Behavior

Alert delivery is fire-and-forget. The application logs terminal delivery errors,
but a Lark outage must not replace the original application error or alter the
BullMQ job state.

The webhook client uses a bounded timeout and retries once only for network
failures, HTTP `429`, and HTTP `5xx`. Other HTTP failures and unsuccessful Lark
response codes are terminal for that delivery attempt.

No alert queue is used. This intentionally keeps the alert path independent from
the BullMQ queue whose failure may be reported.

## Duplicate And Storm Protection

Each issue receives a stable fingerprint from operational fields such as
environment, service, event code, queue or operation, and normalized error
signature. Dynamic IDs and timestamps do not affect the fingerprint.

Redis applies:

- an atomic per-issue cooldown using `SET ... NX EX`;
- a fixed-window global per-minute alert limit.

If Redis is unavailable or too slow, a bounded in-memory fallback applies the same
policy without blocking alert delivery. No MySQL query is used.

A terminal webhook delivery failure releases the issue cooldown so a later event
can attempt delivery again. An alert rejected by the global storm limit retains
its cooldown to prevent a burst after the rate-limit window resets.

## Alert Content And Redaction

Alerts use English interactive cards and may contain only allow-listed operational
context:

- environment, source service, event code, and severity;
- queue, operation, domain, company role, job ID, or integration run ID when available;
- sanitized error code and message;
- attempts made and maximum attempts;
- occurrence time in the configured operator timezone and UTC;
- a scoped Log Center link when a matching BC run or legacy BC job ID exists.

Raw request bodies, response bodies, job payloads, credentials, tokens, Redis
connection details, and signing secrets must never be included.

HTTP and HTTPS URLs in error messages may retain safe host, path, company, tenant,
and non-sensitive query context for debugging. URL credentials and sensitive query
values such as tokens, secrets, passwords, signatures, and API keys are redacted.
Untrusted text is escaped so it cannot create mentions or inject Lark markdown.

## Log Center Relationship

The Log Center remains the durable audit source for BC integration runs. Alerting
does not create a run or query the database only to obtain a Log Center link.

- Backend enqueue failures link with `searchField=RUN_ID`.
- Worker BC failures prefer `runId` and link with `searchField=RUN_ID`.
- Legacy worker BC jobs without `runId` may link with `searchField=QUEUE_JOB_ID`.
- Non-BC worker failures and direct backend BC failures omit the link.

See [BC Integration Log Center](bc-integration-log-center.md) for audit and retry
behavior.

## Configuration

Both services use the same environment variable names with deployment-specific
values:

```dotenv
LARK_ALERT_ENABLED=false
LARK_ALERT_ENVIRONMENT=DEVELOPMENT
LARK_ALERT_TIME_ZONE=Asia/Jakarta
LARK_ALERT_WEBHOOK_URL=
LARK_ALERT_SIGNING_SECRET=
LARK_ALERT_COOLDOWN_SECONDS=900
LARK_ALERT_TIMEOUT_MS=5000
LARK_ALERT_RATE_LIMIT_PER_MINUTE=20
LARK_ALERT_LOG_CENTER_URL=https://example.com/settings/bc-integration-logs
LARK_ALERT_MENTION_ALL_ENABLED=false
```

Configuration rules:

- Alerting is disabled by default.
- Missing webhook configuration skips delivery safely.
- Numeric values use bounded defensive parsing.
- Webhook URLs and signing secrets belong in the deployment secret store.
- Separate UAT and production webhooks are recommended.
- If environments share one group, every card must retain its environment label.
- Enable `@all` only through `LARK_ALERT_MENTION_ALL_ENABLED`; keep it disabled in local and UAT environments.

## Implementation Pointers

Backend:

- `src/config/EnvConfig.ts`
- `src/helpers/LarkAlertHelper.ts`
- `src/helpers/notification/LarkAlertThrottler.ts`
- `src/helpers/bc/BcApiClient.ts`
- `src/helpers/bc/BcAuthClient.ts`
- `src/helpers/bc/BcIntegrationError.ts`
- `src/helpers/cache/CacheKeyRegistry.ts`
- `src/helpers/redis/AppRedis.ts`
- `src/usecases/bcIntegration/run/BcIntegrationRunWriterUseCase.ts`

Worker repository:

- `D:\Work\Nusantech\JoeGreen\QR\integration\src\config\workerAlertConfig.ts`
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\jobs\QueueWorker.ts`
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\services\notification\larkAlert.service.ts`
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\services\notification\workerFailureAlert.service.ts`
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\utils\notificationThrottler.ts`
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\utils\redis\appRedis.ts`
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\utils\redis\keys.ts`

## Verification

Automated tests must cover:

- configuration defaults and defensive bounds;
- signature generation and webhook response validation;
- sanitization, truncation, URL redaction, and mention safety;
- retry classification and fire-and-forget isolation;
- Redis cooldown, storm limiting, fallback behavior, and bounded memory;
- worker final-attempt behavior for BC and non-BC queues;
- backend enqueue persistence and exact Log Center links;
- direct BC, OAuth, and Redis dependency classification;
- exclusion of expected business validation failures.

UAT must verify one intermediate retry, one final BC failure, one final non-BC
worker failure, duplicate suppression, and scoped Log Center navigation. Production
activation is deployment-owned and should occur only after UAT evidence is accepted.

## Failure And Rollback

- Disable delivery immediately with `LARK_ALERT_ENABLED=false`.
- Rollback requires no database migration.
- Alert delivery errors are logged without secrets.
- Redis throttle failure degrades to bounded local state.
- Log Center status and retry eligibility remain unchanged.

## Deferred Work

- Infrastructure uptime and worker heartbeat monitoring.
- Resolved notifications and incident lifecycle tracking.
- Acknowledge, retry, or resolve callbacks through a Lark App Bot.
- Routing by severity, domain, or multiple notification providers.
- Guaranteed delivery through independent notification infrastructure.
- A private shared package if a third service adopts the same alert contract.
- Fail-open BC token caching, in-memory token fallback, and OAuth single-flight.

