/**
 * ProductMasterHelper - Helper functions for Product Master code and spec generation
 */
import { Transaction } from 'sequelize'
import { PRODUCT_MASTER, WiredCodeType } from '../../constants/AppConstants'
import { CreatePanelProductMasterDto } from '../../schemas/ProductMasterSchema'
import { nextSequenceValue, formatSequenceCode } from '../../helpers/SequenceHelper'
import { generatePanelWireDisplay, generatePanelWireTail, isPanelPatternWireType } from '../../helpers/ProductWireHelper'

/**
 * Normalize wiredCode for PANEL inputs based on wireType.
 * - Pattern wire types: keep as-is (required by validation)
 * - Fixed non-wire variants: default to '00' when null/undefined
 *
 * @param wireType - Panel wire type
 * @param wiredCode - Wired code (nullable/optional)
 */
export function normalizePanelWiredCode(
    wireType: CreatePanelProductMasterDto['wireType'] | undefined,
    wiredCode?: WiredCodeType | null
): WiredCodeType | undefined | null {
    if (!wireType) return wiredCode
    if (isPanelPatternWireType(wireType)) return wiredCode
    return wiredCode ?? '00'
}

/**
 * Generate PANEL product code from dimension fields
 * Format: {panelPrefix}{thickness:3}{diameter:2}{hollow:2}{width:3}XXXX{wireTail}
 * Example: PX1006407600XXXXW30
 * 
 * No DB access required
 */
export function generatePanelCode(dto: CreatePanelProductMasterDto): string {
    const panelPrefix = PRODUCT_MASTER.PANEL_PREFIX[dto.panelType]
    const thickness = String(dto.thicknessMm).padStart(3, '0')
    const diameter = String(dto.diameterMm).padStart(2, '0')
    const hollow = String(dto.hollowCount).padStart(2, '0')
    const width = String(dto.widthMm).padStart(3, '0')
    const wireTail = generatePanelWireTail(dto.wireType, dto.wiredCode)

    return `${panelPrefix}${thickness}${diameter}${hollow}${width}XXXX${wireTail}`
}

/**
 * Generate display specification for PANEL.
 * Format: {thickness} x {diameter} x {hollow} x {width} mm ({wireTail})
 * Example: 100 x 64 x 7 x 600 mm (W30)
 * 
 * No DB access required
 */
export function generatePanelDisplaySpec(dto: CreatePanelProductMasterDto): string {
    const wiredDisplay = generatePanelWireDisplay(dto.wireType, dto.wiredCode)
    return `${dto.thicknessMm} x ${dto.diameterMm} x ${dto.hollowCount} x ${dto.widthMm} mm (${wiredDisplay})`
}

/**
 * Generate ACCESSORY product code using sequence
 * Format: 2{sequence:7}
 * Example: 20000001
 * 
 * Uses centralized SequenceHelper for race-condition safe generation
 */
export async function generateAccessoryCode(transaction: Transaction): Promise<string> {
    const value = await nextSequenceValue(
        PRODUCT_MASTER.ACCESSORY_SEQUENCE_NAME,
        '0', // Global sequence (never reset)
        transaction
    )

    // Format: 2 + 7 digit padded number (no separator)
    return formatSequenceCode(
        PRODUCT_MASTER.ACCESSORY_CODE_PREFIX,
        value,
        PRODUCT_MASTER.ACCESSORY_CODE_PAD_LENGTH,
        '' // No separator
    )
}
