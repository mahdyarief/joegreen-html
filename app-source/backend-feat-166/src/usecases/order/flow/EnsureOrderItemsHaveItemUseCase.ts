/**
 * EnsureOrderItemsHaveItemUseCase - Create missing Item records for PANEL order items
 * and backfill ItemId/itemCode on OrderItem rows.
 */
import { v7 as uuidv7 } from 'uuid'
import { Op, Transaction } from 'sequelize'
import { PRODUCT_MASTER } from '../../../constants/AppConstants'
import { badRequest } from '../../../helpers/ErrorHelper'
import { generateItemCode } from '../../../helpers/ItemHelper'

interface EnsureOrderItemsHaveItemParams {
    orderId: number
    transaction?: Transaction
}

interface EnsureOrderItemsHaveItemResult {
    createdItemCount: number
    updatedOrderItemCount: number
}

type UniqueEntry = { ProductMasterId: string; lengthMm: number | null }
type ItemCodeMeta = { ProductMasterId: string; lengthMm: number }
type ItemUpdateRow = {
    itemId: string
    itemCode: string
    ProductMasterId: string
    lengthMm: number
}

export class EnsureOrderItemsHaveItemUseCase {
    /**
     * Ensure Item records exist for PANEL order items and backfill ItemId/itemCode.
     * - Only runs for panel items whose ItemId/itemCode are still NULL.
     * - Creates missing Item rows idempotently.
     * - Updates OrderItem rows in a single bulk UPDATE for efficiency.
     *
     * @param params - Execution parameters.
     * @param params.orderId - Target order ID.
     * @param params.transaction - Optional Sequelize transaction.
     * @returns Summary of created items and updated order items.
     */
    async execute(
        params: EnsureOrderItemsHaveItemParams
    ): Promise<EnsureOrderItemsHaveItemResult> {
        const { orderId, transaction } = params
        const { OrderItem, ProductMaster, Item, sequelize } = DB_PRIMARY

        // 1) Fetch panel order items that still lack ItemId/itemCode
        const orderItems = await OrderItem.findAll({
            where: {
                OrderId: orderId,
                category: PRODUCT_MASTER.CATEGORY.PANEL,
                ItemId: null,
            },
            attributes: ['id', 'ProductMasterId', 'lengthMm'],
            transaction,
        })

        if (orderItems.length === 0) {
            return { createdItemCount: 0, updatedOrderItemCount: 0 }
        }

        // 2) Deduplicate by (ProductMasterId + lengthMm)
        const uniqueEntries = this.buildUniqueEntries(orderItems)
        const productIds = uniqueEntries.map(entry => entry.ProductMasterId)

        // 3) Load product masters needed for validation + code generation
        const products = await ProductMaster.findAll({
            where: { id: { [Op.in]: productIds } },
            attributes: [
                'id',
                'category',
                'status',
                'panelType',
                'thicknessMm',
                'diameterMm',
                'hollowCount',
                'widthMm',
                'wireType',
                'wiredCode',
                'minLengthMm',
                'maxLengthMm',
                'lengthStepMm',
            ],
            transaction,
        })

        // 3a) Build quick lookup map by ProductMasterId
        const productMap = this.buildProductMap(products)

        // 4) Map itemCode -> (ProductMasterId, lengthMm)
        const itemCodeMap = this.buildItemCodeMap(uniqueEntries, productMap)

        // 4b) Collect all item codes for bulk operations
        const itemCodes = Array.from(itemCodeMap.keys())

        // 5) Bulk lookup existing items by code
        const existingItems = (await Item.findAll({
            where: { itemCode: { [Op.in]: itemCodes } },
            attributes: ['id', 'itemCode'],
            transaction,
        })) as Array<{ itemCode: string }>

        // 5a) Track which codes already exist
        const existingCodeSet = new Set(existingItems.map((item: { itemCode: string }) => item.itemCode))

        // 6) Bulk create missing items (idempotent)
        const createRows = this.buildCreateRows(itemCodes, itemCodeMap, existingCodeSet)

        // 6a) Insert only missing items, ignore duplicates for safety
        if (createRows.length > 0) {
            await Item.bulkCreate(createRows, {
                transaction,
                ignoreDuplicates: true,
            })
        }

        // 7) Fetch all items to build code -> id map
        const allItems = (await Item.findAll({
            where: { itemCode: { [Op.in]: itemCodes } },
            attributes: ['id', 'itemCode'],
            transaction,
        })) as Array<{ id: string; itemCode: string }>

        // 7a) Map itemCode -> ItemId
        const itemIdByCode = this.buildItemIdByCode(allItems)

        // 8) Backfill OrderItem.ItemId and OrderItem.itemCode (single bulk UPDATE)
        // Uses MySQL NULL-safe equality (<=>) to match lengthMm (can be null).
        const updates = this.buildUpdateRows(itemCodeMap, itemIdByCode)

        // 8a) Build CASE expressions once and execute a single UPDATE
        let updatedOrderItemCount = 0
        if (updates.length > 0) {
            const { sql, replacements } = this.buildBulkUpdateQuery(updates, orderId)
            // 8c) Execute raw bulk update to avoid per-row updates
            const [result] = await sequelize.query(
                sql,
                {
                    replacements: {
                        ...replacements,
                        category: PRODUCT_MASTER.CATEGORY.PANEL,
                    },
                    transaction,
                }
            )

            // 8d) Normalize affectedRows result
            if (result && typeof (result as any).affectedRows === 'number') {
                updatedOrderItemCount = (result as any).affectedRows
            }
        }

        // 9) Return summary for observability/caller logic
        return {
            createdItemCount: createRows.length,
            updatedOrderItemCount,
        }
    }

