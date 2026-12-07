/**
 * Unit Tests - CuttingAllocationHelper
 * Tests panel cutting feasibility without DB or I/O.
 */
import { describe, expect, it } from 'vitest'
import { validateCuttingAllocation } from '../../../../src/usecases/adjustment/helpers/CuttingAllocationHelper'

function expectApiError(fn: () => void, expected: { num: number; message: string }) {
    let error: unknown

    try {
        fn()
    } catch (err) {
        error = err
    }

    expect(error).toBeDefined()
    expect(error).toMatchObject(expected)
}

describe('CuttingAllocationHelper', () => {
    describe('validateCuttingAllocation', () => {
        it('should allow same-length repacking when output uses all source length', () => {
            const result = validateCuttingAllocation({
                sourceLengthMm: 2700,
                sourcePieces: 10,
                results: [
                    { lengthMm: 2700, totalPieces: 10 },
                ],
            })

            expect(result).toEqual({
                sourceTotalLengthMm: 27000,
                resultUsedLengthMm: 27000,
                offcutLengthMm: 0,
            })
        })

        it('should allow recutting when each output piece fits into a real source panel', () => {
            const result = validateCuttingAllocation({
                sourceLengthMm: 2000,
                sourcePieces: 2,
                results: [
                    { lengthMm: 2000, totalPieces: 1 },
                    { lengthMm: 1000, totalPieces: 1 },
                ],
            })

            expect(result).toEqual({
                sourceTotalLengthMm: 4000,
                resultUsedLengthMm: 3000,
                offcutLengthMm: 1000,
            })
        })

        it('should allow crushing-only allocation with zero result rows', () => {
            const result = validateCuttingAllocation({
                sourceLengthMm: 2700,
                sourcePieces: 3,
                results: [],
            })

            expect(result).toEqual({
                sourceTotalLengthMm: 8100,
                resultUsedLengthMm: 0,
                offcutLengthMm: 8100,
            })
        })

        it('should reject an output piece longer than the source panel length', () => {
            expectApiError(
                () => validateCuttingAllocation({
                    sourceLengthMm: 2000,
                    sourcePieces: 2,
                    results: [
                        { lengthMm: 3000, totalPieces: 1 },
                    ],
                }),
                {
                    num: 400,
                    message: 'Result length cannot be greater than source length',
                }
            )
        })

        it('should reject when total output length exceeds total source length', () => {
            expectApiError(
                () => validateCuttingAllocation({
                    sourceLengthMm: 2000,
                    sourcePieces: 2,
                    results: [
                        { lengthMm: 2000, totalPieces: 3 },
                    ],
                }),
                {
                    num: 400,
                    message: 'Result lengths cannot be allocated from the selected source panels',
                }
            )
        })

        it('should reject when aggregate length fits but pieces cannot be allocated per panel', () => {
            expect(() =>
                validateCuttingAllocation({
                    sourceLengthMm: 100,
                    sourcePieces: 2,
                    results: [
                        { lengthMm: 60, totalPieces: 2 },
                        { lengthMm: 40, totalPieces: 2 },
                    ],
                })
            ).not.toThrow()

            expectApiError(
                () => validateCuttingAllocation({
                    sourceLengthMm: 100,
                    sourcePieces: 2,
                    results: [
                        { lengthMm: 80, totalPieces: 2 },
                        { lengthMm: 40, totalPieces: 1 },
                    ],
                }),
                {
                    num: 400,
                    message: 'Result lengths cannot be allocated from the selected source panels',
                }
            )
        })
    })
})
