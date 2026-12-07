import { Router } from 'express'
import asyncHandler from 'express-async-handler'

import { PERMISSION_CODE } from '../../constants/permissions'
import { CACHE_ENTITY, CACHE_TAG, CACHE_TTL, tagDetail } from '../../helpers/cache/CacheKeyRegistry'

import AuthMiddleware from '../../middlewares/AuthMiddleware'
import { cacheResponse } from '../../middlewares/CacheResponseMiddleware'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { invalidateOnSuccess } from '../../middlewares/InvalidateOnSuccessMiddleware'

import PermissionController from '../../controllers/api/PermissionController'

const router = Router()
const controller = new PermissionController()

const invalidatePermissionAndRbac = invalidateOnSuccess(CACHE_ENTITY.permission, {
    relatedTags: (_req, res) => [tagDetail(CACHE_ENTITY.auth, res.locals.userActive?.id), CACHE_TAG.rbac.allRbac],
})

router.get(
    '/permissions',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.ROLE.READ),
    cacheResponse(CACHE_ENTITY.permission, { ttl: CACHE_TTL.LONG }),
    asyncHandler(controller.handleReadAll.bind(controller))
)

router.post(
    '/permissions/sync',
    AuthMiddleware,
    invalidatePermissionAndRbac,
    asyncHandler(controller.handleSync.bind(controller))
)

export default router
