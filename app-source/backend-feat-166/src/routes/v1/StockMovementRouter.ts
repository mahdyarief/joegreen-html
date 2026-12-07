/**
 * StockMovementRouter - Routes for stock movement endpoints
 */
import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import StockMovementController from '../../controllers/api/StockMovementController'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'

const router = Router()
const controller = new StockMovementController()

router.post(
    '/stock-movements/movement-codes/backfill',
    AuthMiddleware,
    // The UseCase enforces the Admin role explicitly, independently of RBAC bypass.
    asyncHandler(controller.handleBackfillCodes.bind(controller))
)
router.get(
    '/stock-movements/:stockMovementId/undo-preview',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.UNDO),
    asyncHandler(controller.handleUndoPreview.bind(controller))
)
router.post(
    '/stock-movements/:stockMovementId/undo',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.UNDO),
    asyncHandler(controller.handleUndo.bind(controller))
)

router.get(
    '/stock-movements',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.READ),
    asyncHandler(controller.handleReadAll.bind(controller))
)
router.post(
    '/stock-movements/stock-in',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_IN),
    asyncHandler(controller.handleStockIn.bind(controller))
)
router.post(
    '/stock-movements/:stockMovementId/bc-production-entry/retry',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_IN),
    asyncHandler(controller.handleRetryBcProductionEntry.bind(controller))
)
router.post(
    '/stock-movements/stock-out',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_OUT),
    asyncHandler(controller.handleStockOut.bind(controller))
)
router.post(
    '/stock-movements/stock-out-manual',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_OUT),
    asyncHandler(controller.handleStockOutManual.bind(controller))
)

export default router
