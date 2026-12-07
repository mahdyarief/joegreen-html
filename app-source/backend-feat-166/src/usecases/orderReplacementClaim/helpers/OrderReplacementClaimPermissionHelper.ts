import {
    ORDER_REPLACEMENT_CLAIM,
    OrderReplacementClaimStatusType,
} from '../../../constants/AppConstants'
import { PERMISSION_CODE } from '../../../constants/permissions'

export interface OrderReplacementClaimPermissions {
    canMarkUnderReview: boolean
    canApprove: boolean
    canReject: boolean
}

interface OrderReplacementClaimPermissionTarget {
    status: OrderReplacementClaimStatusType
}

interface OrderReplacementClaimPermissionContext {
    permissionCodes: string[]
}

/**
 * Build replacement-claim review permissions for FE action buttons.
 *
 * Rules:
 * - SUBMITTED + approve permission: under review, approve, and reject are allowed.
 * - UNDER_REVIEW + approve permission: approve and reject are allowed.
 * - Final statuses or missing approve permission: all actions are disabled.
 *
 * @param claim - Replacement claim status target.
 * @param context - Current user's permission code list.
 * @returns Boolean action hints for current user and claim state.
 */
export const getOrderReplacementClaimPermissions = (
    claim: OrderReplacementClaimPermissionTarget,
    context: OrderReplacementClaimPermissionContext
): OrderReplacementClaimPermissions => {
    const permissionSet = new Set(context.permissionCodes.filter(Boolean))
    const canReview = permissionSet.has(PERMISSION_CODE.ORDER.REPLACEMENT_CLAIM.APPROVE)

    const isSubmitted = claim.status === ORDER_REPLACEMENT_CLAIM.STATUS.SUBMITTED
    const isUnderReview = claim.status === ORDER_REPLACEMENT_CLAIM.STATUS.UNDER_REVIEW

    return {
        canMarkUnderReview: canReview && isSubmitted,
        canApprove: canReview && (isSubmitted || isUnderReview),
        canReject: canReview && (isSubmitted || isUnderReview),
    }
}
