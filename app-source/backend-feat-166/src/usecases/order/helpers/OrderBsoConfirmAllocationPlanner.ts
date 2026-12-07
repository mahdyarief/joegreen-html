import { QueryTypes, Transaction } from 'sequelize'

import { ORDER, PRODUCT_MASTER } from '../../../constants/AppConstants'
import { badRequest } from '../../../helpers/ErrorHelper'
import type { OrderBsoConfirmMappingFailureDetails } from '../../../types/OrderBsoConfirm'
import {
    buildBsoLineAvailabilityKey,
    fetchBsoLineAvailabilities,
    OrderBsoLineAvailabilityInput,
} from './OrderBsoAvailabilityHelper'

const INSUFFICIENT_ITEMS_LIMIT = 20

type ConfirmAllocationOrderRow = {
    id: number
    orderCode: string
    ProjectId: string
    bcBlanketOrderNo: string | null
}

type ConfirmAllocationOrderItemRow = {
    id: string
    ProductMasterId: string
    snapProductCode: string
    snapProductName: string
    snapDisplaySpecification: string | null
    itemCode: string | null
    category: string
    quantity: number | string
    snapWidthMm: number | string | null
    lengthMm: number | string | null
    displayOrder: number | string
    snapUnitOfMeasure: string | null
}

type ConfirmAllocationJoinedRow = ConfirmAllocationOrderRow & {
    orderItemId: string
    ProductMasterId: string
    snapProductCode: string
    snapProductName: string
    snapDisplaySpecification: string | null
    itemCode: string | null
    category: string
    quantity: number | string
    snapWidthMm: number | string | null
    lengthMm: number | string | null
    displayOrder: number | string
    snapUnitOfMeasure: string | null
}

type ProjectBsoLineCandidateRow = {
    BcBlanketSalesOrderLineId: string
    ProductMasterId: string
    bcBlanketOrderNo: string
    bcBlanketOrderLineNo: number | string
    bcBlanketOrderLineItemNo: string | null
    lengthMm: number | string | null
    uom: string | null
    uom2nd: string | null
}

type GroupedOrderItem = ConfirmAllocationOrderItemRow & {
    requestedPrimaryQuantity: number
    requestedPcsQuantity: number
    allocationKey: string
    areaPerPcs: number | null
}

type CandidateWithAvailability = ProjectBsoLineCandidateRow & {
    blanketOrderLineNo: number
    availablePrimaryQuantity: number
    availablePcsQuantity: number | null
}

export type OrderBsoConfirmAllocatedEntry = {
    allocationKey: string
    representativeOrderItemId: string
    sourceOrderItemIds: string[]
    BcBlanketSalesOrderLineId: string
    blanketOrderNo: string
    blanketOrderLineNo: number
    bcBlanketOrderLineItemNo: string | null
    category: string
    quantity: number
    uomCode?: string
    quantity2nd?: number
    uom2ndCode?: string
}

export type OrderBsoConfirmInsufficientItem = {
    orderItemId: string
    productMasterId: string
    productCode: string
    productName: string
    displaySpecification: string | null
    itemCode: string | null
    lengthMm: number | null
    requestedPcs: number
    availablePcs: number
    shortagePcs: number
    uom2ndCode: string
    requestedQuantity: number
    availableQuantity: number
    shortageQuantity: number
    uomCode: string
}

export type OrderBsoConfirmAllocationSuccess = {
    ok: true
    order: ConfirmAllocationOrderRow
    entries: OrderBsoConfirmAllocatedEntry[]
}

export type OrderBsoConfirmAllocationFailure = {
    ok: false
    order: ConfirmAllocationOrderRow
    details: {
        summary: {
            totalItems: number
            fulfilledItems: number
            insufficientItems: number
            displayedInsufficientItems: number
            truncated: boolean
        }
        insufficientItems: OrderBsoConfirmInsufficientItem[]
    }
}

