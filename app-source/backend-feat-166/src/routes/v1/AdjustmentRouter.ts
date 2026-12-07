import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import AdjustmentController from '../../controllers/api/AdjustmentController'
import { PERMISSION_CODE } from '../../constants/permissions'

const router = Router()
const controller = new AdjustmentController()

router.get(
    '/adjustments',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.REPACKING.READ),
    asyncHandler(controller.handleReadAll.bind(controller))
)

router.get(
    '/adjustments/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.REPACKING.READ),
    asyncHandler(controller.handleRead.bind(controller))
)

router.post(
    '/adjustments',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.REPACKING.CREATE),
    asyncHandler(controller.handleCreate.bind(controller))
)

export default router
