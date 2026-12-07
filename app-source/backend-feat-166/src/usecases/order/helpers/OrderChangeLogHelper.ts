import {
    ORDER_CHANGE_LOG_ITEM_CATEGORY,
    ORDER_CHANGE_LOG_ITEM_CHANGE_KIND,
    ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD,
    OrderChangeLogItemCategory,
    OrderChangeLogItemChange,
    OrderChangeLogItemChangeKind,
    OrderChangeLogItemIdentity,
    OrderChangeLogItemState,
    OrderChangeLogItemSummary,
    OrderChangeLogOrderInformationChange,
    OrderChangeLogOrderInformationField,
    OrderChangeLogSummaryJson,
} from '../../../types/OrderChangeLog'

export interface OrderChangeLogComparableOrderInformation {
    customerPoNumber: string | null
    fulfillmentMethod: string
    truckCapacity: string | null
    truckCount: number | null
    lorryCrane: boolean | null
    deliveryStartDate: string
    deliveryEndDate: string
    shippingName: string | null
    shippingCompany: string | null
    shippingPhone: string | null
    shippingAddress: string | null
    postalCode: string | null
    shippingOtherDetails: string | null
}

export interface OrderChangeLogComparableItem {
    category: OrderChangeLogItemCategory
    ProductMasterId: string
    productCode: string
    productName: string
    displaySpecification: string | null
    lengthMm: number | null
    quantity: number
    totalWeightKg: number
}

const ORDER_INFORMATION_LABEL: Record<OrderChangeLogOrderInformationField, string> = {
    [ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.CUSTOMER_PO_NUMBER]: 'Customer PO',
    [ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.FULFILLMENT_METHOD]: 'Fulfillment Method',
    [ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.TRUCK_CAPACITY]: 'Truck Capacity',
    [ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.TRUCK_COUNT]: 'Truck Count',
    [ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.LORRY_CRANE]: 'Lorry Crane',
    [ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.DELIVERY_START_DATE]: 'Delivery Start Date',
    [ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.DELIVERY_END_DATE]: 'Delivery End Date',
    [ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.SHIPPING_NAME]: 'Shipping Name',
    [ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.SHIPPING_COMPANY]: 'Shipping Company',
    [ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.SHIPPING_PHONE]: 'Shipping Phone',
    [ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.SHIPPING_ADDRESS]: 'Shipping Address',
    [ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.POSTAL_CODE]: 'Postal Code',
    [ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.SHIPPING_OTHER_DETAILS]: 'Shipping Other Details',
}

const ORDER_INFORMATION_FIELDS: OrderChangeLogOrderInformationField[] = [
    ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.CUSTOMER_PO_NUMBER,
    ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.FULFILLMENT_METHOD,
    ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.TRUCK_CAPACITY,
    ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.TRUCK_COUNT,
    ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.LORRY_CRANE,
    ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.DELIVERY_START_DATE,
    ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.DELIVERY_END_DATE,
    ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.SHIPPING_NAME,
    ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.SHIPPING_COMPANY,
    ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.SHIPPING_PHONE,
    ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.SHIPPING_ADDRESS,
    ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.POSTAL_CODE,
    ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.SHIPPING_OTHER_DETAILS,
]

function toDisplayValue(value: string | number | boolean | null | undefined): string {
    if (value === null || value === undefined) return '-'
    if (typeof value === 'boolean') return value ? 'Yes' : 'No'

    const text = String(value).trim()
    return text === '' ? '-' : text
}

/**
 * Keep numeric weight formatting stable across diffing, persistence, and email
 * rendering so numeric-only changes are not caused by representation drift.
 */
function toWeightDisplay(value: number): string {
    return Number(value).toFixed(2)
}

/**
 * Convert fulfillment method enum values into the business-facing labels used
 * in change logs and outgoing emails.
 */
function toDisplayFulfillmentMethod(value: string): string {
    if (value === 'SELF_COLLECTION') return 'Self Collection'
    if (value === 'DELIVERY') return 'Delivery'
    return value
}

