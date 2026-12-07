/**
 * QR Bundle Schemas - Zod validation for QR Bundle list
 */
import { z } from '../helpers/ZodHelper'
import { uuidField } from './CommonSchema'

// ============================================
// LIST QUERY
// ============================================
export const ListQrBundlesQuerySchema = z.object({
    page: z.coerce.number().min(1).optional(),
    pageSize: z.coerce.number().min(1).max(100).optional(),
    QrBatchId: uuidField.optional(),
    bundleCode: z.string().min(1).optional(),
    sortBy: z.enum(['bundleCode']).default('bundleCode'),
    sortOrder: z.enum(['ASC', 'DESC']).default('ASC'),
})

export type ListQrBundlesQueryDto = z.infer<typeof ListQrBundlesQuerySchema>
