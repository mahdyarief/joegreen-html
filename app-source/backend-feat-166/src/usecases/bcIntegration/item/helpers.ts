import { BC_SYNC } from '../../../constants/AppConstants'

export const BC_ITEM_ENDPOINT = '/actJGPItems'

export type RawBcItemSearchRow = {
    id?: unknown
    no?: unknown
    description?: unknown
    description2?: unknown
    baseUOM?: unknown
    uom2nd?: unknown
    thickness?: unknown
    hollow?: unknown
    diameter?: unknown
    width?: unknown
    length?: unknown
    wiredNonWired?: unknown
    kgPerM2?: unknown
    panel?: unknown
    remarks?: unknown
}

export type BcODataListResponse<T> = {
    value?: T[]
    '@odata.count'?: number
    '@odata.nextLink'?: string
}

export function normalizeBcItemNo(value: unknown): string | null {
    if (typeof value !== 'string' && typeof value !== 'number') return null

    const normalized = String(value).trim().toUpperCase()
    if (!normalized || normalized.length > 20) return null

    return normalized
}

export function normalizeNullableString(value: unknown, maxLength: number): string | null {
    if (typeof value !== 'string' && typeof value !== 'number') return null

    const trimmed = String(value).trim()
    if (!trimmed) return null

    return trimmed.slice(0, maxLength)
}

export function normalizeNullableNumber(value: unknown): number | null {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null
    if (typeof value !== 'string') return null

    const normalized = value.trim()
    if (!normalized) return null

    const numeric = Number(normalized)
    return Number.isFinite(numeric) ? numeric : null
}

export function escapeODataString(value: string): string {
    return value.replace(/'/g, "''")
}

/**
 * BC custom API uses `@` for case-insensitive matching and `*` as wildcard.
 * Keep this helper for human text search fields instead of `tolower(...)`,
 * which was not reliable in BC smoke tests.
 */
function buildCaseInsensitiveContainsPattern(field: string, value: string): string {
    return `${field} eq '@*${escapeODataString(value.trim())}*'`
}

/**
 * Build stable external keys used to mark rows sourced/adopted from BC.
 * These keys are intentionally separate between Product Master and Item
 * because one BC Item can become either ACCESSORY-only or PANEL product+item.
 */
export function buildBcItemExternalKey(itemNo: string): string {
    return `${BC_SYNC.EXTERNAL_KEY_PREFIX.ITEM}:${itemNo}`
}

export function buildBcProductExternalKey(productCode: string): string {
    return `${BC_SYNC.EXTERNAL_KEY_PREFIX.PRODUCT}:${productCode}`
}

/**
 * Translate FE search fields into the BC OData filter verified in UAT.
 * Text fields use prefix or BC `@*...*` search, while technical dimensions remain
 * exact-match to avoid pulling broad result sets from BC.
 */
export function buildBcItemSearchFilter(params: {
    no?: string
    description?: string
    thickness?: number
    hollow?: number
    diameter?: number
    width?: number
    length?: number
    wiredNonWired?: string
}): string | undefined {
    const filters: string[] = []
    const numericFilterFields = ['thickness', 'hollow', 'diameter', 'width', 'length'] as const

    if (params.no) {
        filters.push(`startswith(no,'${escapeODataString(params.no.trim().toUpperCase())}')`)
    }

    if (params.description) {
        filters.push(buildCaseInsensitiveContainsPattern('description', params.description))
    }

    numericFilterFields.forEach((field) => {
        const value = params[field]
        if (value !== undefined) {
            filters.push(`${field} eq ${value}`)
        }
    })

    if (params.wiredNonWired) {
        filters.push(`wiredNonWired eq '${escapeODataString(params.wiredNonWired.trim())}'`)
    }

    return filters.length ? filters.join(' and ') : undefined
}
