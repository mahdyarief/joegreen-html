/**
 * ProductMaster Schemas - Zod validation for Product Master CRUD
 */
import { z } from '../helpers/ZodHelper'
import { deletedScopeField, listQueryFields } from './CommonSchema'
import { ITEM, PRODUCT_MASTER } from '../constants/AppConstants'

// Re-export for convenience
export const { CATEGORY, STATUS, PANEL_TYPE, WIRE_TYPE, WIRED_CODE } = PRODUCT_MASTER

const PANEL_WIRE_TYPES = [
    WIRE_TYPE.WIRED,
    WIRE_TYPE.NON_WIRE,
    WIRE_TYPE.NON_WIRE_V,
    WIRE_TYPE.V_SHAPE,
    WIRE_TYPE.TWELVE,
    WIRE_TYPE.REAR,
    WIRE_TYPE.NON_WIRE_V_GROOVE,
] as const

const PANEL_PATTERN_WIRE_TYPES = [
    WIRE_TYPE.WIRED,
    WIRE_TYPE.V_SHAPE,
    WIRE_TYPE.TWELVE,
    WIRE_TYPE.REAR,
] as const

const PANEL_WIRE_THICKNESS_CODES = ['30', '45', '54', '60'] as const

function isPatternWireType(wireType?: string): boolean {
    return (PANEL_PATTERN_WIRE_TYPES as readonly string[]).includes(wireType || '')
}

function isValidPatternWiredCode(wiredCode?: string | null): boolean {
    return (PANEL_WIRE_THICKNESS_CODES as readonly string[]).includes(wiredCode || '')
}

function isValidPanelWireCombination(data: { wireType?: string; wiredCode?: string | null }): boolean {
    if (!data.wireType) return true

    if (isPatternWireType(data.wireType)) {
        return isValidPatternWiredCode(data.wiredCode)
    }

    return data.wiredCode === '00' || data.wiredCode == null
}

// ============================================
// Create Schemas
// ============================================

/**
 * Base fields for all product masters
 */
const baseCreateFields = {
    name: z.string().min(1).max(150),
    description: z.string().max(500).optional(),
    unitOfMeasure: z.string().min(1).max(10),
    ImageUploadId: z.uuid().optional(),
    status: z.enum([STATUS.DRAFT, STATUS.PUBLISHED]).default(STATUS.DRAFT),
    notes: z.string().max(500).optional(),
}

/**
 * Create PANEL Product Master Schema
 */
export const CreatePanelProductMasterSchema = z.object({
    ...baseCreateFields,
    category: z.literal('PANEL'),
    panelType: z.enum(PANEL_TYPE),
    thicknessMm: z.number().int().min(1).max(999),
    diameterMm: z.number().int().min(0).max(255),
    hollowCount: z.number().int().min(0).max(255),
    widthMm: z.number().int().min(1).max(999),
    wireType: z.enum(PANEL_WIRE_TYPES),
    wiredCode: z.enum(WIRED_CODE).optional().nullable(),
    dryWeightPerM2: z.number().positive().max(9999.99),
    // Bounded by the item code grammar, not the column: a panel longer than
    // MAX_PANEL_LENGTH_MM cannot be encoded, so allowing it here would only let
    // an admin configure lengths that no Item could ever be created at.
    lengthStepMm: z.number().int().min(1).max(ITEM.MAX_PANEL_LENGTH_MM),
    minLengthMm: z.number().int().min(1).max(ITEM.MAX_PANEL_LENGTH_MM),
    maxLengthMm: z.number().int().min(1).max(ITEM.MAX_PANEL_LENGTH_MM),
}).refine(
    (data) => {
        return isValidPanelWireCombination(data)
    },
    {
        message: 'WiredCodeMismatch',
        path: ['wiredCode'],
    }
).refine(
    (data) => data.minLengthMm <= data.maxLengthMm,
    {
        message: 'MinLengthGreaterThanMax',
        path: ['minLengthMm'],
    }
)

