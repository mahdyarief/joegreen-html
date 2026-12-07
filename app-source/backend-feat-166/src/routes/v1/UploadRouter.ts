import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import UploadController from '../../controllers/api/UploadController'
import AuthMiddleware from '../../middlewares/AuthMiddleware'

const router = Router()
const controller = new UploadController()

/**
 * Upload Routes
 * All routes require authentication
 */

// List uploads
router.get(
    '/upload',
    AuthMiddleware,
    asyncHandler(controller.handleList.bind(controller))
)

// Generate presigned URL for upload
router.post(
    '/upload/presigned-url',
    AuthMiddleware,
    asyncHandler(controller.handleGeneratePresignedUrl.bind(controller))
)

// Generate presigned URLs in batch
router.post(
    '/upload/presigned-urls',
    AuthMiddleware,
    asyncHandler(controller.handleGeneratePresignedUrls.bind(controller))
)

// Get signed URL for reading file
router.get(
    '/upload/:id/signed-url',
    asyncHandler(controller.handleGetSignedReadUrl.bind(controller))
)

export default router
