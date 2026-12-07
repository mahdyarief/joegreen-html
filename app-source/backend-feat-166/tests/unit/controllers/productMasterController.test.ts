import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../src/usecases/productMaster', () => ({
    createProductMasterUseCase: { execute: vi.fn() },
    getProductMasterUseCase: { execute: vi.fn() },
    listProductMastersUseCase: { execute: vi.fn() },
    updateProductMasterUseCase: { execute: vi.fn() },
    softDeleteProductMasterUseCase: { execute: vi.fn() },
    bulkSoftDeleteProductMasterUseCase: { execute: vi.fn() },
    restoreProductMasterUseCase: { execute: vi.fn() },
    bulkRestoreProductMasterUseCase: { execute: vi.fn() },
}))

import config from '../../../src/config/AllConfig'
import ProductMasterController from '../../../src/controllers/api/ProductMasterController'
import {
    bulkRestoreProductMasterUseCase,
    bulkSoftDeleteProductMasterUseCase,
    createProductMasterUseCase,
    getProductMasterUseCase,
    restoreProductMasterUseCase,
    softDeleteProductMasterUseCase,
} from '../../../src/usecases/productMaster'

function mockResponse() {
    return {
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
    }
}

describe('ProductMasterController admin feature flags', () => {
    const controller = new ProductMasterController()

    beforeEach(() => {
        vi.clearAllMocks()
        config.env.PRODUCT_MASTER_ADMIN_CREATE_ENABLED = false
        config.env.PRODUCT_MASTER_ADMIN_DELETE_ENABLED = false
    })

    it('rejects product master create when PRODUCT_MASTER_ADMIN_CREATE_ENABLED is false', async () => {
        await expect(
            controller.handleCreate({ body: {} } as any, mockResponse() as any),
        ).rejects.toMatchObject({ num: 403 })

        expect(createProductMasterUseCase.execute).not.toHaveBeenCalled()
    })

    it('allows product master create when PRODUCT_MASTER_ADMIN_CREATE_ENABLED is true', async () => {
        config.env.PRODUCT_MASTER_ADMIN_CREATE_ENABLED = true
        vi.mocked(createProductMasterUseCase.execute).mockResolvedValue({
            id: 'product-master-id',
            code: 'PC0704008600XXXXN00',
        })

        const res = mockResponse()
        const body = { category: 'PANEL', name: 'Panel 70' }

        await controller.handleCreate({ body } as any, res as any)

        expect(createProductMasterUseCase.execute).toHaveBeenCalledWith(body)
        expect(res.status).toHaveBeenCalledWith(201)
        expect(res.json).toHaveBeenCalled()
    })

    it('allows product master read when PRODUCT_MASTER_ADMIN_DELETE_ENABLED is false', async () => {
        vi.mocked(getProductMasterUseCase.execute).mockResolvedValue({ id: 'product-master-id' } as any)
        const res = mockResponse()

        await controller.handleRead(
            { params: { id: 'product-master-id' }, query: {} } as any,
            res as any,
        )

        expect(getProductMasterUseCase.execute).toHaveBeenCalledWith('product-master-id', 'active')
        expect(res.json).toHaveBeenCalled()
    })

    it('rejects product master delete lifecycle actions when PRODUCT_MASTER_ADMIN_DELETE_ENABLED is false', async () => {
        await expect(
            controller.handleDelete({ params: { id: 'product-master-id' } } as any, mockResponse() as any),
        ).rejects.toMatchObject({ num: 403 })

        await expect(
            controller.handleBulkDelete({ body: { ids: ['product-master-id'] } } as any, mockResponse() as any),
        ).rejects.toMatchObject({ num: 403 })

        await expect(
            controller.handleRestore({ params: { id: 'product-master-id' } } as any, mockResponse() as any),
        ).rejects.toMatchObject({ num: 403 })

        await expect(
            controller.handleBulkRestore({ body: { ids: ['product-master-id'] } } as any, mockResponse() as any),
        ).rejects.toMatchObject({ num: 403 })

        expect(softDeleteProductMasterUseCase.execute).not.toHaveBeenCalled()
        expect(bulkSoftDeleteProductMasterUseCase.execute).not.toHaveBeenCalled()
        expect(restoreProductMasterUseCase.execute).not.toHaveBeenCalled()
        expect(bulkRestoreProductMasterUseCase.execute).not.toHaveBeenCalled()
    })
})
