import { z } from '../helpers/ZodHelper'
import { PROJECT, STATUS } from '../constants/AppConstants'
import { deletedScopeField, listQueryFields, projectCodeField, statusField, uuidField } from './CommonSchema'

// ============================================
// CREATE PROJECT
// ============================================
export const CreateProjectSchema = z.object({
    // Project code (manual input, required)
    code: projectCodeField,
    name: z.string().min(1).max(150),
    CustomerId: uuidField,
    status: z.enum([STATUS.ACTIVE, STATUS.INACTIVE]).default(STATUS.ACTIVE),
    siteAddress: z.string().min(1).max(500),
    postalCode: z.string().max(20).optional(),
    shipToContact: z.string().max(100).nullable().optional(),
    notes: z.string().optional(),
})

export type CreateProjectDto = z.infer<typeof CreateProjectSchema>

// ============================================
// UPDATE PROJECT
// ============================================
export const UpdateProjectSchema = z.object({
    status: z.enum([STATUS.ACTIVE, STATUS.INACTIVE]),
    siteAddress: z.string().min(1).max(500),
    postalCode: z.string().max(20).nullable().optional(),
    shipToContact: z.string().max(100).nullable().optional(),
    notes: z.string().optional().nullable(),
})

export type UpdateProjectDto = z.infer<typeof UpdateProjectSchema>

// ============================================
// LIST PROJECTS QUERY
// ============================================
// Project list callers decide whether to filter BSO status; generic contexts need all Projects.
const projectBsoStatusQueryField = z.preprocess(
    (value) => value === '' ? undefined : value,
    z.enum([PROJECT.BSO_STATUS.IN_PROGRESS, PROJECT.BSO_STATUS.COMPLETED])
        .optional()
)

export const ListProjectsQuerySchema = listQueryFields.extend({
    CustomerId: uuidField.optional(),
    status: statusField,
    bsoStatus: projectBsoStatusQueryField,
    deletedScope: deletedScopeField,
})

export type ListProjectsQueryDto = z.infer<typeof ListProjectsQuerySchema>

// ============================================
// ASSIGN ACCOUNTS TO PROJECT
// ============================================
export const AssignAccountsSchema = z.object({
    AccountIds: z.array(uuidField).min(1),
})

export type AssignAccountsDto = z.infer<typeof AssignAccountsSchema>

// ============================================
// UNASSIGN ACCOUNTS FROM PROJECT
// ============================================
export const UnassignAccountsSchema = z.object({
    AccountIds: z.array(uuidField).min(1),
})

export type UnassignAccountsDto = z.infer<typeof UnassignAccountsSchema>

// ============================================
// LIST ALLOWED PRODUCTS QUERY
// ============================================
export const ListAllowedProductsQuerySchema = listQueryFields.extend({
    search: z.string().optional(),
    category: z.enum(['PANEL', 'ACCESSORY']).optional(),
    isAllowed: z.preprocess(
        (value) => {
            if (value === undefined || value === '') {
                return undefined
            }
            if (value === 'true') {
                return true
            }
            if (value === 'false') {
                return false
            }
            return value
        },
        z.boolean().optional()
    ),
})

export type ListAllowedProductsQueryDto = z.infer<typeof ListAllowedProductsQuerySchema>

// ============================================
// UPDATE ALLOWED PRODUCTS (PATCH delta)
// ============================================
export const UpdateAllowedProductsSchema = z.object({
    add: z.array(uuidField).default([]),
    remove: z.array(uuidField).default([]),
})
    .refine(
        (data) => data.add.length > 0 || data.remove.length > 0,
        { message: 'AtLeastOneAction', path: ['add'] }
    )
    .refine(
        (data) => {
            const addSet = new Set(data.add)
            return !data.remove.some(id => addSet.has(id))
        },
        { message: 'AddRemoveConflict', path: ['add'] }
    )

export type UpdateAllowedProductsDto = z.infer<typeof UpdateAllowedProductsSchema>

// ============================================
// UPDATE ALLOWED PRODUCT SELF COLLECTION
// ============================================
export const UpdateAllowedProductSelfCollectionSchema = z.object({
    items: z.array(
        z.object({
            ProductMasterId: uuidField,
            selfCollectionEnabled: z.boolean(),
        })
    ).min(1, { error: 'AtLeastOneSelfCollectionItem' }),
}).refine(
    (data) => {
        const ids = data.items.map((item) => item.ProductMasterId)
        return new Set(ids).size === ids.length
    },
    { message: 'SelfCollectionItemsMustBeUnique', path: ['items'] }
)

export type UpdateAllowedProductSelfCollectionDto =
    z.infer<typeof UpdateAllowedProductSelfCollectionSchema>
