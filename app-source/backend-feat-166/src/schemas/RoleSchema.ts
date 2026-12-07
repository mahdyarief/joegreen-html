/**
 * Role Schemas - Zod validation for Role entity
 */
import { z } from '../helpers/ZodHelper'
import { listQueryFields, deletedScopeField } from './CommonSchema'
import { ACCOUNT } from '../constants/AppConstants'

// Create Role
export const CreateRoleSchema = z.object({
    name: z.string().min(1).max(50),
    roleType: z.enum([ACCOUNT.TYPE.INTERNAL, ACCOUNT.TYPE.EXTERNAL]),
    PermissionIds: z.array(z.uuid()).default([]),
})

export type CreateRoleDto = z.infer<typeof CreateRoleSchema>

// Update Role
export const UpdateRoleSchema = z.object({
    name: z.string().min(1).max(50).optional(),
    PermissionIds: z.array(z.uuid()).optional(),
})

export type UpdateRoleDto = z.infer<typeof UpdateRoleSchema>

// List Roles Query
export const ListRolesQuerySchema = listQueryFields.extend({
    roleType: z.enum([ACCOUNT.TYPE.INTERNAL, ACCOUNT.TYPE.EXTERNAL]).optional(),
    deletedScope: deletedScopeField,
})

export type ListRolesQueryDto = z.infer<typeof ListRolesQuerySchema>
