/** Pure configuration coverage; expected values intentionally stay independent of the lookup tables. */
import { describe, expect, it } from 'vitest'
import {
    getProductionPlanningConcreteDensityKgPerM3,
    getQrBundleMaxPcsByThickness,
    getQrBundleMinPcsByThickness,
} from '../../../../src/constants/AppConstants'

describe('Production planning configuration', () => {
    describe('bundle PCS range', () => {
        it.each([
            [75, 5, 8],
            [90, 4, 6],
            [100, 4, 6],
            [125, 2, 5],
            [150, 2, 4],
            [200, 2, 3],
        ])('returns the %i mm range of %i to %i PCS', (thicknessMm, min, max) => {
            expect(getQrBundleMinPcsByThickness(thicknessMm)).toBe(min)
            expect(getQrBundleMaxPcsByThickness(thicknessMm)).toBe(max)
        })

        it.each([null, undefined, 0, -100, 70, 80, 100.5, Number.NaN, Number.POSITIVE_INFINITY])(
            'returns null rather than guessing a range for %s',
            (thicknessMm) => {
                expect(getQrBundleMinPcsByThickness(thicknessMm)).toBeNull()
                expect(getQrBundleMaxPcsByThickness(thicknessMm)).toBeNull()
            }
        )
    })

    describe('concrete density in kg/m3', () => {
        it.each([
            ['XS', 2370], ['XS_L_SHAPE', 2370], ['XS_T_SHAPE', 2370],
            ['X1', 900], ['X1_L_SHAPE', 900], ['X1_T_SHAPE', 900],
            ['X2', 1300], ['X2_L_SHAPE', 1300], ['X2_T_SHAPE', 1300],
            ['X3', 1600], ['X3_L_SHAPE', 1600], ['X3_T_SHAPE', 1600],
        ] as const)('returns the confirmed density for %s', (panelType, density) => {
            expect(getProductionPlanningConcreteDensityKgPerM3(panelType)).toBe(density)
        })

        it.each([
            'XS_WATERPROOF', 'X1_WATERPROOF', 'X2_WATERPROOF', 'X3_WATERPROOF',
            'UL', 'UL_WATERPROOF', 'UL_L_SHAPE', 'UL_T_SHAPE',
            'UNKNOWN', 'xs', '', ' XS ', '__proto__', 'constructor', 'toString',
            null, undefined,
        ])('returns null for unconfirmed, unknown or missing panel type %s', (panelType) => {
            expect(getProductionPlanningConcreteDensityKgPerM3(panelType)).toBeNull()
        })
    })
})
