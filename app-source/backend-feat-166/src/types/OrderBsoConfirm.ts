import type { ORDER } from '../constants/AppConstants'

/** User-facing identity of an item without an active matching Project-BSO line. */
export interface OrderBsoConfirmUnmappedItem {
    orderItemId: string
    productMasterId: string
    productName: string
    productCode: string
    displaySpecification: string | null
    itemCode: string | null
    lengthMm: number | null
}

/**
 * Mapping-only failure details: counts cover the entire order and rows are capped.
 * No fulfilled/availability quantities are included because quantity has not been checked.
 */
export interface OrderBsoConfirmMappingFailureDetails {
    summary: {
        totalItems: number
        unmappedItems: number
        displayedUnmappedItems: number
        truncated: boolean
    }
    unmappedItems: OrderBsoConfirmUnmappedItem[]
}

/**
 * Shared HTTP 400 contract for both admin-confirm endpoints.
 * Mapping failure blocks the entire order before Item/outbox creation or polling.
 */
export interface OrderBsoConfirmMappingErrorResponse {
    message: string
    code: typeof ORDER.BSO_CONFIRM.LINE_MAPPING_REQUIRED_CODE
    details: OrderBsoConfirmMappingFailureDetails
}
