import { ORDER, OrderStatusType } from '../../../constants/AppConstants'
import { PERMISSION_CODE } from '../../../constants/permissions'

export interface OrderPermissions {
    canEdit: boolean
    canAllowCustomerEdit: boolean
    canCancel: boolean
    canReview: boolean
    /** @deprecated Legacy flag. ON_DELIVERY flow is currently disabled. */
    canMarkOnDelivery: boolean
    /** @deprecated Legacy flag. DELIVERED flow is currently disabled. */
    canMarkDelivered: boolean
}

interface OrderPermissionContext {
    userId: string
    permissionCodes: string[]
    isInternal?: boolean
}

interface OrderPermissionTarget {
    status: OrderStatusType
    CreatedByAccountId: string
    isCustomerEditAllowed?: boolean | null
    isBcSoStagingProcessing?: boolean
    isProjectBsoOrderable?: boolean
}

/**
 * Check if order status allows editing
 */
export const isOrderEditable = (status: OrderStatusType): boolean => {
    return (ORDER.EDITABLE_STATUSES as readonly string[]).includes(status)
}

/**
 * Check if order is in its terminal cancelled state.
 * Cancelled orders should not expose any customer/admin actions.
 */
export const isOrderCancelled = (status: OrderStatusType): boolean => {
    return status === ORDER.STATUS.ORDER_CANCELLED
}

/**
 * Resolve whether the current user can edit this order.
 *
 * Rules:
 * - Internal/admin users need `update_any` and can edit all statuses.
 * - External/customer users can edit with `update_own` when they are the creator,
 *   or with `update_project` for any order already scoped to their active project.
 * - External edits require an editable, non-confirmed status.
 *   Previously granted allowances do not reopen full customer editing after confirmation.
 */
export const canUserEditOrder = (
    order: OrderPermissionTarget,
    context: OrderPermissionContext
): boolean => {
    const { userId, permissionCodes } = context
    const permissionSet = new Set(permissionCodes.filter(Boolean))
    const isCreator = order.CreatedByAccountId === userId

    if (isOrderCancelled(order.status)) {
        return false
    }

    if (order.isBcSoStagingProcessing) {
        return false
    }

    if (order.isProjectBsoOrderable === false) {
        return false
    }

    if (context.isInternal) {
        return permissionSet.has(PERMISSION_CODE.ORDER.ORDER.UPDATE_ANY)
    }

    const hasOwnUpdatePermission = permissionSet.has(PERMISSION_CODE.ORDER.ORDER.UPDATE_OWN)
    const hasProjectUpdatePermission = permissionSet.has(PERMISSION_CODE.ORDER.ORDER.UPDATE_PROJECT)
    const canEditByOwnership = hasOwnUpdatePermission && isCreator
    const canEditByProjectScope = hasProjectUpdatePermission

    if (!canEditByOwnership && !canEditByProjectScope) {
        return false
    }

    return order.status !== ORDER.STATUS.ORDER_CONFIRMED && isOrderEditable(order.status)
}

/**
 * Resolve visibility of the existing "allow customer edit" button.
 * Visibility is intentionally retained even though the action rejects confirmed orders under current policy.
 */
export const canUserAllowCustomerEdit = (
    order: OrderPermissionTarget,
    context: OrderPermissionContext
): boolean => {
    const permissionSet = new Set(context.permissionCodes.filter(Boolean))

    if (isOrderCancelled(order.status)) {
        return false
    }

    if (order.isProjectBsoOrderable === false) {
        return false
    }

    return (
        permissionSet.has(PERMISSION_CODE.ORDER.ORDER.ALLOW_CUSTOMER_EDIT) &&
        order.status === ORDER.STATUS.ORDER_CONFIRMED &&
        order.isCustomerEditAllowed !== true
    )
}

/**
 * Resolve whether the current user can cancel this order.
 *
 * Cancellation is an internal/admin-only action and is disabled once the
 * order has already been cancelled.
 */
export const canUserCancelOrder = (
    order: OrderPermissionTarget,
    context: OrderPermissionContext
): boolean => {
    if (isOrderCancelled(order.status)) {
        return false
    }

    if (order.isBcSoStagingProcessing) {
        return false
    }

    if (!context.isInternal) {
        return false
    }

    const permissionSet = new Set(context.permissionCodes.filter(Boolean))
    return permissionSet.has(PERMISSION_CODE.ORDER.ORDER.CANCEL)
}

/**
 * Build order permissions for UI consumption
 */
export const getOrderPermissions = (
    order: OrderPermissionTarget,
    context: OrderPermissionContext
): OrderPermissions => {
    const permissionSet = new Set(context.permissionCodes.filter(Boolean))
    const isCancelled = isOrderCancelled(order.status)
    const isBcSoStagingProcessing = order.isBcSoStagingProcessing === true

    const canReview =
        !isCancelled &&
        !isBcSoStagingProcessing &&
        ((permissionSet.has(PERMISSION_CODE.ORDER.ORDER.APPROVE_CUSTOMER) &&
            order.status === ORDER.STATUS.ORDER_CREATED) ||
            (permissionSet.has(PERMISSION_CODE.ORDER.ORDER.APPROVE_ADMIN) &&
                order.status === ORDER.STATUS.ORDER_SENT))

    return {
        canEdit: canUserEditOrder(order, context),
        canAllowCustomerEdit: canUserAllowCustomerEdit(order, context),
        canCancel: canUserCancelOrder(order, context),
        canReview,
        canMarkOnDelivery: false,
        // permissionSet.has(PERMISSION_CODE.ORDER.ORDER.MARK_ON_DELIVERY) &&
        // order.status === ORDER.STATUS.ORDER_CONFIRMED,
        canMarkDelivered: false,
        // permissionSet.has(PERMISSION_CODE.ORDER.ORDER.MARK_DELIVERED) &&
        // order.status === ORDER.STATUS.ON_DELIVERY,
    }
}
