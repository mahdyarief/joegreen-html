import { CUSTOMER, BC_SYNC } from '../../../constants/AppConstants'

export const BC_CUSTOMER_ENDPOINT = '/actJGPCustomers'

export type RawBcCustomerSearchRow = {
    id?: unknown
    no?: unknown
    name?: unknown
    gstUEN?: unknown
    businessRegistrationNumber?: unknown
    address?: unknown
    address2?: unknown
    postCode?: unknown
    phoneNo?: unknown
    email?: unknown
}

export type BcODataListResponse<T> = {
    value?: T[]
    '@odata.count'?: number
    '@odata.nextLink'?: string
}

export function normalizeBcCustomerNo(value: unknown): string | null {
    if (typeof value !== 'string' && typeof value !== 'number') return null

    const normalized = String(value).trim().toUpperCase()
    if (!normalized || normalized.length > CUSTOMER.FIELD_MAX_LENGTH.REGISTRATION_NUMBER) {
        return null
    }

    return normalized
}

export function buildBcCustomerExternalKey(customerNo: string): string {
    return `${BC_SYNC.EXTERNAL_KEY_PREFIX.CUSTOMER}:${customerNo}`
}

export function normalizeNullableString(value: unknown, maxLength: number): string | null {
    if (typeof value !== 'string' && typeof value !== 'number') return null

    const trimmed = String(value).trim()
    if (!trimmed) return null

    return trimmed.slice(0, maxLength)
}

export function escapeODataString(value: string): string {
    return value.replace(/'/g, "''")
}

/**
 * BC custom API uses `@` for case-insensitive matching and `*` as wildcard.
 * We use this for human text fields because `tolower(...)` did not behave
 * reliably in BC smoke tests.
 */
function buildCaseInsensitiveContainsPattern(field: string, value: string): string {
    return `${field} eq '@*${escapeODataString(value.trim())}*'`
}

export function buildBcCustomerSearchFilter(params: {
    customerNo?: string
    customerName?: string
    businessRegistrationNumber?: string
}): string | undefined {
    const filters: string[] = []

    if (params.customerNo) {
        filters.push(`startswith(no,'${escapeODataString(params.customerNo.trim().toUpperCase())}')`)
    }

    if (params.customerName) {
        filters.push(buildCaseInsensitiveContainsPattern('name', params.customerName))
    }

    if (params.businessRegistrationNumber) {
        // UI still says Business Registration No.; BC now exposes that value via gstUEN.
        filters.push(
            buildCaseInsensitiveContainsPattern('gstUEN', params.businessRegistrationNumber)
        )
    }

    return filters.length ? filters.join(' and ') : undefined
}