    /**
     * Normalize length to number or null.
     *
     * @param value - Raw length value.
     * @returns Normalized number or null.
     */
    private normalizeLengthMm(value: unknown): number | null {
        return value != null ? Number(value) : null
    }

    /**
     * Build unique entries for (ProductMasterId, lengthMm).
     *
     * @param orderItems - Order items with ProductMasterId and lengthMm.
     * @returns Unique entries list.
     */
    private buildUniqueEntries(
        orderItems: Array<{ ProductMasterId: string; lengthMm: unknown }>
    ): UniqueEntry[] {
        const uniqueMap = new Map<string, UniqueEntry>()
        for (const item of orderItems) {
            const lengthMm = this.normalizeLengthMm(item.lengthMm)
            const key = `${item.ProductMasterId}|${lengthMm ?? 'null'}`
            if (!uniqueMap.has(key)) {
                uniqueMap.set(key, { ProductMasterId: item.ProductMasterId, lengthMm })
            }
        }
        return Array.from(uniqueMap.values())
    }

    /**
     * Build lookup map for ProductMaster by id.
     *
     * @param products - Product list.
     * @returns Map keyed by product id.
     */
    private buildProductMap(products: Array<{ id: string }>): Map<string, any> {
        return new Map(products.map((p: any) => [p.id, p]))
    }

    /**
     * Validate product + length and map itemCode -> (ProductMasterId, lengthMm).
     *
     * @param uniqueEntries - Unique product/length combinations.
     * @param productMap - Product lookup map.
     * @returns Map of itemCode to item metadata.
     */
    private buildItemCodeMap(
        uniqueEntries: UniqueEntry[],
        productMap: Map<string, any>
    ): Map<string, ItemCodeMeta> {
        const itemCodeMap = new Map<string, ItemCodeMeta>()
        for (const entry of uniqueEntries) {
            const product = productMap.get(entry.ProductMasterId)
            if (!product) {
                throw badRequest('ProductItemInvalid')
            }
            if (product.status !== PRODUCT_MASTER.STATUS.PUBLISHED) {
                throw badRequest('ProductNotPublished')
            }
            if (entry.lengthMm == null) {
                throw badRequest('PanelLengthRequired')
            }
            const itemCode = generateItemCode(product, entry.lengthMm)
            itemCodeMap.set(itemCode, {
                ProductMasterId: entry.ProductMasterId,
                lengthMm: entry.lengthMm,
            })
        }
        return itemCodeMap
    }

