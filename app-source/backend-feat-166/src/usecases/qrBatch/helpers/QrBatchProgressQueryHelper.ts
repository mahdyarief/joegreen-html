import { literal, QueryTypes, type Sequelize } from 'sequelize'
import { QR_BATCH_PROGRESS_STATUS, QR_BUNDLE, STOCK_MOVEMENT, type QrBatchProgressStatusType } from '../../../constants/AppConstants'
import { internalError } from '../../../helpers/ErrorHelper'
import { buildQrBatchProgress } from '../../../helpers/QrBatchProgressHelper'
import type { QrBatchDetailProgressFields } from '../../../types/QrBatch'

/**
 * Test a current milestone using an original movement for this bundle's own batch.
 * Any linked undo excludes that movement; another qualifying scan can still satisfy EXISTS.
 * The bundle alias must be a fixed internal expression, never request input.
 */
function qualifyingMovement(bundle: string, direction: 'IN' | 'OUT'): string {
    return `EXISTS (
        SELECT 1 FROM tb_stock_movement_bundle detail
        JOIN tb_stock_movement movement ON movement.id = detail.StockMovementId
        WHERE detail.BundleId = ${bundle}.id
          AND movement.refType = '${STOCK_MOVEMENT.REF_TYPE.BATCH}'
          AND movement.refId = ${bundle}.QrBatchId
          AND movement.movementType = '${direction}'
          AND movement.UndoOfStockMovementId IS NULL
          AND NOT EXISTS (SELECT 1 FROM tb_stock_movement undoMovement
              WHERE undoMovement.UndoOfStockMovementId = movement.id)
    )`
}

const validBundle = `bundle.status <> '${QR_BUNDLE.STATUS.INVALID}'`
const stockInReached = qualifyingMovement('bundle', STOCK_MOVEMENT.TYPE.IN)

/**
 * Filter current Stock In milestones before pagination/count without multiplying batch rows.
 * Empty batches are Not Started; nonempty batches with no valid bundles are N/A.
 * Correlates to the existing Sequelize root alias, not the historical report cutoff.
 */
export function qrBatchStockInStatusPredicate(status: QrBatchProgressStatusType): ReturnType<typeof literal> {
    // Keep the root page one row per batch; collection joins would distort counts and limits.
    const hasBundle = (condition = '1 = 1') => `EXISTS (
        SELECT 1 FROM tb_qr_bundle bundle
        WHERE bundle.QrBatchId = \`QrBatchModel\`.id AND ${condition}
    )`
    const hasValid = hasBundle(validBundle)
    const hasScanned = hasBundle(`${validBundle} AND ${stockInReached}`)
    const hasUnscanned = hasBundle(`${validBundle} AND NOT ${stockInReached}`)
    switch (status) {
        case QR_BATCH_PROGRESS_STATUS.NOT_APPLICABLE:
            return literal(`(${hasBundle()} AND NOT ${hasValid})`)
        case QR_BATCH_PROGRESS_STATUS.NOT_STARTED:
            return literal(`(NOT ${hasScanned} AND (NOT ${hasBundle()} OR ${hasValid}))`)
        case QR_BATCH_PROGRESS_STATUS.PARTIAL:
            return literal(`(${hasScanned} AND ${hasUnscanned})`)
        case QR_BATCH_PROGRESS_STATUS.FULL:
            return literal(`(${hasValid} AND NOT ${hasUnscanned})`)
        default:
            throw internalError()
    }
}

interface ProgressRow {
    batchId: string
    actualBundles: number | string
    validBundles: number | string
    stockInBundles: number | string
    stockOutBundles?: number | string
}

/** Reject malformed or unsafe aggregate values instead of silently rounding API counters. */
function count(value: number | string): number {
    if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+$/.test(value))) throw internalError()
    const result = Number(value)
    if (!Number.isSafeInteger(result) || result < 0) throw internalError()
    return result
}

/**
 * Load current valid/invalid counts and direction milestones in one read bounded to batch IDs.
 * EXISTS counts a bundle once despite repeated scans. Stock Out SQL is included only for detail.
 * A batch absent from the grouped rows has no bundles and maps to empty Not Started progress.
 */
export async function loadQrBatchProgress(batchIds: string[], includeStockOut = false): Promise<Map<string, QrBatchDetailProgressFields>> {
    if (batchIds.length === 0) return new Map()
    const sequelize: Sequelize = DB_PRIMARY.sequelize
    const rows = await sequelize.query<ProgressRow>(`SELECT bundle.QrBatchId AS batchId,
            CAST(COUNT(*) AS CHAR) AS actualBundles,
            CAST(SUM(CASE WHEN ${validBundle} THEN 1 ELSE 0 END) AS CHAR) AS validBundles,
            CAST(SUM(CASE WHEN ${validBundle} AND ${stockInReached} THEN 1 ELSE 0 END) AS CHAR) AS stockInBundles
            ${includeStockOut ? `, CAST(SUM(CASE WHEN ${validBundle} AND ${qualifyingMovement('bundle', STOCK_MOVEMENT.TYPE.OUT)} THEN 1 ELSE 0 END) AS CHAR) AS stockOutBundles` : ''}
        FROM tb_qr_bundle bundle
        WHERE bundle.QrBatchId IN (:batchIds)
        GROUP BY bundle.QrBatchId`, {
        type: QueryTypes.SELECT,
        replacements: { batchIds },
    })
    // Preserve requested batch membership, including empty batches omitted by GROUP BY.
    const byId = new Map<string, ProgressRow>(rows.map((row) => [row.batchId, row]))
    return new Map(batchIds.map((id) => {
        const row = byId.get(id)
        const actualBundles = row ? count(row.actualBundles) : 0
        const validBundles = row ? count(row.validBundles) : 0
        const stockInBundles = row ? count(row.stockInBundles) : 0
        const stockOutBundles = row && includeStockOut ? count(row.stockOutBundles!) : 0
        if (validBundles > actualBundles || Math.max(stockInBundles, stockOutBundles) > validBundles) throw internalError()
        const counts = { actualBundles, validBundles }
        return [id, {
            validBundles,
            invalidBundles: actualBundles - validBundles,
            stockIn: buildQrBatchProgress({ ...counts, scannedBundles: stockInBundles }),
            stockOut: buildQrBatchProgress({ ...counts, scannedBundles: stockOutBundles }),
        }]
    }))
}
