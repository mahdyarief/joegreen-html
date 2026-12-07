import { QR_BUNDLE, STOCK_MOVEMENT } from '../../../constants/AppConstants'
import { internalError } from '../../../helpers/ErrorHelper'
import { BUSINESS_TZ, parseDateOnlyInTz, toUtcIso } from '../../../helpers/TimeHelper'
import type { StockReportSummaryQueryDto } from '../../../schemas/StockReportSchema'

/**
 * Bind an inclusive local date range as half-open UTC SQL bounds and fixed ledger constants.
 * Resolve each midnight independently: DST days need not be 24 hours. Default to business timezone.
 */
export function stockReportReplacements(dto: StockReportSummaryQueryDto) {
    const timezone = dto.timezone ?? BUSINESS_TZ()
    const nextDate = new Date(`${dto.dateTo}T00:00:00.000Z`)
    nextDate.setUTCDate(nextDate.getUTCDate() + 1)
    // MySQL DATETIME replacements use zone-less UTC text, not the host's local clock.
    const sqlUtc = (value: Date) => toUtcIso(value).replace('T', ' ').replace('Z', '')
    return {
        startUtc: sqlUtc(parseDateOnlyInTz(dto.dateFrom, timezone)),
        endUtc: sqlUtc(parseDateOnlyInTz(nextDate.toISOString().slice(0, 10), timezone)),
        batchRefType: STOCK_MOVEMENT.REF_TYPE.BATCH,
        inDirection: STOCK_MOVEMENT.TYPE.IN,
        invalidStatus: QR_BUNDLE.STATUS.INVALID,
    }
}

// Fixed SQL aliases b (bundle) and m (movement); values are always bound parameters.
/** A source event before the exclusive end consumes the bundle; later invalidation does not. */
export const stockReportEligibleAtCutoff = `NOT EXISTS (
    SELECT 1 FROM tb_repacking_source_bundle source
    WHERE source.QrBundleId = b.id AND source.createdAt < :endUtc
)`

/** Current invalidity alone cannot establish the historical date; refuse unknown coverage. */
export const stockReportUnknownInvalidity = `(b.status = :invalidStatus AND NOT EXISTS (
    SELECT 1 FROM tb_repacking_source_bundle evidence WHERE evidence.QrBundleId = b.id
))`

/**
 * Original IN must reference the bundle's own batch and have no undo effective before cutoff.
 * Callers supply the movement time bound; this predicate alone does not restrict scan timestamps.
 */
export const stockReportNormalInAtCutoff = `m.refType = :batchRefType
    AND m.refId = b.QrBatchId AND m.movementType = :inDirection
    AND m.UndoOfStockMovementId IS NULL
    AND NOT EXISTS (SELECT 1 FROM tb_stock_movement undoMovement
        WHERE undoMovement.UndoOfStockMovementId = m.id AND undoMovement.createdAt < :endUtc)`

/** MySQL aggregate strings must fit exact JSON integers; missing data is not a zero summary. */
export function stockReportCount(value: number | string | undefined): number {
    if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+$/.test(value))) throw internalError()
    const count = Number(value)
    if (!Number.isSafeInteger(count) || count < 0) throw internalError()
    return count
}

/** Driver Date or zone-less UTC SQL datetime -> public UTC ISO timestamp. */
export function stockReportUtcTimestamp(value: Date | string): string {
    if (!(value instanceof Date) && typeof value !== 'string') throw internalError()
    const text = typeof value === 'string' ? value.replace(' ', 'T') : undefined
    const date = text === undefined ? new Date((value as Date).getTime())
        : new Date(/(?:Z|[+-]\d{2}:\d{2})$/i.test(text) ? text : `${text}Z`)
    if (!Number.isFinite(date.getTime())) throw internalError()
    return date.toISOString()
}
