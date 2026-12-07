/**
 * Common Schemas - Reusable Zod validation patterns
 */
import { z } from '../helpers/ZodHelper'
import { SOFT_DELETE, STATUS } from '../constants/AppConstants'

export const DELETED_SCOPE = {
    ACTIVE: SOFT_DELETE.SCOPE.ACTIVE,
    DELETED: SOFT_DELETE.SCOPE.DELETED,
    ALL: SOFT_DELETE.SCOPE.ALL,
} as const

export type DeletedScopeType = typeof DELETED_SCOPE[keyof typeof DELETED_SCOPE]

/**
 * Strong password validation
 * Requirements:
 * - Min 8, Max 72 characters (bcrypt limit)
 * - At least 1 lowercase letter
 * - At least 1 uppercase letter
 * - At least 1 number
 * - At least 1 special character
 */
export const strongPasswordSchema = z
    .string()
    .min(8, { error: 'PasswordMinLength' })
    .max(72, { error: 'PasswordMaxLength' })
    .regex(/[a-z]/, { error: 'PasswordLowercase' })
    .regex(/[A-Z]/, { error: 'PasswordUppercase' })
    .regex(/[0-9]/, { error: 'PasswordNumber' })
    .regex(/[^a-zA-Z0-9]/, { error: 'PasswordSpecial' })

/**
 * Password fields shape for CREATE operations (use with object destructuring)
 * Both password and confirmPassword are required
 */
export const passwordFieldsShape = {
    password: strongPasswordSchema,
    confirmPassword: z.string(),
}

/**
 * Password fields shape for UPDATE operations (use with object destructuring)
 * Both fields are optional
 */
export const optionalPasswordFieldsShape = {
    password: strongPasswordSchema.optional(),
    confirmPassword: z.string().optional(),
}

/**
 * Refine function for password confirmation validation
 * Use this with .refine() after creating schema with password fields
 */
export const passwordMatchRefine = (data: { password?: string; confirmPassword?: string }) => {
    if (data.password) {
        return data.confirmPassword === data.password
    }
    return true
}

export const passwordMatchRefineOptions = {
    path: ['confirmPassword'],
    message: 'PasswordMismatch',
}

/**
 * Pagination fields for list queries
 */
export const paginationFields = z.object({
    page: z.coerce.number().min(1).default(1),
    pageSize: z.coerce.number().min(1).max(100).default(10),
})

/**
 * List query fields with pagination + search (for most list endpoints)
 */
export const listQueryFields = paginationFields.extend({
    search: z.string().optional(),
})

/**
 * Optional query string that trims whitespace and treats empty string as undefined.
 */
export const optionalTrimmedQueryStringField = z.preprocess(
    (value) => {
        if (typeof value !== 'string') return value
        const trimmed = value.trim()
        return trimmed === '' ? undefined : trimmed
    },
    z.string().max(150).optional()
)

/**
 * Project code used as a stable internal identifier.
 * For BC-owned projects this follows the BSO No. from Business Central.
 *
 * Allowed characters are intentionally narrow because project code will be
 * embedded into generated order codes. In particular, slash and whitespace are
 * not allowed.
 */
export const projectCodeField = z
    .string()
    .trim()
    .toUpperCase()
    .min(1, { error: 'ProjectCodeRequired' })
    .max(20, { error: 'ProjectCodeMaxLength' })
    .regex(/^[A-Z0-9][A-Z0-9_-]{0,19}$/, { error: 'ProjectCodeInvalidFormat' })

/**
 * Customer No. used as the local customer identity.
 */
export const customerRegistrationNumberField = z
    .string()
    .trim()
    .toUpperCase()
    .min(1, { error: 'CustomerRegistrationNumberRequired' })
    .max(20, { error: 'CustomerRegistrationNumberMaxLength' })
    .regex(/^[A-Z0-9][A-Z0-9-]{0,19}$/, { error: 'CustomerRegistrationNumberInvalidFormat' })

/**
 * Internal system setting key. Uses dot notation, e.g.
 * delivery.leadTimeDays.
 */
export const systemSettingKeyField = z
    .string()
    .trim()
    .min(1, { error: 'SystemSettingKeyRequired' })
    .max(100, { error: 'SystemSettingKeyMaxLength' })
    .regex(/^[a-z][A-Za-z0-9]*(\.[a-z][A-Za-z0-9]*)*$/, { error: 'SystemSettingKeyInvalidFormat' })

/**
 * Soft-delete scope for list queries
 */
export const deletedScopeField = z
    .enum([DELETED_SCOPE.ACTIVE, DELETED_SCOPE.DELETED, DELETED_SCOPE.ALL])
    .default(DELETED_SCOPE.ACTIVE)

/**
 * Status filter field
 */
export const statusField = z.enum([STATUS.ACTIVE, STATUS.INACTIVE]).optional()

/**
 * UUID field
 */
export const uuidField = z.uuid()

/**
 * Bulk ids payload for batch actions.
 */
export const bulkIdsSchema = z.object({
    ids: z.array(uuidField).min(1).max(SOFT_DELETE.BULK_MAX_IDS),
})

/**
 * Check whether date range is within max calendar months (inclusive).
 *
 * Example:
 * - from 2026-01-15, maxMonths 6 => max to 2026-07-15 (inclusive)
 */
export const isDateRangeWithinMaxMonths = (
    dateFrom: string,
    dateTo: string,
    maxMonths: number
): boolean => {
    const [fromYear, fromMonth, fromDay] = dateFrom.split('-').map(Number)
    const [toYear, toMonth, toDay] = dateTo.split('-').map(Number)

    // Resolve target year/month after adding maxMonths.
    const fromMonthIndex = fromMonth - 1
    const targetMonthIndex = fromMonthIndex + maxMonths
    const targetYear = fromYear + Math.floor(targetMonthIndex / 12)
    const targetMonth = (targetMonthIndex % 12) + 1

    // Clamp day to end-of-month (calendar-aware).
    const targetMonthLastDay = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate()
    const targetDay = Math.min(fromDay, targetMonthLastDay)

    const maxToUtcMs = Date.UTC(targetYear, targetMonth - 1, targetDay)
    const actualToUtcMs = Date.UTC(toYear, toMonth - 1, toDay)

    return actualToUtcMs <= maxToUtcMs
}

// Types
export type PaginationFieldsDto = z.infer<typeof paginationFields>
export type BulkIdsDto = z.infer<typeof bulkIdsSchema>
