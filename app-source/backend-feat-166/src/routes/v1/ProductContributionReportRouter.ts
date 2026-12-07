/**
 * ProductContributionReportRouter - Routes for product contribution report
 */
import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import ProductContributionReportController from '../../controllers/api/ProductContributionReportController'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'

const router = Router()
const controller = new ProductContributionReportController()

router.get(
    '/reports/product-contribution/summary',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.REPORTS.PRODUCT_CONTRIBUTION.READ),
    asyncHandler(controller.handleSummary.bind(controller))
)
router.get(
    '/reports/product-contribution/top-products',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.REPORTS.PRODUCT_CONTRIBUTION.READ),
    asyncHandler(controller.handleTopProducts.bind(controller))
)
router.get(
    '/reports/product-contribution/list',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.REPORTS.PRODUCT_CONTRIBUTION.READ),
    asyncHandler(controller.handleList.bind(controller))
)

export default router
