import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../src/usecases/stockReport/GetStockReportSummaryUseCase', () => ({ getStockReportSummaryUseCase: { execute: vi.fn() } }))
vi.mock('../../../src/usecases/stockReport/ListStockReportBatchesUseCase', () => ({ listStockReportBatchesUseCase: { execute: vi.fn() } }))
vi.mock('../../../src/middlewares/AuthMiddleware', () => ({ default: vi.fn((_req: unknown, _res: unknown, next: () => void) => next()) }))
vi.mock('../../../src/middlewares/RequirePermissionMiddleware', () => ({ default: vi.fn(() => (_req: unknown, _res: unknown, next: () => void) => next()) }))

import StockReportController from '../../../src/controllers/api/StockReportController'
import { getStockReportSummaryUseCase } from '../../../src/usecases/stockReport/GetStockReportSummaryUseCase'
import { listStockReportBatchesUseCase } from '../../../src/usecases/stockReport/ListStockReportBatchesUseCase'
import { PERMISSION_CODE } from '../../../src/constants/permissions'
import AuthMiddleware from '../../../src/middlewares/AuthMiddleware'
import requirePermission from '../../../src/middlewares/RequirePermissionMiddleware'

const actor = { id: 'trusted-account', RoleId: 'trusted-role' }
const response = () => ({ locals: { userActive: actor }, json: vi.fn() })

beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getStockReportSummaryUseCase.execute).mockReset()
    vi.mocked(listStockReportBatchesUseCase.execute).mockReset()
})

describe('Stock Report HTTP boundaries', () => {
    it('passes trusted actor separately and preserves nullable/over-plan summary values', async () => {
        const query = { dateFrom: '2026-10-01', dateTo: '2026-10-07', actor: { id: 'spoofed' } }
        for (const result of [
            { plannedBundles: 4, scannedInBundles: 6, notScannedBundles: 0, percentageScanned: 150 },
            { plannedBundles: 0, scannedInBundles: 3, notScannedBundles: 0, percentageScanned: null },
        ]) {
            vi.mocked(getStockReportSummaryUseCase.execute).mockResolvedValueOnce(result)
            const res = response()
            await new StockReportController().handleSummary({ query } as any, res as any)
            expect(getStockReportSummaryUseCase.execute).toHaveBeenLastCalledWith({ query, actor })
            expect(res.json).toHaveBeenCalledWith({ message: expect.any(String), data: result })
        }
    })

    it('preserves an empty beyond-last page and its actual count', async () => {
        const query = { dateFrom: '2026-10-01', dateTo: '2026-10-07', page: '2' }
        const result = { count: 1, records: [], page: 2, pageSize: 10, pageNum: 1 }
        vi.mocked(listStockReportBatchesUseCase.execute).mockResolvedValue(result)
        const res = response()
        await new StockReportController().handleBatches({ query } as any, res as any)
        expect(listStockReportBatchesUseCase.execute).toHaveBeenCalledExactlyOnceWith({ query, actor })
        expect(res.json).toHaveBeenCalledWith({ message: expect.any(String), data: result })
    })

    it.each([403, 500])('propagates %i without fake success for either endpoint', async (num) => {
        const error = { num, isApiError: true, message: 'Rejected' }
        vi.mocked(getStockReportSummaryUseCase.execute).mockRejectedValue(error)
        vi.mocked(listStockReportBatchesUseCase.execute).mockRejectedValue(error)
        const controller = new StockReportController()
        for (const handler of [controller.handleSummary.bind(controller), controller.handleBatches.bind(controller)]) {
            const res = response()
            await expect(handler({ query: {} } as any, res as any)).rejects.toBe(error)
            expect(res.json).not.toHaveBeenCalled()
        }
    })

    it('registers exactly two authenticated GET routes with the same dedicated permission', async () => {
        const { default: router } = await import('../../../src/routes/v1/StockReportRouter')
        expect(requirePermission).toHaveBeenCalledTimes(2)
        expect(requirePermission).toHaveBeenNthCalledWith(1, PERMISSION_CODE.INVENTORY.STOCK_REPORT.READ)
        expect(requirePermission).toHaveBeenNthCalledWith(2, PERMISSION_CODE.INVENTORY.STOCK_REPORT.READ)
        expect(router.stack).toHaveLength(2)
        for (const path of ['/stock-reports/summary', '/stock-reports/batches']) {
            const route = router.stack.find((layer) => layer.route?.path === path)!.route!
            expect(route.methods.get).toBe(true)
            expect(route.stack).toHaveLength(3)
            expect(route.stack[0].handle).toBe(AuthMiddleware)
        }
    })
})