/**
 * Convert the stored truck snapshot into the single display string used by
 * both change-log diffing and email rendering.
 */
export function toDisplayTruckCapacity(params: {
    fulfillmentMethod: string
    truckSize: string | null
    truckMaxLoadTon: string | number | null
}): string {
    if (params.fulfillmentMethod === 'SELF_COLLECTION') {
        return 'Self Collection'
    }

    const truckSize = params.truckSize
        ? `${params.truckSize.charAt(0)}${params.truckSize.slice(1).toLowerCase()}`
        : null
    const truckMaxLoadTon = params.truckMaxLoadTon == null
        ? null
        : Number(params.truckMaxLoadTon)

    if (truckSize && truckMaxLoadTon !== null) {
        return `${truckSize} (${truckMaxLoadTon} ton)`
    }

    if (truckMaxLoadTon !== null) {
        return `${truckMaxLoadTon} ton`
    }

    return '-'
}

/**
 * Normalize order-header values into the comparable contract used by the diff
 * engine. This keeps all formatting decisions centralized before comparison.
 */
export function buildComparableOrderInformation(input: {
    customerPoNumber: string | null
    fulfillmentMethod: string
    truckSize: string | null
    truckMaxLoadTon: string | number | null
    truckCount: number | null
    lorryCrane: boolean | null
    deliveryStartDate: string
    deliveryEndDate: string
    shippingName: string | null
    shippingCompany: string | null
    shippingPhone: string | null
    shippingAddress: string | null
    postalCode: string | null
    shippingOtherDetails: string | null
}): OrderChangeLogComparableOrderInformation {
    return {
        customerPoNumber: input.customerPoNumber,
        fulfillmentMethod: toDisplayFulfillmentMethod(input.fulfillmentMethod),
        truckCapacity: toDisplayTruckCapacity({
            fulfillmentMethod: input.fulfillmentMethod,
            truckSize: input.truckSize,
            truckMaxLoadTon: input.truckMaxLoadTon,
        }),
        truckCount: input.truckCount,
        lorryCrane: input.lorryCrane,
        deliveryStartDate: input.deliveryStartDate,
        deliveryEndDate: input.deliveryEndDate,
        shippingName: input.shippingName,
        shippingCompany: input.shippingCompany,
        shippingPhone: input.shippingPhone,
        shippingAddress: input.shippingAddress,
        postalCode: input.postalCode,
        shippingOtherDetails: input.shippingOtherDetails,
    }
}

/**
 * Normalize one order item row into the comparable contract used by the diff
 * engine. Technical fields like display order are intentionally excluded.
 */
export function buildComparableOrderChangeLogItem(input: {
    category: string
    ProductMasterId: string
    productCode: string
    productName: string
    displaySpecification: string | null
    lengthMm: number | null
    quantity: number
    totalWeightKg: number
}): OrderChangeLogComparableItem {
    return {
        category: input.category as OrderChangeLogItemCategory,
        ProductMasterId: input.ProductMasterId,
        productCode: input.productCode,
        productName: input.productName,
        displaySpecification: input.displaySpecification,
        lengthMm: input.lengthMm,
        quantity: input.quantity,
        totalWeightKg: input.totalWeightKg,
    }
}

/**
 * Create a fresh zeroed item-summary accumulator for one item category.
 */
export function createEmptyOrderChangeLogItemSummary(): OrderChangeLogItemSummary {
    return {
        added: 0,
        removed: 0,
        updated: 0,
    }
}

/**
 * Create the default empty change-log payload used before meaningful order or
 * item differences are discovered.
 */
export function createEmptyOrderChangeLogSummary(): OrderChangeLogSummaryJson {
    return {
        orderInformationChanges: [],
        panelItemsChanged: false,
        accessoryItemsChanged: false,
        panelItemSummary: createEmptyOrderChangeLogItemSummary(),
        accessoryItemSummary: createEmptyOrderChangeLogItemSummary(),
        itemChanges: {
            panels: [],
            accessories: [],
        },
    }
}

