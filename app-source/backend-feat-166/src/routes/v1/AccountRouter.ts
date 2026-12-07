import { NextFunction, Request, Response, Router } from 'express'
import asyncHandler from 'express-async-handler'
import AccountController from '../../controllers/api/AccountController'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'
import { PERMISSION } from '../../constants/AppConstants'
import { permissionCheckHelper } from '../../helpers/PermissionCheckHelper'
import { accessDenied } from '../../helpers/ErrorHelper'

const router = Router()
const controller = new AccountController()

const requireCustomerIdWhenScopedAccountRead = asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
    const roleId = res.locals?.userActive?.RoleId
    if (!roleId) {
        throw accessDenied('InsufficientPermission')
    }

    const hasGlobalAccountRead = await permissionCheckHelper.hasAll(roleId, [
        PERMISSION_CODE.MASTER_DATA.ACCOUNT.READ,
    ])

    if (hasGlobalAccountRead) {
        return next()
    }

    if (req.query?.CustomerId) {
        return next()
    }

    throw accessDenied('InsufficientPermission')
})

/**
 * Account Routes
 * All routes require authentication
 */

// List accounts
router.get(
    '/account',
    AuthMiddleware,
    requirePermission(
        [
            PERMISSION_CODE.MASTER_DATA.ACCOUNT.READ,
            PERMISSION_CODE.MASTER_DATA.CUSTOMER.READ_USERS,
        ],
        PERMISSION.CHECK_MODE.ANY
    ),
    requireCustomerIdWhenScopedAccountRead,
    asyncHandler(controller.handleReadAll.bind(controller))
)

// Get single account
router.get(
    '/account/:id',
    AuthMiddleware,
    requirePermission(
        [
            PERMISSION_CODE.MASTER_DATA.ACCOUNT.READ,
            PERMISSION_CODE.MASTER_DATA.CUSTOMER.READ_USERS,
        ],
        PERMISSION.CHECK_MODE.ANY
    ),
    asyncHandler(controller.handleRead.bind(controller))
)

// Create account
router.post(
    '/account',
    // AuthMiddleware,
    // requirePermission(PERMISSION_CODE.MASTER_DATA.ACCOUNT.CREATE),
    asyncHandler(controller.handleCreate.bind(controller))
)

// Update account (use status: INACTIVE to deactivate)
router.patch(
    '/account/:id',
    AuthMiddleware,
    requirePermission(
        [
            PERMISSION_CODE.MASTER_DATA.ACCOUNT.UPDATE,
            PERMISSION_CODE.MASTER_DATA.CUSTOMER.UPDATE_USER,
        ],
        PERMISSION.CHECK_MODE.ANY
    ),
    asyncHandler(controller.handleUpdate.bind(controller))
)

router.delete(
    '/account/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.ACCOUNT.DELETE),
    asyncHandler(controller.handleDelete.bind(controller))
)

router.post(
    '/account/bulk-delete',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.ACCOUNT.DELETE),
    asyncHandler(controller.handleBulkDelete.bind(controller))
)

router.post(
    '/account/:id/restore',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.ACCOUNT.UPDATE),
    asyncHandler(controller.handleRestore.bind(controller))
)

router.post(
    '/account/bulk-restore',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.ACCOUNT.UPDATE),
    asyncHandler(controller.handleBulkRestore.bind(controller))
)

export default router
