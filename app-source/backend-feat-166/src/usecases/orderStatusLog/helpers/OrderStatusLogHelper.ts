import {
    ORDER,
    ORDER_LOG_EVENT_TYPE,
    OrderLogEventType,
    OrderStatusType,
} from '../../../constants/AppConstants'

export interface StatusLogRow {
    OrderId: number
    fromStatus: OrderStatusType | null
    toStatus: OrderStatusType
    eventType: OrderLogEventType
    OrderReplacementClaimId?: string | null
    ActionByAccountId: string
    actorRole: string
    note: string | null
}

const ORDER_STATUS_LABEL: Record<OrderStatusType, string> = {
    [ORDER.STATUS.ORDER_CREATED]: 'Order Created',
    [ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER]: 'Order Rejected By Customer',
    [ORDER.STATUS.ORDER_SENT]: 'Order Sent',
    [ORDER.STATUS.ORDER_REJECTED_BY_ADMIN]: 'Order Rejected By Admin',
    [ORDER.STATUS.ORDER_CONFIRMED]: 'Order Confirmed',
    [ORDER.STATUS.ORDER_CANCELLED]: 'Order Cancelled',
    [ORDER.STATUS.ON_DELIVERY]: 'On Delivery',
    [ORDER.STATUS.DELIVERED]: 'Delivered',
}

const ORDER_LOG_EVENT_NAME: Record<OrderLogEventType, string> = {
    [ORDER_LOG_EVENT_TYPE.ORDER_STATUS_CHANGED]: 'ORDER_STATUS_CHANGED',
    [ORDER_LOG_EVENT_TYPE.ORDER_ACTION]: 'ORDER_ACTION',
    [ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_SUBMITTED]: 'REPLACEMENT_CLAIM_SUBMITTED',
    [ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_UNDER_REVIEW]: 'REPLACEMENT_CLAIM_UNDER_REVIEW',
    [ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_APPROVED]: 'REPLACEMENT_CLAIM_APPROVED',
    [ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_REJECTED]: 'REPLACEMENT_CLAIM_REJECTED',
}

const ORDER_LOG_REPLACEMENT_CLAIM_STATUS_LABEL: Partial<Record<OrderLogEventType, string>> = {
    [ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_SUBMITTED]: 'Replacement Claim Submitted',
    [ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_UNDER_REVIEW]: 'Claim Under Review',
    [ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_APPROVED]: 'Replacement Claim Approved',
    [ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_REJECTED]: 'Replacement Claim Rejected',
}

export const ORDER_REPLACEMENT_CLAIM_LOG_NOTE = {
    SUBMITTED: 'Customer submitted replacement claim',
    UNDER_REVIEW: 'Replacement claim is under review',
    APPROVED: 'Admin approved replacement claim',
    REJECTED: 'Admin rejected replacement claim',
} as const

export const ORDER_ACTION_LOG = {
    ADMIN_EDITED: 'ADMIN_EDITED',
    ADMIN_ALLOWED_CUSTOMER_EDIT: 'ADMIN_ALLOWED_CUSTOMER_EDIT',
} as const

export type OrderActionLogType =
    typeof ORDER_ACTION_LOG[keyof typeof ORDER_ACTION_LOG]

export const ORDER_TRANSITION_NOTE = {
    REVISION_SUBMITTED: 'REVISION_SUBMITTED',
    CONFIRMED_EDIT_RESUBMITTED: 'CONFIRMED_EDIT_RESUBMITTED',
} as const

export type OrderTransitionNoteType =
    typeof ORDER_TRANSITION_NOTE[keyof typeof ORDER_TRANSITION_NOTE]

/**
 * Resolve the persisted order-log event type.
 *
 * Explicit eventType is used for domain events such as replacement claims.
 * Without explicit eventType, unchanged from/to status is treated as an
 * action-only log; changed status is treated as an order status transition.
 */
export function resolveOrderLogEventType(params: {
    fromStatus: OrderStatusType | null
    toStatus: OrderStatusType
    eventType?: OrderLogEventType
}): OrderLogEventType {
    if (params.eventType) {
        return params.eventType
    }

    return params.fromStatus === params.toStatus
        ? ORDER_LOG_EVENT_TYPE.ORDER_ACTION
        : ORDER_LOG_EVENT_TYPE.ORDER_STATUS_CHANGED
}

