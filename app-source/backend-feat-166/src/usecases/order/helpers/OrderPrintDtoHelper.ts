import { format } from 'date-fns'
import { TZDate, tz } from '@date-fns/tz'
import { ORDER, ORDER_LOG_EVENT_TYPE, PRODUCT_MASTER } from '../../../constants/AppConstants'
import { BUSINESS_TZ, parseDateOnlyInTz } from '../../../helpers/TimeHelper'
import { BuildOrderPrintPdfInput } from './OrderPrintPdfHelper'

type OrderStatusLogLike = {
    toStatus: string
    createdAt: Date
    eventType?: number
    ActionByAccount?: {
        fullName?: string | null
    } | null
}

const STATUS_LABELS: Record<string, string> = {
    [ORDER.STATUS.ORDER_CREATED]: 'ORDER CREATED',
    [ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER]: 'ORDER REJECTED BY CUSTOMER',
    [ORDER.STATUS.ORDER_SENT]: 'INCOMING ORDER',
    [ORDER.STATUS.ORDER_REJECTED_BY_ADMIN]: 'ORDER REJECTED BY ADMIN',
    [ORDER.STATUS.ORDER_CONFIRMED]: 'ORDER CONFIRMED',
    [ORDER.STATUS.ORDER_CANCELLED]: 'ORDER CANCELLED',
    [ORDER.STATUS.ON_DELIVERY]: 'ON DELIVERY',
    [ORDER.STATUS.DELIVERED]: 'DELIVERED',
}

/**
 * Resolve logs from the current active order cycle.
 * The latest transition back to `order_created` becomes the revision boundary.
 */
export function getActiveCycleLogs(logs: OrderStatusLogLike[]): OrderStatusLogLike[] {
    let startIndex = 0

    for (let i = logs.length - 1; i >= 0; i--) {
        if (logs[i].toStatus === ORDER.STATUS.ORDER_CREATED) {
            startIndex = i
            break
        }
    }

    return logs.slice(startIndex)
}

/**
 * Find the latest transition to a target status within the current workflow cycle.
 */
function findLatestLogByStatus(
    logs: OrderStatusLogLike[],
    status: string
): OrderStatusLogLike | undefined {
    for (let i = logs.length - 1; i >= 0; i--) {
        if (logs[i].toStatus === status) {
            return logs[i]
        }
    }

    return undefined
}

/**
 * Format a header date value using the short print format.
 */
function formatBusinessDateShortForPrint(value: Date): string {
    const timeZone = BUSINESS_TZ()
    const date = new TZDate(value.getTime(), timeZone)
    return format(date, 'dd-MM-yyyy', { in: tz(timeZone) })
}

/**
 * Format a date-only delivery value without shifting its business date.
 */
function formatBusinessDateOnlyForPrint(value: string): string {
    const timeZone = BUSINESS_TZ()
    const date = parseDateOnlyInTz(value, timeZone)
    return format(date, 'dd-MM-yyyy', { in: tz(timeZone) })
}

/**
 * Build the delivery-period display and avoid duplicating identical dates.
 */
function formatDeliveryPeriodForPrint(startDate: string, endDate: string): string {
    const start = formatBusinessDateOnlyForPrint(startDate)
    const end = formatBusinessDateOnlyForPrint(endDate)

    return start === end ? start : `${start} - ${end}`
}

/**
 * Format truck-ton values without unnecessary trailing decimals.
 */
function formatCompactNumber(value: number | string | null | undefined): string {
    if (value == null) return '-'

    const num = Number(value)
    if (Number.isNaN(num)) return '-'

    return num % 1 === 0 ? String(num) : String(Number(num.toFixed(2)))
}

/**
 * Format weight values using en-SG grouping with two fixed decimals.
 */
