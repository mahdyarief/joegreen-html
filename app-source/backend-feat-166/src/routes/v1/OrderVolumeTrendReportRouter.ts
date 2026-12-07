/**
 * OrderVolumeTrendReportRouter - Routes for order volume & trend report
 */
import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import OrderVolumeTrendReportController from '../../controllers/api/OrderVolumeTrendReportController'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'

const router = Router()
const controller = new OrderVolumeTrendReportController()

router.get(
    '/reports/order-volume-trend/summary',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.REPORTS.ORDER_VOLUME_TREND.READ),
    asyncHandler(controller.handleSummary.bind(controller))
)
router.get(
    '/reports/order-volume-trend/order-trend',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.REPORTS.ORDER_VOLUME_TREND.READ),
    asyncHandler(controller.handleOrderTrend.bind(controller))
)
router.get(
    '/reports/order-volume-trend/volume-trend',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.REPORTS.ORDER_VOLUME_TREND.READ),
    asyncHandler(controller.handleVolumeTrend.bind(controller))
)
router.get(
    '/reports/order-volume-trend/history',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.REPORTS.ORDER_VOLUME_TREND.READ),
    asyncHandler(controller.handleHistory.bind(controller))
)

export default router
