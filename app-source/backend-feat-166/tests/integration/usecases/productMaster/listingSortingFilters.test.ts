/**
 * Integration tests for sorting, filtering, and pagination
 * across product-related list use cases.
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { cleanTablesAndReseed } from '../../../setup'
import {
    createTestCustomer,
    createTestProject,
    createTestPanelProduct,
    createTestAccessoryProduct,
    createTestBcBlanketSalesOrder,
    createTestBcBlanketSalesOrderLine,
} from '../../../fixtures'
import { listProductMastersUseCase } from '../../../../src/usecases/productMaster'
import { listProductMastersDropdownUseCase } from '../../../../src/usecases/dropdown'
import { listAvailableProductsUseCase } from '../../../../src/usecases/order'
import { listAllowedProductsUseCase, updateAllowedProductsUseCase } from '../../../../src/usecases/project'

async function createProjectWithoutDefaultProduct(customerId: string) {
    const bso = await createTestBcBlanketSalesOrder(customerId)
    const project = await createTestProject(customerId, {
        BcBlanketSalesOrderId: bso.id,
    })

    return { project, bso }
}

async function ensureActiveProjectBsoMappings(
    projectId: string,
    bso: any,
    productIds: string[]
) {
    const {
        ProjectAllowedProduct,
        ProjectBsoLineProduct,
        ProductMaster,
    } = (global as any).DB_PRIMARY

    const products = await ProductMaster.findAll({
        attributes: ['id', 'category'],
        where: { id: productIds },
        raw: true,
    }) as Array<{ id: string; category: string }>
    const categoryByProductId = new Map(products.map(product => [product.id, product.category]))

    const allowedProducts = await ProjectAllowedProduct.findAll({
        attributes: ['id', 'ProductMasterId'],
        where: {
            ProjectId: projectId,
            ProductMasterId: productIds,
        },
        raw: true,
    }) as Array<{ id: number; ProductMasterId: string }>
    const allowedProductIdByProductId = new Map(
        allowedProducts.map(allowedProduct => [
            allowedProduct.ProductMasterId,
            Number(allowedProduct.id),
        ])
    )

    for (const [index, productId] of productIds.entries()) {
        const lineNo = 10000 + index * 10000
        const bsoLine = await createTestBcBlanketSalesOrderLine(bso.no, {
            lineNo,
            itemNo: `TEST-${lineNo}`,
            ProductMasterId: productId,
            length: categoryByProductId.get(productId) === 'PANEL' ? 3000 : null,
            localMatchStatus: 'MATCHED',
        })
        const allowedProductId = allowedProductIdByProductId.get(productId)

        if (!allowedProductId) {
            continue
        }

        await ProjectBsoLineProduct.create({
            ProjectId: projectId,
            ProjectAllowedProductId: allowedProductId,
            BcBlanketSalesOrderId: bso.id,
            BcBlanketSalesOrderLineId: bsoLine.id,
            ProductMasterId: productId,
            ItemId: null,
            bcBlanketOrderNo: bso.no,
            bcBlanketOrderLineNo: bsoLine.lineNo,
            bcBlanketOrderLineItemNo: bsoLine.itemNo,
            lengthMm: categoryByProductId.get(productId) === 'PANEL' ? 3000 : null,
            isActiveFromBc: true,
            lastSyncedAt: new Date(),
        })
    }
}

describe('Product Listing - Sort, Filter, Pagination', () => {
    beforeEach(async () => {
        await cleanTablesAndReseed(
            'tb_stock_movement_bundle',
            'tb_stock_movement',
            'tb_qr_bundle',
            'tb_qr_batch',
            'tb_item',
            'tb_order_item',
            'tb_order',
            'tb_project_allowed_product',
            'tb_project_account',
            'tb_account',
            'tb_project',
            'tb_upload',
            'tb_product_master',
            'tb_customer',
            'tb_sequence'
        )
    })

    describe('ListProductMastersUseCase', () => {
        it('should sort by panelType priority then code DESC', async () => {
            const panelX3 = await createTestPanelProduct({ name: 'Panel X3', panelType: 'X3', thicknessMm: 100 })
            const panelXS = await createTestPanelProduct({ name: 'Panel XS', panelType: 'XS', thicknessMm: 110 })
            const panelX2 = await createTestPanelProduct({ name: 'Panel X2', panelType: 'X2', thicknessMm: 120 })

            const result = await listProductMastersUseCase.execute({})

            expect(result.records.length).toBe(3)
            expect(result.records[0].code).toBe(panelXS.code)
            expect(result.records[1].code).toBe(panelX3.code)
            expect(result.records[2].code).toBe(panelX2.code)
        })

        it('should filter by category', async () => {
            await createTestPanelProduct({ name: 'Panel A' })
            await createTestAccessoryProduct({ name: 'Accessory B' })

            const result = await listProductMastersUseCase.execute({ category: 'PANEL' })
            expect(result.count).toBe(1)
            expect(result.records[0].category).toBe('PANEL')
        })

        it('should paginate results', async () => {
            for (let i = 0; i < 5; i++) {
                await createTestPanelProduct({ name: `Panel ${i}`, thicknessMm: 100 + i * 10 })
            }

            const page2 = await listProductMastersUseCase.execute({ page: 2, pageSize: 2 })
            expect(page2.records.length).toBe(2)
            expect(page2.page).toBe(2)
            expect(page2.pageNum).toBe(3)
        })
    })

    describe('ListAvailableProductsUseCase', () => {
        it('should sort by panelType priority then code DESC', async () => {
            const customer = await createTestCustomer()
            const { project, bso } = await createProjectWithoutDefaultProduct(customer.id)
            const panelX3 = await createTestPanelProduct({ name: 'Panel X3', panelType: 'X3', thicknessMm: 100 })
            const panelXS = await createTestPanelProduct({ name: 'Panel XS', panelType: 'XS', thicknessMm: 110 })
            const accessory = await createTestAccessoryProduct({ name: 'Accessory A' })

            await updateAllowedProductsUseCase.execute(project.id, {
                add: [panelX3.id, panelXS.id, accessory.id],
            })
            await ensureActiveProjectBsoMappings(project.id, bso, [panelX3.id, panelXS.id, accessory.id])

            const result = await listAvailableProductsUseCase.execute({
                query: { ProjectId: project.id },
            })

            expect(result.records.length).toBe(3)
            expect(result.records[0].panelType).toBe('XS')
            expect(result.records[1].panelType).toBe('X3')
            expect(result.records[2].category).toBe('ACCESSORY')
        })

        it('should filter by category', async () => {
            const customer = await createTestCustomer()
            const { project, bso } = await createProjectWithoutDefaultProduct(customer.id)
            const panel = await createTestPanelProduct({ name: 'Panel A' })
            const accessory = await createTestAccessoryProduct({ name: 'Accessory B' })

            await updateAllowedProductsUseCase.execute(project.id, {
                add: [panel.id, accessory.id],
            })
            await ensureActiveProjectBsoMappings(project.id, bso, [panel.id, accessory.id])

            const result = await listAvailableProductsUseCase.execute({
                query: { category: 'PANEL', ProjectId: project.id },
            })
            expect(result.count).toBe(1)
            expect(result.records[0].category).toBe('PANEL')
        })

        it('should paginate results', async () => {
            const customer = await createTestCustomer()
            const { project, bso } = await createProjectWithoutDefaultProduct(customer.id)
            const products: string[] = []

            for (let i = 0; i < 3; i++) {
                const p = await createTestPanelProduct({ name: `Panel ${i}`, thicknessMm: 100 + i * 10 })
                products.push(p.id)
            }

            await updateAllowedProductsUseCase.execute(project.id, { add: products })
            await ensureActiveProjectBsoMappings(project.id, bso, products)

            const page2 = await listAvailableProductsUseCase.execute({
                query: { page: 2, pageSize: 1, ProjectId: project.id },
            })
            expect(page2.records.length).toBe(1)
            expect(page2.page).toBe(2)
            expect(page2.pageNum).toBe(3)
        })
    })

    describe('ListAllowedProductsUseCase', () => {
        it('should sort by panelType priority then code DESC', async () => {
            const customer = await createTestCustomer()
            const { project } = await createProjectWithoutDefaultProduct(customer.id)
            await createTestPanelProduct({ name: 'Panel X3', panelType: 'X3', thicknessMm: 100 })
            await createTestPanelProduct({ name: 'Panel XS', panelType: 'XS', thicknessMm: 110 })
            await createTestAccessoryProduct({ name: 'Accessory A' })

            const result = await listAllowedProductsUseCase.execute(project.id, {})

            expect(result.records.length).toBe(3)
            expect(result.records[0].code.startsWith('PX')).toBe(true)
            expect(result.records[1].code.startsWith('ZX')).toBe(true)
            expect(result.records[2].category).toBe('ACCESSORY')
        })

        it('should filter by category', async () => {
            const customer = await createTestCustomer()
            const { project } = await createProjectWithoutDefaultProduct(customer.id)
            await createTestPanelProduct({ name: 'Panel A' })
            await createTestAccessoryProduct({ name: 'Accessory B' })

            const result = await listAllowedProductsUseCase.execute(project.id, { category: 'ACCESSORY' })
            expect(result.count).toBe(1)
            expect(result.records[0].category).toBe('ACCESSORY')
        })

        it('should paginate results', async () => {
            const customer = await createTestCustomer()
            const { project } = await createProjectWithoutDefaultProduct(customer.id)
            for (let i = 0; i < 3; i++) {
                await createTestPanelProduct({ name: `Panel ${i}`, thicknessMm: 100 + i * 10 })
            }

            const page2 = await listAllowedProductsUseCase.execute(project.id, { page: 2, pageSize: 1 })
            expect(page2.records.length).toBe(1)
            expect(page2.page).toBe(2)
            expect(page2.pageNum).toBe(3)
        })
    })

    describe('ListProductMastersDropdownUseCase', () => {
        it('should sort by panelType priority then code DESC', async () => {
            const panelX3 = await createTestPanelProduct({ name: 'Panel X3', panelType: 'X3', thicknessMm: 100 })
            const panelXS = await createTestPanelProduct({ name: 'Panel XS', panelType: 'XS', thicknessMm: 110 })

            const result = await listProductMastersDropdownUseCase.execute({})

            expect(result.length).toBe(2)
            expect(result[0].code).toBe(panelXS.code)
            expect(result[1].code).toBe(panelX3.code)
        })

        it('should filter by status', async () => {
            await createTestPanelProduct({ name: 'Draft Panel', status: 'DRAFT', panelType: 'X2' })
            await createTestPanelProduct({ name: 'Published Panel', status: 'PUBLISHED', panelType: 'X3' })

            const result = await listProductMastersDropdownUseCase.execute({ status: 'DRAFT' })
            expect(result.length).toBe(1)
            expect(result[0].status).toBe('DRAFT')
        })

        it('should limit results when pageSize provided', async () => {
            await createTestPanelProduct({ name: 'Panel A', panelType: 'XS', thicknessMm: 100 })
            await createTestPanelProduct({ name: 'Panel B', panelType: 'X3', thicknessMm: 110 })

            const result = await listProductMastersDropdownUseCase.execute({ pageSize: 1 })
            expect(result.length).toBe(1)
        })
    })
})