/** Missing mappings stop confirmation before any BC line-availability request. */
export type OrderBsoConfirmMappingFailure = {
    ok: false
    order: ConfirmAllocationOrderRow
    details: OrderBsoConfirmMappingFailureDetails
}

export type OrderBsoConfirmAllocationResult =
    | OrderBsoConfirmAllocationSuccess
    | OrderBsoConfirmAllocationFailure
    | OrderBsoConfirmMappingFailure

/** Normalize optional numeric DB values while preserving null as a meaningful key part. */
function normalizeNullableNumber(value: number | string | null | undefined): number | null {
    if (value == null) {
        return null
    }

    const numeric = Number(value)
    return Number.isFinite(numeric) ? numeric : null
}

/** Convert required numeric order/mapping values and fail early on corrupted snapshots. */
function toPositiveNumber(value: number | string | null | undefined): number {
    const numeric = Number(value)
    if (!Number.isFinite(numeric) || numeric <= 0) {
        throw badRequest('ProductItemInvalid')
    }

    return numeric
}

/** Keep BC decimal payloads stable and avoid floating-point noise in M2 quantities. */
function roundBcDecimal(value: number): number {
    return Number(value.toFixed(6))
}

/** Product + normalized length is the customer-facing identity used for FIFO allocation. */
function buildAllocationKey(ProductMasterId: string, lengthMm: number | null): string {
    return `${ProductMasterId}:${lengthMm ?? 'NULL'}`
}

/** Keep category checks centralized so panel-only quantity rules stay consistent. */
function isPanelCategory(category: string): boolean {
    return category === PRODUCT_MASTER.CATEGORY.PANEL
}

/** Panels are matched by product + length; non-panel items are matched by product only. */
function getOrderItemLength(item: Pick<ConfirmAllocationOrderItemRow, 'category' | 'lengthMm'>): number | null {
    return isPanelCategory(item.category) ? normalizeNullableNumber(item.lengthMm) : null
}

/** Normalize candidate BSO line length using the same identity rule as order items. */
function getCandidateLength(params: {
    candidate: ProjectBsoLineCandidateRow
    category: string
}): number | null {
    return isPanelCategory(params.category) ? normalizeNullableNumber(params.candidate.lengthMm) : null
}

/** Calculate one panel piece area in M2 for PC-to-primary-quantity conversion. */
function calculateAreaPerPcs(item: ConfirmAllocationOrderItemRow): number | null {
    if (!isPanelCategory(item.category)) {
        return null
    }

    const widthMm = toPositiveNumber(item.snapWidthMm)
    const lengthMm = toPositiveNumber(item.lengthMm)
    return roundBcDecimal((widthMm / 1000) * (lengthMm / 1000))
}

/** Enrich an order item with allocation quantities and its grouping key. */
function buildGroupedOrderItem(item: ConfirmAllocationOrderItemRow): GroupedOrderItem {
    const requestedPcsQuantity = toPositiveNumber(item.quantity)
    const areaPerPcs = calculateAreaPerPcs(item)
    const lengthMm = getOrderItemLength(item)
    const requestedPrimaryQuantity = areaPerPcs
        ? roundBcDecimal(requestedPcsQuantity * areaPerPcs)
        : requestedPcsQuantity

    return {
        ...item,
        requestedPrimaryQuantity,
        requestedPcsQuantity,
        allocationKey: buildAllocationKey(item.ProductMasterId, lengthMm),
        areaPerPcs,
    }
}

