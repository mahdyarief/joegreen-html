import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getStockMovementRetryActions } from '../../../../src/usecases/bcIntegration/logCenter/StockMovementRetryActionsHelper'
import { ListBcIntegrationLogsUseCase } from '../../../../src/usecases/bcIntegration/logCenter/ListBcIntegrationLogsUseCase'
import { GetBcIntegrationLogDetailUseCase } from '../../../../src/usecases/bcIntegration/logCenter/GetBcIntegrationLogDetailUseCase'
import type { BcIntegrationRunRow } from '../../../../src/usecases/bcIntegration/logCenter/BcIntegrationLogCenterHelpers'

const run = {
    id: 1, sourceId: '1', sourceType: 'STOCK_MOVEMENT', direction: 'EORDERING_TO_BC',
    domain: 'PRODUCTION_ENTRY', action: 'PUSH', status: 'FAILED', retryable: true,
    referenceType: 'OUTBOX', referenceId: '321', triggerType: 'EVENT', context: null,
    createdAt: new Date(), updatedAt: new Date(), startedAt: null, finishedAt: null,
} as BcIntegrationRunRow
const box = { id: 321, sourceId: '1', sourceType: 'STOCK_MOVEMENT', flowType: 'PRODUCTION_ENTRY', status: 'FAILED' }
const db = { StockMovement: { findAll: vi.fn() }, BcIntegrationOutbox: { findAll: vi.fn() }, sequelize: { query: vi.fn() } }
beforeEach(() => {
    vi.resetAllMocks()
    vi.stubGlobal('DB_PRIMARY', db)
    db.StockMovement.findAll.mockResolvedValue([{ id: 1, UndoOfStockMovementId: null }])
    db.BcIntegrationOutbox.findAll.mockResolvedValue([box])
})
afterEach(() => vi.unstubAllGlobals())

describe('Current Stock Movement retry actions', () => {
    const active = new Map([['1', { isUndone: false, isCompensation: false }]])

    it.each(['PENDING', 'FAILED', 'RETRY_SCHEDULED', 'PROCESSING', 'SUCCESS', 'CANCELLED'])('uses current outbox %s, not only historical failure', (status) => {
        const action = getStockMovementRetryActions(run, active, { ...box, status })
        expect(action.canRetry).toBe(['PENDING', 'FAILED', 'RETRY_SCHEDULED'].includes(status))
        expect(action.retryDisabledReason === null).toBe(action.canRetry)
    })

    it('denies missing, undone, compensation or mismatched source/outbox state', () => {
        expect(getStockMovementRetryActions(run, new Map(), box).canRetry).toBe(false)
        expect(getStockMovementRetryActions(run, new Map([['1', { isUndone: true, isCompensation: false }]]), box).canRetry).toBe(false)
        expect(getStockMovementRetryActions(run, new Map([['1', { isUndone: false, isCompensation: true }]]), box).canRetry).toBe(false)
        expect(getStockMovementRetryActions(run, active, null).canRetry).toBe(false)
        expect(getStockMovementRetryActions(run, active, { ...box, sourceId: '2' }).canRetry).toBe(false)
    })

    it('preserves unrelated domain and run-state restrictions', () => {
        expect(getStockMovementRetryActions({ ...run, domain: 'SO_STAGING' }, new Map(), null).canRetry).toBe(true)
        expect(getStockMovementRetryActions({ ...run, status: 'SUCCESS' }, active, box).canRetry).toBe(false)
        expect(getStockMovementRetryActions({ ...run, retryable: false }, active, box).canRetry).toBe(false)
    })

    it.each([1, 100])('uses two page-enrichment reads for %s logs without row-by-row lookup', async (size) => {
        db.sequelize.query.mockImplementation(async (sql: string) => sql.includes('COUNT(*)')
            ? [{ count: size }]
            : Array.from({ length: size }, (_, index) => ({ ...run, id: index + 1 })))
        const result = await new ListBcIntegrationLogsUseCase().execute({ pageSize: 100 })
        expect(result.records).toHaveLength(size)
        expect(db.sequelize.query).toHaveBeenCalledTimes(2)
        expect(db.StockMovement.findAll).toHaveBeenCalledTimes(1)
        expect(db.BcIntegrationOutbox.findAll).toHaveBeenCalledTimes(1)
        expect(result.records.every((record) => record.actions.canRetry)).toBe(true)
        expect(db.BcIntegrationOutbox.findAll.mock.calls[0][0].attributes).not.toContain('requestPayload')
        expect(db.BcIntegrationOutbox.findAll.mock.calls[0][0].attributes).not.toContain('responsePayload')
    })

    it('reuses detail outbox without a second fetch and reflects cancelled/undone state', async () => {
        db.sequelize.query.mockImplementation(async (sql: string) => {
            if (sql.includes('FROM tb_bc_integration_runs')) return [run]
            if (sql.includes('FROM tb_bc_integration_outbox')) return [{ ...box, status: 'CANCELLED' }]
            return []
        })
        db.StockMovement.findAll.mockResolvedValue([{ id: 1, UndoOfStockMovementId: null }, { id: 2, UndoOfStockMovementId: 1 }])
        const result = await new GetBcIntegrationLogDetailUseCase().execute({ runId: 1 })
        expect(result.run.actions).toMatchObject({ canRetry: false, retryDisabledReason: expect.any(String) })
        expect(db.BcIntegrationOutbox.findAll).not.toHaveBeenCalled()
        expect(db.sequelize.query.mock.calls.filter(([sql]) => sql.includes('FROM tb_bc_integration_outbox'))).toHaveLength(1)
        expect(result.details.outbox?.status).toBe('CANCELLED')
    })
})
