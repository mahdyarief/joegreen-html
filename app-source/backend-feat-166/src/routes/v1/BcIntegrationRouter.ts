import { Router } from 'express'
import asyncHandler from 'express-async-handler'

import { PERMISSION_CODE } from '../../constants/permissions'
import { bcIntegrationController } from '../../controllers/api/BcIntegrationController'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'

const router = Router()

router.get(
    '/bc/integration-logs',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleListBcIntegrationLogs.bind(bcIntegrationController))
)

router.get(
    '/bc/integration-logs/summary',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleGetBcIntegrationLogSummary.bind(bcIntegrationController))
)

router.get(
    '/bc/integration-logs/:runId',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleGetBcIntegrationLogDetail.bind(bcIntegrationController))
)

router.post(
    '/bc/integration-logs/:runId/retry',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleRetryBcIntegrationLog.bind(bcIntegrationController))
)

router.get(
    '/bc/customers/search',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleSearchBcCustomers.bind(bcIntegrationController))
)

router.post(
    '/bc/customers/import',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleEnqueueBcCustomerImport.bind(bcIntegrationController))
)

router.get(
    '/bc/customers/import/:jobId/status',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleGetBcCustomerImportStatus.bind(bcIntegrationController))
)

router.get(
    '/bc/master-sync/customers/status',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleGetCustomerPullSyncStatus.bind(bcIntegrationController))
)

router.post(
    '/bc/master-sync/customers',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleEnqueueCustomerPullSync.bind(bcIntegrationController))
)

router.get(
    '/bc/master-sync/items/status',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleGetItemPullSyncStatus.bind(bcIntegrationController))
)

router.post(
    '/bc/master-sync/items',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleEnqueueItemPullSync.bind(bcIntegrationController))
)

router.get(
    '/bc/items/search',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleSearchItems.bind(bcIntegrationController))
)

router.post(
    '/bc/items/import',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleEnqueueItemImport.bind(bcIntegrationController))
)

router.get(
    '/bc/items/import/:jobId/status',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleGetItemImportStatus.bind(bcIntegrationController))
)

router.get(
    '/bc/projects/search',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleSearchBcProjects.bind(bcIntegrationController))
)

router.post(
    '/bc/projects/import',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleEnqueueBcProjectImport.bind(bcIntegrationController))
)

router.get(
    '/bc/projects/import/:jobId/status',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleGetBcProjectImportStatus.bind(bcIntegrationController))
)

router.get(
    '/bc/bso-sync/blanket-sales-orders/status',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleGetBsoPullSyncStatus.bind(bcIntegrationController))
)

router.post(
    '/bc/bso-sync/blanket-sales-orders',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleEnqueueBsoPullSync.bind(bcIntegrationController))
)

router.get(
    '/bc/prod-order-sync/production-orders/status',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleGetProdOrderPullSyncStatus.bind(bcIntegrationController))
)

router.post(
    '/bc/prod-order-sync/production-orders',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(bcIntegrationController.handleEnqueueProdOrderPullSync.bind(bcIntegrationController))
)

export default router
