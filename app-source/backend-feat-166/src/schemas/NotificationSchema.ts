/**
 * Notification Schemas - Validation for notification endpoints
 */
import { z } from '../helpers/ZodHelper'
import { paginationFields } from './CommonSchema'

export const ListNotificationsQuerySchema = paginationFields.extend({
    status: z.enum(['read', 'unread']).optional(),
})

export type ListNotificationsQueryDto = z.infer<typeof ListNotificationsQuerySchema>

export const MarkNotificationsReadSchema = z.object({
    id: z.union([z.literal('all'), z.coerce.number().int().positive()]),
})

export type MarkNotificationsReadDto = z.infer<typeof MarkNotificationsReadSchema>
