/**
 * OrderSnapshotHelper - DRY snapshot builder for Create & Update Order
 */
import { createHash } from 'crypto'
import { ProductMasterModel } from '../../../models/ProductMasterModel'
import { PRODUCT_MASTER } from '../../../constants/AppConstants'
import { calculateItemWeight } from './OrderWeightHelper'
import { generateItemCode } from '../../../helpers/ItemHelper'

export interface OrderItemInput {
    ProductMasterId: string
    BcBlanketSalesOrderLineId?: string | null
    bcBlanketOrderNo?: string | null
    bcBlanketOrderLineNo?: number | null
    bcBlanketOrderLineItemNo?: string | null
    lengthMm?: number
    quantity: number
    displayOrder: number
}

export interface OrderItemSnapshot {
    ProductMasterId: string
    BcBlanketSalesOrderLineId: string | null
    bcBlanketOrderNo: string | null
    bcBlanketOrderLineNo: number | null
    bcBlanketOrderLineItemNo: string | null
    itemHash: string
    snapProductCode: string
    snapProductName: string
    snapDescription: string | null
    snapDisplaySpecification: string | null
    category: string
    // Panel
    snapWidthMm: number | null
    snapDryWeightPerM2: number | null
    lengthMm: number | null
    // Accessory
    snapUnitOfMeasure: string | null
    snapUnitWeightKg: number | null
    // Calculated
    quantity: number
    displayOrder: number
    totalWeightKg: number
    // Future
    ItemId: null
    itemCode: string
}

/**
 * Generate MD5 hash for item uniqueness
 * Input: ProductMasterId|lengthMm (NULL becomes '0')
 */
export function generateItemHash(productMasterId: string, lengthMm: number | null | undefined): string {
    const lengthPart = lengthMm != null ? String(lengthMm) : '0'
    const input = `${productMasterId}|${lengthPart}`
    return createHash('md5').update(input).digest('hex')
}

/**
 * Build order item snapshot from ProductMaster and input.
 * Create/update omit BSO line inputs, leaving references null for new identities;
 * retained historical references are preserved by the update reconcile path.
 */
export function buildOrderItemSnapshot(
    product: ProductMasterModel,
    input: OrderItemInput
): OrderItemSnapshot {
    const isPanel = product.category === PRODUCT_MASTER.CATEGORY.PANEL
    const lengthForCode = isPanel ? (input.lengthMm ?? null) : null

    // Calculate weight
    const totalWeightKg = calculateItemWeight(
        product.category,
        input.quantity,
        {
            dryWeightPerM2: product.dryWeightPerM2 ?? undefined,
            widthMm: product.widthMm ?? undefined,
            lengthMm: input.lengthMm,
            unitWeightKg: product.unitWeightKg ?? undefined,
        }
    )

    return {
        ProductMasterId: product.id,
        BcBlanketSalesOrderLineId: input.BcBlanketSalesOrderLineId ?? null,
        bcBlanketOrderNo: input.bcBlanketOrderNo ?? null,
        bcBlanketOrderLineNo: input.bcBlanketOrderLineNo ?? null,
        bcBlanketOrderLineItemNo: input.bcBlanketOrderLineItemNo ?? null,
        itemHash: generateItemHash(product.id, input.lengthMm),
        snapProductCode: product.code,
        snapProductName: product.name,
        snapDescription: product.description,
        snapDisplaySpecification: product.displaySpecification,
        category: product.category,
        // Panel fields
        snapWidthMm: isPanel ? product.widthMm : null,
        snapDryWeightPerM2: isPanel ? Number(product.dryWeightPerM2) : null,
        lengthMm: isPanel && input.lengthMm ? input.lengthMm : null,
        // Accessory fields
        snapUnitOfMeasure: !isPanel ? product.unitOfMeasure : null,
        snapUnitWeightKg: !isPanel ? Number(product.unitWeightKg) : null,
        // Calculated
        quantity: input.quantity,
        displayOrder: input.displayOrder,
        totalWeightKg,
        // Future (always null on create)
        ItemId: null,
        itemCode: generateItemCode(product, lengthForCode),
    }
}

/**
 * Build all order item snapshots and calculate total weight
 */
export function buildOrderItemSnapshots(
    products: Map<string, ProductMasterModel>,
    items: OrderItemInput[]
): { snapshots: OrderItemSnapshot[]; totalWeightKg: number } {
    const snapshots: OrderItemSnapshot[] = []
    let totalWeightKg = 0

    for (const item of items) {
        const product = products.get(item.ProductMasterId)!
        const snapshot = buildOrderItemSnapshot(product, item)
        snapshots.push(snapshot)
        totalWeightKg += snapshot.totalWeightKg
    }

    // Round total
    totalWeightKg = Math.round(totalWeightKg * 100) / 100

    return { snapshots, totalWeightKg }
}
