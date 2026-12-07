import {
    QR_BATCH_PROGRESS_STATUS,
    QR_BATCH_PROGRESS_STATUS_LABEL,
    type QrBatchProgressStatusType,
} from '../constants/AppConstants'
import type { QrBatchProgress, QrBatchProgressCounts } from '../types/QrBatch'

/**
 * Map already-qualified counts from one scope/cutoff; this helper does not infer physical stock.
 * Empty batches are Not Started, while nonempty all-invalid batches are N/A.
 * Reject inconsistent or unsafe counts before exposing a status/counter to callers.
 */
export function buildQrBatchProgress({
    actualBundles,
    validBundles,
    scannedBundles,
}: QrBatchProgressCounts): QrBatchProgress {
    if (![actualBundles, validBundles, scannedBundles].every((count) =>
        Number.isSafeInteger(count) && count >= 0
    ) || validBundles > actualBundles || scannedBundles > validBundles) {
        throw new RangeError('Invalid QR batch progress counts')
    }

    let status: QrBatchProgressStatusType
    if (actualBundles > 0 && validBundles === 0) {
        status = QR_BATCH_PROGRESS_STATUS.NOT_APPLICABLE
    } else if (scannedBundles === 0) {
        status = QR_BATCH_PROGRESS_STATUS.NOT_STARTED
    } else if (scannedBundles === validBundles) {
        status = QR_BATCH_PROGRESS_STATUS.FULL
    } else {
        status = QR_BATCH_PROGRESS_STATUS.PARTIAL
    }

    return {
        bundles: scannedBundles,
        status,
        statusLabel: QR_BATCH_PROGRESS_STATUS_LABEL[status],
    }
}
