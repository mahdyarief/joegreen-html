import { v7 as uuidv7 } from 'uuid'
import { Transaction } from 'sequelize'
import { nextSequenceRange, nextSequenceValue } from '../../../helpers/SequenceHelper'
import { QR_BUNDLE } from '../../../constants/AppConstants'
import {
    buildBatchCode,
    buildBundleCode,
    buildBundleSequenceName,
    ensureBundleSequenceCapacity,
} from '../../../helpers/QrBatchHelper'
import { nowSg } from '../../../helpers/TimeHelper'

interface CreateQrBatchFromItemForAdjustmentParams {
    Item: {
        id: string
        itemCode: string
    }
    bundles: Array<{ qty: number; piecesCount: number }>
    CreatedByAccountId: string
    transaction: Transaction
}

interface CreateQrBatchFromItemForAdjustmentResult {
    id: string
    batchCode: string
    ItemId: string
    totalBundles: number
    totalPieces: number
}

/**
 * Create one generated QR batch and its concrete QR bundles for Adjustment V2.
 *
 * The input bundle configs are compact FE rows. This helper expands them into
 * persisted QR bundle rows while reserving batch and bundle sequences safely
 * inside the caller's transaction.
 */
export async function createQrBatchFromItemForAdjustment(
    params: CreateQrBatchFromItemForAdjustmentParams
): Promise<CreateQrBatchFromItemForAdjustmentResult> {
    const { Item, bundles, CreatedByAccountId, transaction } = params
    const { QrBatch, QrBundle } = DB_PRIMARY

    // Step 1: compute final batch totals from the compact FE bundle configuration.
    const totalBundles = bundles.reduce((sum, bundle) => sum + bundle.qty, 0)
    const totalPieces = bundles.reduce((sum, bundle) => sum + (bundle.qty * bundle.piecesCount), 0)

    // Step 2: reserve a new batch code and the per-item bundle code range.
    const now = nowSg()
    const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    const batchSequence = await nextSequenceValue(
        QR_BUNDLE.BATCH_SEQUENCE_NAME,
        period,
        transaction
    )
    const batchCode = buildBatchCode(now, batchSequence)

    const bundleSequences = await nextSequenceRange(
        buildBundleSequenceName(Item.id),
        '0',
        totalBundles,
        transaction
    )
    ensureBundleSequenceCapacity(Item.itemCode, bundleSequences)

    // Step 3: create the QR batch header.
    const batch = await QrBatch.create(
        {
            id: uuidv7(),
            batchCode,
            ItemId: Item.id,
            ProjectId: null,
            CreatedByAccountId,
            BcReleasedProdOrderLineId: null,
            bcProdOrderNo: null,
            bcProdOrderLineNo: null,
            bcItemNo: null,
            bcItemDescription: null,
            bcUom: null,
            bcUom2nd: null,
            bcActualResourceCode: null,
            bcActualResourceName: null,
            bcProductionOrderCreateStatus: null,
            bcProdOrderEntryNo: null,
            bcProdOrderDueDate: null,
            bcProdOrderLocationCode: null,
            bcProductionOrderCreateError: null,
            totalBundles,
            totalPieces,
        },
        { transaction }
    )

    // Step 4: expand compact FE configuration into concrete QR bundle rows.
    const bundleRows: Array<{
        id: string
        bundleCode: string
        QrBatchId: string
        piecesCount: number
    }> = []

    let sequenceIndex = 0
    for (const bundle of bundles) {
        for (let i = 0; i < bundle.qty; i += 1) {
            bundleRows.push({
                id: uuidv7(),
                bundleCode: buildBundleCode(Item.itemCode, bundleSequences[sequenceIndex]),
                QrBatchId: batch.id,
                piecesCount: bundle.piecesCount,
            })
            sequenceIndex += 1
        }
    }

    // Step 5: persist all generated bundles in one write.
    await QrBundle.bulkCreate(bundleRows, { transaction })

    return {
        id: batch.id,
        batchCode: batch.batchCode,
        ItemId: batch.ItemId,
        totalBundles: batch.totalBundles,
        totalPieces: batch.totalPieces,
    }
}
