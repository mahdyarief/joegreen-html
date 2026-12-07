/**
 * GetProductMaster Integration Tests
 * Tests for fetching a single Product Master by ID
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { createProductMasterUseCase, getProductMasterUseCase } from '../../../../src/usecases/productMaster'
import { cleanTablesAndReseed } from '../../../setup'
import { createTestPanelProduct, createTestPendingUploadWithFile } from '../../../fixtures'

describe('GetProductMaster', () => {
    beforeEach(async () => {
        await cleanTablesAndReseed('tb_product_master', 'tb_sequence', 'tb_upload')
    })

    const createPendingImageUpload = async (objectKey: string) => {
        const { v7: uuidv7 } = await import('uuid')
        const suffix = uuidv7()
        const upload = await createTestPendingUploadWithFile('test-account-id', {
            objectKey: `${objectKey}-${suffix}`,
            contentType: 'image/jpeg',
            isPublic: true,
        })
        return upload.id
    }

    // ============================================
    // GET PANEL
    // ============================================
    describe('Get PANEL', () => {
        it('should return PANEL with all fields', async () => {
            const ImageUploadId = await createPendingImageUpload('temp/products/image/panel.jpg')
            const created = await createProductMasterUseCase.execute({
                category: 'PANEL',
                name: 'Test Panel',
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
                notes: 'Test notes',
                ImageUploadId,
            })

            const result = await getProductMasterUseCase.execute(created.id)

            expect(result.id).toBe(created.id)
            expect(result.category).toBe('PANEL')
            expect(result.code).toBe('PX1006407600XXXXW30')
            expect(result.name).toBe('Test Panel')
            expect(result.panelType).toBe('XS')
            expect(result.thicknessMm).toBe(100)
            expect(result).toMatchObject({
                concreteDensityKgPerM3: 2370, minPcsPerBundle: 4, maxPcsPerBundle: 6,
            })
            expect(result.diameterMm).toBe(64)
            expect(result.hollowCount).toBe(7)
            expect(result.widthMm).toBe(600)
            expect(result.wireType).toBe('WIRED')
            expect(result.wiredCode).toBe('30')
            expect(Number(result.dryWeightPerM2)).toBe(12.5)
            expect(result.lengthStepMm).toBe(50)
            expect(result.minLengthMm).toBe(500)
            expect(result.maxLengthMm).toBe(3300)
            expect(result.displaySpecification).toBe('100 x 64 x 7 x 600 mm (W30)')
            expect(result.unitOfMeasure).toBe('PC')
            expect(result.status).toBe('DRAFT')
            expect(result.everPublished).toBe(false)
            expect(result.source).toBe('E_ORDERING')
            expect(result.isImported).toBe(false)
            expect(result.notes).toBe('Test notes')
            expect(result.description).toBeNull() // No description provided
            expect(result.ImageUpload?.id).toBe(ImageUploadId)
            expect(result.ImageUpload?.url).toBeDefined()
            expect(result.createdAt).toBeDefined()
            expect('externalKey' in (result as any)).toBe(false)
        })

        it('returns null for unconfigured density and bundle ranges', async () => {
            const product = await createTestPanelProduct({ panelType: 'XS_WATERPROOF', thicknessMm: 80 })
            expect(await getProductMasterUseCase.execute(product.id)).toMatchObject({
                concreteDensityKgPerM3: null, minPcsPerBundle: null, maxPcsPerBundle: null,
            })
        })

        it('should return BC source without exposing externalKey', async () => {
            const created = await createProductMasterUseCase.execute({
                category: 'PANEL',
                name: 'BC Panel',
                panelType: 'XS',
                thicknessMm: 100,
                diameterMm: 64,
                hollowCount: 7,
                widthMm: 600,
                wireType: 'NON_WIRE',
                wiredCode: '00',
                dryWeightPerM2: 10,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3000,
                unitOfMeasure: 'PC',
            })

            const { ProductMaster } = (global as any).DB_PRIMARY
            await ProductMaster.update(
                { externalKey: `BC:PRODUCT:${created.code}`, isImported: true },
                { where: { id: created.id } }
            )

            const result = await getProductMasterUseCase.execute(created.id)

            expect(result.source).toBe('BC')
            expect(result.isImported).toBe(true)
            expect('externalKey' in (result as any)).toBe(false)
        })

        it('should return PANEL with description when provided', async () => {
            const ImageUploadId = await createPendingImageUpload('temp/products/image/panel-desc.jpg')
            const created = await createProductMasterUseCase.execute({
                category: 'PANEL',
                name: 'Panel with Description',
                description: 'High-quality construction panel',
                panelType: 'XS',
                thicknessMm: 100,
                diameterMm: 64,
                hollowCount: 7,
                widthMm: 600,
                wireType: 'NON_WIRE',
                wiredCode: '00',
                dryWeightPerM2: 10,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3000,
                unitOfMeasure: 'PC',
                ImageUploadId,
            })

            const result = await getProductMasterUseCase.execute(created.id)

            expect(result.description).toBe('High-quality construction panel')
        })

        it('should return PUBLISHED PANEL with everPublished=true', async () => {
            const ImageUploadId = await createPendingImageUpload('temp/products/image/panel-published.jpg')
            const created = await createProductMasterUseCase.execute({
                category: 'PANEL',
                name: 'Published Panel',
                panelType: 'X1',
                thicknessMm: 80,
                diameterMm: 50,
                hollowCount: 5,
                widthMm: 400,
                wireType: 'NON_WIRE',
                wiredCode: '00',
                dryWeightPerM2: 10,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3000,
                unitOfMeasure: 'PC',
                status: 'PUBLISHED',
                ImageUploadId,
            })

            const result = await getProductMasterUseCase.execute(created.id)

            expect(result.status).toBe('PUBLISHED')
            expect(result.everPublished).toBe(true)
        })

        it('should return PANEL with null image when created without image', async () => {
            const created = await createProductMasterUseCase.execute({
                category: 'PANEL',
                name: 'Panel Without Image',
                panelType: 'XS',
                thicknessMm: 100,
                diameterMm: 64,
                hollowCount: 7,
                widthMm: 600,
                wireType: 'NON_WIRE',
                wiredCode: '00',
                dryWeightPerM2: 10,
                lengthStepMm: 50,
                minLengthMm: 500,
                maxLengthMm: 3000,
                unitOfMeasure: 'PC',
            })

            const result = await getProductMasterUseCase.execute(created.id)

            expect(result.ImageUploadId).toBeNull()
            expect(result.ImageUpload).toBeNull()
        })
    })

    // ============================================
    // GET ACCESSORY
    // ============================================
    describe('Get ACCESSORY', () => {
        it('should return ACCESSORY with all fields', async () => {
            const ImageUploadId = await createPendingImageUpload('temp/products/image/accessory.jpg')
            const created = await createProductMasterUseCase.execute({
                category: 'ACCESSORY',
                name: 'Test Bracket',
                displaySpecification: '50mm Steel Bracket',
                unitOfMeasure: 'PCS',
                unitWeightKg: 0.5,
                notes: 'Accessory notes',
                ImageUploadId,
            })

            const result = await getProductMasterUseCase.execute(created.id)

            expect(result.id).toBe(created.id)
            expect(result.category).toBe('ACCESSORY')
            expect(result.code).toBe('20000001')
            expect(result.name).toBe('Test Bracket')
            expect(result.displaySpecification).toBe('50mm Steel Bracket')
            expect(result.unitOfMeasure).toBe('PCS')
            expect(Number(result.unitWeightKg)).toBe(0.5)
            expect(result).toMatchObject({
                concreteDensityKgPerM3: null, minPcsPerBundle: null, maxPcsPerBundle: null,
            })
            expect(result.status).toBe('DRAFT')
            expect(result.everPublished).toBe(false)
            expect(result.source).toBe('E_ORDERING')
            expect(result.isImported).toBe(false)
            expect(result.notes).toBe('Accessory notes')
            expect(result.description).toBeNull() // No description provided
            expect(result.ImageUpload?.id).toBe(ImageUploadId)

            // Panel-specific fields should be null
            expect(result.panelType).toBeNull()
            expect(result.thicknessMm).toBeNull()
            expect(result.wireType).toBeNull()
        })

        it('should return ACCESSORY with description when provided', async () => {
            const ImageUploadId = await createPendingImageUpload('temp/products/image/accessory-desc.jpg')
            const created = await createProductMasterUseCase.execute({
                category: 'ACCESSORY',
                name: 'Accessory with Description',
                description: 'Premium steel bracket with corrosion resistance',
                displaySpecification: '50mm Steel Bracket',
                unitOfMeasure: 'PCS',
                unitWeightKg: 0.5,
                ImageUploadId,
            })

            const result = await getProductMasterUseCase.execute(created.id)

            expect(result.description).toBe('Premium steel bracket with corrosion resistance')
        })

        it('should return ACCESSORY with null image when created without image', async () => {
            const created = await createProductMasterUseCase.execute({
                category: 'ACCESSORY',
                name: 'Accessory Without Image',
                displaySpecification: '50mm Steel Bracket',
                unitOfMeasure: 'PCS',
                unitWeightKg: 0.5,
            })

            const result = await getProductMasterUseCase.execute(created.id)

            expect(result.ImageUploadId).toBeNull()
            expect(result.ImageUpload).toBeNull()
        })
    })

    // ============================================
    // NOT FOUND
    // ============================================
    describe('Not Found', () => {
        it('should throw error for non-existent id', async () => {
            await expect(
                getProductMasterUseCase.execute('non-existent-id')
            ).rejects.toThrow()
        })

        it('should throw error for empty id', async () => {
            await expect(
                getProductMasterUseCase.execute('')
            ).rejects.toThrow()
        })
    })
})
