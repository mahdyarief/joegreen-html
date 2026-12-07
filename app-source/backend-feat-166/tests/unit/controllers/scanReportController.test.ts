import { beforeEach, describe, expect, it, vi } from 'vitest'

// Isolate HTTP wiring; route mocks inspect guard registration, not authentication execution.
vi.mock('../../../src/usecases/scanReport/ListScanHistoryUseCase', () => ({ listScanHistoryUseCase: { execute: vi.fn() } }))
vi.mock('../../../src/usecases/dropdown', () => ({ listScanReportUsersDropdownUseCase: { execute: vi.fn() } }))
vi.mock('../../../src/middlewares/AuthMiddleware', () => ({ default: vi.fn((_req: unknown, _res: unknown, next: () => void) => next()) }))
vi.mock('../../../src/middlewares/RequirePermissionMiddleware', () => ({ default: vi.fn(() => (_req: unknown, _res: unknown, next: () => void) => next()) }))
vi.mock('../../../src/middlewares/CacheResponseMiddleware', () => ({ cacheResponse: vi.fn(() => (_req: unknown, _res: unknown, next: () => void) => next()) }))

import ScanReportController from '../../../src/controllers/api/ScanReportController'
import { dropdownController } from '../../../src/controllers/api/DropdownController'
import { listScanHistoryUseCase } from '../../../src/usecases/scanReport/ListScanHistoryUseCase'
import { listScanReportUsersDropdownUseCase } from '../../../src/usecases/dropdown'
import { PERMISSION } from '../../../src/constants/AppConstants'
import { PERMISSION_CODE } from '../../../src/constants/permissions'
import AuthMiddleware from '../../../src/middlewares/AuthMiddleware'
import requirePermission from '../../../src/middlewares/RequirePermissionMiddleware'
import type { ListScanHistoryResult } from '../../../src/types/ScanReport'

const actor = { id: 'trusted-account', RoleId: 'trusted-role' }
/** Minimal response stub exposes only the trusted context and observed JSON envelope. */
const response = () => ({ locals: { userActive: actor }, json: vi.fn() })

beforeEach(() => vi.resetAllMocks())

describe('Scan report controller boundaries', () => {
    it('passes the trusted history actor separately from untrusted query and wraps the result', async () => {
        const controller = new ScanReportController()
        const query = { dateFrom: '2026-10-18', dateTo: '2026-10-18', actor: { id: 'spoofed' } }
        const result = { count: 0, records: [], page: 1, pageSize: 10, pageNum: 0 }
        vi.mocked(listScanHistoryUseCase.execute).mockResolvedValue(result)
        const res = response()
        await controller.handleHistory({ query } as any, res as any)
        expect(listScanHistoryUseCase.execute).toHaveBeenCalledExactlyOnceWith({ query, actor })
        expect(res.json).toHaveBeenCalledWith({ message: expect.any(String), data: result })
    })

    it('passes the trusted dropdown actor and returns the existing dropdown envelope', async () => {
        const query = { userId: 'selected-account', permissions: ['spoofed'] }
        const result = [{ id: 'selected-account', fullName: 'Rian' }]
        vi.mocked(listScanReportUsersDropdownUseCase.execute).mockResolvedValue(result)
        const res = response()
        await dropdownController.listScanReportUsers({ query } as any, res as any)
        expect(listScanReportUsersDropdownUseCase.execute).toHaveBeenCalledExactlyOnceWith({ query, actor })
        expect(res.json).toHaveBeenCalledWith({ message: expect.any(String), data: result })
    })

    it('preserves activity snapshot quantity and existing product identity in the HTTP envelope', async () => {
        const result: ListScanHistoryResult = {
            count: 1, page: 1, pageSize: 10, pageNum: 1,
            records: [{
                activityId: 125, movementId: 50, createdAt: '2026-10-18T07:12:00.000Z',
                movementType: 'IN', piecesCount: 5, user: null,
                bundle: { id: 'bundle', bundleCode: 'BUNDLE-1' },
                batch: { id: 'batch', batchCode: 'BATCH-1' },
                item: { id: 'item', itemCode: 'ITEM-1', name: 'Wall Panel' },
            }],
        }
        vi.mocked(listScanHistoryUseCase.execute).mockResolvedValue(result)
        const res = response()
        await new ScanReportController().handleHistory({ query: {} } as any, res as any)
        expect(res.json).toHaveBeenCalledWith({ message: expect.any(String), data: result })
    })

    it('propagates a forbidden history result without returning fabricated success', async () => {
        const error = { num: 403, isApiError: true, message: 'Denied' }
        vi.mocked(listScanHistoryUseCase.execute).mockRejectedValue(error)
        const res = response()
        await expect(new ScanReportController().handleHistory({ query: {} } as any, res as any)).rejects.toBe(error)
        expect(res.json).not.toHaveBeenCalled()
    })

    it('registers authenticated history Any(All, Own) and All-only dropdown route guards', async () => {
        const { default: historyRouter } = await import('../../../src/routes/v1/ScanReportRouter')
        const { default: dropdownRouter } = await import('../../../src/routes/v1/DropdownRouter')
        const permission = PERMISSION_CODE.INVENTORY.SCAN_REPORT
        expect(requirePermission).toHaveBeenCalledWith([permission.READ_ALL, permission.READ_OWN], PERMISSION.CHECK_MODE.ANY)
        expect(requirePermission).toHaveBeenCalledWith(permission.READ_ALL)
        for (const [router, path] of [[historyRouter, '/scan-reports/history'], [dropdownRouter, '/dropdown/scan-report-users']] as const) {
            const route = router.stack.find((layer) => layer.route?.path === path)!.route!
            expect(route.methods.get).toBe(true)
            expect(route.stack).toHaveLength(3)
            expect(route.stack[0].handle).toBe(AuthMiddleware)
        }
    })
})
