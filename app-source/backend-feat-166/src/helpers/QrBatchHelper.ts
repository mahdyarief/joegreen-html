/**
 * QrBatchHelper - Utilities for QR batch and bundle code generation/validation
 */
import { QR_BUNDLE } from '../constants/AppConstants'
import { badRequest, badRequestWithParams } from './ErrorHelper'
import { formatSequenceCode } from './SequenceHelper'

/**
 * Build a batch code using the given date and sequence number.
 * Format: BATCH-YYMMNNNN
 *
 * @param now - Date used to derive YYMM prefix
 * @param sequence - Sequential number for the month
 * @returns Batch code string
 */
export function buildBatchCode(now: Date, sequence: number): string {
    const year = now.getFullYear()
    const yy = String(year).slice(-2)
    const mm = String(now.getMonth() + 1).padStart(2, '0')
    const prefix = `${QR_BUNDLE.BATCH_CODE_PREFIX}-${yy}${mm}`
    return formatSequenceCode(prefix, sequence, QR_BUNDLE.BATCH_SEQUENCE_PAD_LENGTH, '')
}

/**
 * Build a per-item sequence name that fits tb_sequence.name VARCHAR(50).
 *
 * Format: {base}:{itemId}
 * Example: bundle_code:01947b99-4444-7890-a1b2-c3d4e5f67890
 */
export function buildBundleSequenceName(itemId: string): string {
    return `${QR_BUNDLE.BUNDLE_SEQUENCE_NAME}:${itemId}`
}

/**
 * Build a bundle code from the item code and reserved sequence value.
 * Format: {itemCode}-NNNN
 *
 * @param itemCode - Parent item code
 * @param sequence - Reserved bundle sequence number (1-based)
 * @returns Bundle code string
 */
export function buildBundleCode(itemCode: string, sequence: number): string {
    return formatSequenceCode(itemCode, sequence, QR_BUNDLE.BUNDLE_SEQUENCE_PAD_LENGTH)
}

/**
 * Validate reserved bundle sequence range against per-item maximum.
 *
 * @param itemCode - Item code used in final bundle code
 * @param reservedSequences - Reserved bundle sequence values
 * @throws badRequest('BundleIdLimitReached') if reserved range exceeds max
 */
export function ensureBundleSequenceCapacity(
    itemCode: string,
    reservedSequences: number[]
): void {
    if (reservedSequences.length === 0) {
        return
    }

    const lastReserved = reservedSequences[reservedSequences.length - 1]
    if (lastReserved <= QR_BUNDLE.BUNDLE_CODE_MAX_SEQUENCE) {
        return
    }

    const firstReserved = reservedSequences[0]
    const previousLastAllocated = firstReserved - 1
    const remaining = Math.max(0, QR_BUNDLE.BUNDLE_CODE_MAX_SEQUENCE - previousLastAllocated)

    throw badRequestWithParams('BundleIdLimitReached', {
        itemCode,
        remaining: String(remaining),
        requested: String(reservedSequences.length),
        max: String(QR_BUNDLE.BUNDLE_CODE_MAX_SEQUENCE),
    })
}

/**
 * Validate bundle indices are unique.
 *
 * @param bundles - Bundle configs with index values
 * @throws badRequest('BundleIndexDuplicate') if any index is duplicated
 */
export function validateUniqueBundleIndex(
    bundles: Array<{ index: number }>
): void {
    const seen = new Set<number>()
    for (const bundle of bundles) {
        if (seen.has(bundle.index)) {
            throw badRequest('BundleIndexDuplicate')
        }
        seen.add(bundle.index)
    }
}
