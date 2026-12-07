import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import StockReportController from '../../controllers/api/StockReportController'
import { PERMISSION_CODE } from '../../constants/permissions'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'

const router = Router()
const controller = new StockReportController()

// Both reads share one capability; use cases also verify trusted role permissions independently.
router.get(
    '/stock-reports/summary',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.STOCK_REPORT.READ),
    asyncHandler(controller.handleSummary.bind(controller))
)
router.get(
    '/stock-reports/batches',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.STOCK_REPORT.READ),
    asyncHandler(controller.handleBatches.bind(controller))
)

export default router
