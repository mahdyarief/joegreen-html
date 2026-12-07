/**
 * ZodHelper - Validation utilities for Zod 4
 *
 * Usage:
 *   import { validate, validateAll, validateAllOrThrow, z } from '../helpers/ZodHelper'
 *   const dto = validate(MySchema, req.body)
 */
import { z } from 'zod'
import { validationError } from './ErrorHelper'
import { langHelper } from './LangHelper'

/**
 * Translate error message if it's a translation key
 * Falls back to original message if key not found
 */
function translateMessage(message: string): string {
    const translated = langHelper.t(message)
    return translated !== message ? translated : message
}

/**
 * Validate data against a Zod schema
 * Throws TApiError (HTTP 422) if validation fails
 * Returns first error only
 */
export function validate<T>(schema: z.Schema<T>, data: unknown): T {
    const result = schema.safeParse(data)

    if (!result.success) {
        const firstError = result.error.issues[0]
        const message = translateMessage(firstError.message)
        throw validationError(message)
    }

    return result.data
}

/**
 * Validate data and return all errors (for forms that need multiple error messages)
 * All messages are translated via LangHelper
 * Does NOT throw - returns result object
 */
export function validateAll<T>(
    schema: z.Schema<T>,
    data: unknown
): {
    success: true
    data: T
} | {
    success: false
    errors: Array<{ path: string; message: string }>
} {
    const result = schema.safeParse(data)

    if (!result.success) {
        return {
            success: false,
            errors: result.error.issues.map((issue) => ({
                path: issue.path.join('.'),
                message: translateMessage(issue.message),
            })),
        }
    }

    return { success: true, data: result.data }
}

/**
 * Validate data and throw if invalid (with all errors)
 * Throws TApiError (HTTP 422) with errors array
 * Message includes field path for clarity
 */
export function validateAllOrThrow<T>(schema: z.Schema<T>, data: unknown): T {
    const result = schema.safeParse(data)

    if (!result.success) {
        const errors = result.error.issues.map((issue) => {
            const path = issue.path.join('.')
            const translatedMessage = translateMessage(issue.message)
            return { path, message: translatedMessage }
        })

        // Use first error with path as main message
        const firstPath = errors[0].path
        const firstMessage = errors[0].message
        const message = firstPath ? `${firstPath}: ${firstMessage}` : firstMessage
        throw validationError(message, errors)
    }

    return result.data
}

// Re-export z for schema definitions
export { z }

