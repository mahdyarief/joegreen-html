/**
 * ListBcProductionOrderLinesDropdownUseCase - matched BC Production Order lines for QR generation.
 */
import { QueryTypes } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import {
    BcProductionOrderLinesDropdownQueryDto,
    BcProductionOrderLinesDropdownQuerySchema,
} from '../../schemas/DropdownSchema'
import { BC_SYNC, getQrBundleMaxPcsByThickness, getQrBundleMinPcsByThickness } from '../../constants/AppConstants'
import { resolveDropdownPageSize } from './helpers/DropdownPageSizeHelper'

interface BcProductionOrderLineDropdownRow {
    id: string
    prodOrderNo: string
    lineNo: number
    itemNo: string | null
    description: string | null
    description2: string | null
    quantity: string | number | null
    uom: string | null
    uom2nd: string | null
    quantity2nd: string | number | null
    finishedQuantity: string | number | null
    remainingQuantity: string | number | null
    locationCode: string | null
    ItemId: string
    ProductMasterId: string
    itemCode: string
    lengthMm: string | number | null
    productCode: string
    productName: string
    displaySpecification: string | null
    productThicknessMm: number | null
}

interface BcProductionOrderLineDropdownItem {
    id: string
    label: string
    prodOrderNo: string
    lineNo: number
    itemNo: string | null
    description: string | null
    description2: string | null
    quantity: number | null
    uom: string | null
    uom2nd: string | null
    quantity2nd: number | null
    finishedQuantity: number | null
    remainingQuantity: number | null
    locationCode: string | null
    ItemId: string
    ProductMasterId: string
    itemCode: string
    lengthMm: number | null
    productCode: string
    productName: string
    displaySpecification: string | null
    minPcsPerBundle: number | null
    maxPcsPerBundle: number | null
}

/**
 * Convert DB decimal/string output into the numeric shape promised by Swagger/SDK.
 *
 * @param value - Raw DB value from DECIMAL or numeric columns.
 * @returns Number value, or null when not numeric.
 */
function toNumberOrNull(value: string | number | null): number | null {
    if (value == null) return null
    const numericValue = Number(value)
    return Number.isFinite(numericValue) ? numericValue : null
}

/**
 * Dropdown use case for BC Production Order lines eligible for QR generation.
 */
export class ListBcProductionOrderLinesDropdownUseCase {
    /**
     * List active, locally matched BC Production Order lines for Create QR.
     *
     * @param query - Dropdown filters and page size.
     * @returns Dropdown rows with local Item/Product mapping snapshots.
     */
    async execute(query: unknown): Promise<BcProductionOrderLineDropdownItem[]> {
        const dto = validate(
            BcProductionOrderLinesDropdownQuerySchema,
            query
        ) as BcProductionOrderLinesDropdownQueryDto
        const pageSize = resolveDropdownPageSize(dto.pageSize)

        // Step 1: build selective predicates to keep the dropdown query index-friendly.
        const whereSql: string[] = [
            'line.isActiveFromBc = TRUE',
            'line.localMatchStatus = :matchedStatus',
            'line.ItemId IS NOT NULL',
            'line.ProductMasterId IS NOT NULL',
        ]
        const replacements: Record<string, unknown> = {
            limit: pageSize,
            matchedStatus: BC_SYNC.LOCAL_MATCH_STATUS.MATCHED,
        }

        if (dto.ItemId) {
            whereSql.push('line.ItemId = :ItemId')
            replacements.ItemId = dto.ItemId
        }

        if (dto.ProductMasterId) {
            whereSql.push('line.ProductMasterId = :ProductMasterId')
            replacements.ProductMasterId = dto.ProductMasterId
        }

        if (dto.hasPositiveRemainingQuantity === true) {
            whereSql.push('line.remainingQuantity > 0')
        }

        if (dto.hasPositiveRemainingQuantity === false) {
            whereSql.push('line.remainingQuantity <= 0')
        }

        if (dto.search) {
            whereSql.push(`(
                line.prodOrderNo LIKE :search
                OR line.itemNo LIKE :search
                OR line.description LIKE :search
                OR line.description2 LIKE :search
            )`)
            replacements.search = `%${dto.search}%`
        }

        // Step 2: join only the local Item/Product fields needed by the FE dropdown.
        const rows: BcProductionOrderLineDropdownRow[] =
            await DB_PRIMARY.sequelize.query<BcProductionOrderLineDropdownRow>(
            `
            SELECT
                line.id,
                line.prodOrderNo,
                line.lineNo,
                line.itemNo,
                line.description,
                line.description2,
                line.quantity,
                line.uom,
                line.uom2nd,
                line.quantity2nd,
                line.finishedQuantity,
                line.remainingQuantity,
                line.locationCode,
                line.ItemId,
                line.ProductMasterId,
                item.itemCode,
                item.lengthMm AS lengthMm,
                product.code AS productCode,
                product.name AS productName,
                product.displaySpecification,
                product.thicknessMm AS productThicknessMm
            FROM tb_bc_released_prod_order_lines line
            INNER JOIN tb_item item
                ON item.id = line.ItemId
            INNER JOIN tb_product_master product
                ON product.id = line.ProductMasterId
                AND product.category = 'PANEL'
                AND product.status = 'PUBLISHED'
                AND product.deletedAt IS NULL
            WHERE ${whereSql.join('\n                AND ')}
            ORDER BY line.prodOrderNo DESC, line.lineNo ASC
            LIMIT :limit
            `,
            {
                replacements,
                type: QueryTypes.SELECT,
            }
        )

        // Step 3: normalize decimal values and build the display label.
        return rows.map((row) => {
            const { productThicknessMm, ...option } = row

            // Bundle guidance uses the matched local master, not raw BC thickness or remaining quantity.
            return {
                ...option,
                minPcsPerBundle: getQrBundleMinPcsByThickness(productThicknessMm),
                maxPcsPerBundle: getQrBundleMaxPcsByThickness(productThicknessMm),
                quantity: toNumberOrNull(row.quantity),
                quantity2nd: toNumberOrNull(row.quantity2nd),
                finishedQuantity: toNumberOrNull(row.finishedQuantity),
                remainingQuantity: toNumberOrNull(row.remainingQuantity),
                lengthMm: toNumberOrNull(row.lengthMm),
                label: [
                    row.prodOrderNo,
                    `Line ${row.lineNo}`,
                    row.itemNo,
                    row.description,
                ].filter(Boolean).join(' - '),
            }
        })
    }
}

export const listBcProductionOrderLinesDropdownUseCase =
    new ListBcProductionOrderLinesDropdownUseCase()
