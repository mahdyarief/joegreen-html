/**
 * List Available Products for Order Integration Tests
 * Tests the ListAvailableProductsUseCase (active-project customer flow)
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { listAvailableProductsUseCase } from '../../../../src/usecases/order'
import { updateAllowedProductsUseCase } from '../../../../src/usecases/project'
import { cleanTablesAndReseed } from '../../../setup'
import {
    createTestCustomer,
    createTestProject,
    createTestProjectBsoSetup,
    createTestBcBlanketSalesOrder,
    createTestBcBlanketSalesOrderLine,
    createTestPanelProduct,
    createTestAccessoryProduct,
    enableSelfCollectionForProjectProducts,
} from '../../../fixtures'

describe('ListAvailableProductsForOrder', () => {
    let customer: { id: string }
    let project: { id: string }
    let otherProject: { id: string }
    let bsoLineNo = 200000

    const getDb = () => (global as any).DB_PRIMARY

    const createPanels = async (count: number, namePrefix = 'Panel') => {
        const products: any[] = []
        for (let i = 0; i < count; i++) {
            products.push(
                await createTestPanelProduct({
                    name: `${namePrefix} ${i}`,
                    thicknessMm: 100 + i * 10,
                })
            )
        }
        return products
    }

    const ensureActiveBsoLineMappings = async (productIds: string[]) => {
        const {
            Project,
            BcBlanketSalesOrder,
            ProjectAllowedProduct,
            ProjectBsoLineProduct,
            ProductMaster,
        } = getDb()
        const currentProject = await Project.findByPk(project.id, {
            attributes: ['id', 'BcBlanketSalesOrderId'],
        })
        let bso = await BcBlanketSalesOrder.findByPk(currentProject.BcBlanketSalesOrderId, {
            attributes: ['id', 'no'],
        })

        if (!bso) {
            bso = await createTestBcBlanketSalesOrder(customer.id, {
                no: `BSO-AVAIL-${bsoLineNo}`,
            })
            await currentProject.update({ BcBlanketSalesOrderId: bso.id })
        }

        for (const productId of productIds) {
            const product = await ProductMaster.findByPk(productId, {
                attributes: ['id', 'category'],
            })
            const allowedProduct = await ProjectAllowedProduct.findOne({
                where: {
                    ProjectId: project.id,
                    ProductMasterId: productId,
                },
            })

            if (!product || !allowedProduct) {
                continue
            }

            bsoLineNo += 10000
            const bsoLine = await createTestBcBlanketSalesOrderLine(bso.no, {
                lineNo: bsoLineNo,
                itemNo: `ITEM-AVAIL-${bsoLineNo}`,
                ProductMasterId: productId,
                localMatchStatus: 'MATCHED',
            })

            await ProjectBsoLineProduct.findOrCreate({
                where: {
                    ProjectId: project.id,
                    BcBlanketSalesOrderLineId: bsoLine.id,
                },
                defaults: {
                    ProjectId: project.id,
                    ProjectAllowedProductId: allowedProduct.id,
                    BcBlanketSalesOrderId: bso.id,
                    BcBlanketSalesOrderLineId: bsoLine.id,
                    ProductMasterId: productId,
                    ItemId: null,
                    bcBlanketOrderNo: bso.no,
                    bcBlanketOrderLineNo: bsoLine.lineNo,
                    bcBlanketOrderLineItemNo: bsoLine.itemNo,
                    lengthMm: product.category === 'PANEL' ? 3000 : null,
                    isActiveFromBc: true,
                    lastSyncedAt: new Date(),
                },
            })
        }
    }

    const allowProducts = async (productIds: string[]) => {
        await updateAllowedProductsUseCase.execute(project.id, { add: productIds })
        await ensureActiveBsoLineMappings(productIds)
    }

    const withProjectQuery = (query: Record<string, unknown> = {}, projectId = project.id) => ({
        ...query,
        ProjectId: projectId,
    })

    const listAsInternal = (query: Record<string, unknown> = {}, projectId = project.id) =>
        listAvailableProductsUseCase.execute({
            query: withProjectQuery(query, projectId),
        })

    const listAsExternal = (
        query: Record<string, unknown> = {},
        options: { projectId?: string; activeProjectId?: string } = {}
    ) =>
        listAvailableProductsUseCase.execute({
            query: withProjectQuery(query, options.projectId ?? project.id),
            customerId: customer.id,
            activeProjectId: options.activeProjectId ?? project.id,
        })

    const allowAndEnableSelfCollection = async (productIds: string[], enabledProductIds = productIds) => {
        await allowProducts(productIds)
        await enableSelfCollectionForProjectProducts(project.id, enabledProductIds)
    }

    const addWhitelistEntry = async (
        productId: string,
        options: { selfCollectionEnabled?: boolean } = {}
    ) => {
        const { ProjectAllowedProduct } = getDb()
        await ProjectAllowedProduct.create({
            ProjectId: project.id,
            ProductMasterId: productId,
            selfCollectionEnabled: options.selfCollectionEnabled ?? false,
        })
        await ensureActiveBsoLineMappings([productId])
    }

    beforeAll(async () => {
        await cleanTablesAndReseed(
            'tb_project_bso_line_product',
            'tb_project_allowed_product',
            'tb_project',
            'tb_bc_blanket_sales_order_lines',
            'tb_bc_blanket_sales_orders',
            'tb_item',
            'tb_product_master',
            'tb_customer',
            'tb_sequence',
            'tb_upload'
        )

        customer = await createTestCustomer()
        project = await createTestProject(customer.id)
        otherProject = await createTestProject(customer.id)
    })

    beforeEach(async () => {
        bsoLineNo = 200000
        await cleanTablesAndReseed(
            'tb_project_bso_line_product',
            'tb_project_allowed_product',
            'tb_bc_blanket_sales_order_lines',
            'tb_bc_blanket_sales_orders',
            'tb_item',
            'tb_product_master',
            'tb_upload',
            'tb_sequence'
        )
    })

    describe('Basic Query', () => {
        it('should return only allowed products for the project', async () => {
            const panel = await createTestPanelProduct({ name: 'Allowed Panel', thicknessMm: 100 })
            const accessory = await createTestAccessoryProduct({ name: 'Allowed Accessory' })
            await createTestPanelProduct({ name: 'Not Allowed Panel', thicknessMm: 120 })

            await allowProducts([panel.id, accessory.id])

            const result = await listAsInternal()

            expect(result.count).toBe(2)
            expect(result.records.length).toBe(2)

            const codes = result.records.map(r => r.code)
            expect(codes).toContain(panel.code)
            expect(codes).toContain(accessory.code)
        })

        it('should return empty when no products are allowed', async () => {
            await createTestPanelProduct()

            const result = await listAsInternal()

            expect(result.count).toBe(0)
            expect(result.records.length).toBe(0)
        })

        it('should hide allowed products without active BSO line mapping', async () => {
            const bsoCustomer = await createTestCustomer()
            const setup = await createTestProjectBsoSetup(bsoCustomer.id, {
                bsoNo: 'BSO-AVAIL-INACTIVE',
                itemNo: 'ITEM-AVAIL-INACTIVE',
            })
            const bsoProject = await createTestProject(bsoCustomer.id, {
                code: 'PRJ-AVAIL-INACTIVE',
                BcBlanketSalesOrderId: setup.bso.id,
            })
            const { ProjectBsoLineProduct } = getDb()
            await ProjectBsoLineProduct.update(
                { isActiveFromBc: false },
                {
                    where: {
                        ProjectId: bsoProject.id,
                        BcBlanketSalesOrderLineId: setup.bsoLine.id,
                    },
                }
            )

            const result = await listAsInternal({}, bsoProject.id)

            expect(result.records.find((item) => item.id === setup.product.id)).toBeUndefined()
        })

        it('should return all product master fields', async () => {
            const panel = await createTestPanelProduct({
                name: 'Full Panel',
                thicknessMm: 100,
                diameterMm: 64,
                hollowCount: 7,
                widthMm: 600,
            })

            await allowProducts([panel.id])

            const result = await listAsInternal()

            const record = result.records[0]
            expect(record.id).toBeDefined()
            expect(record.code).toBeDefined()
            expect(record.name).toBe('Full Panel')
            expect(record.category).toBe('PANEL')
            expect(record.panelType).toBe('XS')
            expect(record.thicknessMm).toBe(100)
            expect(record.diameterMm).toBe(64)
            expect(record.hollowCount).toBe(7)
            expect(record.widthMm).toBe(600)
            expect(record.wireType).toBeDefined()
            expect(record.wiredCode).toBeDefined()
            expect(record.ImageUpload).toBeDefined()
            expect(record.ImageUpload?.url).toBeDefined()
            expect(record.dryWeightPerM2).toBeDefined()
            expect(record.lengthStepMm).toBeDefined()
            expect(record.minLengthMm).toBeDefined()
            expect(record.maxLengthMm).toBeDefined()
            expect(record.status).toBe('PUBLISHED')
            expect(record.description).toBeNull()
            expect(record.createdAt).toBeDefined()
            expect((record as any).everPublished).toBeUndefined()
        })

        it('should include description field when product has description', async () => {
            const accessoryWithDesc = await createTestAccessoryProduct({
                name: 'Accessory with Description',
                description: 'Premium steel bracket with corrosion resistance',
            })

            await allowProducts([accessoryWithDesc.id])

            const result = await listAsInternal()

            expect(result.records[0].description).toBe(
                'Premium steel bracket with corrosion resistance'
            )
        })
    })

    describe('Filtering', () => {
        it('should filter by category PANEL', async () => {
            const panel = await createTestPanelProduct()
            const accessory = await createTestAccessoryProduct()

            await allowProducts([panel.id, accessory.id])

            const result = await listAsInternal({ category: 'PANEL' })

            expect(result.count).toBe(1)
            expect(result.records[0].category).toBe('PANEL')
        })

        it('should filter by category ACCESSORY', async () => {
            const panel = await createTestPanelProduct()
            const accessory = await createTestAccessoryProduct()

            await allowProducts([panel.id, accessory.id])

            const result = await listAsInternal({ category: 'ACCESSORY' })

            expect(result.count).toBe(1)
            expect(result.records[0].category).toBe('ACCESSORY')
        })

        it('should filter by status (default PUBLISHED)', async () => {
            const publishedPanel = await createTestPanelProduct({ status: 'PUBLISHED', thicknessMm: 100 })
            const draftPanel = await createTestPanelProduct({ status: 'DRAFT', thicknessMm: 120 })

            await allowProducts([publishedPanel.id])
            await addWhitelistEntry(draftPanel.id)

            const result = await listAsInternal()

            expect(result.count).toBe(1)
            expect(result.records[0].status).toBe('PUBLISHED')
        })

        it('should allow filtering by DRAFT status', async () => {
            const draftPanel = await createTestPanelProduct({ status: 'DRAFT' })

            await addWhitelistEntry(draftPanel.id)

            const result = await listAsInternal({ status: 'DRAFT' })

            expect(result.count).toBe(1)
            expect(result.records[0].status).toBe('DRAFT')
        })

        it('should search by product code', async () => {
            const panel1 = await createTestPanelProduct({ name: 'Panel A', thicknessMm: 100 })
            const panel2 = await createTestPanelProduct({ name: 'Panel B', thicknessMm: 120 })

            await allowProducts([panel1.id, panel2.id])

            const result = await listAsInternal({ search: panel1.code.substring(0, 10) })

            expect(result.count).toBe(1)
            expect(result.records[0].code).toBe(panel1.code)
        })

        it('should search by product name', async () => {
            const panel = await createTestPanelProduct({ name: 'Alpha Panel' })
            const accessory = await createTestAccessoryProduct({ name: 'Beta Bolt' })

            await allowProducts([panel.id, accessory.id])

            const result = await listAsInternal({ search: 'Alpha' })

            expect(result.count).toBe(1)
            expect(result.records[0].name).toContain('Alpha')
        })

        it('should return only self-collection eligible products for SELF_COLLECTION', async () => {
            const panelEnabled = await createTestPanelProduct({ name: 'Panel Enabled For Collection' })
            const panelDisabled = await createTestPanelProduct({ name: 'Panel Delivery Only', thicknessMm: 120 })
            const accessoryEnabled = await createTestAccessoryProduct({ name: 'Accessory Enabled' })
            const accessoryDisabled = await createTestAccessoryProduct({ name: 'Accessory Disabled' })

            await allowAndEnableSelfCollection(
                [panelEnabled.id, panelDisabled.id, accessoryEnabled.id, accessoryDisabled.id],
                [panelEnabled.id, accessoryEnabled.id]
            )

            const result = await listAsInternal({ fulfillmentMethod: 'SELF_COLLECTION' })

            expect(result.count).toBe(2)
            expect(result.records).toHaveLength(2)
            const returnedIds = result.records.map(r => r.id)
            expect(returnedIds).toEqual(expect.arrayContaining([panelEnabled.id, accessoryEnabled.id]))
            expect(returnedIds).not.toContain(panelDisabled.id)
            expect(returnedIds).not.toContain(accessoryDisabled.id)
        })

        it('should allow PANEL category filter for SELF_COLLECTION', async () => {
            const panelEnabled = await createTestPanelProduct({ name: 'Panel Enabled Filter', thicknessMm: 130 })
            const accessoryEnabled = await createTestAccessoryProduct({ name: 'Accessory Enabled Filter' })

            await allowAndEnableSelfCollection(
                [panelEnabled.id, accessoryEnabled.id],
                [panelEnabled.id, accessoryEnabled.id]
            )

            const result = await listAsInternal({
                fulfillmentMethod: 'SELF_COLLECTION',
                category: 'PANEL',
            })

            expect(result.count).toBe(1)
            expect(result.records).toHaveLength(1)
            expect(result.records[0].id).toBe(panelEnabled.id)
            expect(result.records[0].category).toBe('PANEL')
        })
    })

    describe('Pagination', () => {
        it('should paginate results', async () => {
            const products = await createPanels(5)

            await allowProducts(products.map(p => p.id))

            const page1 = await listAsInternal({ page: 1, pageSize: 2 })

            expect(page1.count).toBe(5)
            expect(page1.records.length).toBe(2)
            expect(page1.page).toBe(1)
            expect(page1.pageSize).toBe(2)
            expect(page1.pageNum).toBe(3)
        })

        it('should return correct page 2', async () => {
            const products = await createPanels(5)

            await allowProducts(products.map(p => p.id))

            const page2 = await listAsInternal({ page: 2, pageSize: 2 })

            expect(page2.records.length).toBe(2)
            expect(page2.page).toBe(2)
        })

        it('should sort by panelType priority then code DESC', async () => {
            const panelX3 = await createTestPanelProduct({ name: 'Panel X3', panelType: 'X3', thicknessMm: 100 })
            const panelXS = await createTestPanelProduct({ name: 'Panel XS', panelType: 'XS', thicknessMm: 110 })

            await allowProducts([panelX3.id, panelXS.id])

            const result = await listAsInternal()

            expect(result.records[0].code).toBe(panelXS.code)
            expect(result.records[1].code).toBe(panelX3.code)
        })
    })

    describe('Validation', () => {
        it('should throw error for non-existent project', async () => {
            await expect(
                listAsInternal({}, '00000000-0000-0000-0000-000000000000')
            ).rejects.toThrow()
        })

        it('should throw error for invalid projectId format', async () => {
            await expect(
                listAvailableProductsUseCase.execute({
                    query: { ProjectId: 'invalid-uuid' },
                })
            ).rejects.toThrow()
        })

        it('should throw error when projectId is missing', async () => {
            await expect(
                listAvailableProductsUseCase.execute({ query: {} })
            ).rejects.toMatchObject({ num: 400 })
        })

        it('should allow internal account to list products with ProjectId without activeProjectId', async () => {
            const panel = await createTestPanelProduct({ name: 'Internal ProjectId Panel' })
            await allowProducts([panel.id])

            const result = await listAvailableProductsUseCase.execute({
                query: { ProjectId: project.id },
            })

            expect(result.count).toBe(1)
            expect(result.records[0].id).toBe(panel.id)
        })

        it('should allow external account when ProjectId matches activeProjectId', async () => {
            const panel = await createTestPanelProduct({ name: 'External Active Project Panel' })
            await allowProducts([panel.id])

            const result = await listAsExternal()

            expect(result.count).toBe(1)
            expect(result.records[0].id).toBe(panel.id)
        })

        it('should reject external account when ProjectId does not match activeProjectId', async () => {
            await expect(
                listAsExternal({}, { projectId: otherProject.id, activeProjectId: project.id })
            ).rejects.toMatchObject({ num: 403 })
        })
    })
})