function formatWeight(value: number | string | null | undefined): string {
    if (value == null) return '-'

    const num = Number(value)
    if (Number.isNaN(num)) return '-'

    return new Intl.NumberFormat('en-SG', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(num)
}

/**
 * Convert an internal order status into the document display label.
 */
function getStatusLabel(status: string): string {
    return STATUS_LABELS[status] || status.replace(/_/g, ' ').toUpperCase()
}

/**
 * Build the truck-capacity string shown on the right side of order detail.
 */
function getTruckCapacityDisplay(order: {
    fulfillmentMethod: string
    truckSize: string | null
    truckMaxLoadTon: number | string | null
}): string {
    // PM wants self collection to remain visible in the document even though
    // truck-related order fields are null in the database for that flow.
    if (order.fulfillmentMethod === ORDER.FULFILLMENT_METHOD.SELF_COLLECTION) {
        return 'SELF COLLECTION'
    }

    const size = order.truckSize || '-'
    const ton = formatCompactNumber(order.truckMaxLoadTon)
    return `${size} (${ton} TON)`
}

/**
 * Normalize nullable and empty values into the shared dash placeholder.
 */
function getSafeString(value: unknown): string {
    if (value == null || value === '') return '-'
    return String(value)
}

/**
 * Map panel order items into rows expected by the print renderer.
 */
function buildPanelItems(items: any[]) {
    return items
        .filter((item) => item.category === PRODUCT_MASTER.CATEGORY.PANEL)
        .map((item, index) => ({
            no: String(index + 1),
            itemName: getSafeString(item.snapProductName),
            itemCode: getSafeString(item.itemCode || item.snapProductCode),
            description: getSafeString(item.snapDisplaySpecification),
            quantity: getSafeString(item.quantity),
            weightKg: formatWeight(item.totalWeightKg),
        }))
}

/**
 * Map accessory order items into rows expected by the print renderer.
 */
function buildAccessoryItems(items: any[]) {
    return items
        .filter((item) => item.category === PRODUCT_MASTER.CATEGORY.ACCESSORY)
        .map((item, index) => ({
            no: String(index + 1),
            itemName: getSafeString(item.snapProductName),
            itemCode: getSafeString(item.itemCode || item.snapProductCode),
            description: getSafeString(item.snapDisplaySpecification),
            quantity: getSafeString(item.quantity),
            weightKg: formatWeight(item.totalWeightKg),
        }))
}

/**
 * Convert queried order data into a display-ready print DTO.
 * The renderer receives only presentation-safe strings and section visibility
 * decisions, so it can stay focused on layout only.
 */
export function buildOrderPrintPdfInput(params: {
    order: any
    items: any[]
    statusLogs: OrderStatusLogLike[]
}): BuildOrderPrintPdfInput {
    const { order, items, statusLogs } = params
    const orderStatusLogs = statusLogs.filter((log) =>
        log.eventType == null ||
        log.eventType === ORDER_LOG_EVENT_TYPE.ORDER_STATUS_CHANGED
    )
    // Approval metadata must respect the latest active revision cycle so we do
    // not show stale approver/confirmation info from an older revision.
    // Visibility is based on whether the active cycle has reached the relevant
    // milestone log, not on the final status rank of the order.
    const activeCycleLogs = getActiveCycleLogs(orderStatusLogs)

    const customerApproverLog = findLatestLogByStatus(
        activeCycleLogs,
        ORDER.STATUS.ORDER_SENT
    )

    const isSelfCollection =
        order.fulfillmentMethod === ORDER.FULFILLMENT_METHOD.SELF_COLLECTION

    return {
        orderCode: order.orderCode,
        companyDetailLeft: [
            { label: 'COMPANY NAME', value: getSafeString(order.Project?.Customer?.company) },
            {
                label: 'REGISTRATION NUMBER',
                value: getSafeString(order.Project?.Customer?.businessRegistrationNumber),
            },
        ],
        companyDetailRight: [
            {
                label: 'COMPANY ADDRESS',
                value: getSafeString(order.Project?.Customer?.fullAddress),
            },
            {
                label: 'COMPANY PHONE',
                value: getSafeString(order.Project?.Customer?.phone),
            },
        ],
        shippingDetailLeft: [
            { label: 'PROJECT NAME', value: getSafeString(order.Project?.name) },
            {
                label: 'SHIPPING ADDRESS',
                value: getSafeString(order.shippingAddress),
            },
        ],
        shippingDetailRight: [
            {
                label: 'POSTAL CODE',
                value: getSafeString(order.postalCode),
            },
            {
                label: 'CONTACT PERSON & PHONE',
                value: getSafeString(order.shippingName),
            },
        ],
        orderDetailLeft: [
            {
                label: 'ORDER DATE',
                value: formatBusinessDateShortForPrint(order.createdAt),
            },
            { label: 'CUSTOMER PO', value: getSafeString(order.customerPoNumber) },
            { label: 'ORDER ID', value: getSafeString(order.orderCode) },
        ],
        orderDetailRight: [
            {
                label: 'TRUCK CAPACITY',
                value: getTruckCapacityDisplay(order),
            },
            // PM wants only truck capacity to remain visible for self collection.
            ...(isSelfCollection
                ? []
                : [{
                    label: 'NUMBER OF TRUCK',
                    value: getSafeString(order.truckCount),
                }]),
            {
                label: 'DELIVERY PERIOD',
                value: formatDeliveryPeriodForPrint(
                    order.deliveryStartDate,
                    order.deliveryEndDate
                ),
            },
            {
                label: 'ORDER STATUS',
                value: getStatusLabel(order.status),
            },
        ],
        panelItems: buildPanelItems(items),
        accessoryItems: buildAccessoryItems(items),
        totalWeight: `${formatWeight(order.totalWeightKg)} KG`,
        footerRows: [
            {
                label: 'CREATED BY',
                value: getSafeString(order.CreatedByAccount?.fullName),
            },
            {
                label: 'APPROVED BY',
                value: getSafeString(customerApproverLog?.ActionByAccount?.fullName),
            },
        ],
    }
}
