/**
 * Unit Tests - ProductMasterHelper
 * Tests for generatePanelCode and generatePanelDisplaySpec (pure functions, no DB)
 */
import { describe, it, expect } from 'vitest'
import {
    generatePanelCode,
    generatePanelDisplaySpec,
    normalizePanelWiredCode,
} from '../../../../src/usecases/productMaster/ProductMasterHelper'

describe('ProductMasterHelper', () => {
    const imageUploadId = 'upload-1'

    // ============================================
    // generatePanelCode
    // ============================================
    describe('generatePanelCode', () => {
        it('should generate correct format: {panelPrefix}{thickness:3}{diameter:2}{hollow:2}{width:3}XXXX{wireTail}', () => {
            const dto = {
                category: 'PANEL' as const,
                name: 'Test Panel',
                panelType: 'XS' as const,
                thicknessMm: 100,
                diameterMm: 64,
                hollowCount: 7,
                widthMm: 600,
                wireType: 'WIRED' as const,
                wiredCode: '30' as const,
                dryWeightPerM2: 12.5,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3300,
                unitOfMeasure: 'PC',
                ImageUploadId: imageUploadId,
                status: 'DRAFT' as const,
            }

            const code = generatePanelCode(dto)
            expect(code).toBe('PX1006407600XXXXW30')
        })

        it('should pad thickness to 3 digits', () => {
            const dto = {
                category: 'PANEL' as const,
                name: 'Test',
                panelType: 'XS' as const,
                thicknessMm: 50, // 2 digits → should be 050
                diameterMm: 64,
                hollowCount: 7,
                widthMm: 600,
                wireType: 'NON_WIRE' as const,
                wiredCode: '00' as const,
                dryWeightPerM2: 10,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3000,
                unitOfMeasure: 'PC',
                ImageUploadId: imageUploadId,
                status: 'DRAFT' as const,
            }

            const code = generatePanelCode(dto)
            expect(code).toMatch(/^PX050/)
        })

        it('should pad diameter to 2 digits', () => {
            const dto = {
                category: 'PANEL' as const,
                name: 'Test',
                panelType: 'X1' as const,
                thicknessMm: 100,
                diameterMm: 8, // 1 digit → should be 08
                hollowCount: 5,
                widthMm: 400,
                wireType: 'NON_WIRE' as const,
                wiredCode: '00' as const,
                dryWeightPerM2: 10,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3000,
                unitOfMeasure: 'PC',
                ImageUploadId: imageUploadId,
                status: 'DRAFT' as const,
            }

            const code = generatePanelCode(dto)
            // X1 -> XX + 100 (thickness) + 08 (diameter) + 05 (hollow) + 400 (width)
            expect(code).toMatch(/^XX1000805400/)
        })

        it('should pad hollowCount to 2 digits', () => {
            const dto = {
                category: 'PANEL' as const,
                name: 'Test',
                panelType: 'XS' as const,
                thicknessMm: 100,
                diameterMm: 64,
                hollowCount: 5, // 1 digit → should be 05
                widthMm: 600,
                wireType: 'WIRED' as const,
                wiredCode: '45' as const,
                dryWeightPerM2: 10,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3000,
                unitOfMeasure: 'PC',
                ImageUploadId: imageUploadId,
                status: 'DRAFT' as const,
            }

            const code = generatePanelCode(dto)
            expect(code).toMatch(/6405600/)
        })

        it('should allow hollowCount 0 and pad to 00', () => {
            const dto = {
                category: 'PANEL' as const,
                name: 'Test',
                panelType: 'XS' as const,
                thicknessMm: 100,
                diameterMm: 64,
                hollowCount: 0,
                widthMm: 600,
                wireType: 'WIRED' as const,
                wiredCode: '45' as const,
                dryWeightPerM2: 10,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3000,
                unitOfMeasure: 'PC',
                ImageUploadId: imageUploadId,
                status: 'DRAFT' as const,
            }

            const code = generatePanelCode(dto)
            expect(code).toMatch(/6400600/)
        })

        it('should pad width to 3 digits', () => {
            const dto = {
                category: 'PANEL' as const,
                name: 'Test',
                panelType: 'XS' as const,
                thicknessMm: 100,
                diameterMm: 64,
                hollowCount: 7,
                widthMm: 60, // 2 digits → should be 060
                wireType: 'NON_WIRE' as const,
                wiredCode: '00' as const,
                dryWeightPerM2: 10,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3000,
                unitOfMeasure: 'PC',
                ImageUploadId: imageUploadId,
                status: 'DRAFT' as const,
            }

            const code = generatePanelCode(dto)
            expect(code).toMatch(/07060XXXX/)
        })

        it('should use W for wireType=WIRED', () => {
            const dto = {
                category: 'PANEL' as const,
                name: 'Test',
                panelType: 'XS' as const,
                thicknessMm: 100,
                diameterMm: 64,
                hollowCount: 7,
                widthMm: 600,
                wireType: 'WIRED' as const,
                wiredCode: '30' as const,
                dryWeightPerM2: 10,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3000,
                unitOfMeasure: 'PC',
                ImageUploadId: imageUploadId,
                status: 'DRAFT' as const,
            }

            const code = generatePanelCode(dto)
            expect(code).toContain('XXXXW30')
        })

        it('should use N00 for wireType=NON_WIRE', () => {
            const dto = {
                category: 'PANEL' as const,
                name: 'Test',
                panelType: 'XS' as const,
                thicknessMm: 100,
                diameterMm: 64,
                hollowCount: 7,
                widthMm: 600,
                wireType: 'NON_WIRE' as const,
                wiredCode: '00' as const,
                dryWeightPerM2: 10,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3000,
                unitOfMeasure: 'PC',
                ImageUploadId: imageUploadId,
                status: 'DRAFT' as const,
            }

            const code = generatePanelCode(dto)
            expect(code).toContain('XXXXN00')
        })

        it('should use NV for wireType=NON_WIRE_V', () => {
            const dto = {
                category: 'PANEL' as const,
                name: 'Test',
                panelType: 'XS' as const,
                thicknessMm: 100,
                diameterMm: 64,
                hollowCount: 7,
                widthMm: 600,
                wireType: 'NON_WIRE_V' as const,
                wiredCode: '00' as const,
                dryWeightPerM2: 10,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3000,
                unitOfMeasure: 'PC',
                ImageUploadId: imageUploadId,
                status: 'DRAFT' as const,
            }

            const code = generatePanelCode(dto)
            expect(code).toContain('XXXXNV')
        })

        it.each([
            ['WIRED', '54', 'XXXXW54'],
            ['V_SHAPE', '30', 'XXXXV30'],
            ['V_SHAPE', '54', 'XXXXV54'],
            ['TWELVE', '30', 'XXXXT30'],
            ['TWELVE', '54', 'XXXXT54'],
            ['REAR', '30', 'XXXXF30'],
            ['REAR', '54', 'XXXXF54'],
            ['NON_WIRE_V_GROOVE', '00', 'XXXXN0V'],
        ] as const)('should generate %s/%s product code tail', (wireType, wiredCode, expectedTail) => {
            const dto = {
                category: 'PANEL' as const,
                name: 'Test',
                panelType: 'XS' as const,
                thicknessMm: 100,
                diameterMm: 64,
                hollowCount: 7,
                widthMm: 600,
                wireType,
                wiredCode,
                dryWeightPerM2: 10,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3000,
                unitOfMeasure: 'PC',
                ImageUploadId: imageUploadId,
                status: 'DRAFT' as const,
            }

            expect(generatePanelCode(dto)).toContain(expectedTail)
        })

        it('should handle different panel types', () => {
            const baseDto = {
                category: 'PANEL' as const,
                name: 'Test',
                thicknessMm: 100,
                diameterMm: 64,
                hollowCount: 7,
                widthMm: 600,
                wireType: 'NON_WIRE' as const,
                wiredCode: '00' as const,
                dryWeightPerM2: 10,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3000,
                unitOfMeasure: 'PC',
                ImageUploadId: imageUploadId,
                status: 'DRAFT' as const,
            }

            expect(generatePanelCode({ ...baseDto, panelType: 'XS' as const })).toMatch(/^PX/)
            expect(generatePanelCode({ ...baseDto, panelType: 'X1' as const })).toMatch(/^XX/)
            expect(generatePanelCode({ ...baseDto, panelType: 'X2' as const })).toMatch(/^YX/)
            expect(generatePanelCode({ ...baseDto, panelType: 'X3' as const })).toMatch(/^ZX/)
            expect(generatePanelCode({ ...baseDto, panelType: 'UL' as const })).toMatch(/^UX/)
            expect(generatePanelCode({ ...baseDto, panelType: 'XS_WATERPROOF' as const })).toMatch(/^PW/)
            expect(generatePanelCode({ ...baseDto, panelType: 'XS_L_SHAPE' as const })).toMatch(/^PL/)
            expect(generatePanelCode({ ...baseDto, panelType: 'XS_T_SHAPE' as const })).toMatch(/^PT/)
            expect(generatePanelCode({ ...baseDto, panelType: 'X2_WATERPROOF' as const })).toMatch(/^YW/)
            expect(generatePanelCode({ ...baseDto, panelType: 'X3_L_SHAPE' as const })).toMatch(/^ZL/)
            expect(generatePanelCode({ ...baseDto, panelType: 'X3_T_SHAPE' as const })).toMatch(/^ZT/)
            expect(generatePanelCode({ ...baseDto, panelType: 'UL_L_SHAPE' as const })).toMatch(/^UL/)
            expect(generatePanelCode({ ...baseDto, panelType: 'UL_T_SHAPE' as const })).toMatch(/^UT/)
        })
    })

    // ============================================
    // generatePanelDisplaySpec
    // ============================================
    describe('generatePanelDisplaySpec', () => {
        it('should generate correct format for wired panel', () => {
            const dto = {
                category: 'PANEL' as const,
                name: 'Test',
                panelType: 'XS' as const,
                thicknessMm: 100,
                diameterMm: 64,
                hollowCount: 7,
                widthMm: 600,
                wireType: 'WIRED' as const,
                wiredCode: '30' as const,
                dryWeightPerM2: 12.5,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3300,
                unitOfMeasure: 'PC',
                ImageUploadId: imageUploadId,
                status: 'DRAFT' as const,
            }

            const spec = generatePanelDisplaySpec(dto)
            expect(spec).toBe('100 x 64 x 7 x 600 mm (W30)')
        })

        it('should generate correct format for non-wired panel', () => {
            const dto = {
                category: 'PANEL' as const,
                name: 'Test',
                panelType: 'XS' as const,
                thicknessMm: 80,
                diameterMm: 50,
                hollowCount: 5,
                widthMm: 400,
                wireType: 'NON_WIRE' as const,
                wiredCode: '00' as const,
                dryWeightPerM2: 10,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3000,
                unitOfMeasure: 'PC',
                ImageUploadId: imageUploadId,
                status: 'DRAFT' as const,
            }

            const spec = generatePanelDisplaySpec(dto)
            expect(spec).toBe('80 x 50 x 5 x 400 mm (N00)')
        })

        it('should generate NV for non-wire V-edge', () => {
            const dto = {
                category: 'PANEL' as const,
                name: 'Test',
                panelType: 'XS' as const,
                thicknessMm: 80,
                diameterMm: 50,
                hollowCount: 5,
                widthMm: 400,
                wireType: 'NON_WIRE_V' as const,
                wiredCode: '00' as const,
                dryWeightPerM2: 10,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3000,
                unitOfMeasure: 'PC',
                ImageUploadId: imageUploadId,
                status: 'DRAFT' as const,
            }

            const spec = generatePanelDisplaySpec(dto)
            expect(spec).toBe('80 x 50 x 5 x 400 mm (NV)')
        })

        it('should handle wiredCode 45', () => {
            const dto = {
                category: 'PANEL' as const,
                name: 'Test',
                panelType: 'X1' as const,
                thicknessMm: 120,
                diameterMm: 70,
                hollowCount: 9,
                widthMm: 500,
                wireType: 'WIRED' as const,
                wiredCode: '45' as const,
                dryWeightPerM2: 15,
                lengthStepMm: 100,
                minLengthMm: 600,
                maxLengthMm: 4000,
                unitOfMeasure: 'PC',
                ImageUploadId: imageUploadId,
                status: 'DRAFT' as const,
            }

            const spec = generatePanelDisplaySpec(dto)
            expect(spec).toBe('120 x 70 x 9 x 500 mm (W45)')
        })

        it('should handle wiredCode 60', () => {
            const dto = {
                category: 'PANEL' as const,
                name: 'Test',
                panelType: 'XS' as const,
                thicknessMm: 120,
                diameterMm: 70,
                hollowCount: 9,
                widthMm: 500,
                wireType: 'WIRED' as const,
                wiredCode: '60' as const,
                dryWeightPerM2: 15,
                lengthStepMm: 100,
                minLengthMm: 600,
                maxLengthMm: 4000,
                unitOfMeasure: 'PC',
                ImageUploadId: imageUploadId,
                status: 'DRAFT' as const,
            }

            const spec = generatePanelDisplaySpec(dto)
            expect(spec).toBe('120 x 70 x 9 x 500 mm (W60)')
        })

        it.each([
            ['WIRED', '54', '(W54)'],
            ['V_SHAPE', '30', '(V30)'],
            ['V_SHAPE', '54', '(V54)'],
            ['TWELVE', '30', '(T30)'],
            ['TWELVE', '54', '(T54)'],
            ['REAR', '30', '(F30)'],
            ['REAR', '54', '(F54)'],
            ['NON_WIRE_V_GROOVE', '00', '(N0V)'],
        ] as const)('should generate %s/%s display suffix', (wireType, wiredCode, expectedSuffix) => {
            const dto = {
                category: 'PANEL' as const,
                name: 'Test',
                panelType: 'XS' as const,
                thicknessMm: 120,
                diameterMm: 70,
                hollowCount: 9,
                widthMm: 500,
                wireType,
                wiredCode,
                dryWeightPerM2: 15,
                lengthStepMm: 100,
                minLengthMm: 600,
                maxLengthMm: 4000,
                unitOfMeasure: 'PC',
                ImageUploadId: imageUploadId,
                status: 'DRAFT' as const,
            }

            expect(generatePanelDisplaySpec(dto)).toContain(expectedSuffix)
        })
    })

    // ============================================
    // normalizePanelWiredCode
    // ============================================
    describe('normalizePanelWiredCode', () => {
        it('should default to 00 for NON_WIRE when wiredCode is undefined', () => {
            const result = normalizePanelWiredCode('NON_WIRE', undefined)
            expect(result).toBe('00')
        })

        it('should default to 00 for NON_WIRE_V when wiredCode is null', () => {
            const result = normalizePanelWiredCode('NON_WIRE_V', null)
            expect(result).toBe('00')
        })

        it('should keep wiredCode for WIRED', () => {
            const result = normalizePanelWiredCode('WIRED', '30')
            expect(result).toBe('30')
        })

        it.each([
            ['V_SHAPE', '54'],
            ['TWELVE', '45'],
            ['REAR', '60'],
        ] as const)('should keep wiredCode for pattern wireType=%s', (wireType, wiredCode) => {
            const result = normalizePanelWiredCode(wireType, wiredCode)
            expect(result).toBe(wiredCode)
        })

        it('should default to 00 for NON_WIRE_V_GROOVE when wiredCode is null', () => {
            const result = normalizePanelWiredCode('NON_WIRE_V_GROOVE', null)
            expect(result).toBe('00')
        })

        it('should keep undefined when wireType is undefined', () => {
            const result = normalizePanelWiredCode(undefined, undefined)
            expect(result).toBeUndefined()
        })
    })
})
