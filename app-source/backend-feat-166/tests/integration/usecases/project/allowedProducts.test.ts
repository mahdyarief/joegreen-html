/**
 * Allowed Products Integration Tests
 * Covers whitelist listing, whitelist updates, and self-collection toggle updates.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
    listAllowedProductsUseCase,
    updateAllowedProductsUseCase,
    updateAllowedProductSelfCollectionUseCase,
} from '../../../../src/usecases/project'
import { cleanTablesAndReseed } from '../../../setup'
import {
    createTestCustomer,
    createTestProject,
    createTestProjectBsoSetup,
    createTestPanelProduct,
    createTestAccessoryProduct,
    assignProductsToProject,
    enableSelfCollectionForProjectProducts,
} from '../../../fixtures'

describe('AllowedProducts', () => {
    let customer: { id: string }
    let project: { id: string }

    const getDb = () => (global as any).DB_PRIMARY

    const createProjectProducts = async () => {
        const panel = await createTestPanelProduct()
        const accessory = await createTestAccessoryProduct()
        return { panel, accessory }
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
    })

    beforeEach(async () => {
        await cleanTablesAndReseed(
            'tb_project_bso_line_product',
            'tb_project_allowed_product',
            'tb_item',
            'tb_product_master',
            'tb_upload',
            'tb_sequence'
        )
    })

    // ============================================
    // LIST ALLOWED PRODUCTS
    // ============================================
    describe('ListAllowedProducts', () => {
        it('should list all published products with isAllowed flag', async () => {
            const panel = await createTestPanelProduct({ name: 'Test Panel A' })
            const accessory = await createTestAccessoryProduct({ name: 'Test Accessory B' })

            const result = await listAllowedProductsUseCase.execute(project.id, {})

            expect(result.count).toBe(2)
            expect(result.records.length).toBe(2)

            const panelRecord = result.records.find(r => r.code === panel.code)
            expect(panelRecord).toBeDefined()
            expect(panelRecord!.id).toBe(panel.id)
            expect(panelRecord!.category).toBe('PANEL')
            expect(panelRecord!.description).toBeNull()
            expect(panelRecord!.dryWeightPerM2).toBeDefined()
            expect(panelRecord!.isAllowed).toBe(false)
            expect(panelRecord!.selfCollectionEnabled).toBe(false)

            const accessoryRecord = result.records.find(r => r.code === accessory.code)
            expect(accessoryRecord).toBeDefined()
            expect(accessoryRecord!.category).toBe('ACCESSORY')
            expect(accessoryRecord!.description).toBeNull()
            expect(accessoryRecord!.unitWeightKg).toBeDefined()
            expect(accessoryRecord!.isAllowed).toBe(false)
            expect(accessoryRecord!.selfCollectionEnabled).toBe(false)
        })

        it('should return isAllowed=true for allowed products', async () => {
            const { panel, accessory } = await createProjectProducts()

            await updateAllowedProductsUseCase.execute(project.id, {
                add: [panel.id],
            })

            const result = await listAllowedProductsUseCase.execute(project.id, {})

            const panelRecord = result.records.find(r => r.id === panel.id)
            const accessoryRecord = result.records.find(r => r.id === accessory.id)

            expect(panelRecord!.isAllowed).toBe(true)
            expect(accessoryRecord!.isAllowed).toBe(false)
        })

        it('should include selfCollectionEnabled=true for any allowed product with enabled toggle', async () => {
            const { panel, accessory } = await createProjectProducts()

            await assignProductsToProject(project.id, [panel.id, accessory.id])
            await enableSelfCollectionForProjectProducts(project.id, [panel.id, accessory.id])

            const result = await listAllowedProductsUseCase.execute(project.id, {
                isAllowed: 'true',
            })

            const panelRecord = result.records.find(r => r.id === panel.id)
            const accessoryRecord = result.records.find(r => r.id === accessory.id)

            expect(panelRecord!.selfCollectionEnabled).toBe(true)
            expect(accessoryRecord!.selfCollectionEnabled).toBe(true)
        })

        it('should include BSO line summary status without exposing allowed product source', async () => {
            const bsoCustomer = await createTestCustomer()
            const setup = await createTestProjectBsoSetup(bsoCustomer.id, {
                bsoNo: 'BSO-AP-SUM',
                itemNo: 'ITEM-AP-SUM',
            })
            const bsoProject = await createTestProject(bsoCustomer.id, {
                code: 'PRJ-AP-SUM',
                BcBlanketSalesOrderId: setup.bso.id,
            })

            const result = await listAllowedProductsUseCase.execute(bsoProject.id, {
                isAllowed: 'true',
            })

            const record = result.records.find((item) => item.id === setup.product.id) as any
            expect(record).toBeDefined()
            expect('source' in record).toBe(false)
            expect(record.bsoLineCount).toBe(1)
            expect(record.bsoLineSummary).toHaveLength(1)
            expect(record.bsoLineSummary[0]).toEqual({
                bcBlanketOrderNo: setup.bso.no,
                bcBlanketOrderLineNo: setup.bsoLine.lineNo,
                bcBlanketOrderLineItemNo: setup.itemNo,
                lengthMm: setup.lengthMm,
                status: 'ACTIVE',
            })
            expect('quantity' in record.bsoLineSummary[0]).toBe(false)
            expect('outstandingQuantity' in record.bsoLineSummary[0]).toBe(false)
        })

        it('should include inactive BSO lines in allowed product summary with INACTIVE status', async () => {
            const bsoCustomer = await createTestCustomer()
            const setup = await createTestProjectBsoSetup(bsoCustomer.id, {
                bsoNo: 'BSO-AP-INACTIVE',
                itemNo: 'ITEM-AP-INACTIVE',
            })
            const bsoProject = await createTestProject(bsoCustomer.id, {
                code: 'PRJ-AP-INACTIVE',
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

            const result = await listAllowedProductsUseCase.execute(bsoProject.id, {
                isAllowed: 'true',
            })

            const record = result.records.find((item) => item.id === setup.product.id) as any
            expect(record).toBeDefined()
            expect('source' in record).toBe(false)
            expect(record.bsoLineCount).toBe(1)
            expect(record.bsoLineSummary).toEqual([
                {
                    bcBlanketOrderNo: setup.bso.no,
                    bcBlanketOrderLineNo: setup.bsoLine.lineNo,
                    bcBlanketOrderLineItemNo: setup.itemNo,
                    lengthMm: setup.lengthMm,
                    status: 'INACTIVE',
                },
            ])
        })

        it('should filter only allowed products when isAllowed=true', async () => {
            const allowedPanel = await createTestPanelProduct({ name: 'Allowed Panel' })
            await createTestAccessoryProduct({ name: 'Not Allowed Accessory' })

            await updateAllowedProductsUseCase.execute(project.id, {
                add: [allowedPanel.id],
            })

            const result = await listAllowedProductsUseCase.execute(project.id, {
                isAllowed: 'true',
            })

            expect(result.count).toBe(1)
            expect(result.records.length).toBe(1)
            expect(result.records[0].id).toBe(allowedPanel.id)
            expect(result.records[0].isAllowed).toBe(true)
        })

        it('should filter only not-allowed products when isAllowed=false', async () => {
            const allowedPanel = await createTestPanelProduct({ name: 'Allowed Panel' })
            const notAllowedAccessory = await createTestAccessoryProduct({ name: 'Not Allowed Accessory' })

            await updateAllowedProductsUseCase.execute(project.id, {
                add: [allowedPanel.id],
            })

            const result = await listAllowedProductsUseCase.execute(project.id, {
                isAllowed: 'false',
            })

            expect(result.count).toBe(1)
            expect(result.records.length).toBe(1)
            expect(result.records[0].id).toBe(notAllowedAccessory.id)
            expect(result.records[0].isAllowed).toBe(false)
        })

        it('should include description field when product has description', async () => {
            const panelWithDesc = await createTestPanelProduct({
                name: 'Panel with Description',
                description: 'High-quality construction panel',
            })

            const result = await listAllowedProductsUseCase.execute(project.id, {})

            const record = result.records.find(r => r.id === panelWithDesc.id)
            expect(record).toBeDefined()
            expect(record!.description).toBe('High-quality construction panel')
        })

        it('should filter by category', async () => {
            await createTestPanelProduct()
            await createTestAccessoryProduct()

            const result = await listAllowedProductsUseCase.execute(project.id, {
                category: 'PANEL',
            })

            expect(result.count).toBe(1)
            expect(result.records[0].category).toBe('PANEL')
        })

        it('should filter by search (code or name)', async () => {
            await createTestPanelProduct({ name: 'Alpha Panel', thicknessMm: 100 })
            await createTestPanelProduct({ name: 'Beta Panel', thicknessMm: 120 })

            const result = await listAllowedProductsUseCase.execute(project.id, {
                search: 'Alpha',
            })

            expect(result.count).toBe(1)
            expect(result.records[0].name).toContain('Alpha')
        })

        it('should combine category + isAllowed filter', async () => {
            const panel = await createTestPanelProduct({ name: 'Allowed Panel' })
            await createTestAccessoryProduct({ name: 'Allowed Accessory' })

            await updateAllowedProductsUseCase.execute(project.id, {
                add: [panel.id],
            })

            const result = await listAllowedProductsUseCase.execute(project.id, {
                category: 'PANEL',
                isAllowed: 'true',
            })

            expect(result.count).toBe(1)
            expect(result.records.length).toBe(1)
            expect(result.records[0].category).toBe('PANEL')
            expect(result.records[0].isAllowed).toBe(true)
        })

        it('should combine search + isAllowed filter', async () => {
            const allowed = await createTestPanelProduct({ name: 'Alpha Panel', thicknessMm: 100 })
            await createTestPanelProduct({ name: 'Beta Panel', thicknessMm: 120 })

            await updateAllowedProductsUseCase.execute(project.id, {
                add: [allowed.id],
            })

            const result = await listAllowedProductsUseCase.execute(project.id, {
                search: 'Alpha',
                isAllowed: 'true',
            })

            expect(result.count).toBe(1)
            expect(result.records.length).toBe(1)
            expect(result.records[0].name).toContain('Alpha')
            expect(result.records[0].isAllowed).toBe(true)
        })

        it('should paginate results', async () => {
            for (let i = 0; i < 5; i++) {
                await createTestPanelProduct({ name: `Panel ${i}`, thicknessMm: 100 + i * 10 })
            }

            const page1 = await listAllowedProductsUseCase.execute(project.id, {
                page: 1,
                pageSize: 2,
            })

            expect(page1.count).toBe(5)
            expect(page1.records.length).toBe(2)
            expect(page1.page).toBe(1)
            expect(page1.pageSize).toBe(2)
            expect(page1.pageNum).toBe(3)

            const page2 = await listAllowedProductsUseCase.execute(project.id, {
                page: 2,
                pageSize: 2,
            })

            expect(page2.records.length).toBe(2)
            expect(page2.page).toBe(2)
        })

        it('should not list DRAFT or INACTIVE products', async () => {
            await createTestPanelProduct({ status: 'PUBLISHED', thicknessMm: 100 })
            await createTestPanelProduct({ status: 'DRAFT', thicknessMm: 120 })

            const result = await listAllowedProductsUseCase.execute(project.id, {})

            expect(result.count).toBe(1)
            expect(result.records[0].status).toBe('PUBLISHED')
        })

        it('should throw error for non-existent project', async () => {
            await expect(
                listAllowedProductsUseCase.execute('non-existent-id', {})
            ).rejects.toThrow()
        })

        it('should throw validation error for invalid isAllowed value', async () => {
            await expect(
                listAllowedProductsUseCase.execute(project.id, { isAllowed: 'abc' })
            ).rejects.toThrow()
        })
    })

    // ============================================
    // UPDATE ALLOWED PRODUCTS
    // ============================================
    describe('UpdateAllowedProducts', () => {
        it('should add products to allowed list', async () => {
            const { panel, accessory } = await createProjectProducts()

            const result = await updateAllowedProductsUseCase.execute(project.id, {
                add: [panel.id, accessory.id],
            })

            expect(result.addedCount).toBe(2)
            expect(result.removedCount).toBe(0)

            const { ProjectAllowedProduct } = getDb()
            const count = await ProjectAllowedProduct.count({
                where: { ProjectId: project.id },
            })
            expect(count).toBe(2)
        })

        it('should reject manual add/remove for BC-owned projects', async () => {
            const bcCustomer = await createTestCustomer()
            const bcProject = await createTestProject(bcCustomer.id, {
                code: 'BSO-AP-LOCK',
                externalKey: 'BC:BSO:BSO-AP-LOCK',
            })
            const { panel } = await createProjectProducts()

            await expect(
                updateAllowedProductsUseCase.execute(bcProject.id, {
                    add: [panel.id],
                })
            ).rejects.toThrow('Allowed products for this project are managed from Business Central')
        })

        it('should remove products from allowed list', async () => {
            const { panel, accessory } = await createProjectProducts()

            await updateAllowedProductsUseCase.execute(project.id, {
                add: [panel.id, accessory.id],
            })

            const result = await updateAllowedProductsUseCase.execute(project.id, {
                remove: [panel.id],
            })

            expect(result.removedCount).toBe(1)

            const { ProjectAllowedProduct } = getDb()
            const count = await ProjectAllowedProduct.count({
                where: { ProjectId: project.id },
            })
            expect(count).toBe(1)
        })

        it('should handle add and remove in single request', async () => {
            const panel1 = await createTestPanelProduct({ name: 'Panel 1', thicknessMm: 100 })
            const panel2 = await createTestPanelProduct({ name: 'Panel 2', thicknessMm: 120 })
            const panel3 = await createTestPanelProduct({ name: 'Panel 3', thicknessMm: 140 })

            await updateAllowedProductsUseCase.execute(project.id, {
                add: [panel1.id, panel2.id],
            })

            const result = await updateAllowedProductsUseCase.execute(project.id, {
                add: [panel3.id],
                remove: [panel1.id],
            })

            expect(result.addedCount).toBe(1)
            expect(result.removedCount).toBe(1)

            const { ProjectAllowedProduct } = getDb()
            const allowed = await ProjectAllowedProduct.findAll({
                where: { ProjectId: project.id },
            })
            const ids = allowed.map((a: any) => a.ProductMasterId)
            expect(ids).toContain(panel2.id)
            expect(ids).toContain(panel3.id)
            expect(ids).not.toContain(panel1.id)
        })

        it('should ignore duplicates when adding', async () => {
            const panel = await createTestPanelProduct()

            await updateAllowedProductsUseCase.execute(project.id, {
                add: [panel.id],
            })

            const result = await updateAllowedProductsUseCase.execute(project.id, {
                add: [panel.id],
            })

            expect(result.addedCount).toBe(1)

            const { ProjectAllowedProduct } = getDb()
            const count = await ProjectAllowedProduct.count({
                where: { ProjectId: project.id },
            })
            expect(count).toBe(1)
        })

        it('should reject non-PUBLISHED products', async () => {
            const draftPanel = await createTestPanelProduct({ status: 'DRAFT' })

            await expect(
                updateAllowedProductsUseCase.execute(project.id, {
                    add: [draftPanel.id],
                })
            ).rejects.toThrow()
        })

        it('should reject if same ID in add and remove', async () => {
            const panel = await createTestPanelProduct()

            await expect(
                updateAllowedProductsUseCase.execute(project.id, {
                    add: [panel.id],
                    remove: [panel.id],
                })
            ).rejects.toThrow()
        })

        it('should require at least one add or remove', async () => {
            await expect(
                updateAllowedProductsUseCase.execute(project.id, {
                    add: [],
                    remove: [],
                })
            ).rejects.toThrow()
        })

        it('should throw error for non-existent project', async () => {
            const panel = await createTestPanelProduct()

            await expect(
                updateAllowedProductsUseCase.execute('non-existent-id', {
                    add: [panel.id],
                })
            ).rejects.toThrow()
        })
    })

    // ============================================
    // UPDATE SELF COLLECTION FLAG
    // ============================================
    describe('UpdateAllowedProductSelfCollection', () => {
        it('should enable self collection for allowed panel and accessory products', async () => {
            const panel = await createTestPanelProduct({ name: 'Panel A' })
            const accessory = await createTestAccessoryProduct({ name: 'Accessory A' })

            await assignProductsToProject(project.id, [panel.id, accessory.id])

            const result = await updateAllowedProductSelfCollectionUseCase.execute(project.id, {
                items: [
                    { ProductMasterId: panel.id, selfCollectionEnabled: true },
                    { ProductMasterId: accessory.id, selfCollectionEnabled: false },
                ],
            })

            expect(result.updatedCount).toBe(2)

            const { ProjectAllowedProduct } = getDb()
            const rows = await ProjectAllowedProduct.findAll({
                where: { ProjectId: project.id },
                order: [['ProductMasterId', 'ASC']],
            })

            const rowA = rows.find((row: any) => row.ProductMasterId === panel.id)
            const rowB = rows.find((row: any) => row.ProductMasterId === accessory.id)
            expect(rowA.selfCollectionEnabled).toBe(true)
            expect(rowB.selfCollectionEnabled).toBe(false)
        })

        it('should reject when product is not yet allowed for the project', async () => {
            const accessory = await createTestAccessoryProduct()

            await expect(
                updateAllowedProductSelfCollectionUseCase.execute(project.id, {
                    items: [
                        { ProductMasterId: accessory.id, selfCollectionEnabled: true },
                    ],
                })
            ).rejects.toThrow()
        })

        it('should allow PANEL products that are already allowed for the project', async () => {
            const panel = await createTestPanelProduct()
            await assignProductsToProject(project.id, [panel.id])

            const result = await updateAllowedProductSelfCollectionUseCase.execute(project.id, {
                items: [
                    { ProductMasterId: panel.id, selfCollectionEnabled: true },
                ],
            })

            expect(result.updatedCount).toBe(1)

            const { ProjectAllowedProduct } = getDb()
            const row = await ProjectAllowedProduct.findOne({
                where: { ProjectId: project.id, ProductMasterId: panel.id },
            })
            expect(row!.selfCollectionEnabled).toBe(true)
        })

        it('should reject duplicate ProductMasterId in payload', async () => {
            const accessory = await createTestAccessoryProduct()
            await assignProductsToProject(project.id, [accessory.id])

            await expect(
                updateAllowedProductSelfCollectionUseCase.execute(project.id, {
                    items: [
                        { ProductMasterId: accessory.id, selfCollectionEnabled: true },
                        { ProductMasterId: accessory.id, selfCollectionEnabled: false },
                    ],
                })
            ).rejects.toThrow()
        })

        it('should throw error for non-existent project', async () => {
            const accessory = await createTestAccessoryProduct()

            await expect(
                updateAllowedProductSelfCollectionUseCase.execute('non-existent-id', {
                    items: [
                        { ProductMasterId: accessory.id, selfCollectionEnabled: true },
                    ],
                })
            ).rejects.toThrow()
        })
    })
})
