/**
 * TruckRouter - Routes for truck management
 */
import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import { truckController } from '../../controllers/api/TruckController'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'
import { PERMISSION } from '../../constants/AppConstants'

const router = Router()

router.get(
    '/trucks',
    AuthMiddleware,
    requirePermission(
        [
            PERMISSION_CODE.MASTER_DATA.TRUCK.READ,
            // PERMISSION_CODE.MASTER_DATA.TRUCK.UPDATE,
        ],
        PERMISSION.CHECK_MODE.ANY
    ),
    asyncHandler(truckController.handleReadAll.bind(truckController))
)
router.get(
    '/trucks/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.TRUCK.READ),
    asyncHandler(truckController.handleRead.bind(truckController))
)
router.post(
    '/trucks',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.TRUCK.CREATE),
    asyncHandler(truckController.handleCreate.bind(truckController))
)
router.put(
    '/trucks/:id',
    AuthMiddleware,
    requirePermission(
        [
            // PERMISSION_CODE.MASTER_DATA.TRUCK.READ,
            PERMISSION_CODE.MASTER_DATA.TRUCK.UPDATE,
        ],
        PERMISSION.CHECK_MODE.ALL
    ),
    asyncHandler(truckController.handleUpdate.bind(truckController))
)
router.delete(
    '/trucks/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.TRUCK.DELETE),
    asyncHandler(truckController.handleDelete.bind(truckController))
)
router.post(
    '/trucks/bulk-delete',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.TRUCK.DELETE),
    asyncHandler(truckController.handleBulkDelete.bind(truckController))
)
router.post(
    '/trucks/:id/restore',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.TRUCK.DELETE),
    asyncHandler(truckController.handleRestore.bind(truckController))
)
router.post(
    '/trucks/bulk-restore',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.MASTER_DATA.TRUCK.DELETE),
    asyncHandler(truckController.handleBulkRestore.bind(truckController))
)

export default router
