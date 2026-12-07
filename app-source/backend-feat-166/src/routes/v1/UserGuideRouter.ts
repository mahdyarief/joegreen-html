import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'
import { userGuideController } from '../../controllers/api/UserGuideController'

/** Protects User Guide CRUD routes with their corresponding settings permissions. */
const router = Router()

router.get(
    '/user-guides',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.USER_GUIDE.READ),
    asyncHandler(userGuideController.handleReadAll.bind(userGuideController))
)

router.get(
    '/user-guides/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.USER_GUIDE.READ),
    asyncHandler(userGuideController.handleRead.bind(userGuideController))
)

router.post(
    '/user-guides',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.USER_GUIDE.CREATE),
    asyncHandler(userGuideController.handleCreate.bind(userGuideController))
)

router.patch(
    '/user-guides/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.USER_GUIDE.UPDATE),
    asyncHandler(userGuideController.handlePatch.bind(userGuideController))
)

router.delete(
    '/user-guides/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.USER_GUIDE.DELETE),
    asyncHandler(userGuideController.handleDelete.bind(userGuideController))
)

export default router
