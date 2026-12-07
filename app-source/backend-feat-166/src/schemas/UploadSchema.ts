/**
 * Upload Schema
 * Zod validation schemas for upload endpoints
 */
import { z } from '../helpers/ZodHelper'
import { uuidField, listQueryFields } from './CommonSchema'
import { UPLOAD } from '../constants/AppConstants'

/**
 * Generate Presigned URL request schema
 */
export const GeneratePresignedUrlSchema = z.object({
    context: z.string().min(1),
    entityId: z.string().min(1).optional(), // String to support UUID or BigInt ID
    contentType: z.string().min(1),
    originalName: z.string().min(1).max(255),
    fileSize: z.number().int().positive(),
})

export type GeneratePresignedUrlDto = z.infer<typeof GeneratePresignedUrlSchema>

/**
 * Generate Presigned URLs (batch, multi-context) request schema
 */
export const GeneratePresignedUrlsItemSchema = GeneratePresignedUrlSchema.extend({
    clientKey: z.string().min(1).max(100),
})

export const GeneratePresignedUrlsSchema = z.object({
    files: z.array(GeneratePresignedUrlsItemSchema).min(1).max(20),
})

export type GeneratePresignedUrlsDto = z.infer<typeof GeneratePresignedUrlsSchema>

/**
 * Upload ID param schema (for routes)
 */
export const UploadIdSchema = z.object({
    uploadId: uuidField,
})

export type UploadIdDto = z.infer<typeof UploadIdSchema>

/**
 * Confirm Upload schema
 */
export const ConfirmUploadSchema = z.object({
    uploadId: uuidField,
})

export type ConfirmUploadDto = z.infer<typeof ConfirmUploadSchema>

/**
 * Confirm Uploads schema (batch)
 */
export const ConfirmUploadsSchema = z.object({
    uploadIds: z.array(uuidField).min(1).max(100)
        .refine((ids) => new Set(ids).size === ids.length, {
            message: 'UploadIdsMustBeUnique',
        }),
})

export type ConfirmUploadsDto = z.infer<typeof ConfirmUploadsSchema>

/**
 * Mark Uploads Deleted schema (batch)
 */
export const MarkUploadsDeletedSchema = z.object({
    uploadIds: z.array(uuidField).min(1).max(100)
        .refine((ids) => new Set(ids).size === ids.length, {
            message: 'UploadIdsMustBeUnique',
        }),
})

export type MarkUploadsDeletedDto = z.infer<typeof MarkUploadsDeletedSchema>

/**
 * List Uploads query schema
 */
export const ListUploadsQuerySchema = listQueryFields.extend({
    status: z.enum([UPLOAD.STATUS.PENDING, UPLOAD.STATUS.CONFIRMED, UPLOAD.STATUS.DELETED]).optional(),
    isPublic: z.coerce.boolean().optional(),
    AccountId: uuidField.optional(),
})

export type ListUploadsQueryDto = z.infer<typeof ListUploadsQuerySchema>
