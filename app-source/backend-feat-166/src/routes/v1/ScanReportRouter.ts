import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import ScanReportController from '../../controllers/api/ScanReportController'
import { PERMISSION } from '../../constants/AppConstants'
import { PERMISSION_CODE } from '../../constants/permissions'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'

const router = Router()
const controller = new ScanReportController()

// The route grants feature entry; the use case independently restricts the effective actor scope.
router.get(
    '/scan-reports/history',
    AuthMiddleware,
    requirePermission([
        PERMISSION_CODE.INVENTORY.SCAN_REPORT.READ_ALL,
        PERMISSION_CODE.INVENTORY.SCAN_REPORT.READ_OWN,
    ], PERMISSION.CHECK_MODE.ANY),
    asyncHandler(controller.handleHistory.bind(controller))
)

export default router
