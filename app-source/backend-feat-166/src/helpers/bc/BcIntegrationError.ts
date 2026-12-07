import axios, { AxiosError } from 'axios'

export type BcNormalizedError = {
  code: string
  statusCode?: number
  message: string
  isRetryable: boolean
}

export const BC_ERROR_SOURCE = {
  API: 'BC_API',
  OAUTH: 'BC_OAUTH',
  REDIS: 'REDIS',
  UNKNOWN: 'UNKNOWN',
} as const

export type BcErrorSource = typeof BC_ERROR_SOURCE[keyof typeof BC_ERROR_SOURCE]

export type BcTechnicalAlertClassification = {
  shouldAlert: boolean
  dependency?: 'Redis'
  errorCode: string
  errorMessage: string
}

// BC custom APIs usually return { error: { code, message } }.
function getBcResponseMessage(data: unknown): string | undefined {
  if (!data || typeof data !== 'object') return undefined

  const payload = data as {
    error?: { code?: string; message?: string } | string
    error_description?: string
    message?: string
  }

  if (payload.error && typeof payload.error === 'object') {
    return payload.error.message || payload.message
  }

  return payload.error_description || payload.message
}

// Keep error codes compact for logs/outbox lastErrorCode.
function getBcResponseCode(data: unknown): string | undefined {
  if (!data || typeof data !== 'object') return undefined

  const payload = data as {
    error?: { code?: string; message?: string } | string
    code?: string
  }

  if (payload.error && typeof payload.error === 'object') {
    return payload.error.code || payload.code
  }

  return typeof payload.error === 'string' ? payload.error : payload.code
}

/**
 * Normalize Axios/HTTP/network failures into a compact BC error shape.
 * Retryable is intentionally conservative: network, timeout, 429, and 5xx.
 */
export function normalizeBcError(error: unknown): BcNormalizedError {
  if (!axios.isAxiosError(error)) {
    return {
      code: 'BC_UNEXPECTED_ERROR',
      message: error instanceof Error ? error.message : 'Unexpected Business Central error',
      isRetryable: false,
    }
  }

  const axiosError = error as AxiosError
  const statusCode = axiosError.response?.status
  const responseData = axiosError.response?.data
  const timeoutCodes = ['ECONNABORTED', 'ETIMEDOUT']

  if (axiosError.code && timeoutCodes.includes(axiosError.code)) {
    return {
      code: 'BC_TIMEOUT',
      message: 'Business Central request timed out',
      isRetryable: true,
    }
  }

  if (!statusCode) {
    return {
      code: axiosError.code || 'BC_NETWORK_ERROR',
      message: axiosError.message || 'Business Central network error',
      isRetryable: true,
    }
  }

  return {
    code: getBcResponseCode(responseData) || `BC_HTTP_${statusCode}`,
    statusCode,
    message: getBcResponseMessage(responseData) || axiosError.message || 'Business Central request failed',
    isRetryable: statusCode === 429 || statusCode >= 500,
  }
}

/**
 * Domain error for Business Central calls.
 */
export class BcIntegrationError extends Error {
  public readonly code: string
  public readonly statusCode?: number
  public readonly isRetryable: boolean
  public readonly source: BcErrorSource

  constructor(normalizedError: BcNormalizedError, source: BcErrorSource = BC_ERROR_SOURCE.UNKNOWN) {
    super(normalizedError.message)
    this.name = 'BcIntegrationError'
    this.code = normalizedError.code
    this.statusCode = normalizedError.statusCode
    this.isRetryable = normalizedError.isRetryable
    this.source = source
  }
}

/** Recognizes Redis command failures without relying on connection configuration. */
export function isRedisDependencyError(error: unknown): boolean {
  if (error instanceof BcIntegrationError && error.source === BC_ERROR_SOURCE.REDIS) return true
  if (!(error instanceof Error)) return false

  const identity = `${error.name} ${error.message}`.toLowerCase()
  return [
    'redis',
    'ioredis',
    'maxretriesperrequest',
    'enableofflinequeue',
    'stream isn\'t writeable',
    'connection is closed',
  ].some((marker) => identity.includes(marker))
}

/** Decides whether a final direct BC failure is technical enough for Lark. */
export function classifyBcTechnicalAlert(error: unknown): BcTechnicalAlertClassification {
  if (isRedisDependencyError(error)) {
    return {
      shouldAlert: true,
      dependency: 'Redis',
      errorCode: 'REDIS_UNAVAILABLE',
      errorMessage: 'Redis dependency prevented direct Business Central communication',
    }
  }

  const normalized = error instanceof BcIntegrationError
    ? error
    : new BcIntegrationError(normalizeBcError(error))

  if (normalized.source === BC_ERROR_SOURCE.OAUTH) {
    return {
      shouldAlert: true,
      errorCode: normalized.code,
      errorMessage: normalized.message,
    }
  }

  const statusCode = normalized.statusCode
  // Expected validation failures such as 400/422 remain in application logs without paging operators.
  const shouldAlert = statusCode === undefined
    || statusCode === 401
    || statusCode === 403
    || statusCode === 404
    || statusCode === 429
    || statusCode >= 500

  return {
    shouldAlert,
    errorCode: normalized.code,
    errorMessage: normalized.message,
  }
}

/** Public adapter used by auth/API clients before throwing upstream. */
export function toBcIntegrationError(
  error: unknown,
  source: BcErrorSource = BC_ERROR_SOURCE.UNKNOWN
): BcIntegrationError {
  if (error instanceof BcIntegrationError) return error
  const resolvedSource = isRedisDependencyError(error) ? BC_ERROR_SOURCE.REDIS : source
  return new BcIntegrationError(normalizeBcError(error), resolvedSource)
}