/** Split the set-based order/item join into one order header and ordered item rows. */
function mapJoinedRows(rows: ConfirmAllocationJoinedRow[]): {
    order: ConfirmAllocationOrderRow | null
    items: ConfirmAllocationOrderItemRow[]
} {
    const firstRow = rows[0]
    if (!firstRow) {
        return { order: null, items: [] }
    }

    return {
        order: {
            id: Number(firstRow.id),
            orderCode: firstRow.orderCode,
            ProjectId: firstRow.ProjectId,
            bcBlanketOrderNo: firstRow.bcBlanketOrderNo,
        },
        items: rows
            .filter((row) => row.orderItemId)
            .map((row) => ({
                id: row.orderItemId,
                ProductMasterId: row.ProductMasterId,
                snapProductCode: row.snapProductCode,
                snapProductName: row.snapProductName,
                snapDisplaySpecification: row.snapDisplaySpecification,
                itemCode: row.itemCode,
                category: row.category,
                quantity: row.quantity,
                snapWidthMm: row.snapWidthMm,
                lengthMm: row.lengthMm,
                displayOrder: row.displayOrder,
                snapUnitOfMeasure: row.snapUnitOfMeasure,
            })),
    }
}

/** Load the order header and all order items in one query to avoid N+1 reads. */
async function loadOrderAndItems(
    orderId: number,
    transaction?: Transaction
): Promise<{ order: ConfirmAllocationOrderRow; items: ConfirmAllocationOrderItemRow[] }> {
    const { sequelize } = DB_PRIMARY
    const rows = await sequelize.query<ConfirmAllocationJoinedRow>(
        `
        SELECT
            o.id,
            o.orderCode,
            o.ProjectId,
            o.bcBlanketOrderNo,
            oi.id AS orderItemId,
            oi.ProductMasterId,
            oi.snapProductCode,
            oi.snapProductName,
            oi.snapDisplaySpecification,
            oi.itemCode,
            oi.category,
            oi.quantity,
            oi.snapWidthMm,
            oi.lengthMm,
            oi.displayOrder,
            oi.snapUnitOfMeasure
        FROM tb_order o
        LEFT JOIN tb_order_item oi
            ON oi.OrderId = o.id
        WHERE o.id = :orderId
        ORDER BY oi.displayOrder ASC, oi.id ASC
        `,
        {
            replacements: { orderId },
            type: QueryTypes.SELECT,
            transaction,
        }
    )
    const { order, items } = mapJoinedRows(rows)
    if (!order) {
        throw badRequest('OrderNotFound')
    }
    if (!items.length) {
        throw badRequest('ProductItemInvalid')
    }

    return { order, items }
}

/** Load all active Project-BSO candidate lines for the order products in one query. */
async function loadProjectBsoLineCandidates(params: {
    projectId: string
    blanketOrderNo: string
    productMasterIds: string[]
    transaction?: Transaction
}): Promise<ProjectBsoLineCandidateRow[]> {
    if (params.productMasterIds.length === 0) {
        return []
    }

    const { sequelize } = DB_PRIMARY
    return sequelize.query<ProjectBsoLineCandidateRow>(
        `
        SELECT
            pbslp.BcBlanketSalesOrderLineId,
            pbslp.ProductMasterId,
            pbslp.bcBlanketOrderNo,
            pbslp.bcBlanketOrderLineNo,
            pbslp.bcBlanketOrderLineItemNo,
            pbslp.lengthMm,
            bsol.uom,
            bsol.uom2nd
        FROM tb_project_bso_line_product pbslp
        LEFT JOIN tb_bc_blanket_sales_order_lines bsol
            ON bsol.id = pbslp.BcBlanketSalesOrderLineId
        WHERE pbslp.ProjectId = :projectId
          AND pbslp.bcBlanketOrderNo = :blanketOrderNo
          AND pbslp.ProductMasterId IN (:productMasterIds)
          AND pbslp.isActiveFromBc = TRUE
        ORDER BY pbslp.ProductMasterId ASC, pbslp.lengthMm ASC, pbslp.bcBlanketOrderLineNo ASC
        `,
        {
            replacements: {
                projectId: params.projectId,
                blanketOrderNo: params.blanketOrderNo,
                productMasterIds: params.productMasterIds,
            },
            type: QueryTypes.SELECT,
            transaction: params.transaction,
        }
    )
}

