/**
 * OrderPermissionHelper Unit Tests
 * Focused on permission flags for edit/review
 */
import { describe, it, expect } from 'vitest'
import {
    getOrderPermissions,
    isOrderEditable,
} from '../../../../src/usecases/order/helpers/OrderPermissionHelper'
import { ORDER } from '../../../../src/constants/AppConstants'
import { PERMISSION_CODE } from '../../../../src/constants/permissions'

describe('OrderPermissionHelper', () => {
    describe('isOrderEditable', () => {
        it('should return true for editable statuses and false otherwise', () => {
            expect(isOrderEditable(ORDER.STATUS.ORDER_CREATED)).toBe(true)
            expect(isOrderEditable(ORDER.STATUS.ORDER_REJECTED_BY_ADMIN)).toBe(true)
            expect(isOrderEditable(ORDER.STATUS.ORDER_SENT)).toBe(false)
        })
    })

    describe('getOrderPermissions', () => {
        it('should allow customer creator to edit own order when status is editable', () => {
            const order = {
                status: ORDER.STATUS.ORDER_CREATED,
                CreatedByAccountId: 'user-1',
                isCustomerEditAllowed: false,
            }

            const perms = getOrderPermissions(order, {
                userId: 'user-1',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.UPDATE_OWN],
                isInternal: false,
            })

            expect(perms.canEdit).toBe(true)
            expect(perms.canAllowCustomerEdit).toBe(false)
            expect(perms.canCancel).toBe(false)
            expect(perms.canReview).toBe(false)
            expect(perms.canMarkOnDelivery).toBe(false)
            expect(perms.canMarkDelivered).toBe(false)
        })

        it('should not allow customer creator to edit someone else order even if status is editable', () => {
            const order = {
                status: ORDER.STATUS.ORDER_CREATED,
                CreatedByAccountId: 'user-1',
                isCustomerEditAllowed: false,
            }

            const perms = getOrderPermissions(order, {
                userId: 'user-2',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.UPDATE_OWN],
                isInternal: false,
            })

            expect(perms.canEdit).toBe(false)
            expect(perms.canAllowCustomerEdit).toBe(false)
            expect(perms.canCancel).toBe(false)
            expect(perms.canMarkOnDelivery).toBe(false)
            expect(perms.canMarkDelivered).toBe(false)
        })

        it('should allow project-scoped external user to edit someone else order when status is editable', () => {
            const order = {
                status: ORDER.STATUS.ORDER_CREATED,
                CreatedByAccountId: 'creator-user',
                isCustomerEditAllowed: false,
            }

            const perms = getOrderPermissions(order, {
                userId: 'project-editor-user',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.UPDATE_PROJECT],
                isInternal: false,
            })

            expect(perms.canEdit).toBe(true)
            expect(perms.canAllowCustomerEdit).toBe(false)
            expect(perms.canCancel).toBe(false)
        })

        it('should allow internal admin to edit any order when update_any is granted', () => {
            const order = {
                status: ORDER.STATUS.ORDER_CONFIRMED,
                CreatedByAccountId: 'customer-user',
                isCustomerEditAllowed: false,
            }

            const perms = getOrderPermissions(order, {
                userId: 'admin-user',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.UPDATE_ANY],
                isInternal: true,
            })

            expect(perms.canEdit).toBe(true)
            expect(perms.canAllowCustomerEdit).toBe(false)
            expect(perms.canCancel).toBe(false)
        })

        it('blocks confirmed customer creator edits even with a saved allowance', () => {
            const baseOrder = {
                status: ORDER.STATUS.ORDER_CONFIRMED,
                CreatedByAccountId: 'user-1',
            }

            const lockedPerms = getOrderPermissions(
                { ...baseOrder, isCustomerEditAllowed: false },
                {
                    userId: 'user-1',
                    permissionCodes: [PERMISSION_CODE.ORDER.ORDER.UPDATE_OWN],
                    isInternal: false,
                }
            )
            const unlockedPerms = getOrderPermissions(
                { ...baseOrder, isCustomerEditAllowed: true },
                {
                    userId: 'user-1',
                    permissionCodes: [PERMISSION_CODE.ORDER.ORDER.UPDATE_OWN],
                    isInternal: false,
                }
            )

            expect(lockedPerms.canEdit).toBe(false)
            expect(unlockedPerms.canEdit).toBe(false)
        })

        it('blocks confirmed project-scoped edits even with a saved allowance', () => {
            const baseOrder = {
                status: ORDER.STATUS.ORDER_CONFIRMED,
                CreatedByAccountId: 'creator-user',
            }

            const lockedPerms = getOrderPermissions(
                { ...baseOrder, isCustomerEditAllowed: false },
                {
                    userId: 'project-editor-user',
                    permissionCodes: [PERMISSION_CODE.ORDER.ORDER.UPDATE_PROJECT],
                    isInternal: false,
                }
            )
            const unlockedPerms = getOrderPermissions(
                { ...baseOrder, isCustomerEditAllowed: true },
                {
                    userId: 'project-editor-user',
                    permissionCodes: [PERMISSION_CODE.ORDER.ORDER.UPDATE_PROJECT],
                    isInternal: false,
                }
            )

            expect(lockedPerms.canEdit).toBe(false)
            expect(unlockedPerms.canEdit).toBe(false)
        })

        it('should allow admin to trigger allow-customer-edit only for confirmed order without active flag', () => {
            const confirmedOrder = {
                status: ORDER.STATUS.ORDER_CONFIRMED,
                CreatedByAccountId: 'user-1',
                isCustomerEditAllowed: false,
            }
            const alreadyAllowedOrder = {
                ...confirmedOrder,
                isCustomerEditAllowed: true,
            }

            const confirmedPerms = getOrderPermissions(confirmedOrder, {
                userId: 'admin-user',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.ALLOW_CUSTOMER_EDIT],
                isInternal: true,
            })
            const alreadyAllowedPerms = getOrderPermissions(alreadyAllowedOrder, {
                userId: 'admin-user',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.ALLOW_CUSTOMER_EDIT],
                isInternal: true,
            })

            expect(confirmedPerms.canAllowCustomerEdit).toBe(true)
            expect(alreadyAllowedPerms.canAllowCustomerEdit).toBe(false)
        })

        it('should hide edit and allow-customer-edit when project BSO is not orderable', () => {
            const order = {
                status: ORDER.STATUS.ORDER_CONFIRMED,
                CreatedByAccountId: 'user-1',
                isCustomerEditAllowed: true,
                isProjectBsoOrderable: false,
            }

            const perms = getOrderPermissions(order, {
                userId: 'admin-user',
                permissionCodes: [
                    PERMISSION_CODE.ORDER.ORDER.UPDATE_ANY,
                    PERMISSION_CODE.ORDER.ORDER.ALLOW_CUSTOMER_EDIT,
                ],
                isInternal: true,
            })

            expect(perms.canEdit).toBe(false)
            expect(perms.canAllowCustomerEdit).toBe(false)
        })

        it('should allow admin to cancel non-cancelled orders only when cancel permission is granted', () => {
            const activeOrder = {
                status: ORDER.STATUS.ORDER_CONFIRMED,
                CreatedByAccountId: 'user-1',
                isCustomerEditAllowed: false,
            }

            const withPermission = getOrderPermissions(activeOrder, {
                userId: 'admin-user',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.CANCEL],
                isInternal: true,
            })
            const withoutPermission = getOrderPermissions(activeOrder, {
                userId: 'admin-user',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.UPDATE_ANY],
                isInternal: true,
            })

            expect(withPermission.canCancel).toBe(true)
            expect(withoutPermission.canCancel).toBe(false)
        })

        it('should keep every action disabled for cancelled orders', () => {
            const cancelledOrder = {
                status: 'order_cancelled',
                CreatedByAccountId: 'user-1',
                isCustomerEditAllowed: false,
            }

            const perms = getOrderPermissions(cancelledOrder as any, {
                userId: 'admin-user',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.UPDATE_ANY],
                isInternal: true,
            })
            const projectScopedPerms = getOrderPermissions(cancelledOrder as any, {
                userId: 'project-editor-user',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.UPDATE_PROJECT],
                isInternal: false,
            })

            expect(perms.canEdit).toBe(false)
            expect(perms.canAllowCustomerEdit).toBe(false)
            expect(perms.canCancel).toBe(false)
            expect(perms.canReview).toBe(false)
            expect(perms.canMarkOnDelivery).toBe(false)
            expect(perms.canMarkDelivered).toBe(false)
            expect(projectScopedPerms.canEdit).toBe(false)
        })

        it('should allow review for approver/admin on the correct statuses', () => {
            const orderCreated = {
                status: ORDER.STATUS.ORDER_CREATED,
                CreatedByAccountId: 'user-1',
                isCustomerEditAllowed: false,
            }
            const orderSent = {
                status: ORDER.STATUS.ORDER_SENT,
                CreatedByAccountId: 'user-1',
                isCustomerEditAllowed: false,
            }

            const customerApproverPerms = getOrderPermissions(orderCreated, {
                userId: 'user-2',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.APPROVE_CUSTOMER],
                isInternal: false,
            })
            const adminPerms = getOrderPermissions(orderSent, {
                userId: 'user-3',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.APPROVE_ADMIN],
                isInternal: true,
            })

            expect(customerApproverPerms.canReview).toBe(true)
            expect(adminPerms.canReview).toBe(true)
            expect(customerApproverPerms.canMarkOnDelivery).toBe(false)
            expect(customerApproverPerms.canMarkDelivered).toBe(false)
            expect(adminPerms.canMarkOnDelivery).toBe(false)
            expect(adminPerms.canMarkDelivered).toBe(false)
        })

        it('should not allow admin to review ORDER_CREATED or approver to review ORDER_SENT', () => {
            const orderCreated = {
                status: ORDER.STATUS.ORDER_CREATED,
                CreatedByAccountId: 'user-1',
                isCustomerEditAllowed: false,
            }
            const orderSent = {
                status: ORDER.STATUS.ORDER_SENT,
                CreatedByAccountId: 'user-1',
                isCustomerEditAllowed: false,
            }

            const adminOnCreated = getOrderPermissions(orderCreated, {
                userId: 'user-3',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.APPROVE_ADMIN],
                isInternal: true,
            })
            const approverOnSent = getOrderPermissions(orderSent, {
                userId: 'user-2',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.APPROVE_CUSTOMER],
                isInternal: false,
            })

            expect(adminOnCreated.canReview).toBe(false)
            expect(approverOnSent.canReview).toBe(false)
        })

        it('should keep canMarkOnDelivery as false (deprecated legacy flag)', () => {
            const orderConfirmed = {
                status: ORDER.STATUS.ORDER_CONFIRMED,
                CreatedByAccountId: 'user-1',
                isCustomerEditAllowed: false,
            }
            const orderCreated = {
                status: ORDER.STATUS.ORDER_CREATED,
                CreatedByAccountId: 'user-1',
                isCustomerEditAllowed: false,
            }

            const adminOnConfirmed = getOrderPermissions(orderConfirmed, {
                userId: 'user-3',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.MARK_ON_DELIVERY],
                isInternal: true,
            })
            const adminOnCreated = getOrderPermissions(orderCreated, {
                userId: 'user-3',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.MARK_ON_DELIVERY],
                isInternal: true,
            })

            expect(adminOnConfirmed.canMarkOnDelivery).toBe(false)
            expect(adminOnCreated.canMarkOnDelivery).toBe(false)
        })

        it('should keep canMarkDelivered as false (deprecated legacy flag)', () => {
            const onDelivery = {
                status: ORDER.STATUS.ON_DELIVERY,
                CreatedByAccountId: 'user-1',
                isCustomerEditAllowed: false,
            }
            const orderConfirmed = {
                status: ORDER.STATUS.ORDER_CONFIRMED,
                CreatedByAccountId: 'user-1',
                isCustomerEditAllowed: false,
            }

            const adminOnDelivery = getOrderPermissions(onDelivery, {
                userId: 'user-3',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.MARK_DELIVERED],
                isInternal: true,
            })
            const adminOnConfirmed = getOrderPermissions(orderConfirmed, {
                userId: 'user-3',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.MARK_DELIVERED],
                isInternal: true,
            })

            expect(adminOnDelivery.canMarkDelivered).toBe(false)
            expect(adminOnConfirmed.canMarkDelivered).toBe(false)
        })

        it('should not allow non-admin roles to mark on delivery or delivered', () => {
            const orderConfirmed = {
                status: ORDER.STATUS.ORDER_CONFIRMED,
                CreatedByAccountId: 'user-1',
                isCustomerEditAllowed: false,
            }
            const onDelivery = {
                status: ORDER.STATUS.ON_DELIVERY,
                CreatedByAccountId: 'user-1',
                isCustomerEditAllowed: false,
            }

            const approverOnConfirmed = getOrderPermissions(orderConfirmed, {
                userId: 'user-2',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.APPROVE_CUSTOMER],
                isInternal: false,
            })
            const creatorOnDelivery = getOrderPermissions(onDelivery, {
                userId: 'user-1',
                permissionCodes: [PERMISSION_CODE.ORDER.ORDER.UPDATE_OWN],
                isInternal: false,
            })

            expect(approverOnConfirmed.canMarkOnDelivery).toBe(false)
            expect(approverOnConfirmed.canMarkDelivered).toBe(false)
            expect(creatorOnDelivery.canMarkOnDelivery).toBe(false)
            expect(creatorOnDelivery.canMarkDelivered).toBe(false)
        })
    })
})
