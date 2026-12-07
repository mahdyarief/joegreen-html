/**
 * User Guide Schemas - Request and query validation for User Guide CRUD
 */
import { z } from '../helpers/ZodHelper'
import { USER_GUIDE } from '../constants/AppConstants'
import { optionalTrimmedQueryStringField, paginationFields, uuidField } from './CommonSchema'

const titleField = z.string().trim().min(1).max(150)
const descriptionField = z.string().trim().min(1).max(500)
const visibleToRoleIdsField = z
    .array(uuidField)
    .max(100)
    .refine((roleIds) => new Set(roleIds).size === roleIds.length, {
        message: 'RoleIdsMustBeUnique',
    })

export const UserGuideIdParamSchema = z.object({
    id: uuidField,
})

export type UserGuideIdParamDto = z.infer<typeof UserGuideIdParamSchema>

/** Validates pagination, title search, and derived file-format filters. */
export const ListUserGuidesQuerySchema = paginationFields.extend({
    search: optionalTrimmedQueryStringField,
    format: z.enum([
        USER_GUIDE.FORMAT.PDF,
        USER_GUIDE.FORMAT.VIDEO,
        USER_GUIDE.FORMAT.BOTH,
    ]).optional(),
})

export type ListUserGuidesQueryDto = z.infer<typeof ListUserGuidesQuerySchema>

/** Requires metadata and at least one pending PDF or video upload. */
export const CreateUserGuideSchema = z.object({
    title: titleField,
    description: descriptionField,
    PdfUploadId: uuidField.optional(),
    VideoUploadId: uuidField.optional(),
    VisibleToRoleIds: visibleToRoleIdsField.default([]),
}).refine((data) => Boolean(data.PdfUploadId || data.VideoUploadId), {
    message: 'UserGuideFileRequired',
    path: ['PdfUploadId'],
}).refine((data) => !data.PdfUploadId || data.PdfUploadId !== data.VideoUploadId, {
    message: 'UploadIdsMustBeUnique',
    path: ['VideoUploadId'],
})

export type CreateUserGuideDto = z.infer<typeof CreateUserGuideSchema>

/** Supports partial metadata updates and explicit upload replacement or removal. */
export const PatchUserGuideSchema = z.object({
    title: titleField.optional(),
    description: descriptionField.optional(),
    PdfUploadId: uuidField.nullable().optional(),
    VideoUploadId: uuidField.nullable().optional(),
    VisibleToRoleIds: visibleToRoleIdsField.optional(),
}).refine((data) => Object.keys(data).length > 0, {
    message: 'AtLeastOneFieldRequired',
})

export type PatchUserGuideDto = z.infer<typeof PatchUserGuideSchema>
