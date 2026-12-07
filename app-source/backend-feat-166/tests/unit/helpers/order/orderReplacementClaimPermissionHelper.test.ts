/**
 * OrderReplacementClaimPermissionHelper Unit Tests
 */
import { describe, expect, it } from 'vitest'
import { ORDER_REPLACEMENT_CLAIM } from '../../../../src/constants/AppConstants'
import { PERMISSION_CODE } from '../../../../src/constants/permissions'
import { getOrderReplacementClaimPermissions } from '../../../../src/usecases/orderReplacementClaim/helpers/OrderReplacementClaimPermissionHelper'

describe('OrderReplacementClaimPermissionHelper', () => {
    const approvePermissionCodes = [
        PERMISSION_CODE.ORDER.REPLACEMENT_CLAIM.APPROVE,
    ]

    describe('getOrderReplacementClaimPermissions', () => {
        it.each([
            {
                status: ORDER_REPLACEMENT_CLAIM.STATUS.SUBMITTED,
                permissionCodes: approvePermissionCodes,
                expected: {
                    canMarkUnderReview: true,
                    canApprove: true,
                    canReject: true,
                },
            },
            {
                status: ORDER_REPLACEMENT_CLAIM.STATUS.UNDER_REVIEW,
                permissionCodes: approvePermissionCodes,
                expected: {
                    canMarkUnderReview: false,
                    canApprove: true,
                    canReject: true,
                },
            },
            {
                status: ORDER_REPLACEMENT_CLAIM.STATUS.APPROVED,
                permissionCodes: approvePermissionCodes,
                expected: {
                    canMarkUnderReview: false,
                    canApprove: false,
                    canReject: false,
                },
            },
            {
                status: ORDER_REPLACEMENT_CLAIM.STATUS.REJECTED,
                permissionCodes: approvePermissionCodes,
                expected: {
                    canMarkUnderReview: false,
                    canApprove: false,
                    canReject: false,
                },
            },
            {
                status: ORDER_REPLACEMENT_CLAIM.STATUS.CANCELLED,
                permissionCodes: approvePermissionCodes,
                expected: {
                    canMarkUnderReview: false,
                    canApprove: false,
                    canReject: false,
                },
            },
            {
                status: ORDER_REPLACEMENT_CLAIM.STATUS.SUBMITTED,
                permissionCodes: [],
                expected: {
                    canMarkUnderReview: false,
                    canApprove: false,
                    canReject: false,
                },
            },
        ])(
            'should return $expected for $status with permissionCodes=$permissionCodes',
            ({ status, permissionCodes, expected }) => {
                expect(
                    getOrderReplacementClaimPermissions(
                        { status },
                        { permissionCodes }
                    )
                ).toEqual(expected)
            }
        )
    })
})
