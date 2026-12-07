/**
 * QrBundleRouter - Routes for QR bundle endpoints
 */
import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import { qrBundleController } from '../../controllers/api/QrBundleController'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'

const router = Router()

// GET /qr-bundles - List QR bundles
router.get(
    '/qr-bundles',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.QR_BUNDLE.READ),
    asyncHandler(qrBundleController.listBundles)
)

export default router
