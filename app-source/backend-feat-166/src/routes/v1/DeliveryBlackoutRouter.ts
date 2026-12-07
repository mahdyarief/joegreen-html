/**
 * DeliveryBlackoutRouter - Routes for delivery blackout dates
 */
import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import { deliveryBlackoutController } from '../../controllers/api/DeliveryBlackoutController'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'

const router = Router()

router.get(
    '/delivery-blackouts',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.DELIVERY_BLACKOUT.READ),
    asyncHandler(deliveryBlackoutController.handleReadAll.bind(deliveryBlackoutController))
)
router.get(
    '/delivery-blackouts/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.DELIVERY_BLACKOUT.READ),
    asyncHandler(deliveryBlackoutController.handleRead.bind(deliveryBlackoutController))
)
router.post(
    '/delivery-blackouts',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.DELIVERY_BLACKOUT.CREATE),
    asyncHandler(deliveryBlackoutController.handleCreate.bind(deliveryBlackoutController))
)
router.put(
    '/delivery-blackouts/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.DELIVERY_BLACKOUT.UPDATE),
    asyncHandler(deliveryBlackoutController.handleUpdate.bind(deliveryBlackoutController))
)
router.patch(
    '/delivery-blackouts/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.DELIVERY_BLACKOUT.UPDATE),
    asyncHandler(deliveryBlackoutController.handlePatch.bind(deliveryBlackoutController))
)
router.delete(
    '/delivery-blackouts/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.DELIVERY_BLACKOUT.DELETE),
    asyncHandler(deliveryBlackoutController.handleDelete.bind(deliveryBlackoutController))
)

export default router
