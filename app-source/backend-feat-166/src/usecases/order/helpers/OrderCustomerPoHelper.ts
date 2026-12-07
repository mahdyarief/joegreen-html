import { ORDER, OrderPoEnvCodeType } from '../../../constants/AppConstants'
import { badRequest, internalError } from '../../../helpers/ErrorHelper'
import { logError } from '../../../telemetry/logger'

/**
 * Require the database's configured PO prefix before allocating any order data.
 * Configuration is normalized by EnvConfig; this guard never invents a fallback.
 * Technical diagnostics stay in logs while callers receive a localized API error.
 */
export function requireOrderPoEnvironment(envCode: OrderPoEnvCodeType | null): OrderPoEnvCodeType {
    if (!envCode || !ORDER.CUSTOMER_PO.ENV_CODES.includes(envCode)) {
        logError('Order.CustomerPo', 'requireEnvironment', new Error('ORDER_PO_ENV_CODE is missing or unsupported'))
        throw internalError('OrderPoEnvironmentNotConfigured')
    }
    return envCode
}

/**
 * Encode the full persisted order ID as ENV3 + six uppercase base36 characters.
 * BIGINT driver strings are handled without lossy Number conversion. Invalid or
 * overflowing IDs fail rather than wrapping/truncating into another order's suffix.
 * @example buildOrderCustomerPoSuffix(123, 'PID') returns 'PID00003F'.
 */
export function buildOrderCustomerPoSuffix(orderId: number | string | bigint, envCode: OrderPoEnvCodeType): string {
    requireOrderPoEnvironment(envCode)

    if (
        (typeof orderId === 'number' && !Number.isSafeInteger(orderId)) ||
        (typeof orderId === 'string' && !/^\d+$/.test(orderId))
    ) {
        logError('Order.CustomerPo', 'buildSuffix', new Error('Order ID is not a safe integer or decimal integer string'))
        throw internalError('OrderPoIdOutOfRange')
    }
    const id = BigInt(orderId)
    if (id < BigInt(1) || id > BigInt(ORDER.CUSTOMER_PO.MAX_ORDER_ID)) {
        logError('Order.CustomerPo', 'buildSuffix', new Error(`Order ID ${id.toString().slice(0, 24)} is outside 1..${ORDER.CUSTOMER_PO.MAX_ORDER_ID}`))
        throw internalError('OrderPoIdOutOfRange')
    }
    return `${envCode}${id.toString(36).toUpperCase().padStart(ORDER.CUSTOMER_PO.ID_LENGTH, '0')}`
}

/**
 * Combine an editable base with a previously allocated suffix, preserving case.
 * A blank base has no final PO; suffix allocation/storage remains the caller's job.
 * This performs no DB write and never regenerates a suffix during edit or dispatch.
 */
export function buildOrderCustomerPoNumber(base: string | null | undefined, suffix: string): string | null {
    const normalizedBase = base?.trim() || null
    if (!normalizedBase) return null
    if (normalizedBase.length > ORDER.CUSTOMER_PO.MAX_BASE_LENGTH ||
        suffix.length !== ORDER.CUSTOMER_PO.SUFFIX_LENGTH ||
        !ORDER.CUSTOMER_PO.ENV_CODES.some((code) => suffix.startsWith(code)) ||
        !/^[0-9A-Z]{6}$/.test(suffix.slice(ORDER.CUSTOMER_PO.ENV_CODE_LENGTH))) {
        // Log structural diagnostics only, never the customer reference itself.
        logError('Order.CustomerPo', 'buildNumber', new Error(`Invalid PO structure: baseLength=${normalizedBase.length}, suffixLength=${suffix.length}`))
        throw internalError('OrderPoGenerationFailed')
    }
    return `${normalizedBase}-${suffix}`
}

/**
 * Resolve only the writable base and derived final PO against the stored suffix.
 * Omission preserves both fields; explicit blank/null clears them for suffixed
 * orders. Legacy references are readonly, except an empty-to-empty no-op.
 * The suffix is deliberately absent from the returned update fields.
 */
export function resolveOrderCustomerPoUpdate(order: {
    customerPoBase: string | null
    customerPoSuffix: string | null
    customerPoNumber: string | null
}, requestedBase: string | null | undefined) {
    if (requestedBase === undefined) {
        return {
            customerPoBase: order.customerPoBase,
            customerPoNumber: order.customerPoNumber,
        }
    }
    const base = requestedBase?.trim() || null
    if (!order.customerPoSuffix) {
        // Legacy PO is readonly; preserve it rather than adopting/truncating it automatically.
        if (base !== null || order.customerPoNumber !== null) {
            throw badRequest('OrderLegacyPoEditUnavailable')
        }
        return { customerPoBase: null, customerPoNumber: null }
    }
    return {
        customerPoBase: base,
        customerPoNumber: buildOrderCustomerPoNumber(base, order.customerPoSuffix),
    }
}
