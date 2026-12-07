/**
 * Truck Schemas - Zod validation for Truck entity
 */
import { z } from '../helpers/ZodHelper'
import { deletedScopeField, listQueryFields, statusField, uuidField } from './CommonSchema'
import { STATUS, TRUCK } from '../constants/AppConstants'

const truckToleranceFieldsShape = {
    belowToleranceTon: z.coerce
        .number()
        .min(0, { error: 'TruckBelowToleranceMin' })
        .max(999.99),
    aboveToleranceTon: z.coerce
        .number()
        .min(0, { error: 'TruckAboveToleranceMin' })
        .max(999.99),
} as const

const refineBelowTolerance = <T extends { maxLoadTon: number; belowToleranceTon: number }>(schema: z.ZodType<T>) =>
    schema.refine(
        (data) => data.belowToleranceTon <= data.maxLoadTon,
        {
            path: ['belowToleranceTon'],
            message: 'TruckBelowToleranceExceedsMaxLoad',
        }
    )

// ============================================
// CREATE
// ============================================
export const CreateTruckSchema = refineBelowTolerance(z.object({
    ImageUploadId: uuidField,
    size: z.enum([TRUCK.SIZE.STANDARD, TRUCK.SIZE.MEDIUM, TRUCK.SIZE.LARGE]),
    maxLoadTon: z.coerce.number().positive().max(999.99),
    ...truckToleranceFieldsShape,
    status: z.enum([STATUS.ACTIVE, STATUS.INACTIVE]).default(STATUS.ACTIVE),
}))

export type CreateTruckDto = z.infer<typeof CreateTruckSchema>

// ============================================
// UPDATE (all required, no partial)
// ============================================
export const UpdateTruckSchema = refineBelowTolerance(z.object({
    size: z.enum([TRUCK.SIZE.STANDARD, TRUCK.SIZE.MEDIUM, TRUCK.SIZE.LARGE]),
    maxLoadTon: z.coerce.number().positive().max(999.99),
    ...truckToleranceFieldsShape,
    status: z.enum([STATUS.ACTIVE, STATUS.INACTIVE]),
    ImageUploadId: uuidField.optional(),
}))

export type UpdateTruckDto = z.infer<typeof UpdateTruckSchema>

// ============================================
// LIST QUERY
// ============================================
export const ListTrucksQuerySchema = listQueryFields.extend({
    size: z.enum([TRUCK.SIZE.STANDARD, TRUCK.SIZE.MEDIUM, TRUCK.SIZE.LARGE]).optional(),
    status: statusField,
    maxLoadTon: z.coerce.number().positive().optional(), // filter <= value
    deletedScope: deletedScopeField,
})

export type ListTrucksQueryDto = z.infer<typeof ListTrucksQuerySchema>

// ============================================
// ID PARAM
// ============================================
export const TruckIdParamSchema = z.object({
    id: uuidField,
})

export type TruckIdParamDto = z.infer<typeof TruckIdParamSchema>