/** Group order items by the identity customers actually select: product plus panel length. */
function groupItemsByAllocationKey(items: GroupedOrderItem[]): Map<string, GroupedOrderItem[]> {
    const groupedItems = new Map<string, GroupedOrderItem[]>()
    for (const item of items) {
        const existingItems = groupedItems.get(item.allocationKey) ?? []
        existingItems.push(item)
        groupedItems.set(item.allocationKey, existingItems)
    }

    return groupedItems
}

/** Place candidate BSO lines into the same product/length buckets used by order items. */
function groupCandidatesByAllocationKey(params: {
    candidates: ProjectBsoLineCandidateRow[]
    itemsByProductMasterId: Map<string, GroupedOrderItem[]>
}): Map<string, ProjectBsoLineCandidateRow[]> {
    const groupedCandidates = new Map<string, ProjectBsoLineCandidateRow[]>()

    for (const candidate of params.candidates) {
        const item = params.itemsByProductMasterId.get(candidate.ProductMasterId)?.[0]
        if (!item) {
            continue
        }

        const key = buildAllocationKey(
            candidate.ProductMasterId,
            getCandidateLength({ candidate, category: item.category })
        )
        const existingCandidates = groupedCandidates.get(key) ?? []
        existingCandidates.push(candidate)
        groupedCandidates.set(key, existingCandidates)
    }

    return groupedCandidates
}

/** Build a product-level index used when normalizing candidate BSO line lengths. */
function buildItemsByProductMasterId(items: GroupedOrderItem[]): Map<string, GroupedOrderItem[]> {
    const itemsByProductMasterId = new Map<string, GroupedOrderItem[]>()
    for (const item of items) {
        const existingItems = itemsByProductMasterId.get(item.ProductMasterId) ?? []
        existingItems.push(item)
        itemsByProductMasterId.set(item.ProductMasterId, existingItems)
    }

    return itemsByProductMasterId
}

/** Attach BC availability to one BSO candidate and derive PC availability for panels. */
function toCandidateAvailability(params: {
    candidate: ProjectBsoLineCandidateRow
    availabilityByKey: Map<string, { availableQuantity: number }>
    areaPerPcs: number | null
}): CandidateWithAvailability {
    const blanketOrderLineNo = Number(params.candidate.bcBlanketOrderLineNo)
    if (!Number.isInteger(blanketOrderLineNo) || blanketOrderLineNo <= 0) {
        throw badRequest('OrderProjectBsoLineMappingRequired')
    }

    const availabilityKey = buildBsoLineAvailabilityKey({
        blanketOrderNo: params.candidate.bcBlanketOrderNo,
        blanketOrderLineNo,
    })
    const availablePrimaryQuantity = roundBcDecimal(
        params.availabilityByKey.get(availabilityKey)?.availableQuantity ?? 0
    )

    return {
        ...params.candidate,
        blanketOrderLineNo,
        availablePrimaryQuantity,
        availablePcsQuantity: params.areaPerPcs
            ? Math.floor(availablePrimaryQuantity / params.areaPerPcs)
            : availablePrimaryQuantity,
    }
}

/** Build the FE-facing shortage row while keeping BC line details out of the response. */
function buildInsufficientItem(params: {
    item: GroupedOrderItem
    availablePrimaryQuantity: number
    availablePcsQuantity: number
}): OrderBsoConfirmInsufficientItem {
    const availableQuantityPc = Math.max(0, Math.floor(params.availablePcsQuantity))
    const requestedQuantityPc = params.item.requestedPcsQuantity
    const availableQuantityPrimary = roundBcDecimal(Math.max(0, params.availablePrimaryQuantity))
    const requestedQuantityPrimary = params.item.requestedPrimaryQuantity
    const uom2ndCode = params.item.areaPerPcs ? 'PC' : (params.item.snapUnitOfMeasure || 'PC')

    return {
        orderItemId: params.item.id,
        productMasterId: params.item.ProductMasterId,
        productCode: params.item.snapProductCode,
        productName: params.item.snapProductName,
        displaySpecification: params.item.snapDisplaySpecification,
        itemCode: params.item.itemCode,
        lengthMm: getOrderItemLength(params.item),
        requestedPcs: requestedQuantityPc,
        availablePcs: availableQuantityPc,
        shortagePcs: Math.max(0, requestedQuantityPc - availableQuantityPc),
        uom2ndCode,
        requestedQuantity: requestedQuantityPrimary,
        availableQuantity: availableQuantityPrimary,
        shortageQuantity: roundBcDecimal(Math.max(0, requestedQuantityPrimary - availableQuantityPrimary)),
        uomCode: params.item.areaPerPcs ? 'M2' : (params.item.snapUnitOfMeasure || 'PC'),
    }
}

