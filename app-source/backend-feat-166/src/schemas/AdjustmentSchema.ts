import { z } from '../helpers/ZodHelper'
import { optionalTrimmedQueryStringField, paginationFields, uuidField } from './CommonSchema'
import { ITEM } from '../constants/AppConstants'

/**
 * One generated bundle configuration row for an adjustment result length.
 *
 * Example:
 * - `qty = 2`
 * - `piecesCount = 4`
 *
 * Means the backend should generate two QR bundles, each containing four panel pieces.
 */
const adjustmentBundleConfigSchema = z.object({
    qty: z.number().int().min(1, { error: 'RepackingBundleQtyInvalid' }).max(65535, { error: 'RepackingBundleQtyInvalid' }),
    piecesCount: z.number().int().min(1, { error: 'RepackingPiecesCountInvalid' }).max(65535, { error: 'RepackingPiecesCountInvalid' }),
})

/**
 * Output plan for one target panel length.
 *
 * Business meaning:
 * - same `lengthMm` as source length => repacking
 * - different `lengthMm` from source length => recutting
 */
const adjustmentResultSchema = z.object({
    lengthMm: z.number().int().min(1, { error: 'PanelLengthRequired' }).max(ITEM.MAX_PANEL_LENGTH_MM, { error: 'PanelLengthOutOfRange' }),
    bundles: z.array(adjustmentBundleConfigSchema).min(1, { error: 'BundlesRequired' }),
})

/**
 * One source group selected from scanned QR bundles.
 *
 * A group must contain source bundles from exactly one product master, one source item,
 * and one source length. `ProductMasterId` and `sourceLengthMm` are kept in the request
 * as guard values so the backend can reject stale or mismatched UI selections.
 */
const adjustmentGroupSchema = z.object({
    ProductMasterId: uuidField,
    sourceLengthMm: z.number().int().min(1, { error: 'PanelLengthRequired' }).max(ITEM.MAX_PANEL_LENGTH_MM, { error: 'PanelLengthOutOfRange' }),
    sourceBundleIds: z.array(uuidField).min(1, { error: 'BundlesRequired' }),
    results: z.preprocess(
        (value) => value === null ? [] : value,
        z.array(adjustmentResultSchema).optional().default([])
    ),
})

/**
 * Request body for `POST /v1/adjustments`.
 *
 * `results` can be empty or null after preprocessing. Empty result rows mean
 * crushing-only: the scanned source bundles are consumed and no new QR batch is generated.
 */
export const CreateAdjustmentSchema = z.object({
    groups: z.array(adjustmentGroupSchema).min(1, { error: 'AdjustmentGroupsRequired' }),
}).superRefine((data, ctx) => {
    // Cross-group validation: one source QR bundle may only be consumed once per transaction.
    const sourceSeen = new Set<string>()

    for (const [groupIndex, group] of data.groups.entries()) {
        const groupSourceSeen = new Set<string>()
        for (const sourceBundleId of group.sourceBundleIds) {
            if (groupSourceSeen.has(sourceBundleId) || sourceSeen.has(sourceBundleId)) {
                ctx.addIssue({
                    code: 'custom',
                    path: ['groups', groupIndex, 'sourceBundleIds'],
                    message: 'SourceBundleIdsDuplicate',
                })
                break
            }

            groupSourceSeen.add(sourceBundleId)
            sourceSeen.add(sourceBundleId)
        }

        // Within a group, each output length should appear once so bundle configs stay unambiguous.
        const resultLengthSeen = new Set<number>()
        for (const [resultIndex, result] of group.results.entries()) {
            if (resultLengthSeen.has(result.lengthMm)) {
                ctx.addIssue({
                    code: 'custom',
                    path: ['groups', groupIndex, 'results', resultIndex, 'lengthMm'],
                    message: 'AdjustmentResultLengthDuplicate',
                })
                break
            }
            resultLengthSeen.add(result.lengthMm)
        }
    }
})

export type CreateAdjustmentDto = z.infer<typeof CreateAdjustmentSchema>

/**
 * Query parameters for Adjustment V2 list.
 *
 * The request/response contract intentionally matches the existing adjustment list UI,
 * while source item code aggregation reads from the group-aware V2 table.
 */
export const ListAdjustmentsQuerySchema = paginationFields.extend({
    searchNewItemCode: optionalTrimmedQueryStringField,
    searchSourceItemCode: optionalTrimmedQueryStringField,
})

export type ListAdjustmentsQueryDto = z.infer<typeof ListAdjustmentsQuerySchema>

/**
 * Route params for Adjustment V2 detail.
 */
export const AdjustmentIdParamSchema = z.object({
    id: uuidField,
})

export type AdjustmentIdParamDto = z.infer<typeof AdjustmentIdParamSchema>
