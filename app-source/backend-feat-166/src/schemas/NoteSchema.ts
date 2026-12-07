/**
 * Note Schemas - Zod validation for Note entity
 * 
 * DEMO: Two approaches for error messages:
 * 1. CreateNoteSchema - Uses Zod locales (z.locales.en/id)
 * 2. UpdateNoteSchema - Uses custom keys (translated via LangHelper)
 */
import { z } from '../helpers/ZodHelper'

/**
 * Create Note Schema
 * Uses Zod built-in locales for error messages
 * Error output depends on z.config(z.locales.en/id()) in app.ts
 */
export const CreateNoteSchema = z.object({
    title: z.string().min(1).max(255),
    content: z.string().optional(),
})

export type CreateNoteDto = z.infer<typeof CreateNoteSchema>

/**
 * Update Note Schema  
 * Uses custom error keys - translated via LangHelper (locales/en.json, locales/id.json)
 * Keys: TitleRequired, TitleTooLong
 */
export const UpdateNoteSchema = z.object({
    title: z.string().min(1, { error: 'TitleRequired' }).max(255, { error: 'TitleTooLong' }),
    content: z.string().optional(),
})

export type UpdateNoteDto = z.infer<typeof UpdateNoteSchema>

// Query params for list
export const ListNotesQuerySchema = z.object({
    page: z.coerce.number().min(1).default(1),
    pageSize: z.coerce.number().min(1).max(100).default(10),
    search: z.string().optional(),
})

export type ListNotesQueryDto = z.infer<typeof ListNotesQuerySchema>
