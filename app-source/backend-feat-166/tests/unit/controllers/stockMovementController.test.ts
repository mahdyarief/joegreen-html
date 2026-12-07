import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../src/usecases/stockMovement', () => ({
    listStockMovementsUseCase: { execute: vi.fn() },
    stockInUseCase: { execute: vi.fn() },
    stockOutUseCase: { execute: vi.fn() },
    stockOutManualUseCase: { execute: vi.fn() },
    retryBcProductionEntryUseCase: { execute: vi.fn() },
    previewStockMovementUndoUseCase: { execute: vi.fn() },
    undoStockMovementUseCase: { execute: vi.fn() },
    backfillStockMovementCodesUseCase: { execute: vi.fn() },
}))

import StockMovementController from '../../../src/controllers/api/StockMovementController'
import {
    stockInUseCase,
    stockOutManualUseCase,
    stockOutUseCase,
    listStockMovementsUseCase,
    previewStockMovementUndoUseCase,
    undoStockMovementUseCase,
    backfillStockMovementCodesUseCase,
} from '../../../src/usecases/stockMovement'

/** Build the minimal authenticated Express response used by controller tests. */
function mockResponse(accountId: string) {
    return {
        locals: { userActive: { id: accountId, RoleId: 'trusted-role-id' } },
        status: vi.fn().mockReturnThis(),
        json: vi.fn().mockReturnThis(),
    }
}

describe('StockMovementController actor and envelope propagation', () => {
    const controller = new StockMovementController()
    const accountId = '01947b99-3333-7890-a1b2-c3d4e5f67890'

    beforeEach(() => {
        vi.clearAllMocks()
        vi.mocked(stockInUseCase.execute).mockResolvedValue({} as any)
        vi.mocked(stockOutUseCase.execute).mockResolvedValue({} as any)
        vi.mocked(stockOutManualUseCase.execute).mockResolvedValue({} as any)
    })

    it('should pass authenticated account to Stock In use case', async () => {
        const body = { bundleIds: ['bundle-id'] }
        const res = mockResponse(accountId)

        await controller.handleStockIn({ body } as any, res as any)

        expect(stockInUseCase.execute).toHaveBeenCalledWith({
            data: body,
            CreatedByAccountId: accountId,
        })
    })

    it('should pass authenticated account to deprecated Stock Out use case', async () => {
        const body = { orderId: 1, bundleIds: ['bundle-id'] }
        const res = mockResponse(accountId)

        await controller.handleStockOut({ body } as any, res as any)

        expect(stockOutUseCase.execute).toHaveBeenCalledWith({
            data: body,
            CreatedByAccountId: accountId,
        })
    })

    it('should pass authenticated account to Stock Out Manual use case', async () => {
        const body = { bundleIds: ['bundle-id'] }
        const res = mockResponse(accountId)

        await controller.handleStockOutManual({ body } as any, res as any)

        expect(stockOutManualUseCase.execute).toHaveBeenCalledWith({
            data: body,
            CreatedByAccountId: accountId,
        })
    })

    it('passes trusted actor context to history rather than query permission claims', async () => {
        const query = { permissions: ['inventory.stock_movement.undo'] }
        const res = mockResponse(accountId)
        vi.mocked(listStockMovementsUseCase.execute).mockResolvedValue({} as any)
        await controller.handleReadAll({ query } as any, res as any)
        expect(listStockMovementsUseCase.execute).toHaveBeenCalledWith(query, res.locals.userActive)
    })

    it('returns a blocked preview as a normal 200 envelope', async () => {
        const res = mockResponse(accountId)
        const result = { eligibility: { canUndo: false, blockedReasonCode: 'INSUFFICIENT_STOCK', blockedReasonMessage: 'Blocked' } }
        vi.mocked(previewStockMovementUndoUseCase.execute).mockResolvedValue(result as any)
        await controller.handleUndoPreview({ params: { stockMovementId: '123' } } as any, res as any)
        expect(previewStockMovementUndoUseCase.execute).toHaveBeenCalledWith({ stockMovementId: '123', actor: res.locals.userActive })
        expect(res.status).not.toHaveBeenCalled()
        expect(res.json).toHaveBeenCalledWith({ message: expect.any(String), data: result })
    })

    it('returns 201 only after successful undo, using the trusted actor', async () => {
        const res = mockResponse(accountId)
        const body = { reasonCode: 'OTHER', note: null, actor: { id: 'spoofed' } }
        const result = { movement: { id: 124 }, undoOf: { id: 123 } }
        vi.mocked(undoStockMovementUseCase.execute).mockResolvedValue(result as any)
        await controller.handleUndo({ params: { stockMovementId: '123' }, body } as any, res as any)
        expect(undoStockMovementUseCase.execute).toHaveBeenCalledWith({ stockMovementId: '123', data: body, actor: res.locals.userActive })
        expect(res.status).toHaveBeenCalledWith(201)
        expect(res.json).toHaveBeenCalledWith({ message: expect.any(String), data: result })
    })

    it('passes backfill through the trusted actor boundary and preserves processedCount', async () => {
        const res = mockResponse(accountId)
        vi.mocked(backfillStockMovementCodesUseCase.execute).mockResolvedValue({ processedCount: 0 })
        await controller.handleBackfillCodes({ body: { limit: 100 } } as any, res as any)
        expect(backfillStockMovementCodesUseCase.execute).toHaveBeenCalledWith({ data: { limit: 100 }, actor: res.locals.userActive })
        expect(res.json).toHaveBeenCalledWith({ message: expect.any(String), data: { processedCount: 0 } })
    })

    it('does not turn a use case failure into a success response', async () => {
        const res = mockResponse(accountId)
        const error = { isApiError: true, num: 409, message: 'Already undone', code: 'ALREADY_UNDONE' }
        vi.mocked(undoStockMovementUseCase.execute).mockRejectedValue(error)
        await expect(controller.handleUndo({ params: { stockMovementId: '123' }, body: { reasonCode: 'OTHER' } } as any, res as any)).rejects.toEqual(error)
        expect(res.status).not.toHaveBeenCalled()
        expect(res.json).not.toHaveBeenCalled()
    })
})
