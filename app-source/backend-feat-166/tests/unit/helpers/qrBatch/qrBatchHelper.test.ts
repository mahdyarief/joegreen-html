/**
 * Unit Tests - QrBatchHelper
 */
import { describe, it, expect } from 'vitest'
import { buildBatchCode, buildBundleCode, buildBundleSequenceName, ensureBundleSequenceCapacity, validateUniqueBundleIndex } from '../../../../src/helpers/QrBatchHelper'
import { getQrBundleMaxPcsByThickness } from '../../../../src/constants/AppConstants'

describe('QrBatchHelper', () => {
    describe('getQrBundleMaxPcsByThickness', () => {
        it.each([
            [75, 8],
            [90, 6],
            [100, 6],
            [125, 5],
            [150, 4],
            [200, 3],
        ])('should return %i mm limit of %i pieces', (thicknessMm, maxPcs) => {
            expect(getQrBundleMaxPcsByThickness(thicknessMm)).toBe(maxPcs)
        })

        it('should return null for unlisted or missing thickness', () => {
            expect(getQrBundleMaxPcsByThickness(80)).toBeNull()
            expect(getQrBundleMaxPcsByThickness(null)).toBeNull()
            expect(getQrBundleMaxPcsByThickness(undefined)).toBeNull()
        })
    })

    describe('buildBatchCode', () => {
        it('should format batch code with YYMM and padded sequence', () => {
            const date = new Date('2026-01-15T00:00:00Z')
            const code = buildBatchCode(date, 12)
            expect(code).toBe('BATCH-26010012')
        })
    })

    describe('buildBundleCode', () => {
        it('should format bundle code with itemCode and padded sequence', () => {
            const code = buildBundleCode('PS10064076003000W30', 7)
            expect(code).toBe('PS10064076003000W30-0007')
        })
    })

    describe('buildBundleSequenceName', () => {
        it('should build a per-item sequence name using the item id', () => {
            const name = buildBundleSequenceName('01947b99-4444-7890-a1b2-c3d4e5f67890')
            expect(name).toBe('bundle_code:01947b99-4444-7890-a1b2-c3d4e5f67890')
        })
    })

    describe('ensureBundleSequenceCapacity', () => {
        it('should pass when reserved sequences fit within per-item limit', () => {
            expect(() =>
                ensureBundleSequenceCapacity('PS10064076003000W30', [9998, 9999])
            ).not.toThrow()
        })

        it('should throw with remaining capacity details when reserved sequences exceed limit', () => {
            expect(() =>
                ensureBundleSequenceCapacity('PS10064076003000W30', [9998, 9999, 10000])
            ).toThrow(
                'Bundle ID limit has been reached for item PS10064076003000W30. Unable to generate new bundle IDs. Remaining slots: 2, requested: 3, maximum: 9999.'
            )
        })
    })

    describe('validateUniqueBundleIndex', () => {
        it('should pass when indices are unique', () => {
            expect(() =>
                validateUniqueBundleIndex([
                    { index: 1 },
                    { index: 2 },
                    { index: 3 },
                ])
            ).not.toThrow()
        })

        it('should throw when indices are duplicated', () => {
            expect(() =>
                validateUniqueBundleIndex([
                    { index: 1 },
                    { index: 1 },
                ])
            ).toThrow()
        })
    })
})
