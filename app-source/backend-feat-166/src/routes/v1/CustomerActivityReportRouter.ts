/**
 * CustomerActivityReportRouter - Routes for customer activity report
 */
import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import CustomerActivityReportController from '../../controllers/api/CustomerActivityReportController'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'

const router = Router()
const controller = new CustomerActivityReportController()

router.get(
    '/reports/customer-activity/summary',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.REPORTS.CUSTOMER_ACTIVITY.READ),
    asyncHandler(controller.handleSummary.bind(controller))
)
router.get(
    '/reports/customer-activity/top-customers',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.REPORTS.CUSTOMER_ACTIVITY.READ),
    asyncHandler(controller.handleTopCustomers.bind(controller))
)
router.get(
    '/reports/customer-activity/trend',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.REPORTS.CUSTOMER_ACTIVITY.READ),
    asyncHandler(controller.handleTrend.bind(controller))
)
router.get(
    '/reports/customer-activity/list',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.REPORTS.CUSTOMER_ACTIVITY.READ),
    asyncHandler(controller.handleList.bind(controller))
)

export default router
