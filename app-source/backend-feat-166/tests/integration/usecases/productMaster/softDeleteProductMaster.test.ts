/**
 * ProductMaster Soft Delete Integration Tests
 * Tests delete guards, deleted scope visibility, restore, and bulk soft-delete behavior
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createItemUseCase } from '../../../../src/usecases/item'
import {
    bulkRestoreProductMasterUseCase,
    bulkSoftDeleteProductMasterUseCase,
    createProductMasterUseCase,
    getProductMasterUseCase,
    listProductMastersUseCase,
    restoreProductMasterUseCase,
    softDeleteProductMasterUseCase,
} from '../../../../src/usecases/productMaster'
import {
    assignProductsToProject,
    createTestCustomer,
    createTestCustomerAccount,
    createTestOrder,
    createTestPendingUploadWithFile,
    createTestProject,
    createTestSystemSetting,
    createTestTruck,
    ROLE_ID,
} from '../../../fixtures'
import { cleanTablesAndReseed } from '../../../setup'

describe('SoftDeleteProductMaster', () => {
    let customer: { id: string }
    let project: { id: string }
    let customerAccount: { id: string }
    let truck: { id: string }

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

    const createPanelProduct = async (overrides: Partial<{
        name: string
        thicknessMm: number
        widthMm: number
        status: 'DRAFT' | 'PUBLISHED' | 'INACTIVE'
    }> = {}) => {
        const ImageUploadId = await createPendingImageUpload('temp/products/image/panel-soft-delete.jpg')
        return createProductMasterUseCase.execute({
            category: 'PANEL',
            name: overrides.name || 'Soft Delete Test Panel',
            panelType: 'XS',
            thicknessMm: overrides.thicknessMm || 100,
            diameterMm: 64,
            hollowCount: 7,
            widthMm: overrides.widthMm || 600,
            wireType: 'NON_WIRE',
            wiredCode: '00',
            dryWeightPerM2: 10,
            lengthStepMm: 50,
            minLengthMm: 500,
            maxLengthMm: 3000,
            unitOfMeasure: 'PC',
            status: overrides.status || 'PUBLISHED',
            ImageUploadId,
        })
    }

    beforeAll(async () => {
        await cleanTablesAndReseed(
            'tb_notification',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
            'tb_project_allowed_product',
            'tb_item',
            'tb_system_setting',
            'tb_project_account',
            'tb_account',
            'tb_project',
            'tb_customer',
            'tb_truck',
            'tb_product_master',
            'tb_upload',
            'tb_sequence'
        )

        await createTestSystemSetting({
            key: 'delivery.leadTimeDays',
            value: '7',
            valueType: 'INT',
            status: 'ACTIVE',
        })

        customer = await createTestCustomer()
        project = await createTestProject(customer.id)
        customerAccount = await createTestCustomerAccount(customer.id, {
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [project.id],
        })
        truck = await createTestTruck({ maxLoadTon: 10 })
    })

    beforeEach(async () => {
        await cleanTablesAndReseed(
            'tb_notification',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
            'tb_project_allowed_product',
            'tb_item',
            'tb_product_master',
            'tb_upload',
            'tb_sequence'
        )
    })

    it('should soft-delete product master, mutate code, and hide it from default reads', async () => {
        const created = await createPanelProduct()

        await softDeleteProductMasterUseCase.execute(created.id)

        const { ProductMaster } = (global as any).DB_PRIMARY
        const deleted = await ProductMaster.findByPk(created.id, { paranoid: false })

        expect(deleted).toBeDefined()
        expect(deleted.deletedAt).toBeTruthy()
        expect(deleted.code).toContain('__del__')

        await expect(getProductMasterUseCase.execute(created.id)).rejects.toThrow()

        const deletedResult = await getProductMasterUseCase.execute(created.id, 'deleted')
        expect(deletedResult.id).toBe(created.id)
        expect(deletedResult.deletedAt).toBeTruthy()

        const defaultList = await listProductMastersUseCase.execute({})
        expect(defaultList.records.find((record) => record.id === created.id)).toBeUndefined()

        const deletedList = await listProductMastersUseCase.execute({ deletedScope: 'deleted' })
        expect(deletedList.records.find((record) => record.id === created.id)).toBeDefined()
    })

    it('should reject soft-delete when product is assigned to order items', async () => {
        const created = await createPanelProduct()
        await assignProductsToProject(project.id, [created.id])

        await createTestOrder(
            {
                projectId: project.id,
                accountId: customerAccount.id,
                truckId: truck.id,
                panelProductId: created.id,
            }
        )

        await (global as any).DB_PRIMARY.ProjectAllowedProduct.destroy({
            where: {
                ProjectId: project.id,
                ProductMasterId: created.id,
            },
        })

        await expect(
            softDeleteProductMasterUseCase.execute(created.id)
        ).rejects.toThrow(/order item/i)
    })

    it('should reject soft-delete when product is assigned to items', async () => {
        const created = await createPanelProduct()

        await createItemUseCase.execute({
            ProductMasterId: created.id,
            lengthMm: 3000,
        })

        await expect(
            softDeleteProductMasterUseCase.execute(created.id)
        ).rejects.toThrow(/item/i)
    })

    it('should reject soft-delete when product is still assigned to project allowed products', async () => {
        const created = await createPanelProduct()
        await assignProductsToProject(project.id, [created.id])

        await expect(
            softDeleteProductMasterUseCase.execute(created.id)
        ).rejects.toThrow(/project allowed product/i)
    })

    it('should restore soft-deleted product master', async () => {
        const created = await createPanelProduct()

        await softDeleteProductMasterUseCase.execute(created.id)
        await restoreProductMasterUseCase.execute(created.id)

        const result = await getProductMasterUseCase.execute(created.id)
        expect(result.id).toBe(created.id)
        expect(result.deletedAt).toBeNull()
    })

    it('should bulk soft-delete multiple product masters', async () => {
        const productA = await createPanelProduct({ name: 'Bulk Product A', thicknessMm: 101 })
        const productB = await createPanelProduct({ name: 'Bulk Product B', thicknessMm: 102 })

        const result = await bulkSoftDeleteProductMasterUseCase.execute({
            ids: [productA.id, productB.id],
        })

        expect(result.count).toBe(2)

        const { ProductMaster } = (global as any).DB_PRIMARY
        const rows = await ProductMaster.findAll({
            where: { id: [productA.id, productB.id] },
            paranoid: false,
        })

        expect(rows).toHaveLength(2)
        rows.forEach((row: any) => {
            expect(row.deletedAt).toBeTruthy()
            expect(row.code).toContain('__del__')
        })
    })

    it('should reject bulk soft-delete when one product is assigned to order items', async () => {
        const blocked = await createPanelProduct({ name: 'Blocked Product', thicknessMm: 103 })
        const safe = await createPanelProduct({ name: 'Safe Product', thicknessMm: 104 })

        await assignProductsToProject(project.id, [blocked.id])
        await createTestOrder(
            {
                projectId: project.id,
                accountId: customerAccount.id,
                truckId: truck.id,
                panelProductId: blocked.id,
            }
        )

        await (global as any).DB_PRIMARY.ProjectAllowedProduct.destroy({
            where: {
                ProjectId: project.id,
                ProductMasterId: blocked.id,
            },
        })

        await expect(
            bulkSoftDeleteProductMasterUseCase.execute({
                ids: [blocked.id, safe.id],
            })
        ).rejects.toThrow(/order item/i)
    })

    it('should reject bulk soft-delete when one product is assigned to items', async () => {
        const blocked = await createPanelProduct({ name: 'Blocked By Item', thicknessMm: 105 })
        const safe = await createPanelProduct({ name: 'Safe Product', thicknessMm: 106 })

        await createItemUseCase.execute({
            ProductMasterId: blocked.id,
            lengthMm: 3000,
        })

        await expect(
            bulkSoftDeleteProductMasterUseCase.execute({
                ids: [blocked.id, safe.id],
            })
        ).rejects.toThrow(/item/i)
    })

    it('should reject bulk soft-delete when one product is assigned to project allowed products', async () => {
        const blocked = await createPanelProduct({ name: 'Blocked By Project', thicknessMm: 107 })
        const safe = await createPanelProduct({ name: 'Safe Product', thicknessMm: 108 })

        await assignProductsToProject(project.id, [blocked.id])

        await expect(
            bulkSoftDeleteProductMasterUseCase.execute({
                ids: [blocked.id, safe.id],
            })
        ).rejects.toThrow(/project allowed product/i)
    })

    it('should bulk restore multiple soft-deleted product masters', async () => {
        const productA = await createPanelProduct({ name: 'Restore Product A', thicknessMm: 109 })
        const productB = await createPanelProduct({ name: 'Restore Product B', thicknessMm: 110 })

        await bulkSoftDeleteProductMasterUseCase.execute({
            ids: [productA.id, productB.id],
        })

        const result = await bulkRestoreProductMasterUseCase.execute({
            ids: [productA.id, productB.id],
        })

        expect(result.count).toBe(2)

        const activeList = await listProductMastersUseCase.execute({})
        expect(activeList.records.find((record) => record.id === productA.id)).toBeDefined()
        expect(activeList.records.find((record) => record.id === productB.id)).toBeDefined()
    })
})
