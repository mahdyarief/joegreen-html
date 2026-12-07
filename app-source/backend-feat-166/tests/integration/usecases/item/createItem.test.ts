/**
 * CreateItem Integration Tests
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { createItemUseCase } from '../../../../src/usecases/item'
import { ITEM } from '../../../../src/constants/AppConstants'
import { cleanTablesAndReseed } from '../../../setup'
import {
    createTestPanelProduct,
    createTestAccessoryProduct,
} from '../../../fixtures'

describe('CreateItem', () => {
    beforeEach(async () => {
        await cleanTablesAndReseed('tb_item', 'tb_product_master', 'tb_sequence')
    })

    const createPanelItem = async (
        productOverrides: Parameters<typeof createTestPanelProduct>[0],
        lengthMm = 3000
    ) => {
        const product = await createTestPanelProduct(productOverrides)
        const item = await createItemUseCase.execute({
            ProductMasterId: product.id,
            lengthMm,
        })
        return { product, item }
    }

    it('should create PANEL item with generated itemCode', async () => {
        const { item: result } = await createPanelItem({ panelType: 'XS' }, 3000)

        expect(result.id).toBeDefined()
        expect(result.itemCode).toMatch(/^PS/)
    })

    it('should create ACCESSORY item using product master code', async () => {
        const product = await createTestAccessoryProduct()

        const result = await createItemUseCase.execute({
            ProductMasterId: product.id,
            lengthMm: null,
        })

        expect(result.id).toBeDefined()
        expect(result.itemCode).toBe(product.code)
    })

    it('should return existing item when itemCode already exists', async () => {
        const product = await createTestPanelProduct({ panelType: 'XS' })
        const first = await createItemUseCase.execute({
            ProductMasterId: product.id,
            lengthMm: 3000,
        })
        const second = await createItemUseCase.execute({
            ProductMasterId: product.id,
            lengthMm: 3000,
        })

        expect(second.id).toBe(first.id)
        expect(second.itemCode).toBe(first.itemCode)
    })

    it('should reject when product is not published', async () => {
        const product = await createTestPanelProduct({ panelType: 'XS', status: 'DRAFT' })

        await expect(
            createItemUseCase.execute({
                ProductMasterId: product.id,
                lengthMm: 3000,
            })
        ).rejects.toThrow()
    })

    it('should reject accessory when length is provided', async () => {
        const product = await createTestAccessoryProduct()

        await expect(
            createItemUseCase.execute({
                ProductMasterId: product.id,
                lengthMm: 1000,
            })
        ).rejects.toThrow()
    })

    it('should reject panel when length is out of range', async () => {
        const product = await createTestPanelProduct({
            minLengthMm: 1000,
            maxLengthMm: 3000,
            lengthStepMm: 100,
        })

        await expect(
            createItemUseCase.execute({
                ProductMasterId: product.id,
                lengthMm: 900,
            })
        ).rejects.toThrow()
    })

    // The item code reserves 4 digits for the length. Anything above
    // ITEM.MAX_PANEL_LENGTH_MM would need five and produce a malformed code,
    // because padStart does not truncate.
    it('should accept a panel length at the item code ceiling', async () => {
        const product = await createTestPanelProduct({
            minLengthMm: 1000,
            maxLengthMm: ITEM.MAX_PANEL_LENGTH_MM,
            lengthStepMm: 1,
        })

        const item = await createItemUseCase.execute({
            ProductMasterId: product.id,
            lengthMm: ITEM.MAX_PANEL_LENGTH_MM,
        })

        expect(item.itemCode).toContain(String(ITEM.MAX_PANEL_LENGTH_MM))
    })

    it('should reject a panel length above the item code ceiling', async () => {
        const product = await createTestPanelProduct({
            minLengthMm: 1000,
            maxLengthMm: ITEM.MAX_PANEL_LENGTH_MM,
            lengthStepMm: 1,
        })

        await expect(
            createItemUseCase.execute({
                ProductMasterId: product.id,
                lengthMm: ITEM.MAX_PANEL_LENGTH_MM + 1,
            })
        ).rejects.toThrow()
    })
})
