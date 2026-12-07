import { Op, type Transaction } from 'sequelize'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { installMockBcIntegrationRunDb } from '../../../mocks/MockBcIntegrationRun'

const mocks = vi.hoisted(() => ({
    alert: vi.fn(),
    fireAndForget: vi.fn(),
    logError: vi.fn(),
}))

vi.mock('../../../../src/helpers/LarkAlertHelper', () => ({
    sendBcQueueEnqueueFailedAlert: mocks.alert,
}))
vi.mock('../../../../src/helpers/SafeExecute', () => ({
    fireAndForget: mocks.fireAndForget,
}))
vi.mock('../../../../src/telemetry/logger', () => ({
    logError: mocks.logError,
}))

import { BcIntegrationRunWriterUseCase } from '../../../../src/usecases/bcIntegration/run/BcIntegrationRunWriterUseCase'

describe('BcIntegrationRunWriterUseCase enqueue alert', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        installMockBcIntegrationRunDb()
        mocks.alert.mockResolvedValue(undefined)
        mocks.fireAndForget.mockImplementation((_context: string, fn: () => unknown) => {
            try {
                void Promise.resolve(fn()).catch(() => undefined)
            } catch {
                // Matches production isolation for synchronous notification failures.
            }
        })
    })

    it('returns a successful enqueue result without writing failure state', async () => {
        const writer = new BcIntegrationRunWriterUseCase()

        await expect(writer.executeEnqueue(
            {
                runId: 103,
                queueName: 'BC_ITEM_IMPORT',
                domain: 'ITEM',
            },
            async () => ({ id: 'job-103' })
        )).resolves.toEqual({ id: 'job-103' })

        expect((global as any).DB_PRIMARY.BcIntegrationRun.update).not.toHaveBeenCalled()
        expect(mocks.alert).not.toHaveBeenCalled()
    })

    it('marks a failed enqueue centrally and rethrows the original error', async () => {
        const writer = new BcIntegrationRunWriterUseCase()
        const originalError = new Error('Redis enqueue unavailable')

        await expect(writer.executeEnqueue(
            {
                runId: 104,
                queueName: 'BC_ITEM_IMPORT',
                domain: 'ITEM',
            },
            async () => { throw originalError }
        )).rejects.toBe(originalError)

        expect((global as any).DB_PRIMARY.BcIntegrationRun.update).toHaveBeenCalledWith(
            expect.objectContaining({
                status: 'FAILED',
                lastErrorCode: 'QUEUE_ENQUEUE_FAILED',
                lastErrorMessage: 'Redis enqueue unavailable',
            }),
            expect.objectContaining({ where: expect.objectContaining({ id: 104 }) })
        )
        expect(mocks.alert).toHaveBeenCalledWith(expect.objectContaining({
            runId: '104',
            queueName: 'BC_ITEM_IMPORT',
            domain: 'ITEM',
        }))
    })

    it('preserves the enqueue error when failure persistence also fails', async () => {
        const writer = new BcIntegrationRunWriterUseCase()
        const enqueueError = new Error('Redis enqueue unavailable')
        const persistenceError = new Error('Integration Run update unavailable')
        ;(global as any).DB_PRIMARY.BcIntegrationRun.update.mockRejectedValueOnce(persistenceError)

        await expect(writer.executeEnqueue(
            {
                runId: 109,
                queueName: 'BC_ITEM_IMPORT',
                domain: 'ITEM',
            },
            async () => { throw enqueueError }
        )).rejects.toBe(enqueueError)

        expect(mocks.logError).toHaveBeenCalledWith(
            'BC.IntegrationRun',
            'markEnqueueFailed',
            persistenceError
        )
        expect(mocks.alert).not.toHaveBeenCalled()
    })

    it('persists the failed run before dispatching a fire-and-forget alert', async () => {
        const writer = new BcIntegrationRunWriterUseCase()
        const runModel = (global as any).DB_PRIMARY.BcIntegrationRun

        await writer.markEnqueueFailed(105, new Error('Queue unavailable'), {
            queueName: 'BC_ITEM_IMPORT',
            domain: 'ITEM',
        })

        expect(runModel.update).toHaveBeenCalledWith(
            expect.objectContaining({
                status: 'FAILED',
                lastErrorCode: 'QUEUE_ENQUEUE_FAILED',
            }),
            expect.objectContaining({ where: expect.objectContaining({ id: 105 }) })
        )
        expect(runModel.update.mock.invocationCallOrder[0])
            .toBeLessThan(mocks.fireAndForget.mock.invocationCallOrder[0])
        expect(mocks.alert).toHaveBeenCalledWith({
            runId: '105',
            queueName: 'BC_ITEM_IMPORT',
            domain: 'ITEM',
            errorCode: 'QUEUE_ENQUEUE_FAILED',
            errorMessage: 'Queue unavailable',
        })
    })

    it('defers alert dispatch until the transaction commits', async () => {
        const writer = new BcIntegrationRunWriterUseCase()
        let afterCommitCallback: (() => void) | undefined
        const transaction = {
            afterCommit: vi.fn((callback: () => void) => {
                afterCommitCallback = callback
            }),
        } as unknown as Transaction

        await writer.markEnqueueFailed(106, new Error('Queue unavailable'), {
            transaction,
            queueName: 'BC_CUSTOMER_IMPORT',
            domain: 'CUSTOMER',
        })

        expect(mocks.fireAndForget).not.toHaveBeenCalled()
        expect(transaction.afterCommit).toHaveBeenCalledTimes(1)

        afterCommitCallback?.()
        expect(mocks.fireAndForget).toHaveBeenCalledTimes(1)
    })

    it('does not dispatch an alert when the transaction never commits', async () => {
        const writer = new BcIntegrationRunWriterUseCase()
        const transaction = { afterCommit: vi.fn() } as unknown as Transaction

        await writer.markEnqueueFailed(107, new Error('Queue unavailable'), {
            transaction,
            queueName: 'BC_BSO_PULL_SYNC',
            domain: 'BLANKET_SALES_ORDER',
        })

        expect(mocks.fireAndForget).not.toHaveBeenCalled()
        expect(mocks.alert).not.toHaveBeenCalled()
    })

    it('does not let a rejected Lark delivery change the persisted result', async () => {
        const writer = new BcIntegrationRunWriterUseCase()
        mocks.alert.mockRejectedValueOnce(new Error('Lark unavailable'))

        await expect(writer.markEnqueueFailed(108, new Error('Original queue error'), {
            queueName: 'BC_ITEM_IMPORT',
            domain: 'ITEM',
        })).resolves.toBeUndefined()

        expect((global as any).DB_PRIMARY.BcIntegrationRun.update).toHaveBeenCalledTimes(1)
    })

    it.each(['CANCELLED', 'FAILED'] as const)('protects Resource SUCCESS during a late %s update with one DB write', async status => {
        const writer = new BcIntegrationRunWriterUseCase()
        const model = (global as any).DB_PRIMARY.BcIntegrationRun

        await writer.markFinal({ runId: 110, status })

        expect(model.update).toHaveBeenCalledTimes(1)
        expect(model.update).toHaveBeenCalledWith(
            expect.objectContaining({ status }),
            expect.objectContaining({ where: {
                id: 110,
                [Op.or]: [
                    { domain: { [Op.ne]: 'RESOURCE' } },
                    { status: { [Op.ne]: 'SUCCESS' } },
                ],
            } })
        )
        expect(model.findOne).not.toHaveBeenCalled()
    })
})
