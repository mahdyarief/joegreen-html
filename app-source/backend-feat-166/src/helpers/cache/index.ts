/**
 * Cache module — re-exports for clean imports.
 *
 * Usage:
 *   import { CacheManager, cacheFn, CACHE_ENTITY, CACHE_TTL, CACHE_TAG } from '../../helpers/cache'
 */

export { default as CacheManager } from './CacheManager'
export { cacheFn } from './cacheFn'

export {
    CACHE_KEYS,
    CACHE_CLEAR_PATTERNS,
    LEGACY_REDIS_CLEAR_PATTERNS,
    REDIS_KEY_FAMILY,
    CACHE_ENTITY,
    CACHE_TAG,
    CACHE_TTL,
    redisFamilyPattern,
    tagList,
    tagDetail,
    tagAll,
} from './CacheKeyRegistry'
