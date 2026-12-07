import { Router, type RequestHandler } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import JobSchedulerController from '../../controllers/api/JobSchedulerController'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'
import { QUEUE_NAMES } from '../../config/BullMQConfig'

const router = Router()
const controller = new JobSchedulerController()

const resourceManagePermission = requirePermission(PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE)

/** Protect Resource scheduler mutations with the same permission as manual sync. */
const requireResourceSchedulerPermission: RequestHandler = (req, res, next) => {
    const queueName = req.method === 'POST' ? req.body?.queueName : req.query.queueName
    if (queueName === QUEUE_NAMES.BC_RESOURCE_PULL_SYNC) {
        return resourceManagePermission(req, res, next)
    }
    next()
}

/**
 * JobScheduler Routes — Admin only
 * Manage BullMQ cron/repeatable job schedulers via REST API
 */

// List all schedulers
router.get(
    '/job-schedulers',
    AuthMiddleware,
    asyncHandler(controller.handleReadAll.bind(controller))
)

// Get single scheduler
router.get(
    '/job-schedulers/:schedulerId',
    AuthMiddleware,
    asyncHandler(controller.handleRead.bind(controller))
)

// Create or update scheduler
router.post(
    '/job-schedulers',
    AuthMiddleware,
    requireResourceSchedulerPermission,
    asyncHandler(controller.handleUpsert.bind(controller))
)

// Delete scheduler
router.delete(
    '/job-schedulers/:schedulerId',
    AuthMiddleware,
    requireResourceSchedulerPermission,
    asyncHandler(controller.handleDelete.bind(controller))
)

export default router
