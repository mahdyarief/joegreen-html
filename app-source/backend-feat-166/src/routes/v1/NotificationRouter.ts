import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import ProjectContextMiddleware from '../../middlewares/ProjectContextMiddleware'
import NotificationController from '../../controllers/api/NotificationController'

const router = Router()
const controller = new NotificationController()

// List notifications (me)
router.get(
    '/notifications/me',
    AuthMiddleware,
    ProjectContextMiddleware,
    asyncHandler(controller.handleReadAll.bind(controller))
)

// Unread count
router.get(
    '/notifications/unread/count',
    AuthMiddleware,
    ProjectContextMiddleware,
    asyncHandler(controller.handleUnreadCount.bind(controller))
)

// Mark read (single or all)
router.patch(
    '/notifications/read',
    AuthMiddleware,
    ProjectContextMiddleware,
    asyncHandler(controller.handleMarkRead.bind(controller))
)

export default router
