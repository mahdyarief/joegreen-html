/**
 * ItemHelper - Shared helper utilities for Item features
 */
import { ITEM, PRODUCT_MASTER } from '../constants/AppConstants'
import { badRequest } from './ErrorHelper'
import { ProductMasterModel } from '../models/ProductMasterModel'
import { generatePanelWireTail } from './ProductWireHelper'

const { PX_STANDARD_LENGTHS, CODE_SEGMENT_PAD, PANEL_PREFIX_BY_TYPE } = ITEM

interface ItemAreaInput {
    category?: string | null
    widthMm?: number | null
    lengthMm?: number | null
    stockPcs?: number | null
}

/**
 * Calculate total area (m2) for panel items.
 * Returns null when input is incomplete or non-panel.
 */
export function calculateTotalAreaM2(input: ItemAreaInput): number | null {
    if (input.category !== 'PANEL') {
        return null
    }

    if (
        input.widthMm == null ||
        input.lengthMm == null ||
        input.stockPcs == null
    ) {
        return null
    }

    const area = (input.widthMm / 1000) * (input.lengthMm / 1000) * input.stockPcs
    // Round to 2 decimal places to avoid floating point precision issues (e.g. 7.199999999999999)
    return Math.round(area * 100) / 100
}

/**
 * Left-pad a number with zeros to a fixed length.
 */
function pad(value: number, length: number): string {
    return String(value).padStart(length, '0')
}

/**
 * Resolve the prefix used in the item code.
 * For PX, use PS/PC based on standard lengths; otherwise use panelType as-is.
 */
function resolvePanelPrefix(panelType: string, lengthMm: number): string {
    const prefixConfig = (PANEL_PREFIX_BY_TYPE as Record<string, { STANDARD: string; CUSTOM: string }>)[panelType]
    if (!prefixConfig) {
        throw badRequest('ProductItemInvalid')
    }

    return (PX_STANDARD_LENGTHS as readonly number[]).includes(lengthMm)
        ? prefixConfig.STANDARD
        : prefixConfig.CUSTOM
}

/**
 * Assert required panel fields exist before generating the code.
 * Throws a translated badRequest on missing fields.
 */
function assertPanelFields(product: ProductMasterModel) {
    const requiredFields: Array<keyof ProductMasterModel> = [
        'panelType',
        'thicknessMm',
        'diameterMm',
        'hollowCount',
        'widthMm',
        'wireType',
        'wiredCode',
    ]

    for (const field of requiredFields) {
        if ((product as any)[field] == null) {
            throw badRequest('ProductItemInvalid')
        }
    }
}

/**
 * Generate item code from Product Master and length.
 * - PANEL: derived from dimensions + length
 * - ACCESSORY: reuse product master code
 *
 * @param product - Product master model instance.
 * @param lengthMm - Panel length in mm; must be null for accessories.
 * @returns Item code string.
 *
 * @throws badRequest('PanelLengthRequired') when PANEL length is missing.
 * @throws badRequest('ProductItemInvalid') when required panel fields are missing.
 */
export function generateItemCode(product: ProductMasterModel, lengthMm: number | null): string {
    if (product.category === PRODUCT_MASTER.CATEGORY.ACCESSORY) {
        return product.code
    }

    if (lengthMm == null) {
        throw badRequest('PanelLengthRequired')
    }

    assertPanelFields(product)

    const prefix = resolvePanelPrefix(product.panelType!, lengthMm)
    const thickness = pad(product.thicknessMm!, CODE_SEGMENT_PAD.THICKNESS)
    const diameter = pad(product.diameterMm!, CODE_SEGMENT_PAD.DIAMETER)
    const hollow = pad(product.hollowCount!, CODE_SEGMENT_PAD.HOLLOW)
    const width = pad(product.widthMm!, CODE_SEGMENT_PAD.WIDTH)
    const length = pad(lengthMm, CODE_SEGMENT_PAD.LENGTH)
    const wireTail = generatePanelWireTail(product.wireType!, product.wiredCode)

    return `${prefix}${thickness}${diameter}${hollow}${width}${length}${wireTail}`
}
