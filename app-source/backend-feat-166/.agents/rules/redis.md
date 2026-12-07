---
trigger: manual
description: Redis namespace and app-key safety rules for this project
---

# Redis Rules

## Source Of Truth

- App-owned Redis gateway: `src/helpers/redis/AppRedis.ts`
- Raw backend Redis client: `src/helpers/redis/RedisManager.ts`
- Namespace helper: `src/helpers/redis/RedisKeyNamespace.ts`
- Cache key registry: `src/helpers/cache/CacheKeyRegistry.ts`
- Rate limiter store prefixes: `src/middlewares/RateLimitMiddleware.ts`

## MUST

- Use `AppRedis` for application-owned Redis keys.
- Add new cache/key families in `CacheKeyRegistry.ts`.
- Keep Redis key prefixes deployment-driven through `REDIS_KEY_PREFIX`.
- Keep BullMQ key prefixes deployment-driven through `BULLMQ_PREFIX`.
- Use `SCAN MATCH <prefix>:...` for manual inspection or cleanup.
- Keep `CacheHelper.clear()` namespace-scoped.

## DO NOT

- Do not use `ioredis` `keyPrefix`.
- Do not call `RedisManager.getClient().get/set/del/sadd/smembers/expire/scan/pipeline` from app code.
- Do not use `FLUSHALL` or `FLUSHDB` in application code.
- Do not use Redis `KEYS` in production paths.
- Do not hardcode unregistered Redis key families in business code.
- Do not store large business payloads in Redis jobs or cache keys.

## Allowed Raw Redis Usage

Raw `RedisManager` access is allowed only for:

- BullMQ queue/flow setup
- health checks
- app shutdown
- `AppRedis` gateway internals
- approved library adapters such as `rate-limit-redis`

## Expected Namespaces

- Local/dev examples: `jg-local` or `jg-dev`
- MYSG deployment: `jg-mysg`
- ID deployment: `jg-id`

Application key examples:

- `<REDIS_KEY_PREFIX>:cache:*`
- `<REDIS_KEY_PREFIX>:tag:*`
- `<REDIS_KEY_PREFIX>:auth:*`
- `<REDIS_KEY_PREFIX>:reset_password:*`
- `<REDIS_KEY_PREFIX>:bc:oauth:*`
- `<REDIS_KEY_PREFIX>:rl:*`

BullMQ key examples:

- `<BULLMQ_PREFIX>:BC_MASTER_PULL_SYNC:*`
- `<BULLMQ_PREFIX>:UPLOAD_CLEANUP:*`

## Before Finishing

- Run or ask the user to run backend unit tests for Redis/cache changes.
- Confirm guardrail tests still pass.
- Confirm no unprefixed `cache:*`, `tag:*`, `rl:*`, `bc:oauth:*`, or `bull:*` keys are created by new flows.
