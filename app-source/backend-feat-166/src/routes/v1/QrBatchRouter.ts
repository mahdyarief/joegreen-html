/**
 * QrBatchRouter - Routes for QR Batch endpoints
 */
import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import QrBatchController from '../../controllers/api/QrBatchController'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'

const router = Router()
const controller = new QrBatchController()

router.get(
    '/qr-batches',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.QR_BATCH.READ),
    asyncHandler(controller.handleReadAll.bind(controller))
)
router.get(
    '/qr-batches/:id',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.QR_BATCH.READ),
    asyncHandler(controller.handleRead.bind(controller))
)
router.get(
    '/qr-batches/:id/export-status',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.QR_BATCH.READ),
    asyncHandler(controller.handleGetExportStatus.bind(controller))
)
router.get(
    '/qr-batches/:id/download/pdf',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.QR_BATCH.DOWNLOAD),
    asyncHandler(controller.handleDownloadPdf.bind(controller))
)
router.get(
    '/qr-batches/:id/download/pdf-url',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.QR_BATCH.DOWNLOAD),
    asyncHandler(controller.handleGetPdfUrl.bind(controller))
)
router.get(
    '/qr-batches/:id/print/pdf',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.QR_BATCH.PRINT),
    asyncHandler(controller.handleStreamPdf.bind(controller))
)
router.post(
    '/qr-batches/:id/requeue-export',
    AuthMiddleware,
    asyncHandler(controller.handleRequeueExport.bind(controller))
)
router.post(
    '/qr-batches',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.INVENTORY.QR_BATCH.CREATE),
    asyncHandler(controller.handleCreate.bind(controller))
)

export default router
