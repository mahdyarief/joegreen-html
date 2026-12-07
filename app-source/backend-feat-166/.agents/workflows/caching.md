---
description: Step-by-step guide to add Redis cache to an endpoint or service function
---

# Add Cache to an Endpoint

> Skill reference: read `.agent/skills/caching/SKILL.md` for full architecture, patterns, and pitfalls.

> Redis rule reference: read `.agent/rules/redis.md` before adding or changing Redis keys.

> No raw strings: keys, entity names, tags, TTLs, and Redis key families must come from `CacheKeyRegistry.ts`.

## Decision Tree

1. Caching a GET endpoint response? Use `cacheResponse` middleware.
2. Caching a service/helper function? Use `cacheFn`.
3. Adding CUD invalidation? Use `invalidateOnSuccess` middleware.
4. Adding a non-cache Redis key? Add the family in `CacheKeyRegistry.ts` and use `AppRedis`.

## Steps

### 1. Register Entity Or Key Family

Check `src/helpers/cache/CacheKeyRegistry.ts`.

For cacheable entities, add to `CACHE_ENTITY`:

```typescript
export const CACHE_ENTITY = {
    // ... existing
    myEntity: 'my-entity',
}
```

For manual cache keys used by `cacheFn` / `CacheManager.del`, add to `CACHE_KEYS`:

```typescript
export const CACHE_KEYS = {
    // ... existing
    myEntity: {
        detail: (id: string) => `cache:my-entity:${id}`,
    },
}
```

For a new Redis key family outside normal cache keys, add it to `REDIS_KEY_FAMILY`. If the key must be cleared by `CacheHelper.clear()`, derive its pattern through `redisFamilyPattern(...)` and include it in `CACHE_CLEAR_PATTERNS`.

### 2. Add `cacheResponse` To GET Route

```typescript
import { cacheResponse } from '../../middlewares/CacheResponseMiddleware'
import { CACHE_ENTITY, CACHE_TTL } from '../../helpers/cache'

router.get(
    '/my-entities',
    AuthMiddleware,
    cacheResponse(CACHE_ENTITY.myEntity, { ttl: CACHE_TTL.MEDIUM }),
    asyncHandler(controller.handleReadAll.bind(controller)),
)
```

### 3. Add `invalidateOnSuccess` To CUD Routes

```typescript
import { invalidateOnSuccess } from '../../middlewares/InvalidateOnSuccessMiddleware'

router.post(
    '/my-entities',
    AuthMiddleware,
    invalidateOnSuccess(CACHE_ENTITY.myEntity),
    asyncHandler(controller.handleCreate.bind(controller)),
)

router.patch(
    '/my-entities/:id',
    AuthMiddleware,
    invalidateOnSuccess(CACHE_ENTITY.myEntity),
    asyncHandler(controller.handleUpdate.bind(controller)),
)

router.delete(
    '/my-entities/:id',
    AuthMiddleware,
    invalidateOnSuccess(CACHE_ENTITY.myEntity),
    asyncHandler(controller.handleDelete.bind(controller)),
)
```

With related caches:

```typescript
invalidateOnSuccess(CACHE_ENTITY.myEntity, {
    relatedTags: ['dropdown'],
    relatedKeys: (req, _res) => [CACHE_KEYS.myEntity.detail(req.params.id)],
})
```

### 4. Add Extra Options When Needed

Per-user cache:

```typescript
cacheResponse(CACHE_ENTITY.myEntity, {
    ttl: CACHE_TTL.MEDIUM,
    perUser: true,
})
```

Dynamic tags:

```typescript
cacheResponse(CACHE_ENTITY.myEntity, {
    ttl: CACHE_TTL.MEDIUM,
    tags: (_req, res) => [
        tagDetail(CACHE_ENTITY.auth, res.locals.userActive?.id),
    ],
})
```

Bypass condition:

```typescript
cacheResponse(CACHE_ENTITY.myEntity, {
    bypass: (req, _res) => req.query.realtime === '1',
})
```

### 5. Use `cacheFn` For Service-Layer Caching

```typescript
import { cacheFn, CACHE_KEYS, CACHE_TTL, CACHE_TAG } from '../../helpers/cache'

const result = await cacheFn(
    CACHE_KEYS.myEntity.detail(id),
    () => myExpensiveQuery(id),
    {
        ttl: CACHE_TTL.MEDIUM,
        tags: [tagDetail(CACHE_ENTITY.myEntity, id)],
    },
)
```

### 6. Invalidate `cacheFn` Entries

`cacheFn` entries are invalidated by tag or direct key:

```typescript
invalidateOnSuccess(CACHE_ENTITY.myEntity, {
    relatedKeys: (req, _res) => [CACHE_KEYS.myEntity.detail(req.params.id)],
})
```

## Redis Namespace Rules

- Use `CacheManager`, `cacheFn`, `cacheResponse`, or `AppRedis`; do not call `RedisManager.getClient()` for app-owned keys.
- Store logical keys in code. `AppRedis` applies `REDIS_KEY_PREFIX` at the Redis boundary.
- Do not use `ioredis` `keyPrefix`.
- Use `SCAN --pattern "<REDIS_KEY_PREFIX>:..."` for manual inspection.
- Never use `FLUSHALL` or `FLUSHDB` in shared Redis.

## Verification

After completing the steps, ask the user to run:

- [ ] `yarn build`
- [ ] relevant unit tests for cache/Redis changes
- [ ] guardrail test for raw Redis usage
- [ ] start the API and hit the affected endpoint twice
- [ ] check logs for `Cache HIT` / `Cache MISS`
- [ ] confirm CUD operations trigger `Cache invalidated on success`
- [ ] confirm new keys appear under `<REDIS_KEY_PREFIX>:cache:*` and `<REDIS_KEY_PREFIX>:tag:*`
- [ ] confirm no new unprefixed `cache:*` or `tag:*` keys are created

## Reference

| Pattern | Example File |
|---------|--------------|
| Basic list + detail | `src/routes/v1/RoleRouter.ts` |
| Per-user + dynamic tags | `src/routes/v1/AuthRouter.ts` |
| cacheFn service cache | `src/helpers/PermissionCheckHelper.ts` |
| Related keys + tags | `src/routes/v1/RoleRouter.ts` |
| Logout invalidation | `src/usecases/auth/LogoutUseCase.ts` |
| Redis namespace gateway | `src/helpers/redis/AppRedis.ts` |