    /**
     * Build Item rows to insert for item codes that do not exist yet.
     *
     * @param itemCodes - All item codes for this order.
     * @param itemCodeMap - Item code metadata map.
     * @param existingCodes - Set of already existing item codes.
     * @returns Item rows to insert.
     */
    private buildCreateRows(
        itemCodes: string[],
        itemCodeMap: Map<string, ItemCodeMeta>,
        existingCodes: Set<string>
    ) {
        return itemCodes
            .filter(code => !existingCodes.has(code))
            .map(code => {
                const meta = itemCodeMap.get(code)!
                return {
                    id: uuidv7(),
                    ProductMasterId: meta.ProductMasterId,
                    itemCode: code,
                    lengthMm: meta.lengthMm,
                    stockPcs: 0,
                }
            })
    }

    /**
     * Build lookup map for Item id by itemCode.
     *
     * @param items - Item rows fetched from DB.
     * @returns Map of itemCode to Item ID.
     */
    private buildItemIdByCode(items: Array<{ id: string; itemCode: string }>) {
        return new Map(items.map(item => [item.itemCode, item.id]))
    }

    /**
     * Build update rows for bulk backfill (itemId + itemCode).
     *
     * @param itemCodeMap - Item code metadata map.
     * @param itemIdByCode - Map of itemCode to Item ID.
     * @returns Rows to be used for bulk update.
     */
    private buildUpdateRows(
        itemCodeMap: Map<string, ItemCodeMeta>,
        itemIdByCode: Map<string, string>
    ): ItemUpdateRow[] {
        return Array.from(itemCodeMap.entries())
            .map(([itemCode, meta]) => {
                const itemId = itemIdByCode.get(itemCode)
                if (!itemId) {
                    return null
                }
                return {
                    itemId,
                    itemCode,
                    ProductMasterId: meta.ProductMasterId,
                    lengthMm: meta.lengthMm,
                }
            })
            .filter(Boolean) as ItemUpdateRow[]
    }

    /**
     * Build raw SQL and replacements for a single bulk UPDATE on tb_order_item.
     * Uses MySQL NULL-safe equality (<=>) to match lengthMm.
     *
     * @param updates - Update rows containing itemId/itemCode mappings.
     * @param orderId - Target order ID.
     * @returns SQL string and replacements map.
     */
    private buildBulkUpdateQuery(updates: ItemUpdateRow[], orderId: number) {
        const itemIdCases: string[] = []
        const itemCodeCases: string[] = []
        const replacements: Record<string, unknown> = { orderId }

        updates.forEach((row, idx) => {
            const pmKey = `pm_${idx}`
            const lenKey = `len_${idx}`
            const itemIdKey = `itemId_${idx}`
            const itemCodeKey = `itemCode_${idx}`

            replacements[pmKey] = row.ProductMasterId
            replacements[lenKey] = row.lengthMm
            replacements[itemIdKey] = row.itemId
            replacements[itemCodeKey] = row.itemCode

            itemIdCases.push(
                `WHEN ProductMasterId = :${pmKey} AND lengthMm <=> :${lenKey} THEN :${itemIdKey}`
            )
            itemCodeCases.push(
                `WHEN ProductMasterId = :${pmKey} AND lengthMm <=> :${lenKey} THEN :${itemCodeKey}`
            )
        })

        return {
            sql: `
                UPDATE tb_order_item
                SET
                    ItemId = CASE ${itemIdCases.join(' ')} ELSE ItemId END,
                    itemCode = CASE ${itemCodeCases.join(' ')} ELSE itemCode END
                WHERE
                    OrderId = :orderId
                    AND category = :category
            `,
            replacements,
        }
    }
}

export const ensureOrderItemsHaveItemUseCase =
    new EnsureOrderItemsHaveItemUseCase()
