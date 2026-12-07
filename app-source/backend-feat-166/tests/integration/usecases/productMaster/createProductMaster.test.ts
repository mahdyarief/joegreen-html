/**
 * CreateProductMaster Integration Tests
 * Tests for creating PANEL and ACCESSORY product masters
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { createProductMasterUseCase } from '../../../../src/usecases/productMaster'
import { ITEM } from '../../../../src/constants/AppConstants'
import { cleanTablesAndReseed } from '../../../setup'
import { createTestPendingUploadWithFile } from '../../../fixtures'

describe('CreateProductMaster', () => {
    const createPendingImageUpload = async () => {
        const { v7: uuidv7 } = await import('uuid')
        const suffix = uuidv7()
        const upload = await createTestPendingUploadWithFile('test-account-id', {
            objectKey: `temp/products/image/panel-${suffix}.jpg`,
            contentType: 'image/jpeg',
            isPublic: true,
        })
        return upload.id
    }

    const createPendingAccessoryImageUpload = async () => {
        const { v7: uuidv7 } = await import('uuid')
        const suffix = uuidv7()
        const upload = await createTestPendingUploadWithFile('test-account-id', {
            objectKey: `temp/products/image/accessory-${suffix}.jpg`,
            contentType: 'image/jpeg',
            isPublic: true,
        })
        return upload.id
    }

    /** Builds a valid panel payload that boundary tests can override selectively. */
    const buildValidPanelInput = (ImageUploadId: string) => ({
        category: 'PANEL',
        name: 'Test Panel Product',
        panelType: 'XS',
        thicknessMm: 100,
        diameterMm: 64,
        hollowCount: 7,
        widthMm: 600,
        wireType: 'WIRED',
        wiredCode: '30',
        dryWeightPerM2: 12.5,
        lengthStepMm: 50,
        minLengthMm: 500,
        maxLengthMm: 3300,
        unitOfMeasure: 'PC',
        ImageUploadId,
    })

    beforeEach(async () => {
        await cleanTablesAndReseed('tb_product_master', 'tb_sequence', 'tb_upload')
    })

    // ============================================
    // CREATE PANEL
    // ============================================
    describe('Create PANEL', () => {
        // uses shared createPendingImageUpload helper

        it('should create a PANEL with auto-generated code', async () => {
            const ImageUploadId = await createPendingImageUpload()
            const result = await createProductMasterUseCase.execute(buildValidPanelInput(ImageUploadId))

            expect(result.id).toBeDefined()
            expect(result.code).toBe('PX1006407600XXXXW30')

            const { ProductMaster, Upload } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)
            const upload = await Upload.findByPk(ImageUploadId)
            expect(product.ImageUploadId).toBe(ImageUploadId)
            expect(upload.status).toBe('CONFIRMED')
        })

        it('should create a special PANEL type with its dedicated prefix', async () => {
            const ImageUploadId = await createPendingImageUpload()
            const result = await createProductMasterUseCase.execute({
                ...buildValidPanelInput(ImageUploadId),
                panelType: 'XS_WATERPROOF',
            })

            expect(result.code).toBe('PW1006407600XXXXW30')

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)
            expect(product.panelType).toBe('XS_WATERPROOF')
            expect(product.code).toBe('PW1006407600XXXXW30')
        })

        it('should auto-generate displaySpecification for PANEL', async () => {
            const ImageUploadId = await createPendingImageUpload()
            const result = await createProductMasterUseCase.execute(buildValidPanelInput(ImageUploadId))

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)

            expect(product.displaySpecification).toBe('100 x 64 x 7 x 600 mm (W30)')
        })

        it('should default status to DRAFT', async () => {
            const ImageUploadId = await createPendingImageUpload()
            const result = await createProductMasterUseCase.execute(buildValidPanelInput(ImageUploadId))

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)

            expect(product.status).toBe('DRAFT')
            expect(product.everPublished).toBe(false)
        })

        it('should create with status PUBLISHED and set everPublished=true', async () => {
            const ImageUploadId = await createPendingImageUpload()
            const result = await createProductMasterUseCase.execute({
                ...buildValidPanelInput(ImageUploadId),
                status: 'PUBLISHED',
            })

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)

            expect(product.status).toBe('PUBLISHED')
            expect(product.everPublished).toBe(true)
        })

        it('should store all dimension fields correctly', async () => {
            const ImageUploadId = await createPendingImageUpload()
            const result = await createProductMasterUseCase.execute(buildValidPanelInput(ImageUploadId))

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)

            expect(product.panelType).toBe('XS')
            expect(product.thicknessMm).toBe(100)
            expect(product.diameterMm).toBe(64)
            expect(product.hollowCount).toBe(7)
            expect(product.widthMm).toBe(600)
            expect(product.wireType).toBe('WIRED')
            expect(product.wiredCode).toBe('30')
        })

        it('should store length configuration correctly', async () => {
            const ImageUploadId = await createPendingImageUpload()
            const result = await createProductMasterUseCase.execute(buildValidPanelInput(ImageUploadId))

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)

            expect(product.lengthStepMm).toBe(50)
            expect(product.minLengthMm).toBe(500)
            expect(product.maxLengthMm).toBe(3300)
            expect(Number(product.dryWeightPerM2)).toBe(12.5)
        })

        it('should handle non-wired panel correctly', async () => {
            const ImageUploadId = await createPendingImageUpload()
            const result = await createProductMasterUseCase.execute({
                ...buildValidPanelInput(ImageUploadId),
                wireType: 'NON_WIRE',
                wiredCode: '00',
            })

            expect(result.code).toBe('PX1006407600XXXXN00')

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)

            expect(product.displaySpecification).toBe('100 x 64 x 7 x 600 mm (N00)')
        })

        it('should default wiredCode to 00 when non-wired and wiredCode omitted', async () => {
            const ImageUploadId = await createPendingImageUpload()
            const input = {
                ...buildValidPanelInput(ImageUploadId),
                wireType: 'NON_WIRE',
            }
            // @ts-expect-error - intentionally omit wiredCode
            delete input.wiredCode

            const result = await createProductMasterUseCase.execute(input)

            expect(result.code).toBe('PX1006407600XXXXN00')

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)
            expect(product.wiredCode).toBe('00')
            expect(product.displaySpecification).toBe('100 x 64 x 7 x 600 mm (N00)')
        })

        it.each([
            ['WIRED', '54', 'PX1006407600XXXXW54', '100 x 64 x 7 x 600 mm (W54)'],
            ['V_SHAPE', '30', 'PX1006407600XXXXV30', '100 x 64 x 7 x 600 mm (V30)'],
            ['TWELVE', '54', 'PX1006407600XXXXT54', '100 x 64 x 7 x 600 mm (T54)'],
            ['REAR', '45', 'PX1006407600XXXXF45', '100 x 64 x 7 x 600 mm (F45)'],
            ['NON_WIRE_V_GROOVE', '00', 'PX1006407600XXXXN0V', '100 x 64 x 7 x 600 mm (N0V)'],
        ] as const)('should create panel with wireType=%s and wiredCode=%s', async (wireType, wiredCode, expectedCode, expectedSpec) => {
            const ImageUploadId = await createPendingImageUpload()
            const result = await createProductMasterUseCase.execute({
                ...buildValidPanelInput(ImageUploadId),
                wireType,
                wiredCode,
            })

            expect(result.code).toBe(expectedCode)

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)
            expect(product.wireType).toBe(wireType)
            expect(product.wiredCode).toBe(wiredCode)
            expect(product.displaySpecification).toBe(expectedSpec)
        })

        it('should reject wiredCode mismatch (wired=true, wiredCode=00)', async () => {
            const ImageUploadId = await createPendingImageUpload()
            await expect(
                createProductMasterUseCase.execute({
                    ...buildValidPanelInput(ImageUploadId),
                    wireType: 'WIRED',
                    wiredCode: '00',
                })
            ).rejects.toThrow()
        })

        it('should reject wiredCode mismatch (wireType=NON_WIRE, wiredCode=30)', async () => {
            const ImageUploadId = await createPendingImageUpload()
            await expect(
                createProductMasterUseCase.execute({
                    ...buildValidPanelInput(ImageUploadId),
                    wireType: 'NON_WIRE',
                    wiredCode: '30',
                })
            ).rejects.toThrow()
        })

        it('should reject pattern wireType with wiredCode=00', async () => {
            const ImageUploadId = await createPendingImageUpload()
            await expect(
                createProductMasterUseCase.execute({
                    ...buildValidPanelInput(ImageUploadId),
                    wireType: 'V_SHAPE',
                    wiredCode: '00',
                })
            ).rejects.toThrow()
        })

        it('should reject fixed non-wire V-Groove with thickness wiredCode', async () => {
            const ImageUploadId = await createPendingImageUpload()
            await expect(
                createProductMasterUseCase.execute({
                    ...buildValidPanelInput(ImageUploadId),
                    wireType: 'NON_WIRE_V_GROOVE',
                    wiredCode: '54',
                })
            ).rejects.toThrow()
        })

        it('should reject minLength > maxLength', async () => {
            const ImageUploadId = await createPendingImageUpload()
            await expect(
                createProductMasterUseCase.execute({
                    ...buildValidPanelInput(ImageUploadId),
                    minLengthMm: 5000,
                    maxLengthMm: 3000,
                })
            ).rejects.toThrow()
        })

        it('should store description when provided', async () => {
            const ImageUploadId = await createPendingImageUpload()
            const result = await createProductMasterUseCase.execute({
                ...buildValidPanelInput(ImageUploadId),
                description: 'High-quality panel for construction',
            })

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)

            expect(product.description).toBe('High-quality panel for construction')
        })

        it('should allow null description (optional field)', async () => {
            const ImageUploadId = await createPendingImageUpload()
            const result = await createProductMasterUseCase.execute(buildValidPanelInput(ImageUploadId))

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)

            expect(product.description).toBeNull()
        })

        it('should create PANEL without image', async () => {
            const input = buildValidPanelInput('placeholder-upload-id')
            // @ts-expect-error - intentionally omit optional image
            delete input.ImageUploadId

            const result = await createProductMasterUseCase.execute(input)

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)

            expect(product.ImageUploadId).toBeNull()
            expect(product.code).toBe('PX1006407600XXXXW30')
            expect(product.displaySpecification).toBe('100 x 64 x 7 x 600 mm (W30)')
        })
    })

    // ============================================
    // CREATE ACCESSORY
    // ============================================
    describe('Create ACCESSORY', () => {
        const buildValidAccessoryInput = (ImageUploadId: string) => ({
            category: 'ACCESSORY',
            name: 'Test Accessory Product',
            displaySpecification: '50mm Bracket Steel',
            unitOfMeasure: 'PCS',
            unitWeightKg: 0.25,
            ImageUploadId,
        })

        // uses shared createPendingAccessoryImageUpload helper

        it('should create an ACCESSORY with auto-generated code', async () => {
            const ImageUploadId = await createPendingAccessoryImageUpload()
            const result = await createProductMasterUseCase.execute(buildValidAccessoryInput(ImageUploadId))

            expect(result.id).toBeDefined()
            expect(result.code).toMatch(/^2\d{7}$/)
            expect(result.code).toBe('20000001')

            const { ProductMaster, Upload } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)
            const upload = await Upload.findByPk(ImageUploadId)
            expect(product.ImageUploadId).toBe(ImageUploadId)
            expect(upload.status).toBe('CONFIRMED')
        })

        it('should generate sequential codes for multiple accessories', async () => {
            const result1 = await createProductMasterUseCase.execute(
                buildValidAccessoryInput(await createPendingAccessoryImageUpload())
            )
            const result2 = await createProductMasterUseCase.execute({
                ...buildValidAccessoryInput(await createPendingAccessoryImageUpload()),
                name: 'Another Accessory',
            })
            const result3 = await createProductMasterUseCase.execute({
                ...buildValidAccessoryInput(await createPendingAccessoryImageUpload()),
                name: 'Third Accessory',
            })

            expect(result1.code).toBe('20000001')
            expect(result2.code).toBe('20000002')
            expect(result3.code).toBe('20000003')
        })

        it('should use manually provided displaySpecification', async () => {
            const ImageUploadId = await createPendingAccessoryImageUpload()
            const result = await createProductMasterUseCase.execute(buildValidAccessoryInput(ImageUploadId))

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)

            expect(product.displaySpecification).toBe('50mm Bracket Steel')
        })

        it('should default status to DRAFT', async () => {
            const ImageUploadId = await createPendingAccessoryImageUpload()
            const result = await createProductMasterUseCase.execute(buildValidAccessoryInput(ImageUploadId))

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)

            expect(product.status).toBe('DRAFT')
            expect(product.everPublished).toBe(false)
        })

        it('should create with status PUBLISHED and set everPublished=true', async () => {
            const ImageUploadId = await createPendingAccessoryImageUpload()
            const result = await createProductMasterUseCase.execute({
                ...buildValidAccessoryInput(ImageUploadId),
                status: 'PUBLISHED',
            })

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)

            expect(product.status).toBe('PUBLISHED')
            expect(product.everPublished).toBe(true)
        })

        it('should store unitWeightKg correctly', async () => {
            const ImageUploadId = await createPendingAccessoryImageUpload()
            const result = await createProductMasterUseCase.execute(buildValidAccessoryInput(ImageUploadId))

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)

            expect(Number(product.unitWeightKg)).toBe(0.25)
        })

        it('should store notes correctly', async () => {
            const ImageUploadId = await createPendingAccessoryImageUpload()
            const result = await createProductMasterUseCase.execute({
                ...buildValidAccessoryInput(ImageUploadId),
                notes: 'Special handling required',
            })

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)

            expect(product.notes).toBe('Special handling required')
        })

        it('should store description when provided', async () => {
            const ImageUploadId = await createPendingAccessoryImageUpload()
            const result = await createProductMasterUseCase.execute({
                ...buildValidAccessoryInput(ImageUploadId),
                description: 'Premium steel bracket with corrosion resistance',
            })

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)

            expect(product.description).toBe('Premium steel bracket with corrosion resistance')
        })

        it('should allow null description (optional field)', async () => {
            const ImageUploadId = await createPendingAccessoryImageUpload()
            const result = await createProductMasterUseCase.execute(buildValidAccessoryInput(ImageUploadId))

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)

            expect(product.description).toBeNull()
        })

        it('should create ACCESSORY without image', async () => {
            const input = buildValidAccessoryInput('placeholder-upload-id')
            // @ts-expect-error - intentionally omit optional image
            delete input.ImageUploadId

            const result = await createProductMasterUseCase.execute(input)

            const { ProductMaster } = (global as any).DB_PRIMARY
            const product = await ProductMaster.findByPk(result.id)

            expect(product.ImageUploadId).toBeNull()
            expect(product.code).toBe('20000001')
            expect(product.displaySpecification).toBe('50mm Bracket Steel')
        })
    })

    // ============================================
    // VALIDATION ERRORS
    // ============================================
    describe('Validation Errors', () => {
        it('should reject missing category', async () => {
            await expect(
                createProductMasterUseCase.execute({
                    name: 'Test Product',
                    unitOfMeasure: 'PC',
                })
            ).rejects.toThrow()
        })

        it('should reject invalid category', async () => {
            await expect(
                createProductMasterUseCase.execute({
                    category: 'INVALID',
                    name: 'Test Product',
                    unitOfMeasure: 'PC',
                })
            ).rejects.toThrow()
        })

        // minLengthMm/maxLengthMm/lengthStepMm are not encoded into the item code
        // themselves, but they gate which lengths an Item can be created at. A
        // ceiling above MAX_PANEL_LENGTH_MM would only let an admin configure a
        // range no Item could ever exist in.
        it('should reject a max length above the item code ceiling', async () => {
            const ImageUploadId = await createPendingImageUpload()
            await expect(
                createProductMasterUseCase.execute({
                    ...buildValidPanelInput(ImageUploadId),
                    maxLengthMm: ITEM.MAX_PANEL_LENGTH_MM + 1,
                })
            ).rejects.toThrow()
        })

        it('should accept a max length at the item code ceiling', async () => {
            const ImageUploadId = await createPendingImageUpload()
            const result = await createProductMasterUseCase.execute({
                ...buildValidPanelInput(ImageUploadId),
                maxLengthMm: ITEM.MAX_PANEL_LENGTH_MM,
            })

            expect(result.id).toBeDefined()
        })

        it('should reject missing required fields for PANEL', async () => {
            const ImageUploadId = await createPendingImageUpload()
            await expect(
                createProductMasterUseCase.execute({
                    category: 'PANEL',
                    name: 'Test Panel',
                    ImageUploadId,
                    // Missing dimension fields
                })
            ).rejects.toThrow()
        })

        it('should reject missing required fields for ACCESSORY', async () => {
            const ImageUploadId = await createPendingAccessoryImageUpload()
            await expect(
                createProductMasterUseCase.execute({
                    category: 'ACCESSORY',
                    name: 'Test Accessory',
                    ImageUploadId,
                    // Missing displaySpecification, unitWeightKg
                })
            ).rejects.toThrow()
        })
    })
})
