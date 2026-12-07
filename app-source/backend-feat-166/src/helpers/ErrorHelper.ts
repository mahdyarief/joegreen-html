import { langHelper } from './LangHelper'

export class ErrorHelper {

  /**
   * Internal server error - HTTP 500
   */
  internalError(messageKey: string = "InternalServerError"): TApiError {
    return {
      isApiError: true,
      num: 500,
      message: langHelper.t(messageKey),
    }
  }

  /**
   * Bad request error - HTTP 400
   * @param messageKey - Translation key (e.g., 'RoleMustBeCustomer')
   */
  badRequest(messageKey: string = "BadRequest"): TApiError {
    return {
      isApiError: true,
      num: 400,
      message: langHelper.t(messageKey),
    }
  }

  /**
   * Bad request error with translation interpolation params - HTTP 400
   * @param messageKey - Translation key
   * @param params - Translation interpolation params
   */
  badRequestWithParams(messageKey: string, params: Record<string, string>): TApiError {
    return {
      isApiError: true,
      num: 400,
      message: langHelper.t(messageKey, params),
    }
  }

  /**
   * Bad request error with a stable machine-readable code and bounded details.
   * Use this for business-rule failures that the FE must render specially.
   */
  badRequestWithDetails(
    messageKey: string,
    code: string,
    details: unknown,
    params?: Record<string, string>
  ): TApiError {
    return {
      isApiError: true,
      num: 400,
      message: langHelper.t(messageKey, params),
      code,
      details,
    }
  }

  /**
   * Unauthorized error - HTTP 401
   */
  unauthorized(messageKey: string = "Unauthorized"): TApiError {
    return {
      isApiError: true,
      num: 401,
      message: langHelper.t(messageKey),
    }
  }

  /**
   * Access denied error - HTTP 403
   */
  accessDenied(messageKey: string = "AccessDenied"): TApiError {
    return {
      isApiError: true,
      num: 403,
      message: langHelper.t(messageKey),
    }
  }

  /**
   * Not found error - HTTP 404
   */
  notFound(messageKey: string = "NotFound"): TApiError {
    return {
      isApiError: true,
      num: 404,
      message: langHelper.t(messageKey),
    }
  }

  /**
   * Gone error - HTTP 410
   * Used when a previously available endpoint/flow has been intentionally retired.
   */
  gone(messageKey: string = "NotFound"): TApiError {
    return {
      isApiError: true,
      num: 410,
      message: langHelper.t(messageKey),
    }
  }

  /**
   * Service unavailable error - HTTP 503
   * Used for temporarily disabled endpoints during lifecycle transitions.
   */
  serviceUnavailable(messageKey: string = "ServiceUnavailable"): TApiError {
    return {
      isApiError: true,
      num: 503,
      message: langHelper.t(messageKey),
    }
  }

  /**
   * Service unavailable error with a stable code and safe details - HTTP 503.
   * Use this for temporary upstream failures that the FE can render specially.
   */
  serviceUnavailableWithDetails(
    messageKey: string,
    code: string,
    details?: unknown,
    params?: Record<string, string>
  ): TApiError {
    return {
      isApiError: true,
      num: 503,
      message: langHelper.t(messageKey, params),
      code,
      ...(details !== undefined ? { details } : {}),
    }
  }

  /**
   * Generic entity not found error with automatic translation
   * Uses "EntityNotFound" key from locales with {{entity}} interpolation
   * @param entity - Entity name (e.g., 'Note', 'User')
   * @example entityNotFound('Note') => { message: "Note not found" }
   */
  entityNotFound(entity: string): TApiError {
    const message = langHelper.t('EntityNotFound', { entity })
    return {
      isApiError: true,
      num: 404,
      message,
    }
  }

  /**
   * Conflict error - HTTP 409 Conflict
   * Used for unique constraint violations (e.g., email already exists)
   * @param field - Field name that has conflict
   * @param value - The conflicting value
   * @example conflictError('email', 'test@example.com') => "email 'test@example.com' already exists"
   */
  conflictError(field: string, value: string): TApiError {
    const message = langHelper.t('FieldAlreadyExists', { field, value })
    return {
      isApiError: true,
      num: 409,
      message,
    }
  }

  /**
   * Conflict error - HTTP 409 Conflict
   * Used for translated domain-specific conflict messages.
   */
  conflictErrorWithParams(messageKey: string, params: Record<string, string>): TApiError {
    return {
      isApiError: true,
      num: 409,
      message: langHelper.t(messageKey, params),
    }
  }

  /**
   * Validation error - HTTP 422 Unprocessable Entity
   * Used for Zod validation failures
   * NOTE: Does NOT auto-translate - caller (ZodHelper) handles translation
   * @param message - Already translated message from ZodHelper
   */
  validationError(
    message: string = "Validation failed",
    errors?: Array<{ path: string; message: string }>
  ): TApiError {
    return {
      isApiError: true,
      num: 422,
      message,
      errors,
    }
  }

}

export const errorHelper = new ErrorHelper()
export const internalError = errorHelper.internalError
export const badRequest = errorHelper.badRequest
export const badRequestWithParams = errorHelper.badRequestWithParams
export const badRequestWithDetails = errorHelper.badRequestWithDetails
export const notFound = errorHelper.notFound
export const gone = errorHelper.gone
export const serviceUnavailable = errorHelper.serviceUnavailable
export const serviceUnavailableWithDetails = errorHelper.serviceUnavailableWithDetails
export const entityNotFound = errorHelper.entityNotFound
export const conflictError = errorHelper.conflictError
export const conflictErrorWithParams = errorHelper.conflictErrorWithParams
export const accessDenied = errorHelper.accessDenied
export const unauthorized = errorHelper.unauthorized
export const validationError = errorHelper.validationError
