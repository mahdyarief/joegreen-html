/**
 * Unit Tests - ItemHelper
 * Tests for generateItemCode and calculateTotalAreaM2 (pure functions, no DB)
 */
import { describe, it, expect } from 'vitest'
import { generateItemCode, calculateTotalAreaM2 } from '../../../../src/helpers/ItemHelper'

const basePanelProduct = {
    id: 'prod-1',
    category: 'PANEL',
    code: 'PMCODE',
    name: 'Panel',
    panelType: 'XS',
    thicknessMm: 100,
    diameterMm: 64,
    hollowCount: 7,
    widthMm: 600,
    wireType: 'WIRED',
    wiredCode: '30',
} as any

const baseAccessoryProduct = {
    id: 'acc-1',
    category: 'ACCESSORY',
    code: '20000001',
    name: 'Accessory',
} as any

describe('ItemHelper', () => {
    describe('generateItemCode', () => {
        it('should generate PS prefix for XS with standard length', () => {
            const code = generateItemCode(basePanelProduct, 3000)
            expect(code.startsWith('PS')).toBe(true)
        })

        it('should generate PC prefix for XS with custom length', () => {
            const code = generateItemCode(basePanelProduct, 3100)
            expect(code.startsWith('PC')).toBe(true)
        })

        it.each([
            ['XS_WATERPROOF', 3000, 'PW'],
            ['XS_L_SHAPE', 3100, 'PL'],
            ['XS_T_SHAPE', 3100, 'PT'],
            ['X2_WATERPROOF', 3000, 'YW'],
            ['X3_L_SHAPE', 3100, 'ZL'],
            ['X3_T_SHAPE', 3100, 'ZT'],
            ['UL_L_SHAPE', 3000, 'UL'],
            ['UL_T_SHAPE', 3100, 'UT'],
        ] as const)('should generate %s item code with %s prefix', (panelType, lengthMm, expectedPrefix) => {
            const code = generateItemCode({ ...basePanelProduct, panelType }, lengthMm)
            expect(code.startsWith(expectedPrefix)).toBe(true)
        })

        it('should use XS prefix for X1 with standard length', () => {
            const code = generateItemCode({ ...basePanelProduct, panelType: 'X1' }, 3000)
            expect(code.startsWith('XS')).toBe(true)
        })

        it('should use ZC prefix for X3 with custom length', () => {
            const code = generateItemCode({ ...basePanelProduct, panelType: 'X3' }, 3100)
            expect(code.startsWith('ZC')).toBe(true)
        })

        it('should pad segments correctly', () => {
            const code = generateItemCode(
                {
                    ...basePanelProduct,
                    thicknessMm: 5,
                    diameterMm: 8,
                    hollowCount: 2,
                    widthMm: 60,
                    wireType: 'NON_WIRE',
                    wiredCode: '00',
                },
                150
            )
            // Prefix (PS/PC) + 005 08 02 060 0150 N00
            expect(code).toMatch(/00508020600150N00$/)
        })

        it('should allow hollowCount 0 and pad to 00', () => {
            const code = generateItemCode(
                {
                    ...basePanelProduct,
                    hollowCount: 0,
                    wireType: 'NON_WIRE',
                    wiredCode: '00',
                },
                3000
            )
            expect(code).toMatch(/00\d{3}3000N00$/)
        })

        it('should use W for wireType=WIRED', () => {
            const code = generateItemCode(
                { ...basePanelProduct, wireType: 'WIRED', wiredCode: '30' },
                3000
            )
            expect(code.endsWith('W30')).toBe(true)
        })

        it('should use NV for wireType=NON_WIRE_V', () => {
            const code = generateItemCode(
                { ...basePanelProduct, wireType: 'NON_WIRE_V', wiredCode: '00' },
                3000
            )
            expect(code.endsWith('NV')).toBe(true)
        })

        it.each([
            ['WIRED', '54', 'W54'],
            ['V_SHAPE', '30', 'V30'],
            ['V_SHAPE', '54', 'V54'],
            ['TWELVE', '30', 'T30'],
            ['TWELVE', '54', 'T54'],
            ['REAR', '30', 'F30'],
            ['REAR', '54', 'F54'],
            ['NON_WIRE_V_GROOVE', '00', 'N0V'],
        ] as const)('should use %s/%s tail in item code', (wireType, wiredCode, expectedTail) => {
            const code = generateItemCode(
                { ...basePanelProduct, wireType, wiredCode },
                3000
            )
            expect(code.endsWith(expectedTail)).toBe(true)
        })

        it('should throw when length is null for panel', () => {
            expect(() => generateItemCode(basePanelProduct, null)).toThrow()
        })

        it('should throw when required panel fields are missing', () => {
            const brokenProduct = { ...basePanelProduct, widthMm: null }
            expect(() => generateItemCode(brokenProduct, 3000)).toThrow()
        })

        it('should return product master code for accessory', () => {
            const code = generateItemCode(baseAccessoryProduct, null)
            expect(code).toBe('20000001')
        })
    })

    describe('calculateTotalAreaM2', () => {
        it('should calculate area for panel items', () => {
            const area = calculateTotalAreaM2({
                category: 'PANEL',
                widthMm: 600,
                lengthMm: 3000,
                stockPcs: 2,
            })
            // 0.6 * 3.0 * 2 = 3.6
            expect(area).toBeCloseTo(3.6, 6)
        })

        it('should handle floating point precision correctly (e.g. 7.2 instead of 7.1999...)', () => {
            const area = calculateTotalAreaM2({
                category: 'PANEL',
                widthMm: 600,
                lengthMm: 2000,
                stockPcs: 6,
            })
            expect(area).toBe(7.2)
        })

        it('should return null for non-panel', () => {
            const area = calculateTotalAreaM2({
                category: 'ACCESSORY',
                widthMm: 600,
                lengthMm: 3000,
                stockPcs: 2,
            })
            expect(area).toBeNull()
        })

        it('should return null when data is incomplete', () => {
            const area = calculateTotalAreaM2({
                category: 'PANEL',
                widthMm: 600,
                lengthMm: null,
                stockPcs: 2,
            })
            expect(area).toBeNull()
        })
    })
})
