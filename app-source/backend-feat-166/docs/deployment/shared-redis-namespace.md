# Shared Redis Namespace Deployment

## Purpose

MYSG and ID backend/worker pairs can run against the same Redis server and Redis DB. Redis has one shared keyspace, so every deployment must isolate BullMQ keys and application-owned Redis keys with explicit prefixes.

## Final Prefixes

| Environment | `REDIS_KEY_PREFIX` | `BULLMQ_PREFIX` |
|-------------|--------------------|-----------------|
| Local example | `jg-local` | `jg-local` |
| Development example | `jg-dev` | `jg-dev` |
| MYSG staging/production | `jg-mysg` | `jg-mysg` |
| ID staging/production | `jg-id` | `jg-id` |

Empty prefixes are still supported for backward-compatible local runs, but shared Redis deployments must set both prefixes.

## Design Rules

- BullMQ isolation uses BullMQ's native `prefix` option.
- Application-owned keys use the AppRedis gateway and `REDIS_KEY_PREFIX`.
- Rate limiter keys use `rate-limit-redis` store prefixes wrapped with `REDIS_KEY_PREFIX`.
- Do not use `ioredis` `keyPrefix`.
- Do not use `FLUSHALL` or `FLUSHDB` on shared Redis.
- Do not use Redis `KEYS` for production cleanup.

## Expected Key Families

Application-owned keys:

- `<REDIS_KEY_PREFIX>:cache:*`
- `<REDIS_KEY_PREFIX>:tag:*`
- `<REDIS_KEY_PREFIX>:auth:*`
- `<REDIS_KEY_PREFIX>:reset_password:*`
- `<REDIS_KEY_PREFIX>:bc:oauth:*`
- `<REDIS_KEY_PREFIX>:rl:*`

Worker application-owned keys:

- `<REDIS_KEY_PREFIX>:alert:*`
- `<REDIS_KEY_PREFIX>:bc:oauth:*`

BullMQ keys:

- `<BULLMQ_PREFIX>:BC_MASTER_PULL_SYNC:*`
- `<BULLMQ_PREFIX>:BC_BSO_PULL_SYNC:*`
- `<BULLMQ_PREFIX>:BC_RESOURCE_PULL_SYNC:*` (active Resource queue)
- `<BULLMQ_PREFIX>:BC_PROD_ORDER_PULL_SYNC:*` (retired execution; retained history/Bull Board, no consumer)
- `<BULLMQ_PREFIX>:UPLOAD_CLEANUP:*`
- `<BULLMQ_PREFIX>:QR_BATCH_EXPORT_PDF:*`

## Manual Verification

Use `SCAN`, not `KEYS`.

```bash
redis-cli -u "$REDIS_URL" --scan --pattern "jg-mysg:*"
redis-cli -u "$REDIS_URL" --scan --pattern "jg-id:*"
```

For local verification:

```bash
redis-cli -u "$REDIS_URL" --scan --pattern "jg-local:*"
redis-cli -u "$REDIS_URL" --scan --pattern "cache:*"
redis-cli -u "$REDIS_URL" --scan --pattern "tag:*"
redis-cli -u "$REDIS_URL" --scan --pattern "rl:*"
redis-cli -u "$REDIS_URL" --scan --pattern "bc:oauth:*"
redis-cli -u "$REDIS_URL" --scan --pattern "bull:*"
```

Expected after new prefixed runs:

- Prefixed keys exist under the active prefix.
- New unprefixed `cache:*`, `tag:*`, `rl:*`, `bc:oauth:*`, and `bull:*` keys are not created.
- Backend and worker BC OAuth token keys are separate because `BC_APP_ROLE` is part of the key.

## Smoke Test Checklist

- Start backend with matching `REDIS_KEY_PREFIX` and `BULLMQ_PREFIX`.
- Start worker with the same matching prefixes.
- Login once and confirm `<prefix>:auth:*` and `<prefix>:rl:*` appear.
- Hit a cacheable endpoint twice and confirm `<prefix>:cache:*` and `<prefix>:tag:*` appear.
- Trigger or inspect BC sync scheduler and confirm BullMQ keys are under `<prefix>:BC_*`.
- Confirm `bull:*` does not grow for new jobs.

## Cleanup Notes

Manual cleanup must be prefix-scoped:

```bash
redis-cli -u "$REDIS_URL" --scan --pattern "jg-mysg:*"
redis-cli -u "$REDIS_URL" --scan --pattern "jg-id:*"
```

Delete only after reviewing matched keys. Never run `FLUSHALL` on the shared Redis.

Old default BullMQ keys under `bull:*` are not consumed by prefixed deployments. Treat them as legacy artifacts and clean them only with an explicit reviewed operation.

## Related Code

- Backend app Redis gateway: `src/helpers/redis/AppRedis.ts`
- Backend raw Redis client: `src/helpers/redis/RedisManager.ts`
- Backend cache key registry: `src/helpers/cache/CacheKeyRegistry.ts`
- Backend BullMQ prefix wiring: `src/queues/QueueManager.ts`, `src/queues/MultiQueueManager.ts`
- Backend rate limiter prefix wiring: `src/middlewares/RateLimitMiddleware.ts`
- Worker Redis utilities: `integration/src/utils/redis/`
- Worker BullMQ prefix wiring: `integration/src/jobs/QueueWorker.ts`, `integration/src/api/bullboard.controller.ts`