export type CreatePanelProductMasterDto = z.infer<typeof CreatePanelProductMasterSchema>

/**
 * Create ACCESSORY Product Master Schema
 */
export const CreateAccessoryProductMasterSchema = z.object({
    ...baseCreateFields,
    category: z.literal('ACCESSORY'),
    displaySpecification: z.string().min(1).max(120),
    unitWeightKg: z.number().positive().max(9999.99),
})

export type CreateAccessoryProductMasterDto = z.infer<typeof CreateAccessoryProductMasterSchema>

/**
 * Combined Create Product Master Schema (discriminated union)
 */
export const CreateProductMasterSchema = z.discriminatedUnion('category', [
    CreatePanelProductMasterSchema,
    CreateAccessoryProductMasterSchema,
])

export type CreateProductMasterDto = z.infer<typeof CreateProductMasterSchema>

// ============================================
// Update Schemas
// ============================================

/**
 * Update PANEL Product Master Schema
 * - Dimension fields only editable if everPublished = false
 * - This validation is done in UseCase layer
 */
export const UpdatePanelProductMasterSchema = z.object({
    name: z.string().min(1).max(150).optional(),
    description: z.string().max(500).optional(),
    ImageUploadId: z.uuid().nullable().optional(),
    panelType: z.enum(PANEL_TYPE).optional(),
    thicknessMm: z.coerce.number().int().min(1).max(999).optional(),
    diameterMm: z.coerce.number().int().min(0).max(255).optional(),
    hollowCount: z.coerce.number().int().min(0).max(255).optional(),
    widthMm: z.coerce.number().int().min(1).max(999).optional(),
    wireType: z.enum(PANEL_WIRE_TYPES).optional(),
    wiredCode: z.enum(WIRED_CODE).optional().nullable(),
    dryWeightPerM2: z.coerce.number().positive().max(9999.99).optional(),
    lengthStepMm: z.coerce.number().int().min(1).max(ITEM.MAX_PANEL_LENGTH_MM).optional(),
    minLengthMm: z.coerce.number().int().min(1).max(ITEM.MAX_PANEL_LENGTH_MM).optional(),
    maxLengthMm: z.coerce.number().int().min(1).max(ITEM.MAX_PANEL_LENGTH_MM).optional(),
    unitOfMeasure: z.string().min(1).max(10).optional(),
    status: z.enum([STATUS.DRAFT, STATUS.PUBLISHED, STATUS.INACTIVE]).optional(),
    notes: z.string().max(500).optional(),
}).refine(
    (data) => {
        return isValidPanelWireCombination(data)
    },
    {
        message: 'WiredCodeMismatch',
        path: ['wiredCode'],
    }
);

export type UpdatePanelProductMasterDto = z.infer<typeof UpdatePanelProductMasterSchema>

/**
 * Update ACCESSORY Product Master Schema
 */
export const UpdateAccessoryProductMasterSchema = z.object({
    name: z.string().min(1).max(150).optional(),
    description: z.string().max(500).optional(),
    displaySpecification: z.string().min(1).max(120).optional(),
    unitOfMeasure: z.string().min(1).max(10).optional(),
    unitWeightKg: z.number().positive().max(9999.99).optional(),
    ImageUploadId: z.uuid().nullable().optional(),
    status: z.enum([STATUS.DRAFT, STATUS.PUBLISHED, STATUS.INACTIVE]).optional(),
    notes: z.string().max(500).optional(),
})

export type UpdateAccessoryProductMasterDto = z.infer<typeof UpdateAccessoryProductMasterSchema>

// ============================================
// List Query Schema
// ============================================

export const ListProductMastersQuerySchema = listQueryFields.extend({
    category: z.enum([CATEGORY.PANEL, CATEGORY.ACCESSORY]).optional(),
    status: z.enum([STATUS.DRAFT, STATUS.PUBLISHED, STATUS.INACTIVE]).optional(),
    deletedScope: deletedScopeField,
})

export type ListProductMastersQueryDto = z.infer<typeof ListProductMastersQuerySchema>
