/**
 * QrRouter - Routes for QR scan endpoints
 */
import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import { qrController } from '../../controllers/api/QrController'

const router = Router()

// GET /qr/bundle/:code - Scan QR bundle
router.get('/qr/bundle/:code', AuthMiddleware, asyncHandler(qrController.scanBundle))

// GET /qr/order?code=... - Scan order (preferred for slash-containing order codes)
router.get('/qr/order', AuthMiddleware, asyncHandler(qrController.scanOrder))

// GET /qr/order/:code - Scan order
router.get('/qr/order/:code', AuthMiddleware, asyncHandler(qrController.scanOrder))

// GET /qr-image/:type.svg?code=... - Generate QR SVG (public, preferred for slash-containing codes)
router.get('/qr-image/:type.svg', asyncHandler(qrController.generateSvgFromQuery))

// GET /qr-image/:type/:code.svg - Generate QR SVG (public)
router.get('/qr-image/:type/:code.svg', asyncHandler(qrController.generateSvg))

export default router
