import type {
    QrBatchProgressStatusLabelType,
    QrBatchProgressStatusType,
} from '../constants/AppConstants'

/** Unique-bundle milestone for one direction; the valid denominator belongs to the batch. */
export interface QrBatchProgress {
    bundles: number
    status: QrBatchProgressStatusType
    statusLabel: QrBatchProgressStatusLabelType
}

/** All counts must use the same scope/cutoff; actualBundles is not the stored original total. */
export interface QrBatchProgressCounts {
    actualBundles: number
    validBundles: number
    scannedBundles: number
}

/** Current list milestones; use validBundles, not original totalBundles, as the denominator. */
export interface QrBatchListProgressFields {
    validBundles: number
    invalidBundles: number
    stockIn: QrBatchProgress
}

/** Detail adds Stock Out without increasing the list query/payload scope. */
export interface QrBatchDetailProgressFields extends QrBatchListProgressFields {
    stockOut: QrBatchProgress
}

/** Shared display projection for QR batches and Stock Report; not a historical name snapshot. */
export interface QrBatchItemSummary {
    id: string
    itemCode: string
    ProductMasterId: string
    lengthMm: number | null
    ProductMaster: {
        id: string
        category: 'PANEL' | 'ACCESSORY'
        name: string
        displaySpecification: string | null
    }
}
