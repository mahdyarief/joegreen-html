/**
 * Account Schemas - Zod validation for Account/User entity
 */
import { z } from '../helpers/ZodHelper'
import {
    passwordFieldsShape,
    optionalPasswordFieldsShape,
    passwordMatchRefine,
    passwordMatchRefineOptions,
    listQueryFields,
    statusField,
    uuidField,
    deletedScopeField,
} from './CommonSchema'
import { ACCOUNT, STATUS } from '../constants/AppConstants'

// Create Account (all users - internal and customer)
export const CreateAccountSchema = z
    .object({
        ...passwordFieldsShape,
        email: z.email().max(254),
        fullName: z.string().min(1).max(120),
        RoleId: uuidField,
        CustomerId: uuidField.nullable().optional(),  // Required for customer roles, null for internal
        status: z.enum([STATUS.ACTIVE, STATUS.INACTIVE]).default(STATUS.ACTIVE),
        ProjectIds: z.array(uuidField).optional(),  // Optional, only for customer roles
    })
    .refine(passwordMatchRefine, passwordMatchRefineOptions)

export type CreateAccountDto = z.infer<typeof CreateAccountSchema>

// Update Account
export const UpdateAccountSchema = z
    .object({
        ...optionalPasswordFieldsShape,
        email: z.email().max(254).optional(),
        fullName: z.string().min(1).max(120).optional(),
        RoleId: uuidField.optional(),
        CustomerId: uuidField.nullable().optional(),  // Can be updated based on role
        status: statusField,
        ProjectIds: z.array(uuidField).optional(),  // Replace all projects for this account
    })
    .refine(passwordMatchRefine, passwordMatchRefineOptions)

export type UpdateAccountDto = z.infer<typeof UpdateAccountSchema>

// List Accounts Query
export const ListAccountsQuerySchema = listQueryFields.extend({
    RoleId: uuidField.optional(),
    CustomerId: uuidField.optional(),
    status: statusField,
    accountType: z.enum([ACCOUNT.TYPE.INTERNAL, ACCOUNT.TYPE.EXTERNAL]).optional(),
    deletedScope: deletedScopeField,
})
    .refine((data) => {
        if (data.accountType === ACCOUNT.TYPE.INTERNAL && data.CustomerId) {
            return false
        }
        return true
    }, {
        path: ['CustomerId'],
        message: 'CustomerIdNotAllowed',
    })

export type ListAccountsQueryDto = z.infer<typeof ListAccountsQuerySchema>
