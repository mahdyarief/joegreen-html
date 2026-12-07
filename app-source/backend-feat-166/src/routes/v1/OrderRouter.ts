import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import ProjectContextMiddleware from '../../middlewares/ProjectContextMiddleware'
import OrderController from '../../controllers/api/OrderController'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'
import { PERMISSION } from '../../constants/AppConstants'

const router = Router()
const controller = new OrderController()

// List orders
router.get(
    '/orders',
    AuthMiddleware,
    requirePermission(
        [
            PERMISSION_CODE.ORDER.ORDER.READ_ANY,
            PERMISSION_CODE.ORDER.ORDER.READ_ACTIVE_PROJECT,
        ],
        PERMISSION.CHECK_MODE.ANY
    ),
    ProjectContextMiddleware,
    asyncHandler(controller.handleReadAll.bind(controller))
)

// Available products for ordering
router.get(
    '/orders/available-products',
    AuthMiddleware,
    requirePermission(
        [
            PERMISSION_CODE.ORDER.ORDER.CREATE,
            PERMISSION_CODE.ORDER.ORDER.CREATE_ANY,
            PERMISSION_CODE.ORDER.ORDER.UPDATE_ANY,
            PERMISSION_CODE.ORDER.ORDER.UPDATE_OWN,
            PERMISSION_CODE.ORDER.ORDER.UPDATE_PROJECT,
        ],
        PERMISSION.CHECK_MODE.ANY
    ),
    ProjectContextMiddleware,
    asyncHandler(controller.handleListAvailableProducts.bind(controller))
)

// Order configuration (timezone, lead time, blackout dates)
router.get(
    '/orders/config',
    AuthMiddleware,
    // requirePermission(PERMISSION_CODE.COMMON.SYSTEM.ORDER_CONFIG_READ),
    asyncHandler(controller.handleGetConfig.bind(controller))
)

// List status logs for an order
router.get(
    '/orders/:orderId/status-logs',
    AuthMiddleware,
    requirePermission(
        [
            PERMISSION_CODE.ORDER.ORDER.READ_ANY,
            PERMISSION_CODE.ORDER.ORDER.READ_ACTIVE_PROJECT,
        ],
        PERMISSION.CHECK_MODE.ANY
    ),
    ProjectContextMiddleware,
    asyncHandler(controller.handleReadStatusLogs.bind(controller))
)

// List replacement claims for an order
router.get(
    '/orders/:orderId/replacement-claims',
    AuthMiddleware,
    requirePermission(
        [
            PERMISSION_CODE.ORDER.REPLACEMENT_CLAIM.READ_ANY,
            PERMISSION_CODE.ORDER.REPLACEMENT_CLAIM.READ_ACTIVE_PROJECT,
        ],
        PERMISSION.CHECK_MODE.ANY
    ),
    ProjectContextMiddleware,
    asyncHandler(controller.handleReadReplacementClaimsByOrder.bind(controller))
)

// Get single order by ID
router.get(
    '/orders/:id',
    AuthMiddleware,
    requirePermission(
        [
            PERMISSION_CODE.ORDER.ORDER.READ_ANY,
            PERMISSION_CODE.ORDER.ORDER.READ_ACTIVE_PROJECT,
        ],
        PERMISSION.CHECK_MODE.ANY
    ),
    ProjectContextMiddleware,
    asyncHandler(controller.handleRead.bind(controller))
)

// Temporary order print endpoint for FE wiring.
router.get(
    '/orders/:id/print/pdf',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.ORDER.ORDER.PRINT_DETAIL),
    ProjectContextMiddleware,
    asyncHandler(controller.handlePrintPdf.bind(controller))
)

// Create order
router.post(
    '/orders',
    AuthMiddleware,
    requirePermission(
        [
            PERMISSION_CODE.ORDER.ORDER.CREATE,
            PERMISSION_CODE.ORDER.ORDER.CREATE_ANY,
        ],
        PERMISSION.CHECK_MODE.ANY
    ),
    ProjectContextMiddleware,
    asyncHandler(controller.handleCreate.bind(controller))
)

// Update order
router.put(
    '/orders/:id',
    AuthMiddleware,
    requirePermission(
        [
            PERMISSION_CODE.ORDER.ORDER.UPDATE_ANY,
            PERMISSION_CODE.ORDER.ORDER.UPDATE_OWN,
            PERMISSION_CODE.ORDER.ORDER.UPDATE_PROJECT,
        ],
        PERMISSION.CHECK_MODE.ANY
    ),
    ProjectContextMiddleware,
    asyncHandler(controller.handleUpdate.bind(controller))
)

router.post(
    '/orders/:id/allow-customer-edit',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.ORDER.ORDER.ALLOW_CUSTOMER_EDIT),
    asyncHandler(controller.handleAllowCustomerEdit.bind(controller))
)

router.post(
    '/orders/:id/cancel',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.ORDER.ORDER.CANCEL),
    asyncHandler(controller.handleCancel.bind(controller))
)

// Update order shipping address
router.patch(
    '/orders/:id/shipping-address',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.ORDER.ORDER.UPDATE_SHIPPING),
    ProjectContextMiddleware,
    asyncHandler(controller.handleUpdateShippingAddress.bind(controller))
)

// Customer approval (approve/reject)
router.post(
    '/orders/:orderId/customer-approval',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.ORDER.ORDER.APPROVE_CUSTOMER),
    ProjectContextMiddleware,
    asyncHandler(controller.handleCustomerApproval.bind(controller))
)

// Unified approval (customer approver or admin)
router.post(
    '/orders/:orderId/approval',
    AuthMiddleware,
    requirePermission(
        [
            PERMISSION_CODE.ORDER.ORDER.APPROVE_CUSTOMER,
            PERMISSION_CODE.ORDER.ORDER.APPROVE_ADMIN,
        ],
        PERMISSION.CHECK_MODE.ANY
    ),
    ProjectContextMiddleware,
    asyncHandler(controller.handleApproval.bind(controller))
)

// Admin approval (approve/reject)
router.post(
    '/orders/:orderId/admin-approval',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.ORDER.ORDER.APPROVE_ADMIN),
    asyncHandler(controller.handleAdminApproval.bind(controller))
)

// Lightweight Business Central SO staging status for confirm polling.
router.get(
    '/orders/:orderId/bc-so-staging/status',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.ORDER.ORDER.APPROVE_ADMIN),
    asyncHandler(controller.handleGetBcSoStagingStatus.bind(controller))
)

// Retry Business Central SO staging push for one order.
router.post(
    '/orders/:orderId/bc-so-staging/retry',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.ORDER.ORDER.APPROVE_ADMIN),
    asyncHandler(controller.handleRetryBcSoStaging.bind(controller))
)

// Mark on delivery
router.post(
    '/orders/:orderId/mark-on-delivery',
    AuthMiddleware,
    // requirePermission(PERMISSION_CODE.ORDER.ORDER.MARK_ON_DELIVERY),
    ProjectContextMiddleware,
    asyncHandler(controller.handleMarkOnDelivery.bind(controller))
)

// Mark delivered
router.post(
    '/orders/:orderId/mark-delivered',
    AuthMiddleware,
    // requirePermission(PERMISSION_CODE.ORDER.ORDER.MARK_DELIVERED),
    ProjectContextMiddleware,
    asyncHandler(controller.handleMarkDelivered.bind(controller))
)

export default router
