import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import EmailTestController from '../../controllers/api/EmailTestController'

const router = Router()
const controller = new EmailTestController()

/**
 * Email Test Routes
 * Non-production only, requires authentication.
 */
router.post(
    '/email/test',
    AuthMiddleware,
    asyncHandler(controller.handleSendTest.bind(controller))
)

router.get(
    '/email/test/order-preview',
    AuthMiddleware,
    asyncHandler(controller.handlePreviewOrderTemplate.bind(controller))
)

export default router