/**
 * Build the stable business identity key used to compare order items across
 * before/after snapshots.
 *
 * Panel items are keyed by product and length, while accessories are keyed
 * only by product master because length is not part of their business identity.
 */
export function buildOrderChangeLogItemKey(item: Pick<
    OrderChangeLogComparableItem,
    'category' | 'ProductMasterId' | 'lengthMm'
>): string {
    if (item.category === ORDER_CHANGE_LOG_ITEM_CATEGORY.PANEL) {
        return `PANEL::${item.ProductMasterId}::${item.lengthMm ?? 0}`
    }

    return `ACCESSORY::${item.ProductMasterId}`
}

/**
 * Convert a comparable item into the display-safe identity block stored in the
 * persisted change log.
 */
export function buildOrderChangeLogItemIdentity(
    item: OrderChangeLogComparableItem
): OrderChangeLogItemIdentity {
    return {
        category: item.category,
        ProductMasterId: item.ProductMasterId,
        productCode: item.productCode,
        productName: item.productName,
        displaySpecification: item.displaySpecification || '-',
        ...(item.category === ORDER_CHANGE_LOG_ITEM_CATEGORY.PANEL && item.lengthMm != null
            ? { lengthMm: item.lengthMm }
            : {}),
    }
}

/**
 * Extract the mutable business state of one item for before/after rendering.
 */
function buildOrderChangeLogItemState(
    item: OrderChangeLogComparableItem
): OrderChangeLogItemState {
    return {
        quantity: item.quantity,
        totalWeightKg: toWeightDisplay(item.totalWeightKg),
    }
}

/**
 * Compare only the mutable item state fields that are meaningful to business
 * users. Identity fields are compared separately through the item key.
 */
function isSameItemState(
    before: OrderChangeLogComparableItem,
    after: OrderChangeLogComparableItem
): boolean {
    return (
        Number(before.quantity) === Number(after.quantity)
        && toWeightDisplay(before.totalWeightKg) === toWeightDisplay(after.totalWeightKg)
    )
}

/**
 * Compare normalized order-header snapshots and emit only the agreed
 * human-facing field differences.
 */
export function buildOrderInformationChanges(params: {
    before: OrderChangeLogComparableOrderInformation
    after: OrderChangeLogComparableOrderInformation
}): OrderChangeLogOrderInformationChange[] {
    const { before, after } = params
    const changes: OrderChangeLogOrderInformationChange[] = []

    // Step 1: compare only the human-facing order-header fields we agreed to expose.
    for (const field of ORDER_INFORMATION_FIELDS) {
        const beforeValue = toDisplayValue(before[field])
        const afterValue = toDisplayValue(after[field])

        if (beforeValue === afterValue) continue

        changes.push({
            field,
            label: ORDER_INFORMATION_LABEL[field],
            before: beforeValue,
            after: afterValue,
        })
    }

    return changes
}

/**
 * Compare normalized item collections and emit category-scoped summaries plus
 * detailed add/remove/update entries.
 */
export function buildOrderItemChanges(params: {
    beforeItems: OrderChangeLogComparableItem[]
    afterItems: OrderChangeLogComparableItem[]
}): Pick<
    OrderChangeLogSummaryJson,
    'panelItemsChanged'
    | 'accessoryItemsChanged'
    | 'panelItemSummary'
    | 'accessoryItemSummary'
    | 'itemChanges'
