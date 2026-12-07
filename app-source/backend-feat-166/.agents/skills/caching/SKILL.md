---
name: caching
description: >
  Redis caching patterns for this project. Use when adding cache to endpoints,
  debugging cache issues, implementing cache invalidation, or working with
  cacheFn, cacheResponse, invalidateOnSuccess, CacheKeyRegistry, CacheManager,
  AppRedis, or Redis namespaces.
---

# Caching System

## Architecture

Two-layer cache built on Redis with tag-based invalidation.

| Layer | Tool | Where | Use Case |
|-------|------|-------|----------|
| Route | `cacheResponse` middleware | Router file | GET endpoint responses |
| Service | `cacheFn` wrapper | UseCase / Helper | Arbitrary async functions |

Both layers share `CacheManager` as the cache engine and `CacheKeyRegistry` as the single source of truth for keys, entities, tags, TTLs, and Redis key families.

Application-owned Redis operations must pass through `AppRedis`. `AppRedis` applies `REDIS_KEY_PREFIX` at the Redis boundary, so business code should work with logical keys such as `cache:role:list` and `tag:role:list`.

## Core Principles

- Graceful degradation: Redis failure must not crash a request.
- Fire and forget where appropriate: cache write/invalidation should not delay successful responses.
- Central registry: keys, entities, tags, TTLs, and clear patterns belong in `CacheKeyRegistry.ts`.
- Namespace boundary: use `AppRedis` / `CacheManager`, not raw `RedisManager.getClient()`, for app-owned keys.
- No `ioredis` `keyPrefix`: namespace explicitly through project helpers.
- Tag-based invalidation: entries are tagged on write, then bulk-invalidated by tag.

## File Map

| Component | Path |
|-----------|------|
| Cache engine | `src/helpers/cache/CacheManager.ts` |
| Key/tag/family registry | `src/helpers/cache/CacheKeyRegistry.ts` |
| App Redis gateway | `src/helpers/redis/AppRedis.ts` |
| Redis namespace helper | `src/helpers/redis/RedisKeyNamespace.ts` |
| Raw Redis client | `src/helpers/redis/RedisManager.ts` |
| Service-layer wrapper | `src/helpers/cache/cacheFn.ts` |
| Barrel export | `src/helpers/cache/index.ts` |
| GET response middleware | `src/middlewares/CacheResponseMiddleware.ts` |
| CUD invalidation middleware | `src/middlewares/InvalidateOnSuccessMiddleware.ts` |
| Test helpers | `tests/helpers/mockRedisManager.ts` |

## CacheKeyRegistry

Rule: never use raw string literals for cache keys, tag names, entity names, or Redis key families.

Import from the cache barrel:

```typescript
import {
    CacheManager,
    cacheFn,
    CACHE_KEYS,
    CACHE_ENTITY,
    CACHE_TAG,
    CACHE_TTL,
    tagList,
    tagDetail,
    tagAll,
} from '../../helpers/cache'
```

### Entities

`CACHE_ENTITY` is used by `cacheResponse` and `invalidateOnSuccess` for automatic tag generation:

```typescript
CACHE_ENTITY.role
CACHE_ENTITY.auth
CACHE_ENTITY.permission
CACHE_ENTITY.customer
```

### Manual Keys

`CACHE_KEYS` is used by `cacheFn`, direct delete, and helper-level cache:

```typescript
CACHE_KEYS.auth.session(userId)
CACHE_KEYS.auth.context(userId)
CACHE_KEYS.rbac.rolePermissions(roleId)
```

### Tags

```typescript
tagList('role')
tagDetail('role', 'uuid-1')
tagAll('rbac')
CACHE_TAG.rbac.allRbac
```

### Redis Key Families

`REDIS_KEY_FAMILY` centralizes top-level Redis families such as `cache`, `tag`, `auth`, `bc:oauth`, and `rl`.

When adding a new family:

1. Add it to `REDIS_KEY_FAMILY`.
2. Build keys through `CACHE_KEYS` or a dedicated registry constant.
3. Add a derived pattern to `CACHE_CLEAR_PATTERNS` only if `CacheHelper.clear()` should delete it.
4. Add or update tests if the family affects namespace behavior.

## Route-Level Caching

Place `cacheResponse` after auth/permission middleware and before the handler:

