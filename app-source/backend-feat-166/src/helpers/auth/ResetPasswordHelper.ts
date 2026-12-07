import crypto from 'crypto'
import config from '../../config/AllConfig'

/**
 * Cache key builders for reset password tokens.
 */
export const RESET_PASSWORD_KEYS = {
    token: (hashedToken: string) => `reset_password:token:${hashedToken}`,
    user: (accountId: string) => `reset_password:user:${accountId}`,
} as const

/**
 * Resolve reset token TTL in minutes.
 *
 * @returns TTL in minutes (positive integer)
 */
export const getResetTtlMinutes = () => {
    const ttl = Number(config.env.RESET_PASSWORD_TTL_MIN || 60)
    return Number.isFinite(ttl) && ttl > 0 ? Math.floor(ttl) : 60
}

/**
 * Hash raw token using SHA-256.
 *
 * @param token - Raw token string
 * @returns SHA-256 hash hex string
 */
export const hashResetToken = (token: string) =>
    crypto.createHash('sha256').update(token).digest('hex')

/**
 * Build reset link using FE base URL and configured path.
 *
 * @param rawToken - Raw reset token to include in query string
 * @returns Full reset link URL or empty string if FE_BASE_URL is missing
 */
export const buildResetLink = (rawToken: string) => {
    const baseUrl = config.env.FE_BASE_URL || ''
    const resetPath = config.env.RESET_PASSWORD_PATH || '/reset-password'
    const normalizedPath = resetPath.startsWith('/') ? resetPath : `/${resetPath}`
    const normalizedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl
    return baseUrl ? `${normalizedBase}${normalizedPath}?token=${rawToken}` : ''
}
