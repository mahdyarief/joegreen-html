/**
 * ItemRouter - Routes for Item endpoints
 */
import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import ItemController from '../../controllers/api/ItemController'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'

const router = Router()
const controller = new ItemController()

router.get(
    '/items',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.ITEM.READ),
    asyncHandler(controller.handleReadAll.bind(controller))
)
router.get(
    '/items/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.ITEM.READ),
    asyncHandler(controller.handleRead.bind(controller))
)

export default router
