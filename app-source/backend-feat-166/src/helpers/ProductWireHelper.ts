import { PRODUCT_MASTER, WiredCodeType, WireTypeType } from '../constants/AppConstants'

/**
 * Wire types whose tail is `{prefix}{wiredCode}` and therefore require a real
 * wire thickness code such as `30`, `45`, `54`, or `60`.
 */
const PATTERN_WIRE_TYPE_PREFIX: Partial<Record<WireTypeType, string>> = {
    [PRODUCT_MASTER.WIRE_TYPE.WIRED]: 'W',
    [PRODUCT_MASTER.WIRE_TYPE.V_SHAPE]: 'V',
    [PRODUCT_MASTER.WIRE_TYPE.TWELVE]: 'T',
    [PRODUCT_MASTER.WIRE_TYPE.REAR]: 'F',
}

/**
 * Fixed non-wire tails do not carry wire thickness; `wiredCode` stays `00`.
 */
const FIXED_WIRE_TYPE_TAIL: Partial<Record<WireTypeType, string>> = {
    [PRODUCT_MASTER.WIRE_TYPE.NON_WIRE]: 'N00',
    [PRODUCT_MASTER.WIRE_TYPE.NON_WIRE_V]: 'NV',
    [PRODUCT_MASTER.WIRE_TYPE.NON_WIRE_V_GROOVE]: 'N0V',
}

export const PANEL_WIRE_THICKNESS_CODES = ['30', '45', '54', '60'] as const

/**
 * Pattern wire types require one of the supported thickness codes.
 */
export function isPanelPatternWireType(wireType: WireTypeType | string | null | undefined): boolean {
    return Boolean(wireType && PATTERN_WIRE_TYPE_PREFIX[wireType as WireTypeType])
}

/**
 * Fixed non-wire variants always normalize to wiredCode `00`.
 */
export function isPanelFixedWireType(wireType: WireTypeType | string | null | undefined): boolean {
    return Boolean(wireType && FIXED_WIRE_TYPE_TAIL[wireType as WireTypeType])
}

/**
 * Render the canonical wire tail used by ProductMaster and Item code generation.
 */
export function generatePanelWireTail(
    wireType: WireTypeType | string,
    wiredCode?: WiredCodeType | string | null
): string {
    const patternPrefix = PATTERN_WIRE_TYPE_PREFIX[wireType as WireTypeType]
    if (patternPrefix) return `${patternPrefix}${wiredCode}`

    const fixedTail = FIXED_WIRE_TYPE_TAIL[wireType as WireTypeType]
    return fixedTail ?? 'N00'
}

/**
 * Render the compact wire display suffix used in displaySpecification.
 */
export function generatePanelWireDisplay(
    wireType: WireTypeType | string,
    wiredCode?: WiredCodeType | string | null
): string {
    return generatePanelWireTail(wireType, wiredCode)
}
