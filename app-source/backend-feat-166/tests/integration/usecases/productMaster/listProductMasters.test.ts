/**
 * ListProductMasters Integration Tests
 * Tests for list with pagination, search, and filters
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { createProductMasterUseCase, listProductMastersUseCase } from '../../../../src/usecases/productMaster'
import { cleanTablesAndReseed } from '../../../setup'
import { createTestPendingUploadWithFile } from '../../../fixtures'

describe('ListProductMasters', () => {
    // Counter for unique dimension values
    let panelCounter = 0

    beforeEach(async () => {
        panelCounter = 0 // Reset counter for each test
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

    // Helper to create test products with unique codes
    const createPanel = async (name: string, status: 'DRAFT' | 'PUBLISHED' = 'DRAFT') => {
        panelCounter++
        const ImageUploadId = await createPendingImageUpload(`temp/products/image/panel-${panelCounter}.jpg`)
        return createProductMasterUseCase.execute({
            category: 'PANEL',
            name,
            panelType: 'XS',
            thicknessMm: 100 + panelCounter, // Unique thickness for unique code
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
            status,
            ImageUploadId,
        })
    }

    const createAccessory = async (name: string, status: 'DRAFT' | 'PUBLISHED' = 'DRAFT') => {
        const ImageUploadId = await createPendingImageUpload(`temp/products/image/accessory-${name}.jpg`)
        return createProductMasterUseCase.execute({
            category: 'ACCESSORY',
            name,
            displaySpecification: `${name} Spec`,
            unitOfMeasure: 'PCS',
            unitWeightKg: 0.5,
            status,
            ImageUploadId,
        })
    }

    // Helper to set product to INACTIVE (must update after create)
    const setInactive = async (id: string) => {
        const { ProductMaster } = (global as any).DB_PRIMARY
        await ProductMaster.update({ status: 'INACTIVE' }, { where: { id } })
    }

    // ============================================
    // BASIC LIST
    // ============================================
    describe('Basic List', () => {
        it('should return empty list when no products', async () => {
            const result = await listProductMastersUseCase.execute({})

            expect(result.count).toBe(0)
            expect(result.records).toEqual([])
            expect(result.page).toBe(1)
            expect(result.pageNum).toBe(0)
        })

        it('should return all products', async () => {
            await createPanel('Panel A')
            await createAccessory('Accessory B')

            const result = await listProductMastersUseCase.execute({})

            expect(result.count).toBe(2)
            expect(result.records.length).toBe(2)
        })

        it('should return correct fields in list', async () => {
            await createPanel('Test Panel')

            const result = await listProductMastersUseCase.execute({})

            const record = result.records[0]
            expect(record.id).toBeDefined()
            expect(record.category).toBe('PANEL')
            expect(record.code).toBeDefined()
            expect(record.name).toBe('Test Panel')
            expect(record.description).toBeNull() // No description provided
            expect(record.displaySpecification).toBeDefined()
            expect(record.status).toBe('DRAFT')
            expect(record.source).toBe('E_ORDERING')
            expect(record.isImported).toBe(false)
            expect(record.createdAt).toBeDefined()
            expect(record.ImageUploadId).toBeDefined()
            expect(record.ImageUpload).toBeDefined()
            expect(record.ImageUpload?.url).toBeDefined()
            expect('externalKey' in (record as any)).toBe(false)
        })

        it('should return BC source and Excel import flag without exposing externalKey', async () => {
            const created = await createPanel('BC Linked Panel')
            const { ProductMaster } = (global as any).DB_PRIMARY
            await ProductMaster.update(
                { externalKey: `BC:PRODUCT:${created.code}`, isImported: true },
                { where: { id: created.id } }
            )

            const result = await listProductMastersUseCase.execute({})
            const record = result.records[0]

            expect(record.source).toBe('BC')
            expect(record.isImported).toBe(true)
            expect('externalKey' in (record as any)).toBe(false)
        })

        it('should return null image fields for products without image', async () => {
            await createProductMasterUseCase.execute({
                category: 'ACCESSORY',
                name: 'Accessory Without Image',
                displaySpecification: 'No Image Spec',
                unitOfMeasure: 'PCS',
                unitWeightKg: 0.5,
            })

            const result = await listProductMastersUseCase.execute({})

            expect(result.count).toBe(1)
            expect(result.records[0].ImageUploadId).toBeNull()
            expect(result.records[0].ImageUpload).toBeNull()
        })

        it('should order by panelType priority then code DESC', async () => {
            const panelXS = await createProductMasterUseCase.execute({
                category: 'PANEL',
                name: 'Panel XS',
                panelType: 'XS',
                thicknessMm: 101,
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
                status: 'DRAFT',
                ImageUploadId: await createPendingImageUpload('temp/products/image/panel-XS.jpg'),
            })
            const panelX3 = await createProductMasterUseCase.execute({
                category: 'PANEL',
                name: 'Panel X3',
                panelType: 'X3',
                thicknessMm: 102,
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
                status: 'DRAFT',
                ImageUploadId: await createPendingImageUpload('temp/products/image/panel-x3.jpg'),
            })
            const panelX2 = await createProductMasterUseCase.execute({
                category: 'PANEL',
                name: 'Panel X2',
                panelType: 'X2',
                thicknessMm: 103,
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
                status: 'DRAFT',
                ImageUploadId: await createPendingImageUpload('temp/products/image/panel-x2.jpg'),
            })

            const result = await listProductMastersUseCase.execute({})

            expect(result.records.length).toBe(3)
            expect(result.records[0].code).toBe(panelXS.code)
            expect(result.records[1].code).toBe(panelX3.code)
            expect(result.records[2].code).toBe(panelX2.code)
        })
    })

    // ============================================
    // PAGINATION
    // ============================================
    describe('Pagination', () => {
        it('should paginate correctly', async () => {
            for (let i = 1; i <= 15; i++) {
                await createPanel(`Panel ${i}`)
            }

            const page1 = await listProductMastersUseCase.execute({ page: 1, pageSize: 5 })
            expect(page1.count).toBe(15)
            expect(page1.records.length).toBe(5)
            expect(page1.page).toBe(1)
            expect(page1.pageSize).toBe(5)
            expect(page1.pageNum).toBe(3)

            const page2 = await listProductMastersUseCase.execute({ page: 2, pageSize: 5 })
            expect(page2.records.length).toBe(5)
            expect(page2.page).toBe(2)

            const page3 = await listProductMastersUseCase.execute({ page: 3, pageSize: 5 })
            expect(page3.records.length).toBe(5)
            expect(page3.page).toBe(3)
        })

        it('should handle page beyond data', async () => {
            await createPanel('Only Panel')

            const result = await listProductMastersUseCase.execute({ page: 10, pageSize: 10 })

            expect(result.records.length).toBe(0)
            expect(result.count).toBe(1)
        })
    })

    // ============================================
    // FILTER BY CATEGORY
    // ============================================
    describe('Filter by Category', () => {
        it('should filter by PANEL category', async () => {
            await createPanel('Panel A')
            await createPanel('Panel B')
            await createAccessory('Accessory A')

            const result = await listProductMastersUseCase.execute({ category: 'PANEL' })

            expect(result.count).toBe(2)
            result.records.forEach(r => expect(r.category).toBe('PANEL'))
        })

        it('should filter by ACCESSORY category', async () => {
            await createPanel('Panel A')
            await createAccessory('Accessory A')
            await createAccessory('Accessory B')

            const result = await listProductMastersUseCase.execute({ category: 'ACCESSORY' })

            expect(result.count).toBe(2)
            result.records.forEach(r => expect(r.category).toBe('ACCESSORY'))
        })
    })

    // ============================================
    // FILTER BY STATUS
    // ============================================
    describe('Filter by Status', () => {
        it('should filter by DRAFT status', async () => {
            await createPanel('Draft Panel', 'DRAFT')
            await createPanel('Published Panel', 'PUBLISHED')
            await createAccessory('Draft Accessory', 'DRAFT')

            const result = await listProductMastersUseCase.execute({ status: 'DRAFT' })

            expect(result.count).toBe(2)
            result.records.forEach(r => expect(r.status).toBe('DRAFT'))
        })

        it('should filter by PUBLISHED status', async () => {
            await createPanel('Draft Panel', 'DRAFT')
            await createPanel('Published Panel', 'PUBLISHED')
            await createAccessory('Published Accessory', 'PUBLISHED')

            const result = await listProductMastersUseCase.execute({ status: 'PUBLISHED' })

            expect(result.count).toBe(2)
            result.records.forEach(r => expect(r.status).toBe('PUBLISHED'))
        })

        it('should filter by INACTIVE status', async () => {
            await createPanel('Active Panel', 'DRAFT')
            const inactive = await createPanel('Inactive Panel', 'DRAFT')
            await setInactive(inactive.id)

            const result = await listProductMastersUseCase.execute({ status: 'INACTIVE' })

            expect(result.count).toBe(1)
            expect(result.records[0].status).toBe('INACTIVE')
        })
    })

    // ============================================
    // SEARCH
    // ============================================
    describe('Search', () => {
        it('should search by name', async () => {
            await createPanel('Alpha Panel')
            await createPanel('Beta Panel')
            await createAccessory('Gamma Accessory')

            const result = await listProductMastersUseCase.execute({ search: 'Alpha' })

            expect(result.count).toBe(1)
            expect(result.records[0].name).toBe('Alpha Panel')
        })

        it('should search by code', async () => {
            const panel = await createPanel('Test Panel')

            const result = await listProductMastersUseCase.execute({ search: panel.code })

            expect(result.count).toBe(1)
            expect(result.records[0].code).toBe(panel.code)
        })

        it('should search by displaySpecification', async () => {
            await createAccessory('Bracket A')
            await createAccessory('Screw B')

            const result = await listProductMastersUseCase.execute({ search: 'Bracket' })

            expect(result.count).toBe(1)
            expect(result.records[0].name).toBe('Bracket A')
        })

        it('should be case insensitive', async () => {
            await createPanel('UPPERCASE Panel')

            const result = await listProductMastersUseCase.execute({ search: 'uppercase' })

            expect(result.count).toBe(1)
        })
    })

    // ============================================
    // COMBINED FILTERS
    // ============================================
    describe('Combined Filters', () => {
        it('should combine category and status filters', async () => {
            await createPanel('Draft Panel', 'DRAFT')
            await createPanel('Published Panel', 'PUBLISHED')
            await createAccessory('Draft Accessory', 'DRAFT')
            await createAccessory('Published Accessory', 'PUBLISHED')

            const result = await listProductMastersUseCase.execute({
                category: 'PANEL',
                status: 'PUBLISHED',
            })

            expect(result.count).toBe(1)
            expect(result.records[0].name).toBe('Published Panel')
        })

        it('should combine search with category filter', async () => {
            await createPanel('Alpha Panel')
            await createAccessory('Alpha Accessory')

            const result = await listProductMastersUseCase.execute({
                category: 'ACCESSORY',
                search: 'Alpha',
            })

            expect(result.count).toBe(1)
            expect(result.records[0].category).toBe('ACCESSORY')
        })
    })
})
