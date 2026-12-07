/**
 * Order change log contracts for PL-163 foundation.
 *
 * This module defines the persisted summary payload contract that will be
 * produced by order edit flows and consumed later by email + FE layers.
 * The payload intentionally stores business-facing deltas only.
 */

export const ORDER_CHANGE_LOG_CHANGE_TYPE = {
    ADMIN_UPDATED: 'ADMIN_UPDATED',
    EXTERNAL_PROJECT_UPDATED: 'EXTERNAL_PROJECT_UPDATED',
    CUSTOMER_UPDATED: 'CUSTOMER_UPDATED',
    REVISION_SUBMITTED: 'REVISION_SUBMITTED',
    CONFIRMED_EDIT_RESUBMITTED: 'CONFIRMED_EDIT_RESUBMITTED',
} as const

export type OrderChangeLogChangeType =
    typeof ORDER_CHANGE_LOG_CHANGE_TYPE[keyof typeof ORDER_CHANGE_LOG_CHANGE_TYPE]

export const ORDER_CHANGE_LOG_ITEM_CHANGE_KIND = {
    ADDED: 'ADDED',
    REMOVED: 'REMOVED',
    UPDATED: 'UPDATED',
} as const

export type OrderChangeLogItemChangeKind =
    typeof ORDER_CHANGE_LOG_ITEM_CHANGE_KIND[keyof typeof ORDER_CHANGE_LOG_ITEM_CHANGE_KIND]

export const ORDER_CHANGE_LOG_ITEM_CATEGORY = {
    PANEL: 'PANEL',
    ACCESSORY: 'ACCESSORY',
} as const

export type OrderChangeLogItemCategory =
    typeof ORDER_CHANGE_LOG_ITEM_CATEGORY[keyof typeof ORDER_CHANGE_LOG_ITEM_CATEGORY]

/**
 * Human-facing order information fields that may appear in the `What's changed`
 * table for PL-163 edit notifications and future FE detail views.
 */
export const ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD = {
    CUSTOMER_PO_NUMBER: 'customerPoNumber',
    FULFILLMENT_METHOD: 'fulfillmentMethod',
    TRUCK_CAPACITY: 'truckCapacity',
    TRUCK_COUNT: 'truckCount',
    LORRY_CRANE: 'lorryCrane',
    DELIVERY_START_DATE: 'deliveryStartDate',
    DELIVERY_END_DATE: 'deliveryEndDate',
    SHIPPING_NAME: 'shippingName',
    SHIPPING_COMPANY: 'shippingCompany',
    SHIPPING_PHONE: 'shippingPhone',
    SHIPPING_ADDRESS: 'shippingAddress',
    POSTAL_CODE: 'postalCode',
    SHIPPING_OTHER_DETAILS: 'shippingOtherDetails',
} as const

export type OrderChangeLogOrderInformationField =
    typeof ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD[keyof typeof ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD]

export interface OrderChangeLogOrderInformationChange {
    field: OrderChangeLogOrderInformationField
    label: string
    before: string
    after: string
}

export interface OrderChangeLogItemIdentity {
    category: OrderChangeLogItemCategory
    ProductMasterId: string
    productCode: string
    productName: string
    displaySpecification: string
    lengthMm?: number
}

export interface OrderChangeLogItemState {
    quantity: number
    totalWeightKg: string
}

export interface OrderChangeLogItemChange {
    orderItemKey: string
    changeKind: OrderChangeLogItemChangeKind
    identity: OrderChangeLogItemIdentity
    before: OrderChangeLogItemState | null
    after: OrderChangeLogItemState | null
}

export interface OrderChangeLogItemSummary {
    added: number
    removed: number
    updated: number
}

export interface OrderChangeLogSummaryJson {
    orderInformationChanges: OrderChangeLogOrderInformationChange[]
    panelItemsChanged: boolean
    accessoryItemsChanged: boolean
    panelItemSummary: OrderChangeLogItemSummary
    accessoryItemSummary: OrderChangeLogItemSummary
    itemChanges: {
        panels: OrderChangeLogItemChange[]
        accessories: OrderChangeLogItemChange[]
    }
}

