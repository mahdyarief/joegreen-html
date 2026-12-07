# Rate Limit Documentation

## TL;DR

Rate limiting is enabled globally on `/v1` and more strictly on `POST /auth/login` and `POST /auth/forgot-password`.

The store is Redis through `rate-limit-redis`. Limiter keys are isolated under `REDIS_KEY_PREFIX`, for example `jg-local:rl:login:*`.

HTTP 429 response:

```json
{ "message": "Too many requests. Please try again later." }
```

## Files

| Purpose | File |
|---------|------|
| Limiter logic | `src/middlewares/RateLimitMiddleware.ts` |
| Global limiter and trust proxy | `src/app.ts` |
| Route-specific limiters | `src/routes/v1/AuthRouter.ts` |
| Env config | `src/config/EnvConfig.ts` |
| Env template | `.env.example` |
| Shared Redis namespace guide | `docs/deployment/shared-redis-namespace.md` |

## Configuration

```env
RATE_LIMIT_GLOBAL_MAX=1000
RATE_LIMIT_GLOBAL_WINDOW_MS=900000

RATE_LIMIT_LOGIN_MAX=5
RATE_LIMIT_LOGIN_WINDOW_MS=300000

RATE_LIMIT_FORGOT_MAX=3
RATE_LIMIT_FORGOT_WINDOW_MS=900000

REDIS_KEY_PREFIX=jg-local
```

## Applied Limits

| Limiter | Route | Key Generator |
|---------|-------|---------------|
| Global | all `/v1` routes | IP only |
| Login | `POST /v1/auth/login` | IP + normalized email |
| Forgot password | `POST /v1/auth/forgot-password` | IP + normalized email |

Reset and verify password routes use only the global limiter.

For login and forgot-password:

```txt
{ip}|{email}
```

Email is normalized with `trim().toLowerCase()`. If email is missing, the limiter falls back to IP only.

## Redis Store

Each limiter uses its own Redis store prefix to avoid `express-rate-limit` store reuse errors:

```txt
rl:global:
rl:login:
rl:forgot:
```

In shared Redis deployments, `RateLimitMiddleware.ts` wraps those store prefixes with `REDIS_KEY_PREFIX`:

```txt
<REDIS_KEY_PREFIX>:rl:global:*
<REDIS_KEY_PREFIX>:rl:login:*
<REDIS_KEY_PREFIX>:rl:forgot:*
```

Do not use `ioredis` `keyPrefix`. Prefixing is explicit in the store prefix so it remains compatible with `rate-limit-redis`.

The rate limiter uses a dedicated Redis client because `rate-limit-redis` runs scripts and benefits from its own connection behavior. It still shares the same Redis server and namespace policy.

## Trust Proxy

`app.set('trust proxy', 1)` is enabled so the limiter can use the real client IP behind a load balancer or reverse proxy.

## Quick Test

Lower limits temporarily:

```env
RATE_LIMIT_LOGIN_MAX=2
RATE_LIMIT_LOGIN_WINDOW_MS=60000

RATE_LIMIT_FORGOT_MAX=1
RATE_LIMIT_FORGOT_WINDOW_MS=60000
```

Login should return 429 on the third request:

```bash
for i in {1..3}; do
  curl -i -X POST http://localhost:3000/v1/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"user@example.com","password":"wrong"}'
done
```

Forgot password should return 429 on the second request:

```bash
for i in {1..2}; do
  curl -i -X POST http://localhost:3000/v1/auth/forgot-password \
    -H "Content-Type: application/json" \
    -d '{"email":"user@example.com"}'
done
```

## Redis Verification

Use `SCAN`, not production `KEYS`.

```bash
redis-cli -u "$REDIS_URL" --scan --pattern "jg-local:rl:*"
redis-cli -u "$REDIS_URL" ttl "jg-local:rl:login:<key>"
redis-cli -u "$REDIS_URL" get "jg-local:rl:login:<key>"
```

Expected prefixed families:

```txt
jg-local:rl:global:*
jg-local:rl:login:*
jg-local:rl:forgot:*
```

Also verify that new unprefixed rate-limit keys are not created:

```bash
redis-cli -u "$REDIS_URL" --scan --pattern "rl:*"
```

## Notes

- Store behavior is fail-open through `passOnStoreError: true`; Redis outages should not break the API.
- Keep limiter prefixes registered in `CacheKeyRegistry.ts` through `REDIS_KEY_FAMILY.rateLimit`.
- Do not use `FLUSHALL` or `FLUSHDB` on shared Redis.
