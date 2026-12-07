/**
 * Auth Schemas - Zod validation for authentication
 */
import { z } from '../helpers/ZodHelper'
import { passwordMatchRefine, passwordMatchRefineOptions, strongPasswordSchema, uuidField } from './CommonSchema'

// Login request
export const LoginSchema = z.object({
    email: z.email(),
    password: z.string().min(1),
})

export type LoginDto = z.infer<typeof LoginSchema>

// Set context (select active project)
export const SetContextSchema = z.object({
    ProjectId: uuidField,
})

export type SetContextDto = z.infer<typeof SetContextSchema>

// Forgot password request
export const ForgotPasswordSchema = z.object({
    email: z.email(),
})

export type ForgotPasswordDto = z.infer<typeof ForgotPasswordSchema>

// Verify reset password token
export const ResetPasswordVerifySchema = z.object({
    token: z.string().min(1),
})

export type ResetPasswordVerifyDto = z.infer<typeof ResetPasswordVerifySchema>

// Reset password with token
export const ResetPasswordSchema = z.object({
    token: z.string().min(1),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string(),
}).refine(
    (data) => passwordMatchRefine({ password: data.newPassword, confirmPassword: data.confirmPassword }),
    passwordMatchRefineOptions
)

export type ResetPasswordDto = z.infer<typeof ResetPasswordSchema>
