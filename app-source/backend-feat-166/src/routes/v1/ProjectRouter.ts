import { NextFunction, Request, Response, Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import ProjectController from '../../controllers/api/ProjectController'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'
import { PERMISSION } from '../../constants/AppConstants'
import { permissionCheckHelper } from '../../helpers/PermissionCheckHelper'
import { accessDenied } from '../../helpers/ErrorHelper'
import { CACHE_ENTITY, tagDetail } from '../../helpers/cache/CacheKeyRegistry'
import { invalidateOnSuccess } from '../../middlewares/InvalidateOnSuccessMiddleware'

const router = Router()
const controller = new ProjectController()
const invalidateProjectCache = invalidateOnSuccess(CACHE_ENTITY.project)
const invalidateBulkProjectCache = invalidateOnSuccess(CACHE_ENTITY.project, {
    relatedTags: (req) => (req.body?.ids || []).map((id: string) => tagDetail(CACHE_ENTITY.project, id)),
})

const requireCustomerIdWhenScopedProjectRead = asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
    const roleId = res.locals?.userActive?.RoleId
    if (!roleId) {
        throw accessDenied('InsufficientPermission')
    }

    const hasGlobalProjectRead = await permissionCheckHelper.hasAll(roleId, [
        PERMISSION_CODE.MASTER_DATA.PROJECT.READ,
    ])

    if (hasGlobalProjectRead) {
        return next()
    }

    if (req.query?.CustomerId) {
        return next()
    }

    throw accessDenied('InsufficientPermission')
})

// Project CRUD routes
router.get(
    '/projects',
    AuthMiddleware,
    requirePermission(
        [
            PERMISSION_CODE.MASTER_DATA.PROJECT.READ,
            PERMISSION_CODE.MASTER_DATA.CUSTOMER.READ_PROJECTS,
        ],
        PERMISSION.CHECK_MODE.ANY
    ),
    requireCustomerIdWhenScopedProjectRead,
    asyncHandler(controller.handleReadAll.bind(controller))
)
router.get(
    '/projects/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PROJECT.READ),
    asyncHandler(controller.handleRead.bind(controller))
)
router.post(
    '/projects',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PROJECT.CREATE),
    asyncHandler(controller.handleCreate.bind(controller))
)
router.put(
    '/projects/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PROJECT.UPDATE),
    invalidateProjectCache,
    asyncHandler(controller.handleUpdate.bind(controller))
)
router.delete(
    '/projects/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PROJECT.DELETE),
    invalidateProjectCache,
    asyncHandler(controller.handleDelete.bind(controller))
)
router.post(
    '/projects/bulk-delete',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PROJECT.DELETE),
    invalidateBulkProjectCache,
    asyncHandler(controller.handleBulkDelete.bind(controller))
)
router.post(
    '/projects/:id/restore',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PROJECT.DELETE),
    invalidateProjectCache,
    asyncHandler(controller.handleRestore.bind(controller))
)
router.post(
    '/projects/bulk-restore',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PROJECT.DELETE),
    invalidateBulkProjectCache,
    asyncHandler(controller.handleBulkRestore.bind(controller))
)

// Assign accounts to project
router.post(
    '/projects/:id/assign-accounts',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PROJECT.ASSIGN_ACCOUNT),
    asyncHandler(controller.handleAssignAccounts.bind(controller))
)
router.post(
    '/projects/:id/unassign-accounts',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PROJECT.UNASSIGN_ACCOUNT),
    asyncHandler(controller.handleUnassignAccounts.bind(controller))
)

// Allowed products
router.get(
    '/projects/:id/allowed-products',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PROJECT.READ_ALLOWED_PRODUCT),
    asyncHandler(controller.handleListAllowedProducts.bind(controller))
)
router.patch(
    '/projects/:id/allowed-products',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PROJECT.MANAGE_ALLOWED_PRODUCT),
    invalidateProjectCache,
    asyncHandler(controller.handleUpdateAllowedProducts.bind(controller))
)
router.patch(
    '/projects/:id/allowed-products/self-collection',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PROJECT.MANAGE_ALLOWED_PRODUCT),
    invalidateProjectCache,
    asyncHandler(controller.handleUpdateAllowedProductSelfCollection.bind(controller))
)

export default router
