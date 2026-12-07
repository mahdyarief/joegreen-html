/**
 * SystemSettingRouter - Routes for system settings
 */
import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import { systemSettingController } from '../../controllers/api/SystemSettingController'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'

const router = Router()

router.get(
    '/system-settings',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.READ),
    asyncHandler(systemSettingController.handleReadAll.bind(systemSettingController))
)
router.get('/system-settings/order-lead-times', AuthMiddleware, asyncHandler(systemSettingController.handleGetOrderLeadTimes.bind(systemSettingController)))
router.get(
    '/system-settings/init',
    AuthMiddleware,
    // requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(systemSettingController.handleInit.bind(systemSettingController))
)
router.get(
    '/system-settings/key/:key',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.READ),
    asyncHandler(systemSettingController.handleReadByKey.bind(systemSettingController))
)
router.get(
    '/system-settings/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.READ),
    asyncHandler(systemSettingController.handleRead.bind(systemSettingController))
)
router.post(
    '/system-settings',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(systemSettingController.handleCreate.bind(systemSettingController))
)
router.put(
    '/system-settings/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(systemSettingController.handleUpdate.bind(systemSettingController))
)
router.delete(
    '/system-settings/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE),
    asyncHandler(systemSettingController.handleDelete.bind(systemSettingController))
)

export default router