/**
 * Convert compact numeric event type to public response string.
 */
export function getOrderLogEventName(eventType: number): string {
    return ORDER_LOG_EVENT_NAME[eventType as OrderLogEventType] || 'UNKNOWN'
}

/**
 * Convert order status enum value to FE display label.
 */
export function getOrderStatusLabel(status: OrderStatusType): string {
    return ORDER_STATUS_LABEL[status] || status
}

/**
 * Resolve display label for an order timeline row.
 *
 * Replacement-claim events use claim-specific labels; regular order logs
 * fall back to the order status label from toStatus.
 */
export function getOrderLogStatusLabel(params: {
    eventType: number
    toStatus: OrderStatusType
}): string {
    return (
        ORDER_LOG_REPLACEMENT_CLAIM_STATUS_LABEL[params.eventType as OrderLogEventType] ||
        getOrderStatusLabel(params.toStatus)
    )
}

/**
 * Check if a status requires a rejection note.
 */
export function isRejectionStatus(status: OrderStatusType): boolean {
    return (
        status === ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER ||
        status === ORDER.STATUS.ORDER_REJECTED_BY_ADMIN
    )
}

/**
 * Generate default note for status transition when no note is provided.
 */
export function getAutoStatusNote(status: OrderStatusType, actorRole: string): string | null {
    switch (status) {
        case ORDER.STATUS.ORDER_CREATED:
            return `Order submitted by ${actorRole}`
        case ORDER.STATUS.ORDER_SENT:
            return 'Order sent for confirmation'
        case ORDER.STATUS.ORDER_CONFIRMED:
            return `Confirmed by ${actorRole}`
        case ORDER.STATUS.ORDER_CANCELLED:
            return `Cancelled by ${actorRole}`
        case ORDER.STATUS.ON_DELIVERY:
            return 'Delivery Order uploaded'
        case ORDER.STATUS.DELIVERED:
            return 'Proof of Delivery uploaded'
        case ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER:
        case ORDER.STATUS.ORDER_REJECTED_BY_ADMIN:
            return null
        default:
            return null
    }
}

/**
 * Generate standard note for action-only logs or custom workflow actions.
 */
export function getOrderActionNote(action: OrderActionLogType): string {
    switch (action) {
        case ORDER_ACTION_LOG.ADMIN_EDITED:
            return 'Admin edited order data'
        case ORDER_ACTION_LOG.ADMIN_ALLOWED_CUSTOMER_EDIT:
            return 'Admin allowed customer to edit confirmed order'
        default:
            return 'Order action recorded'
    }
}

/**
 * Generate note for status transitions that depend on workflow context,
 * not only on the final status value.
 */
export function getOrderTransitionNote(noteType: OrderTransitionNoteType): string {
    switch (noteType) {
        case ORDER_TRANSITION_NOTE.REVISION_SUBMITTED:
            return 'Revision submitted'
        case ORDER_TRANSITION_NOTE.CONFIRMED_EDIT_RESUBMITTED:
            return 'Customer submitted confirmed order edit for re-approval'
        default:
            return 'Order transition recorded'
    }
}

/**
 * Build status log rows for bulk insert.
 */
export function buildStatusLogRows(params: {
    orders: Array<{ id: number }>
    fromStatus: OrderStatusType | null
    toStatus: OrderStatusType
    actionByAccountId: string
    actorRole: string
    note?: string | null
    eventType?: OrderLogEventType
    OrderReplacementClaimId?: string | null
}): StatusLogRow[] {
    const finalNote =
        params.note != null ? params.note : getAutoStatusNote(params.toStatus, params.actorRole)
    const eventType = resolveOrderLogEventType({
        fromStatus: params.fromStatus,
        toStatus: params.toStatus,
        eventType: params.eventType,
    })

    return params.orders.map((order) => ({
        OrderId: order.id,
        fromStatus: params.fromStatus,
        toStatus: params.toStatus,
        eventType,
        OrderReplacementClaimId: params.OrderReplacementClaimId || null,
        ActionByAccountId: params.actionByAccountId,
        actorRole: params.actorRole,
        note: finalNote,
    }))
}
