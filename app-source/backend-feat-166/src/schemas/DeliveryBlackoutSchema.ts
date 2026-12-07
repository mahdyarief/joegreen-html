/**
 * Delivery Blackout Schemas - Zod validation for blackout date entity
 */
import { z } from '../helpers/ZodHelper'
import { paginationFields, statusField } from './CommonSchema'
import { DELIVERY_BLACKOUT, STATUS } from '../constants/AppConstants'
import { parseDateOnlyInTz } from '../helpers/TimeHelper'

const dateRangeRefine = (data: { startDate: string; endDate: string }, ctx: any) => {
    const start = parseDateOnlyInTz(data.startDate)
    const end = parseDateOnlyInTz(data.endDate)
    if (end < start) {
        ctx.addIssue({
            code: 'custom',
            message: 'DeliveryBlackoutDateRangeInvalid',
            path: ['endDate'],
        })
    }
}

// ============================================
// CREATE
// ============================================
export const CreateDeliveryBlackoutSchema = z.object({
    type: z.enum([DELIVERY_BLACKOUT.TYPE.HOLIDAY, DELIVERY_BLACKOUT.TYPE.OPERATIONAL]),
    startDate: z.iso.date(),
    endDate: z.iso.date(),
    reason: z.string().max(255).optional(),
    status: z.enum([STATUS.ACTIVE, STATUS.INACTIVE]).default(STATUS.ACTIVE),
}).superRefine(dateRangeRefine)

export type CreateDeliveryBlackoutDto = z.infer<typeof CreateDeliveryBlackoutSchema>

// ============================================
// UPDATE (all required, no partial)
// ============================================
export const UpdateDeliveryBlackoutSchema = z.object({
    type: z.enum([DELIVERY_BLACKOUT.TYPE.HOLIDAY, DELIVERY_BLACKOUT.TYPE.OPERATIONAL]),
    startDate: z.iso.date(),
    endDate: z.iso.date(),
    reason: z.string().max(255).optional(),
    status: z.enum([STATUS.ACTIVE, STATUS.INACTIVE]),
}).superRefine(dateRangeRefine)

export type UpdateDeliveryBlackoutDto = z.infer<typeof UpdateDeliveryBlackoutSchema>

// ============================================
// LIST QUERY
// ============================================
export const ListDeliveryBlackoutsQuerySchema = paginationFields.extend({
    type: z.enum([DELIVERY_BLACKOUT.TYPE.HOLIDAY, DELIVERY_BLACKOUT.TYPE.OPERATIONAL]).optional(),
    status: statusField,
    startDate: z.iso.date().optional(),
    endDate: z.iso.date().optional(),
})

export type ListDeliveryBlackoutsQueryDto = z.infer<typeof ListDeliveryBlackoutsQuerySchema>

// ============================================
// ID PARAM
// ============================================
export const DeliveryBlackoutIdParamSchema = z.object({
    id: z.coerce.number().int().positive(),
})

export type DeliveryBlackoutIdParamDto = z.infer<typeof DeliveryBlackoutIdParamSchema>

// ============================================
// PATCH (partial update)
// ============================================
export const PatchDeliveryBlackoutSchema = z.object({
    type: z.enum([DELIVERY_BLACKOUT.TYPE.HOLIDAY, DELIVERY_BLACKOUT.TYPE.OPERATIONAL]).optional(),
    startDate: z.iso.date().optional(),
    endDate: z.iso.date().optional(),
    reason: z.string().max(255).optional(),
    status: z.enum([STATUS.ACTIVE, STATUS.INACTIVE]).optional(),
})

export type PatchDeliveryBlackoutDto = z.infer<typeof PatchDeliveryBlackoutSchema>
