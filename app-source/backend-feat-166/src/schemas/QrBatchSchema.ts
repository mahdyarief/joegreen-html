/**
 * QR Batch Schemas - Zod validation for QR Batch list
 */
import { z } from '../helpers/ZodHelper'
import { listQueryFields, uuidField } from './CommonSchema'
import { ITEM, QR_BATCH_PROGRESS_STATUS } from '../constants/AppConstants'

// ============================================
// LIST QUERY
// ============================================
export const ListQrBatchesQuerySchema = listQueryFields.extend({
    page: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER).default(1),
    pageSize: z.coerce.number().int().positive().max(100).default(10),
    ItemId: uuidField.optional(),
    ProjectId: uuidField.optional(),
    // Omit for All; an empty or unknown status must not silently become an unfiltered request.
    stockInStatus: z.enum([
        QR_BATCH_PROGRESS_STATUS.NOT_STARTED,
        QR_BATCH_PROGRESS_STATUS.PARTIAL,
        QR_BATCH_PROGRESS_STATUS.FULL,
        QR_BATCH_PROGRESS_STATUS.NOT_APPLICABLE,
    ]).optional(),
}).refine((data) => Number.isSafeInteger((data.page - 1) * data.pageSize), {
    path: ['page'], error: 'QrBatchPaginationInvalid',
})

export type ListQrBatchesQueryDto = z.infer<typeof ListQrBatchesQuerySchema>

// ============================================
// CREATE BODY
// ============================================
const bundleSchema = z.object({
    index: z.number().int().min(1, { error: 'BundleIndexInvalid' }).max(9999, { error: 'BundleIndexInvalid' }),
    // Product-specific piece limits are checked after resolving the Product Master.
    qty: z.number().int().min(1, { error: 'BundleQtyInvalid' }).max(65535, { error: 'BundleQtyInvalid' }),
})

export const CreateQrBatchSchema = z.object({
    ProductMasterId: uuidField.optional(),
    lengthMm: z.number().int().min(1).max(ITEM.MAX_PANEL_LENGTH_MM).optional(),
    ProjectId: uuidField.optional(),
    BcReleasedProdOrderLineId: uuidField.optional(),
    // Optional at schema level; CreateQrBatchUseCase decides whether BC mode requires it.
    actualResourceCode: z.string().trim().min(1).max(20).optional(),
    // Keep date validation format-only here; business requirement depends on BC create flag.
    bcProdOrderDueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: 'BcProdOrderDueDateInvalid' }).optional(),
    bundles: z.array(bundleSchema).min(1, { error: 'BundlesRequired' }),
})

export type CreateQrBatchDto = z.infer<typeof CreateQrBatchSchema>
