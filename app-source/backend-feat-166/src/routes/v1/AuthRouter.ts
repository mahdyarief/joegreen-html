import { Router } from 'express'
import asyncHandler from 'express-async-handler'

import { CACHE_ENTITY, CACHE_TAG, CACHE_TTL, tagDetail } from '../../helpers/cache/CacheKeyRegistry'

import AuthMiddleware from '../../middlewares/AuthMiddleware'
import { cacheResponse } from '../../middlewares/CacheResponseMiddleware'
import { forgotPasswordRateLimiter, loginRateLimiter, mobileLoginRateLimiter } from '../../middlewares/RateLimitMiddleware'

import AuthController from '../../controllers/api/AuthController'

const router = Router()
const controller = new AuthController()

// Public routes
router.post('/auth/login', loginRateLimiter, asyncHandler(controller.handleLogin.bind(controller)))
router.post('/auth/mobile/login', mobileLoginRateLimiter, asyncHandler(controller.handleMobileLogin.bind(controller)))
router.post('/auth/forgot-password', forgotPasswordRateLimiter, asyncHandler(controller.handleForgotPassword.bind(controller)))
router.get('/auth/reset-password/verify', asyncHandler(controller.handleVerifyResetPassword.bind(controller)))
router.post('/auth/reset-password', asyncHandler(controller.handleResetPassword.bind(controller)))

// Protected routes
router.post('/auth/logout', AuthMiddleware, asyncHandler(controller.handleLogout.bind(controller)))
router.post('/auth/set-context', AuthMiddleware, asyncHandler(controller.handleSetContext.bind(controller)))
router.get('/profile', AuthMiddleware, asyncHandler(controller.handleGetProfile.bind(controller)))
router.get(
    '/auth/permissions/me',
    AuthMiddleware,
    cacheResponse(CACHE_ENTITY.permission, {
        ttl: CACHE_TTL.MEDIUM,
        perUser: true,
        tags: (_req, res) => [
            CACHE_TAG.rbac.allRbac,
            tagDetail(CACHE_ENTITY.role, res.locals.userActive?.RoleId),
            tagDetail(CACHE_ENTITY.auth, res.locals.userActive?.id),
        ],
    }),
    asyncHandler(controller.handleGetMyPermissions.bind(controller))
)

export default router