```typescript
router.get(
    '/role',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.ROLE.READ),
    cacheResponse(CACHE_ENTITY.role, { ttl: CACHE_TTL.MEDIUM }),
    asyncHandler(controller.handleReadAll.bind(controller)),
)
```

Common options:

| Option | Default | Purpose |
|--------|---------|---------|
| `ttl` | `60` | Time to live in seconds |
| `perUser` | `false` | Include authenticated user ID in the cache key |
| `bypass` | none | Skip cache conditionally |
| `skipOnSearch` | `true` | Avoid high-cardinality search cache keys |
| `maxCachedPage` | none | Limit paginated response caching |
| `tags` | none | Add static or dynamic tags |
| `includeAllTag` | `false` | Add `tag:{entity}:all` |

## Service-Level Caching

Use `cacheFn` for shared business logic or expensive helper queries:

```typescript
const codes = await cacheFn(
    CACHE_KEYS.rbac.rolePermissions(roleId),
    () => db.query(/* ... */),
    {
        ttl: CACHE_TTL.MEDIUM,
        tags: [CACHE_TAG.rbac.allRbac],
    },
)
```

## Invalidation

Use `invalidateOnSuccess` for CUD routes:

```typescript
invalidateOnSuccess(CACHE_ENTITY.role, {
    relatedKeys: (req, _res) => [CACHE_KEYS.rbac.rolePermissions(req.params.id)],
    relatedTags: (_req, res) => [tagDetail(CACHE_ENTITY.auth, res.locals.userActive?.id)],
})
```

`relatedTags` resolution:

- Values starting with `tag:` are used as-is.
- Plain strings are converted to list tags.

## Redis Namespace Rules

- Shared Redis deployments must set `REDIS_KEY_PREFIX`.
- Expected app keys look like `<REDIS_KEY_PREFIX>:cache:*`, `<REDIS_KEY_PREFIX>:tag:*`, `<REDIS_KEY_PREFIX>:auth:*`, `<REDIS_KEY_PREFIX>:bc:oauth:*`, and `<REDIS_KEY_PREFIX>:rl:*`.
- `CacheManager`, `cacheFn`, `cacheResponse`, and `CacheHelper` must rely on `AppRedis`.
- Manual inspection and cleanup must use `SCAN`, never production `KEYS`.
- Never run `FLUSHALL` or `FLUSHDB` on shared Redis.

## Pitfalls

1. Do not call raw Redis methods for app-owned keys.
2. Do not hardcode cache keys, tag names, entity names, or Redis family prefixes.
3. Ensure `AuthMiddleware` runs before `cacheResponse` when using `perUser: true`.
4. Keep `skipOnSearch: true` unless the query cardinality is bounded.
5. Use dynamic tag callbacks when tag values depend on request or user context.
6. Keep tag set members as logical keys; `AppRedis` handles the physical namespace.

## Testing

Use `MockRedisCache` for unit tests and set `config.env.REDIS_KEY_PREFIX` explicitly when testing namespace behavior.

Ask the user to run:

```bash
yarn build
yarn test tests/unit/cache
yarn test tests/unit/helpers/redis
```

For manual Redis verification:

```bash
redis-cli -u "$REDIS_URL" --scan --pattern "jg-local:cache:*"
redis-cli -u "$REDIS_URL" --scan --pattern "jg-local:tag:*"
redis-cli -u "$REDIS_URL" --scan --pattern "cache:*"
redis-cli -u "$REDIS_URL" --scan --pattern "tag:*"
```

Expected: prefixed keys exist for new flows, while new unprefixed `cache:*` and `tag:*` keys do not grow.

## Reference Implementations

| Pattern | File |
|---------|------|
| Basic list/detail cache | `src/routes/v1/RoleRouter.ts` |
| Per-user dynamic tags | `src/routes/v1/AuthRouter.ts` |
| cacheFn service cache | `src/helpers/PermissionCheckHelper.ts` |
| Related tags/keys | `src/routes/v1/RoleRouter.ts` |
| Logout invalidation | `src/usecases/auth/LogoutUseCase.ts` |
| Redis namespace gateway | `src/helpers/redis/AppRedis.ts` |
| Namespace guardrail test | `tests/unit/helpers/redis/RedisUsageGuardrail.test.ts` |
