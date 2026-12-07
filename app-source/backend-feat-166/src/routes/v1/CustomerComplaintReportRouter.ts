import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'
import CustomerComplaintReportController from '../../controllers/api/CustomerComplaintReportController'

const router = Router()
const controller = new CustomerComplaintReportController()

router.get(
    '/reports/customer-complaint/summary',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.REPORTS.CUSTOMER_COMPLAINT.READ),
    asyncHandler(controller.handleSummary.bind(controller))
)

router.get(
    '/reports/customer-complaint/trend',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.REPORTS.CUSTOMER_COMPLAINT.READ),
    asyncHandler(controller.handleTrend.bind(controller))
)

router.get(
    '/reports/customer-complaint/top-products',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.REPORTS.CUSTOMER_COMPLAINT.READ),
    asyncHandler(controller.handleTopProducts.bind(controller))
)

router.get(
    '/reports/customer-complaint/details',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.REPORTS.CUSTOMER_COMPLAINT.READ),
    asyncHandler(controller.handleDetails.bind(controller))
)

export default router
