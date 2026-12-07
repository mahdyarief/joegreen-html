import { normalizeProjectBsoStatus } from '../../../helpers/ProjectBsoStatusHelper'

export const BC_BSO_ENDPOINT = '/actJGPBSOs'

export const BC_BSO_FIELD_MAX_LENGTH = {
    NO: 20,
    PROJECT_CODE: 20,
    CUSTOMER_NO: 20,
    STATUS: 30,
    BSO_STATUS: 30,
    PROJECT_NAME: 50,
    SHIP_TO_ADDRESS: 100,
    SHIP_TO_ADDRESS_2: 50,
    SHIP_TO_CONTACT: 100,
    SHIP_TO_POST_CODE: 20,
} as const

export type BcODataListResponse<T> = {
    value?: T[]
    '@odata.count'?: number
    '@odata.nextLink'?: string
}

export type RawBcBsoHeaderPayload = {
    id?: unknown
    no?: unknown
    projectcode?: unknown
    sellToCustomerNo?: unknown
    status?: unknown
    bsoStatus?: unknown
    projectName?: unknown
    shipToAddress?: unknown
    shipToAddress2?: unknown
    shipToContact?: unknown
    shipToPostCode?: unknown
    actJGPBSOLines?: unknown
}

export type BcBsoHeaderPreview = {
    bcId: string | null
    no: string
    projectCode: string | null
    sellToCustomerNo: string | null
    status: string | null
    bsoStatus: string | null
    projectName: string | null
    shipToAddress: string | null
    shipToAddress2: string | null
    shipToContact: string | null
    shipToPostCode: string | null
    rawPayload: RawBcBsoHeaderPayload
}

/**
 * Escapes single quotes for OData string literals.
 */
export function escapeODataString(value: string): string {
    return value.replace(/'/g, "''")
}

/**
 * Converts BC primitive values to bounded strings while treating blanks as null.
 */
export function normalizeNullableString(value: unknown, maxLength: number): string | null {
    if (typeof value !== 'string' && typeof value !== 'number') return null

    const trimmed = String(value).trim()
    if (!trimmed) return null

    return trimmed.slice(0, maxLength)
}

/**
 * Exposes BC BSO status to EO consumers as canonical API values.
 */
function normalizeBcBsoStatusForApi(value: unknown): string | null {
    const normalized = normalizeProjectBsoStatus(value)
    return normalized.ok ? normalized.value : null
}

/**
 * Normalizes BC code fields to uppercase because local matching uses uppercase
 * external keys and document numbers.
 */
export function normalizeRequiredCode(value: unknown, maxLength: number): string | null {
    const normalized = normalizeNullableString(value, maxLength)
    return normalized ? normalized.toUpperCase() : null
}

/**
 * Converts a raw BC BSO header into the dropdown/reference-table shape.
 */
export function normalizeBcBsoHeader(row: RawBcBsoHeaderPayload): BcBsoHeaderPreview | null {
    const no = normalizeRequiredCode(row.no, BC_BSO_FIELD_MAX_LENGTH.NO)
    if (!no) return null

    return {
        bcId: normalizeNullableString(row.id, 36),
        no,
        projectCode: normalizeRequiredCode(row.projectcode, BC_BSO_FIELD_MAX_LENGTH.PROJECT_CODE),
        sellToCustomerNo: normalizeRequiredCode(row.sellToCustomerNo, BC_BSO_FIELD_MAX_LENGTH.CUSTOMER_NO),
        status: normalizeNullableString(row.status, BC_BSO_FIELD_MAX_LENGTH.STATUS),
        bsoStatus: normalizeBcBsoStatusForApi(row.bsoStatus),
        projectName: normalizeNullableString(row.projectName, BC_BSO_FIELD_MAX_LENGTH.PROJECT_NAME),
        shipToAddress: normalizeNullableString(row.shipToAddress, BC_BSO_FIELD_MAX_LENGTH.SHIP_TO_ADDRESS),
        shipToAddress2: normalizeNullableString(row.shipToAddress2, BC_BSO_FIELD_MAX_LENGTH.SHIP_TO_ADDRESS_2),
        shipToContact: normalizeNullableString(row.shipToContact, BC_BSO_FIELD_MAX_LENGTH.SHIP_TO_CONTACT),
        shipToPostCode: normalizeNullableString(row.shipToPostCode, BC_BSO_FIELD_MAX_LENGTH.SHIP_TO_POST_CODE),
        rawPayload: row,
    }
}