> {
    const { beforeItems, afterItems } = params

    // Step 1: index both snapshots by business identity, not by database row id.
    const beforeMap = new Map(beforeItems.map((item) => [buildOrderChangeLogItemKey(item), item]))
    const afterMap = new Map(afterItems.map((item) => [buildOrderChangeLogItemKey(item), item]))
    const allKeys = new Set([...beforeMap.keys(), ...afterMap.keys()])

    const panelItemSummary = createEmptyOrderChangeLogItemSummary()
    const accessoryItemSummary = createEmptyOrderChangeLogItemSummary()
    const panelChanges: OrderChangeLogItemChange[] = []
    const accessoryChanges: OrderChangeLogItemChange[] = []

    // Step 2: record one normalized item diff and update the matching summary counters.
    const pushChange = (
        category: OrderChangeLogItemCategory,
        changeKind: OrderChangeLogItemChangeKind,
        identityItem: OrderChangeLogComparableItem,
        beforeItem: OrderChangeLogComparableItem | null,
        afterItem: OrderChangeLogComparableItem | null
    ) => {
        const change: OrderChangeLogItemChange = {
            orderItemKey: buildOrderChangeLogItemKey(identityItem),
            changeKind,
            identity: buildOrderChangeLogItemIdentity(identityItem),
            before: beforeItem ? buildOrderChangeLogItemState(beforeItem) : null,
            after: afterItem ? buildOrderChangeLogItemState(afterItem) : null,
        }

        const summary = category === ORDER_CHANGE_LOG_ITEM_CATEGORY.PANEL
            ? panelItemSummary
            : accessoryItemSummary
        const collection = category === ORDER_CHANGE_LOG_ITEM_CATEGORY.PANEL
            ? panelChanges
            : accessoryChanges

        if (changeKind === ORDER_CHANGE_LOG_ITEM_CHANGE_KIND.ADDED) summary.added += 1
        if (changeKind === ORDER_CHANGE_LOG_ITEM_CHANGE_KIND.REMOVED) summary.removed += 1
        if (changeKind === ORDER_CHANGE_LOG_ITEM_CHANGE_KIND.UPDATED) summary.updated += 1

        collection.push(change)
    }

    // Step 3: classify each business key as removed, added, or updated.
    for (const key of allKeys) {
        const beforeItem = beforeMap.get(key) || null
        const afterItem = afterMap.get(key) || null

        if (beforeItem && !afterItem) {
            pushChange(beforeItem.category, ORDER_CHANGE_LOG_ITEM_CHANGE_KIND.REMOVED, beforeItem, beforeItem, null)
            continue
        }

        if (!beforeItem && afterItem) {
            pushChange(afterItem.category, ORDER_CHANGE_LOG_ITEM_CHANGE_KIND.ADDED, afterItem, null, afterItem)
            continue
        }

        if (beforeItem && afterItem && !isSameItemState(beforeItem, afterItem)) {
            pushChange(afterItem.category, ORDER_CHANGE_LOG_ITEM_CHANGE_KIND.UPDATED, afterItem, beforeItem, afterItem)
        }
    }

    // Step 4: collapse the per-item diff into the summary contract stored in the log.
    return {
        panelItemsChanged: panelChanges.length > 0,
        accessoryItemsChanged: accessoryChanges.length > 0,
        panelItemSummary,
        accessoryItemSummary,
        itemChanges: {
            panels: panelChanges,
            accessories: accessoryChanges,
        },
    }
}

/**
 * Build the persisted order change-log summary by combining order-information
 * diffing and item-collection diffing into one storage contract.
 */
export function buildOrderChangeLogSummary(params: {
    before: OrderChangeLogComparableOrderInformation
    after: OrderChangeLogComparableOrderInformation
    beforeItems: OrderChangeLogComparableItem[]
    afterItems: OrderChangeLogComparableItem[]
}): OrderChangeLogSummaryJson {
    // Step 1: build header-field changes.
    const orderInformationChanges = buildOrderInformationChanges({
        before: params.before,
        after: params.after,
    })
    // Step 2: build item-level changes and summary flags.
    const itemChanges = buildOrderItemChanges({
        beforeItems: params.beforeItems,
        afterItems: params.afterItems,
    })

    // Step 3: merge the two domains into the single persisted summary payload.
    return {
        orderInformationChanges,
        ...itemChanges,
    }
}
