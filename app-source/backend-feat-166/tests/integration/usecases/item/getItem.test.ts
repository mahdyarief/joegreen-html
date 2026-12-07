/**
 * GetItem Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { getItemUseCase } from '../../../../src/usecases/item/GetItemUseCase'
import { createItemUseCase } from '../../../../src/usecases/item'
import { cleanTablesAndReseed } from '../../../setup'
import {
    createTestPanelProduct,
    createTestAccessoryProduct,
} from '../../../fixtures'

describe('GetItem', () => {
    beforeEach(async () => {
        await cleanTablesAndReseed('tb_item', 'tb_product_master', 'tb_sequence')
    })

    it('should return item with product master info and totalAreaM2', async () => {
        const panel = await createTestPanelProduct({ widthMm: 600 })
        const created = await createItemUseCase.execute({
            ProductMasterId: panel.id,
            lengthMm: 3000,
        })

        const { Item } = (global as any).DB_PRIMARY
        await Item.update({ stockPcs: 2 }, { where: { id: created.id } })

        const result = await getItemUseCase.execute(created.id)

        expect(result.id).toBe(created.id)
        expect(result.ProductMaster).toBeDefined()
        expect(result.ProductMaster.id).toBe(panel.id)
        expect(result.totalAreaM2).toBeCloseTo(3.6, 6)
    })

    it('should return accessory item with totalAreaM2 null', async () => {
        const accessory = await createTestAccessoryProduct()
        const created = await createItemUseCase.execute({
            ProductMasterId: accessory.id,
            lengthMm: null,
        })

        const result = await getItemUseCase.execute(created.id)

        expect(result.id).toBe(created.id)
        expect(result.ProductMaster.category).toBe('ACCESSORY')
        expect(result.totalAreaM2).toBeNull()
    })

    it('should throw when item not found', async () => {
        await expect(getItemUseCase.execute('00000000-0000-0000-0000-000000000000')).rejects.toThrow()
    })
})