/**
 * Merge allocated quantity into one final staging entry per BSO line.
 *
 * This prevents duplicate BSO lines from being posted together while preserving
 * the representative local order item needed by current item-level logs.
 */
function addAllocatedEntry(
    entriesByLineKey: Map<string, OrderBsoConfirmAllocatedEntry>,
    params: {
        item: GroupedOrderItem
        candidate: CandidateWithAvailability
        allocatedPrimaryQuantity: number
        allocatedPcsQuantity: number
    }
) {
    const lineKey = buildBsoLineAvailabilityKey({
        blanketOrderNo: params.candidate.bcBlanketOrderNo,
        blanketOrderLineNo: params.candidate.blanketOrderLineNo,
    })
    const existingEntry = entriesByLineKey.get(lineKey)
    const quantity = roundBcDecimal(params.allocatedPrimaryQuantity)

    if (existingEntry) {
        existingEntry.quantity = roundBcDecimal(existingEntry.quantity + quantity)
        existingEntry.sourceOrderItemIds = [...new Set([...existingEntry.sourceOrderItemIds, params.item.id])]
        if (existingEntry.quantity2nd != null) {
            existingEntry.quantity2nd += params.allocatedPcsQuantity
        }
        return
    }

    entriesByLineKey.set(lineKey, {
        allocationKey: params.item.allocationKey,
        representativeOrderItemId: params.item.id,
        sourceOrderItemIds: [params.item.id],
        BcBlanketSalesOrderLineId: params.candidate.BcBlanketSalesOrderLineId,
        blanketOrderNo: params.candidate.bcBlanketOrderNo,
        blanketOrderLineNo: params.candidate.blanketOrderLineNo,
        bcBlanketOrderLineItemNo: params.candidate.bcBlanketOrderLineItemNo,
        category: params.item.category,
        quantity,
        uomCode: params.item.areaPerPcs ? 'M2' : (params.candidate.uom || params.item.snapUnitOfMeasure || undefined),
        ...(params.item.areaPerPcs
            ? {
                quantity2nd: params.allocatedPcsQuantity,
                uom2ndCode: params.candidate.uom2nd || 'PC',
            }
            : {}),
    })
}

/**
 * FIFO-allocate all order items in one product/length bucket across matching BSO lines.
 *
 * Panel allocation is performed in PC first, then converted back to M2, so the
 * final BC quantity never represents fractional pieces.
 */
