/**
 * ListItems Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { listItemsUseCase } from '../../../../src/usecases/item/ListItemsUseCase'
import { createItemUseCase } from '../../../../src/usecases/item'
import { cleanTablesAndReseed } from '../../../setup'
import {
    createTestPanelProduct,
    createTestAccessoryProduct,
} from '../../../fixtures'

describe('ListItems', () => {
    beforeEach(async () => {
        await cleanTablesAndReseed('tb_item', 'tb_product_master', 'tb_sequence')
    })

    const seedPanelItem = async (
        overrides: Parameters<typeof createTestPanelProduct>[0] = {},
        lengthMm = 3000
    ) => {
        const product = await createTestPanelProduct(overrides)
        const item = await createItemUseCase.execute({
            ProductMasterId: product.id,
            lengthMm,
        })
        return { product, item }
    }

    const seedAccessoryItem = async (
        overrides: Parameters<typeof createTestAccessoryProduct>[0] = {}
    ) => {
        const product = await createTestAccessoryProduct(overrides)
        const item = await createItemUseCase.execute({
            ProductMasterId: product.id,
            lengthMm: null,
        })
        return { product, item }
    }

    it('should list items with product master info and totalAreaM2', async () => {
        const { product: panel, item: panelItem } = await seedPanelItem({ widthMm: 600 }, 3000)
        await seedAccessoryItem()

        const { Item } = (global as any).DB_PRIMARY
        await Item.update({ stockPcs: 2 }, { where: { id: panelItem.id } })

        const result = await listItemsUseCase.execute({ page: 1, pageSize: 10 })

        expect(result.count).toBe(2)
        expect(result.records.length).toBe(2)

        const panelRecord = result.records.find((r) => r.id === panelItem.id)!
        expect(panelRecord.totalAreaM2).toBeCloseTo(3.6, 6) // 0.6 * 3.0 * 2
        expect(panelRecord.ProductMaster).toBeDefined()
        expect(panelRecord.ProductMaster.id).toBe(panel.id)
    })

    it('should filter by category', async () => {
        await seedPanelItem()
        await seedAccessoryItem()

        const result = await listItemsUseCase.execute({
            category: 'PANEL',
            page: 1,
            pageSize: 10,
        })

        expect(result.count).toBe(1)
        expect(result.records[0].ProductMaster.category).toBe('PANEL')
    })

    it('should filter by search (itemCode)', async () => {
        const { item: created } = await seedPanelItem({ panelType: 'XS' }, 3000)

        const result = await listItemsUseCase.execute({
            search: created.itemCode,
            page: 1,
            pageSize: 10,
        })

        expect(result.count).toBe(1)
        expect(result.records[0].itemCode).toBe(created.itemCode)
    })

    it('should filter lowStockOnly', async () => {
        const { item: lowItem } = await seedPanelItem()

        const { Item } = (global as any).DB_PRIMARY
        await Item.update({ stockPcs: 1 }, { where: { id: lowItem.id } })

        const result = await listItemsUseCase.execute({
            lowStockOnly: true,
            page: 1,
            pageSize: 10,
        })

        expect(result.count).toBe(1)
        expect(result.records[0].id).toBe(lowItem.id)
    })

    it('should paginate results', async () => {
        await seedPanelItem()
        await seedAccessoryItem()

        const page1 = await listItemsUseCase.execute({ page: 1, pageSize: 1 })
        const page2 = await listItemsUseCase.execute({ page: 2, pageSize: 1 })

        expect(page1.count).toBe(2)
        expect(page1.records.length).toBe(1)
        expect(page1.page).toBe(1)
        expect(page1.pageSize).toBe(1)
        expect(page1.pageNum).toBe(2)

        expect(page2.count).toBe(2)
        expect(page2.records.length).toBe(1)
        expect(page2.page).toBe(2)
        expect(page2.pageNum).toBe(2)
    })
})
