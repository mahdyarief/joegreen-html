/**
 * CacheKeyRegistry — Centralized cache keys, entity tags, and TTL constants.
 *
 * ALL cache keys and tag names used across the application MUST be defined here
 * to prevent magic strings and ensure consistency.
 */

// ---------------------------------------------------------------------------
// Manual cache keys  (used by cacheFn / CacheManager.del)
// ---------------------------------------------------------------------------

/**
 * Redis key families owned by this backend.
 *
 * New non-BullMQ Redis key prefixes should be added here first so builders,
 * cleanup patterns, and reviewers all share one source of truth.
 */
export const REDIS_KEY_FAMILY = {
    authLegacy: 'auth',
    cache: 'cache',
    tag: 'tag',
    bcOauth: 'bc:oauth',
    alert: 'alert',
    rateLimit: 'rl',
} as const

/**
 * Legacy key patterns that may exist from older implementations.
 *
 * These are cleanup-only and should not be used by new key builders.
 */
export const LEGACY_REDIS_CLEAR_PATTERNS = [
    'reset_password:*',
] as const

export function redisFamilyPattern(family: string): string {
    return `${family}:*`
}

export const CACHE_KEYS = {
    authLegacy: {
        /** Legacy auth session payload */
        session: (userId: string) => `${REDIS_KEY_FAMILY.authLegacy}:session:${userId}`,
        /** Legacy auth context payload */
        context: (userId: string) => `${REDIS_KEY_FAMILY.authLegacy}:context:${userId}`,
    },

    auth: {
        /** Auth session payload */
        session: (userId: string) => `${REDIS_KEY_FAMILY.cache}:auth:session:${userId}`,
        /** Auth context (permissions, project list) */
        context: (userId: string) => `${REDIS_KEY_FAMILY.cache}:auth:context:${userId}`,
        /** User profile aggregate */
        profile: (userId: string) => `${REDIS_KEY_FAMILY.cache}:auth:profile:${userId}`,
    },

    rbac: {
        /** Permission codes assigned to a role (used by requirePermission middleware) */
        rolePermissions: (roleId: string) => `${REDIS_KEY_FAMILY.cache}:rbac:role-perms:${roleId}`,
    },

    project: {
        /** Cached project summary used by profile/bootstrap flows */
        summary: (projectId: string) => `${REDIS_KEY_FAMILY.cache}:project:summary:${projectId}`,
    },

    reset: {
        /** Password-reset token hash → userId mapping */
        token: (hash: string) => `${REDIS_KEY_FAMILY.cache}:reset:token:${hash}`,
        /** Password-reset user rate-limit */
        user: (userId: string) => `${REDIS_KEY_FAMILY.cache}:reset:user:${userId}`,
    },

    bc: {
        /** Business Central OAuth token cache, split by app role. */
        oauthToken: (appRole: string, tenantId: string, clientId: string, environment: string) =>
            `${REDIS_KEY_FAMILY.bcOauth}:token:${appRole}:${tenantId}:${clientId}:${environment}`,
    },

    alert: {
        /** Cross-instance Lark cooldown key. This family is intentionally excluded from cache cleanup. */
        larkThrottle: (fingerprintHash: string) =>
            `${REDIS_KEY_FAMILY.alert}:lark:${fingerprintHash}`,
        /** Aggregate Lark delivery counter for one service/environment window. */
        larkRateLimit: (scope: string) =>
            `${REDIS_KEY_FAMILY.alert}:lark:rate:${scope}`,
    },
} as const

// ---------------------------------------------------------------------------
// Redis cleanup patterns  (used by legacy CacheHelper.clear)
// ---------------------------------------------------------------------------

/**
 * App-owned Redis key families that are safe to clear in a shared Redis.
 *
 * Keep this list scoped to non-BullMQ keys. BullMQ queues use their own prefix
 * and must never be removed by cache/session cleanup routines.
 */
export const CACHE_CLEAR_PATTERNS = [
    redisFamilyPattern(REDIS_KEY_FAMILY.authLegacy),
    redisFamilyPattern(REDIS_KEY_FAMILY.cache),
    redisFamilyPattern(REDIS_KEY_FAMILY.tag),
    redisFamilyPattern(REDIS_KEY_FAMILY.bcOauth),
    redisFamilyPattern(REDIS_KEY_FAMILY.rateLimit),
    ...LEGACY_REDIS_CLEAR_PATTERNS,
] as const

// ---------------------------------------------------------------------------
// Entity names  (used by cacheResponse / invalidateOnSuccess middleware)
// ---------------------------------------------------------------------------

export const CACHE_ENTITY = {
    auth: 'auth',
    role: 'role',
    permission: 'permission',
    account: 'account',
    customer: 'customer',
    project: 'project',
    truck: 'truck',
    productMaster: 'product-master',
    order: 'order',
    orderConfig: 'order-config',
    item: 'item',
    qrBatch: 'qr-batch',
    stockMovement: 'stock-movement',
    bcResource: 'bc-resource',
    systemSetting: 'system-setting',
    deliveryBlackout: 'delivery-blackout',
    report: 'report',
    notification: 'notification',
} as const

// ---------------------------------------------------------------------------
// Tag helpers  (used internally by CacheManager.buildTags / buildInvalidationTags)
// ---------------------------------------------------------------------------

/** @example tagList('role') → 'tag:role:list' */
export function tagList(entity: string): string {
    return `${REDIS_KEY_FAMILY.tag}:${entity}:list`
}

/** @example tagDetail('role', 'uuid-123') → 'tag:role:detail:uuid-123' */
export function tagDetail(entity: string, id: string): string {
    return `${REDIS_KEY_FAMILY.tag}:${entity}:detail:${id}`
}

/** @example tagAll('role') → 'tag:role:all' */
export function tagAll(entity: string): string {
    return `${REDIS_KEY_FAMILY.tag}:${entity}:all`
}

// ---------------------------------------------------------------------------
// Pre-built tag constants  (used by relatedTags in routers)
// ---------------------------------------------------------------------------

export const CACHE_TAG = {
    rbac: {
        /** Invalidates all cached role-permission lookups (PermissionCheckHelper) */
        allRbac: tagAll('rbac'),
    },
    settings: {
        allSystemSettings: tagAll(CACHE_ENTITY.systemSetting),
        allBlackouts: tagAll(CACHE_ENTITY.deliveryBlackout),
    },
} as const

// ---------------------------------------------------------------------------
// TTL presets (seconds)
// ---------------------------------------------------------------------------

export const CACHE_TTL = {
    /** 1 minute — list endpoints, dropdowns */
    SHORT: 60,

    /** 5 minutes — detail endpoints, master data */
    MEDIUM: 300,

    /** 15 minutes — system settings, reports */
    LONG: 900,

    /** 30 minutes — auth session / context */
    AUTH: 1800,
} as const
