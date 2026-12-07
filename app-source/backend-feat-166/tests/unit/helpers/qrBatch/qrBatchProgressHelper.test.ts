import { describe, expect, it } from 'vitest'
import {
    QR_BATCH_PROGRESS_STATUS,
    QR_BATCH_PROGRESS_STATUS_LABEL,
} from '../../../../src/constants/AppConstants'
import { buildQrBatchProgress } from '../../../../src/helpers/QrBatchProgressHelper'

describe('QR batch progress foundation', () => {
    it.each([
        { actualBundles: 0, validBundles: 0, scannedBundles: 0, status: 'NOT_STARTED', statusLabel: 'Not Started' },
        { actualBundles: 5, validBundles: 5, scannedBundles: 0, status: 'NOT_STARTED', statusLabel: 'Not Started' },
        { actualBundles: 5, validBundles: 4, scannedBundles: 0, status: 'NOT_STARTED', statusLabel: 'Not Started' },
        { actualBundles: 5, validBundles: 4, scannedBundles: 3, status: 'PARTIAL', statusLabel: 'Partial' },
        { actualBundles: 5, validBundles: 5, scannedBundles: 5, status: 'FULL', statusLabel: 'Full' },
        { actualBundles: 5, validBundles: 4, scannedBundles: 4, status: 'FULL', statusLabel: 'Full' },
        { actualBundles: 5, validBundles: 1, scannedBundles: 1, status: 'FULL', statusLabel: 'Full' },
        { actualBundles: 5, validBundles: 0, scannedBundles: 0, status: 'NOT_APPLICABLE', statusLabel: 'N/A' },
    ])('maps $scannedBundles/$validBundles from $actualBundles actual bundles to $status', ({
        actualBundles, validBundles, scannedBundles, status, statusLabel,
    }) => {
        expect(buildQrBatchProgress({ actualBundles, validBundles, scannedBundles })).toEqual({
            bundles: scannedBundles, status, statusLabel,
        })
    })

    it('derives each direction independently without changing the supplied counts', () => {
        const counts = Object.freeze({ actualBundles: 5, validBundles: 4, scannedBundles: 3 })
        expect(buildQrBatchProgress(counts)).toEqual({ bundles: 3, status: 'PARTIAL', statusLabel: 'Partial' })
        expect(buildQrBatchProgress({ ...counts, scannedBundles: 1 })).toEqual({
            bundles: 1, status: 'PARTIAL', statusLabel: 'Partial',
        })
        expect(counts).toEqual({ actualBundles: 5, validBundles: 4, scannedBundles: 3 })
    })

    it.each([
        { actualBundles: -1 }, { actualBundles: 1.5 }, { actualBundles: NaN },
        { actualBundles: Infinity }, { actualBundles: Number.MAX_SAFE_INTEGER + 1 },
        { validBundles: -1 }, { validBundles: 1.5 }, { validBundles: NaN },
        { validBundles: Infinity }, { validBundles: Number.MAX_SAFE_INTEGER + 1 },
        { scannedBundles: -1 }, { scannedBundles: 1.5 }, { scannedBundles: NaN },
        { scannedBundles: Infinity }, { scannedBundles: Number.MAX_SAFE_INTEGER + 1 },
        { validBundles: 6 }, { scannedBundles: 5 },
        { actualBundles: 0, validBundles: 1, scannedBundles: 0 },
        { actualBundles: 5, validBundles: 0, scannedBundles: 1 },
    ])('rejects inconsistent or unsafe aggregate counts %j', (overrides) => {
        expect(() => buildQrBatchProgress({
            actualBundles: 5, validBundles: 4, scannedBundles: 3, ...overrides,
        })).toThrow(RangeError)
    })

    it('keeps every computed status and label separate from physical bundle statuses', () => {
        expect(Object.values(QR_BATCH_PROGRESS_STATUS)).toEqual([
            'NOT_STARTED', 'PARTIAL', 'FULL', 'NOT_APPLICABLE',
        ])
        expect(Object.keys(QR_BATCH_PROGRESS_STATUS_LABEL)).toEqual(Object.values(QR_BATCH_PROGRESS_STATUS))
    })
})
