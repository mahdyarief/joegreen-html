/**
 * Item Schemas - Zod validation for Item creation
 */
import { z } from '../helpers/ZodHelper'
import { listQueryFields } from './CommonSchema'
import { ITEM, PRODUCT_MASTER } from '../constants/AppConstants'
import { uuidField } from './CommonSchema'

export const CreateItemSchema = z.object({
    ProductMasterId: uuidField,
    lengthMm: z.number().int().min(1).max(ITEM.MAX_PANEL_LENGTH_MM).nullable().optional(),
})

export type CreateItemDto = z.infer<typeof CreateItemSchema>

// ============================================
// LIST QUERY
// ============================================
export const ListItemsQuerySchema = listQueryFields.extend({
    category: z.enum([PRODUCT_MASTER.CATEGORY.PANEL, PRODUCT_MASTER.CATEGORY.ACCESSORY]).optional(),
    lowStockOnly: z.coerce.boolean().default(false),
})

export type ListItemsQueryDto = z.infer<typeof ListItemsQuerySchema>
