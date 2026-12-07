/**
 * JobScheduler Schemas — Zod validation for scheduler admin API
 */
import { z } from '../helpers/ZodHelper'
import { QUEUE_NAMES } from '../config/BullMQConfig'

const queueNameValues = Object.values(QUEUE_NAMES) as [string, ...string[]]

// Upsert scheduler
export const UpsertJobSchedulerSchema = z.object({
    schedulerId: z.string().min(1).max(100),
    queueName: z.enum(queueNameValues),
    pattern: z.string().min(1).max(50).optional(),
    jobTemplate: z.object({
        name: z.string().min(1).optional(),
        data: z.record(z.string(), z.unknown()).optional(),
        opts: z.record(z.string(), z.unknown()).optional(),
    }).optional(),
})

export type UpsertJobSchedulerDto = z.infer<typeof UpsertJobSchedulerSchema>

// Get / Delete params
export const JobSchedulerParamsSchema = z.object({
    schedulerId: z.string().min(1),
    queueName: z.enum(queueNameValues),
})

export type JobSchedulerParamsDto = z.infer<typeof JobSchedulerParamsSchema>

// List query (optional filter)
export const ListJobSchedulersQuerySchema = z.object({
    queueName: z.enum(queueNameValues).optional(),
})

export type ListJobSchedulersQueryDto = z.infer<typeof ListJobSchedulersQuerySchema>
