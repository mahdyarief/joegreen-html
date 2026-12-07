import { Router } from 'express'
import asyncHandler from 'express-async-handler'

import { PERMISSION_CODE } from '../../constants/permissions'
import { CACHE_ENTITY, CACHE_KEYS, CACHE_TAG, CACHE_TTL, tagDetail } from '../../helpers/cache/CacheKeyRegistry'

import AuthMiddleware from '../../middlewares/AuthMiddleware'
import { cacheResponse } from '../../middlewares/CacheResponseMiddleware'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { invalidateOnSuccess } from '../../middlewares/InvalidateOnSuccessMiddleware'

import RoleController from '../../controllers/api/RoleController'

const router = Router()
const controller = new RoleController()

const invalidateRoleWithRbac = invalidateOnSuccess(CACHE_ENTITY.role, {
    relatedKeys: (req) => [CACHE_KEYS.rbac.rolePermissions(req.params.id)],
    relatedTags: (_req, res) => [tagDetail(CACHE_ENTITY.auth, res.locals.userActive?.id)],
})

const invalidateBulkRoleWithRbac = invalidateOnSuccess(CACHE_ENTITY.role, {
    relatedKeys: (req) => (req.body?.ids || []).map((id: string) => CACHE_KEYS.rbac.rolePermissions(id)),
    relatedTags: (_req, res) => [tagDetail(CACHE_ENTITY.auth, res.locals.userActive?.id)],
})

/**
 * Role Routes
 * All routes require authentication
 */

// List roles
router.get(
    '/role',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.ROLE.READ),
    cacheResponse(CACHE_ENTITY.role, { ttl: CACHE_TTL.MEDIUM }),
    asyncHandler(controller.handleReadAll.bind(controller))
)

// Get single role
router.get(
    '/role/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.ROLE.READ),
    cacheResponse(CACHE_ENTITY.role, { ttl: CACHE_TTL.MEDIUM, tags: [CACHE_TAG.rbac.allRbac] }),
    asyncHandler(controller.handleRead.bind(controller))
)

// Create role
router.post(
    '/role',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.ROLE.CREATE),
    invalidateOnSuccess(CACHE_ENTITY.role),
    asyncHandler(controller.handleCreate.bind(controller))
)

// Update role
router.patch(
    '/role/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.ROLE.UPDATE),
    invalidateRoleWithRbac,
    asyncHandler(controller.handleUpdate.bind(controller))
)

// Delete role
router.delete(
    '/role/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.ROLE.DELETE),
    invalidateRoleWithRbac,
    asyncHandler(controller.handleDelete.bind(controller))
)

router.post(
    '/role/bulk-delete',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.ROLE.DELETE),
    invalidateBulkRoleWithRbac,
    asyncHandler(controller.handleBulkDelete.bind(controller))
)

router.post(
    '/role/:id/restore',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.ROLE.UPDATE),
    invalidateRoleWithRbac,
    asyncHandler(controller.handleRestore.bind(controller))
)

router.post(
    '/role/bulk-restore',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.ROLE.UPDATE),
    invalidateBulkRoleWithRbac,
    asyncHandler(controller.handleBulkRestore.bind(controller))
)

export default router
