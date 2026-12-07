import { z } from '../helpers/ZodHelper'
import {
    BC_INTEGRATION_RUN,
    CUSTOMER,
} from '../constants/AppConstants'
import { paginationFields } from './CommonSchema'

const optionalSearchField = (maxLength: number) =>
    z.preprocess(
        (value) => {
            if (typeof value !== 'string') return value
            const trimmed = value.trim()
            return trimmed === '' ? undefined : trimmed
        },
        z.string().max(maxLength).optional()
    )

const optionalNumericSearchField = (min: number, max: number) =>
    z.preprocess(
        (value) => {
            if (typeof value !== 'string') return value
            const trimmed = value.trim()
            return trimmed === '' ? undefined : trimmed
        },
        z.coerce.number().int().min(min).max(max).optional()
    )

export const BcCustomerSearchQuerySchema = z.object({
    customerNo: optionalSearchField(CUSTOMER.FIELD_MAX_LENGTH.REGISTRATION_NUMBER),
    customerName: optionalSearchField(CUSTOMER.FIELD_MAX_LENGTH.NAME),
    businessRegistrationNumber: optionalSearchField(
        CUSTOMER.FIELD_MAX_LENGTH.BUSINESS_REGISTRATION_NUMBER
    ),
    limit: z.coerce.number().int().min(1).max(100).default(50),
})

export type BcCustomerSearchQueryDto = z.infer<typeof BcCustomerSearchQuerySchema>

export const BcCustomerImportBodySchema = z.object({
    customerNos: z
        .array(
            z
                .string()
                .trim()
                .toUpperCase()
                .min(1, { error: 'CustomerNoRequired' })
                .max(CUSTOMER.FIELD_MAX_LENGTH.REGISTRATION_NUMBER)
        )
        .min(1, { error: 'BcCustomerImportRequired' })
        .max(5, { error: 'BcCustomerImportMaxFive' }),
})

export type BcCustomerImportBodyDto = z.infer<typeof BcCustomerImportBodySchema>

export const BcCustomerImportStatusParamsSchema = z.object({
    jobId: z.string().trim().min(1),
})

export type BcCustomerImportStatusParamsDto = z.infer<
    typeof BcCustomerImportStatusParamsSchema
>

export const BcItemSearchQuerySchema = z.object({
    no: optionalSearchField(20),
    description: optionalSearchField(100),
    thickness: optionalNumericSearchField(0, 999),
    hollow: optionalNumericSearchField(0, 255),
    diameter: optionalNumericSearchField(0, 255),
    width: optionalNumericSearchField(0, 999),
    length: optionalNumericSearchField(0, 65535),
    wiredNonWired: optionalSearchField(20),
    limit: z.coerce.number().int().min(1).max(50).default(20),
})

export type BcItemSearchQueryDto = z.infer<typeof BcItemSearchQuerySchema>

export const BcItemImportBodySchema = z.object({
    itemNos: z
        .array(
            z
                .string()
                .trim()
                .toUpperCase()
                .min(1, { error: 'ItemNoRequired' })
                .max(20)
        )
        .min(1, { error: 'BcItemImportRequired' })
        .max(5, { error: 'BcItemImportMaxFive' }),
})

export type BcItemImportBodyDto = z.infer<typeof BcItemImportBodySchema>

export const BcItemImportStatusParamsSchema = z.object({
    jobId: z.string().trim().min(1),
})

export type BcItemImportStatusParamsDto = z.infer<
    typeof BcItemImportStatusParamsSchema
>

export const BcProjectSearchQuerySchema = z.object({
    codePrefix: optionalSearchField(20),
    bsoNoPrefix: optionalSearchField(20),
    projectName: optionalSearchField(50),
    customerNoPrefix: optionalSearchField(CUSTOMER.FIELD_MAX_LENGTH.REGISTRATION_NUMBER),
    limit: z.coerce.number().int().min(1).max(100).default(50),
})

export type BcProjectSearchQueryDto = z.infer<typeof BcProjectSearchQuerySchema>

export const BcProjectImportBodySchema = z.object({
    bsoNos: z
        .array(
            z
                .string()
                .trim()
                .toUpperCase()
                .min(1, { error: 'BsoNoRequired' })
                .max(20)
        )
        .min(1, { error: 'BcProjectImportRequired' })
        .max(5, { error: 'BcProjectImportMaxFive' }),
})

export type BcProjectImportBodyDto = z.infer<typeof BcProjectImportBodySchema>

export const BcProjectImportStatusParamsSchema = z.object({
    jobId: z.string().trim().min(1),
})

export type BcProjectImportStatusParamsDto = z.infer<
    typeof BcProjectImportStatusParamsSchema
>

const optionalDateTimeQueryField = z.preprocess(
    (value) => {
        if (typeof value !== 'string') return value
        const trimmed = value.trim()
        return trimmed === '' ? undefined : trimmed
    },
    z.string().datetime({ offset: true }).optional()
)

const optionalBooleanQueryField = z.preprocess(
    (value) => {
        if (typeof value !== 'string') return value
        const trimmed = value.trim().toLowerCase()
        if (trimmed === '') return undefined
        if (trimmed === 'true') return true
        if (trimmed === 'false') return false
        return value
    },
    z.boolean().optional()
)

export const BcIntegrationLogListQuerySchema = paginationFields.extend({
    search: optionalSearchField(150),
    searchField: z.enum(
        Object.values(BC_INTEGRATION_RUN.SEARCH_FIELD) as [string, ...string[]]
    ).default(BC_INTEGRATION_RUN.SEARCH_FIELD.ALL),
    direction: z.enum(Object.values(BC_INTEGRATION_RUN.DIRECTION) as [string, ...string[]]).optional(),
    domain: z.enum(Object.values(BC_INTEGRATION_RUN.DOMAIN) as [string, ...string[]]).optional(),
    action: z.enum(Object.values(BC_INTEGRATION_RUN.ACTION) as [string, ...string[]]).optional(),
    status: z.enum(Object.values(BC_INTEGRATION_RUN.STATUS) as [string, ...string[]]).optional(),
    triggerType: z.enum(Object.values(BC_INTEGRATION_RUN.TRIGGER_TYPE) as [string, ...string[]]).optional(),
    retryable: optionalBooleanQueryField,
    createdFrom: optionalDateTimeQueryField,
    createdTo: optionalDateTimeQueryField,
})

export type BcIntegrationLogListQueryDto = z.infer<
    typeof BcIntegrationLogListQuerySchema
>

export const BcIntegrationLogParamsSchema = z.object({
    runId: z.coerce.number().int().positive(),
})

export type BcIntegrationLogParamsDto = z.infer<
    typeof BcIntegrationLogParamsSchema
>