function allocateItemsForKey(params: {
    items: GroupedOrderItem[]
    candidates: ProjectBsoLineCandidateRow[]
    availabilityByKey: Map<string, { availableQuantity: number }>
    entriesByLineKey: Map<string, OrderBsoConfirmAllocatedEntry>
}): OrderBsoConfirmInsufficientItem[] {
    const firstItem = params.items[0]
    if (!firstItem) {
        return []
    }

    const candidateStates = params.candidates
        .map((candidate) => toCandidateAvailability({
            candidate,
            availabilityByKey: params.availabilityByKey,
            areaPerPcs: firstItem.areaPerPcs,
        }))
        .filter((candidate) => candidate.availablePrimaryQuantity > 0)
    const insufficientItems: OrderBsoConfirmInsufficientItem[] = []

    for (const item of params.items) {
        let remainingPrimaryQuantity = item.requestedPrimaryQuantity
        let remainingPcsQuantity = item.requestedPcsQuantity
        let itemAvailablePrimaryQuantity = 0
        let itemAvailablePcsQuantity = 0

        for (const candidate of candidateStates) {
            if (remainingPcsQuantity <= 0 || remainingPrimaryQuantity <= 0) {
                break
            }
            if (candidate.availablePrimaryQuantity <= 0) {
                continue
            }

            const allocatedPcsQuantity = item.areaPerPcs
                ? Math.min(remainingPcsQuantity, Math.floor(candidate.availablePrimaryQuantity / item.areaPerPcs))
                : Math.min(remainingPcsQuantity, candidate.availablePrimaryQuantity)
            const allocatedPrimaryQuantity = item.areaPerPcs
                ? roundBcDecimal(allocatedPcsQuantity * item.areaPerPcs)
                : roundBcDecimal(allocatedPcsQuantity)
            if (allocatedPrimaryQuantity <= 0 || allocatedPcsQuantity <= 0) {
                continue
            }

            addAllocatedEntry(params.entriesByLineKey, {
                item,
                candidate,
                allocatedPrimaryQuantity,
                allocatedPcsQuantity,
            })
            candidate.availablePrimaryQuantity = roundBcDecimal(
                candidate.availablePrimaryQuantity - allocatedPrimaryQuantity
            )
            if (candidate.availablePcsQuantity != null) {
                candidate.availablePcsQuantity -= allocatedPcsQuantity
            }
            remainingPrimaryQuantity = roundBcDecimal(remainingPrimaryQuantity - allocatedPrimaryQuantity)
            remainingPcsQuantity = Math.max(0, remainingPcsQuantity - allocatedPcsQuantity)
            itemAvailablePrimaryQuantity = roundBcDecimal(itemAvailablePrimaryQuantity + allocatedPrimaryQuantity)
            itemAvailablePcsQuantity += allocatedPcsQuantity
        }

        if (remainingPcsQuantity > 0) {
            insufficientItems.push(buildInsufficientItem({
                item,
                availablePrimaryQuantity: itemAvailablePrimaryQuantity,
                availablePcsQuantity: itemAvailablePcsQuantity,
            }))
        }
    }

    return insufficientItems
}

/** Build the structured shortage response and cap returned detail rows for FE safety. */
function buildFailure(params: {
    order: ConfirmAllocationOrderRow
    items: GroupedOrderItem[]
    insufficientItems: OrderBsoConfirmInsufficientItem[]
}): OrderBsoConfirmAllocationFailure {
    const returnedItems = params.insufficientItems.slice(0, INSUFFICIENT_ITEMS_LIMIT)

    return {
        ok: false,
        order: params.order,
        details: {
            summary: {
                totalItems: params.items.length,
                fulfilledItems: params.items.length - params.insufficientItems.length,
                insufficientItems: params.insufficientItems.length,
                displayedInsufficientItems: returnedItems.length,
                truncated: params.insufficientItems.length > returnedItems.length,
            },
            insufficientItems: returnedItems,
        },
    }
}

/**
 * Report every missing identity in the counts, but expose only bounded display rows.
 * Items retain saved display order and contain no unverified quantity or BC line data.
 *
 * @param params.unmappedItems Full missing-item set, before response truncation.
 * @returns Mapping-only details; omitting quantity fields prevents a false shortage display.
 */
function buildMappingFailure(params: {
    order: ConfirmAllocationOrderRow
    totalItems: number
    unmappedItems: GroupedOrderItem[]
}): OrderBsoConfirmMappingFailure {
    const returnedItems = params.unmappedItems.slice(0, ORDER.BSO_CONFIRM.UNMAPPED_ITEMS_LIMIT)

    return {
        ok: false,
        order: params.order,
        details: {
            summary: {
                totalItems: params.totalItems,
                unmappedItems: params.unmappedItems.length,
                displayedUnmappedItems: returnedItems.length,
                truncated: params.unmappedItems.length > returnedItems.length,
            },
            unmappedItems: returnedItems.map((item) => ({
                orderItemId: item.id,
                productMasterId: item.ProductMasterId,
                productName: item.snapProductName,
                productCode: item.snapProductCode,
                displaySpecification: item.snapDisplaySpecification ?? null,
                itemCode: item.itemCode ?? null,
                lengthMm: getOrderItemLength(item),
            })),
        },
    }
}

