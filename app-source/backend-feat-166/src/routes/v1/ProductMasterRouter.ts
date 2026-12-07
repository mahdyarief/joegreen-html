/**
 * ProductMasterRouter - Routes for Product Master CRUD
 */
import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import ProductMasterController from '../../controllers/api/ProductMasterController'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'

const router = Router()
const controller = new ProductMasterController()

router.get(
    '/product-masters',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PRODUCT_MASTER.READ),
    asyncHandler(controller.handleReadAll.bind(controller))
)
router.get(
    '/product-masters/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PRODUCT_MASTER.READ),
    asyncHandler(controller.handleRead.bind(controller))
)
router.post(
    '/product-masters',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PRODUCT_MASTER.CREATE),
    asyncHandler(controller.handleCreate.bind(controller))
)
router.put(
    '/product-masters/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PRODUCT_MASTER.UPDATE),
    asyncHandler(controller.handleUpdate.bind(controller))
)
router.delete(
    '/product-masters/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PRODUCT_MASTER.DELETE),
    asyncHandler(controller.handleDelete.bind(controller))
)
router.post(
    '/product-masters/bulk-delete',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PRODUCT_MASTER.DELETE),
    asyncHandler(controller.handleBulkDelete.bind(controller))
)
router.post(
    '/product-masters/:id/restore',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PRODUCT_MASTER.DELETE),
    asyncHandler(controller.handleRestore.bind(controller))
)
router.post(
    '/product-masters/bulk-restore',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.PRODUCT_MASTER.DELETE),
    asyncHandler(controller.handleBulkRestore.bind(controller))
)

export default router
