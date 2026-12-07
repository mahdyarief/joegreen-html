import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import CustomerController from '../../controllers/api/CustomerController'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'

const router = Router()
const controller = new CustomerController()

/**
 * Customer Routes
 * All routes require authentication
 */

// List customers
router.get(
    '/customer',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.CUSTOMER.READ),
    asyncHandler(controller.handleReadAll.bind(controller))
)

// Get single customer
router.get(
    '/customer/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.CUSTOMER.READ),
    asyncHandler(controller.handleRead.bind(controller))
)

// Create customer
router.post(
    '/customer',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.CUSTOMER.CREATE),
    asyncHandler(controller.handleCreate.bind(controller))
)

// Update customer (use status: INACTIVE to deactivate)
router.patch(
    '/customer/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.CUSTOMER.UPDATE),
    asyncHandler(controller.handleUpdate.bind(controller))
)

router.delete(
    '/customer/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.CUSTOMER.DELETE),
    asyncHandler(controller.handleDelete.bind(controller))
)

router.post(
    '/customer/bulk-delete',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.CUSTOMER.DELETE),
    asyncHandler(controller.handleBulkDelete.bind(controller))
)

router.post(
    '/customer/:id/restore',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.CUSTOMER.UPDATE),
    asyncHandler(controller.handleRestore.bind(controller))
)

router.post(
    '/customer/bulk-restore',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.CUSTOMER.UPDATE),
    asyncHandler(controller.handleBulkRestore.bind(controller))
)

export default router
