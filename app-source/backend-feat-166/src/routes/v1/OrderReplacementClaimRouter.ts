import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import ProjectContextMiddleware from '../../middlewares/ProjectContextMiddleware'
import requirePermission from '../../middlewares/RequirePermissionMiddleware'
import { PERMISSION_CODE } from '../../constants/permissions'
import { PERMISSION } from '../../constants/AppConstants'
import { orderReplacementClaimController } from '../../controllers/api/OrderReplacementClaimController'

const router = Router()

// Create replacement claim
router.post(
    '/replacement-claims',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.ORDER.REPLACEMENT_CLAIM.CREATE),
    ProjectContextMiddleware,
    asyncHandler(orderReplacementClaimController.handleCreate.bind(orderReplacementClaimController))
)

// List replacement claims
router.get(
    '/replacement-claims',
    AuthMiddleware,
    requirePermission(
        [
            PERMISSION_CODE.ORDER.REPLACEMENT_CLAIM.READ_ANY,
            PERMISSION_CODE.ORDER.REPLACEMENT_CLAIM.READ_ACTIVE_PROJECT,
        ],
        PERMISSION.CHECK_MODE.ANY
    ),
    ProjectContextMiddleware,
    asyncHandler(orderReplacementClaimController.handleReadAll.bind(orderReplacementClaimController))
)

// Get replacement claim detail
router.get(
    '/replacement-claims/:replacementClaimId',
    AuthMiddleware,
    requirePermission(
        [
            PERMISSION_CODE.ORDER.REPLACEMENT_CLAIM.READ_ANY,
            PERMISSION_CODE.ORDER.REPLACEMENT_CLAIM.READ_ACTIVE_PROJECT,
        ],
        PERMISSION.CHECK_MODE.ANY
    ),
    ProjectContextMiddleware,
    asyncHandler(orderReplacementClaimController.handleReadOne.bind(orderReplacementClaimController))
)

// Approve/reject replacement claim
router.post(
    '/replacement-claims/:replacementClaimId/approval',
    AuthMiddleware,
    requirePermission(PERMISSION_CODE.ORDER.REPLACEMENT_CLAIM.APPROVE),
    asyncHandler(orderReplacementClaimController.handleApproval.bind(orderReplacementClaimController))
)

export default router
