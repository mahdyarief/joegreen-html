/**
 * System Setting Schemas - Zod validation for system settings
 */
import { z } from '../helpers/ZodHelper'
import { listQueryFields, statusField, systemSettingKeyField } from './CommonSchema'
import { STATUS, SYSTEM_SETTING } from '../constants/AppConstants'

// ============================================
// CREATE
// ============================================
export const CreateSystemSettingSchema = z.object({
    key: systemSettingKeyField,
    value: z.string().min(1).max(255),
    valueType: z.enum([
        SYSTEM_SETTING.VALUE_TYPE.INT,
        SYSTEM_SETTING.VALUE_TYPE.BOOL,
        SYSTEM_SETTING.VALUE_TYPE.STRING,
    ]),
    status: statusField.default(STATUS.ACTIVE),
    description: z.string().max(255).optional(),
})

export type CreateSystemSettingDto = z.infer<typeof CreateSystemSettingSchema>

// ============================================
// UPDATE (all required, no partial)
// ============================================
export const UpdateSystemSettingSchema = z.object({
    key: systemSettingKeyField,
    value: z.string().min(1).max(255),
    valueType: z.enum([
        SYSTEM_SETTING.VALUE_TYPE.INT,
        SYSTEM_SETTING.VALUE_TYPE.BOOL,
        SYSTEM_SETTING.VALUE_TYPE.STRING,
    ]),
    status: statusField,
    description: z.string().max(255).optional(),
})

export type UpdateSystemSettingDto = z.infer<typeof UpdateSystemSettingSchema>

// ============================================
// LIST QUERY
// ============================================
export const ListSystemSettingsQuerySchema = listQueryFields.extend({
    status: statusField,
    prefix: z.string().max(100).optional(),
})

export type ListSystemSettingsQueryDto = z.infer<typeof ListSystemSettingsQuerySchema>

// ============================================
// ID PARAM
// ============================================
export const SystemSettingIdParamSchema = z.object({
    id: z.coerce.number().int().positive(),
})

export type SystemSettingIdParamDto = z.infer<typeof SystemSettingIdParamSchema>

// ============================================
// KEY PARAM
// ============================================
export const SystemSettingKeyParamSchema = z.object({
    key: systemSettingKeyField,
})

export type SystemSettingKeyParamDto = z.infer<typeof SystemSettingKeyParamSchema>