/** Fetch BC availability only for candidate lines that actually match the order. */
async function loadAvailabilityByCandidate(
    candidates: ProjectBsoLineCandidateRow[]
): Promise<Map<string, { availableQuantity: number }>> {
    const lines: OrderBsoLineAvailabilityInput[] = candidates.map((candidate) => ({
        blanketOrderNo: candidate.bcBlanketOrderNo,
        blanketOrderLineNo: candidate.bcBlanketOrderLineNo,
    }))

    return fetchBsoLineAvailabilities({ lines })
}

/**
 * Build the confirm-time allocation plan.
 *
 * The function is read-only from the DB perspective and performs BC availability
 * calls outside the write transaction that later creates the outbox.
 * All item mappings must exist before availability is requested for any line.
 * A complete mapping does not guarantee sufficient quantity: only the subsequent
 * availability/FIFO stage can produce shortage details or final worker entries.
 */
export async function planOrderBsoConfirmAllocation(params: {
    orderId: number
    transaction?: Transaction
}): Promise<OrderBsoConfirmAllocationResult> {
    // Step 1: Read saved order identities and index the scoped active candidates once.
    const { order, items } = await loadOrderAndItems(params.orderId, params.transaction)
    if (!order.bcBlanketOrderNo) {
        throw badRequest('OrderProjectBsoRequired')
    }

    const groupedItems = items.map(buildGroupedOrderItem)
    const itemsByAllocationKey = groupItemsByAllocationKey(groupedItems)
    const itemsByProductMasterId = buildItemsByProductMasterId(groupedItems)
    const candidates = await loadProjectBsoLineCandidates({
        projectId: order.ProjectId,
        blanketOrderNo: order.bcBlanketOrderNo,
        productMasterIds: [...itemsByProductMasterId.keys()],
        transaction: params.transaction,
    })
    const candidatesByAllocationKey = groupCandidatesByAllocationKey({
        candidates,
        itemsByProductMasterId,
    })
    // Step 2: Validate all identities against the same candidate index used by FIFO.
    // A missing mapping is not a zero-availability shortage: no quantities are checked.
    const unmappedItems = groupedItems.filter(
        (item) => !candidatesByAllocationKey.get(item.allocationKey)?.length
    )
    if (unmappedItems.length > 0) {
        return buildMappingFailure({ order, totalItems: groupedItems.length, unmappedItems })
    }

    // Step 3: Only fully mapped orders request BC availability and allocate quantities.
    const matchedCandidates = [...itemsByAllocationKey.keys()].flatMap(
        (allocationKey) => candidatesByAllocationKey.get(allocationKey) ?? []
    )
    const availabilityByKey = await loadAvailabilityByCandidate(matchedCandidates)
    const entriesByLineKey = new Map<string, OrderBsoConfirmAllocatedEntry>()
    const insufficientItems: OrderBsoConfirmInsufficientItem[] = []

    for (const [allocationKey, allocationItems] of itemsByAllocationKey.entries()) {
        insufficientItems.push(...allocateItemsForKey({
            items: allocationItems,
            candidates: candidatesByAllocationKey.get(allocationKey) ?? [],
            availabilityByKey,
            entriesByLineKey,
        }))
    }

    // Step 4: A partial allocation is never dispatched; every item must be fulfilled.
    if (insufficientItems.length > 0) {
        return buildFailure({
            order,
            items: groupedItems,
            insufficientItems,
        })
    }

    return {
        ok: true,
        order,
        entries: [...entriesByLineKey.values()],
    }
}
