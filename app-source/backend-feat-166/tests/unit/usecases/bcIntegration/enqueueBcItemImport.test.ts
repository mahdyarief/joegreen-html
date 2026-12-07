import { beforeEach, describe, expect, it, vi } from 'vitest'

const queueManagerMock = vi.hoisted(() => ({
    addJobToQueue: vi.fn(),
    getQueue: vi.fn(),
}))

const runWriterMock = vi.hoisted(() => ({
    findActiveRun: vi.fn(),
    createRun: vi.fn(),
    attachQueueJobMetadata: vi.fn(),
    executeEnqueue: vi.fn(),
}))

vi.mock('../../../../src/queues/QueueManager', () => ({
    default: queueManagerMock,
}))

vi.mock('../../../../src/usecases/bcIntegration/run', () => ({
    bcIntegrationRunWriterUseCase: runWriterMock,
}))

import { QUEUE_NAMES } from '../../../../src/config/BullMQConfig'
import { enqueueBcItemImportUseCase } from '../../../../src/usecases/bcIntegration/item/EnqueueBcItemImportUseCase'
import { BC_ITEM_IMPORT_TRIGGER_TYPE } from '../../../../src/usecases/bcIntegration/item/BcItemImportTypes'

const IMPORT_BATCH_REFERENCE_ID = '92ef0193a51f7c171557b0b27fad735e6a26d1adaede1f0a209ee01f433ae9c3'

describe('EnqueueBcItemImportUseCase', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        queueManagerMock.addJobToQueue.mockResolvedValue({ id: 'job-123' })
        runWriterMock.findActiveRun.mockResolvedValue(null)
        runWriterMock.createRun.mockResolvedValue({ id: 987 })
        runWriterMock.attachQueueJobMetadata.mockResolvedValue(undefined)
        runWriterMock.executeEnqueue.mockImplementation(
            async (_context: unknown, enqueue: () => Promise<unknown>) => enqueue()
        )
    })

    it('should enqueue one import job for normalized unique item numbers', async () => {
        const result = await enqueueBcItemImportUseCase.execute({
            data: {
                itemNos: [' pc07040086000100n00 ', '20000015', '20000015'],
            },
            triggeredByAccountId: 'account-1',
        })

        expect(queueManagerMock.addJobToQueue).toHaveBeenCalledWith(
            QUEUE_NAMES.BC_ITEM_IMPORT,
            {
                runId: '987',
                itemNos: ['20000015', 'PC07040086000100N00'],
                triggerType: BC_ITEM_IMPORT_TRIGGER_TYPE.MANUAL,
                triggeredByAccountId: 'account-1',
            },
            {
                deduplication: {
                    id: 'bc-item-import:20000015,PC07040086000100N00',
                },
                removeOnComplete: {
                    age: 300,
                    count: 1000,
                },
            }
        )
        expect(runWriterMock.findActiveRun).toHaveBeenCalledWith(
            expect.objectContaining({
                domain: 'ITEM',
                action: 'IMPORT',
                triggerType: 'MANUAL',
                referenceType: 'IMPORT_BATCH',
                referenceId: IMPORT_BATCH_REFERENCE_ID,
            })
        )
        expect(runWriterMock.createRun).toHaveBeenCalledWith(
            expect.objectContaining({
                domain: 'ITEM',
                action: 'IMPORT',
                triggerType: 'MANUAL',
                createdBy: 'account-1',
                referenceType: 'IMPORT_BATCH',
                referenceId: IMPORT_BATCH_REFERENCE_ID,
                context: {
                    itemNos: ['20000015', 'PC07040086000100N00'],
                },
            })
        )
        expect(runWriterMock.attachQueueJobMetadata).toHaveBeenCalledWith({
            runId: 987,
            queueName: QUEUE_NAMES.BC_ITEM_IMPORT,
            queueJobId: 'job-123',
        })
        expect(result).toEqual({
            runId: '987',
            queueName: QUEUE_NAMES.BC_ITEM_IMPORT,
            jobId: 'job-123',
            triggerType: BC_ITEM_IMPORT_TRIGGER_TYPE.MANUAL,
            itemNos: ['20000015', 'PC07040086000100N00'],
            deduplicationId: 'bc-item-import:20000015,PC07040086000100N00',
            reusedActiveRun: false,
        })
    })

    it('should reuse an active run for the same normalized selection', async () => {
        runWriterMock.findActiveRun.mockResolvedValue({
            id: 456,
            queueJobId: 'active-job-456',
        })

        const result = await enqueueBcItemImportUseCase.execute({
            data: {
                itemNos: ['pc07040086000100n00', '20000015'],
            },
            triggeredByAccountId: 'account-1',
        })

        expect(queueManagerMock.addJobToQueue).not.toHaveBeenCalled()
        expect(runWriterMock.createRun).not.toHaveBeenCalled()
        expect(result).toEqual({
            runId: '456',
            queueName: QUEUE_NAMES.BC_ITEM_IMPORT,
            jobId: 'active-job-456',
            triggerType: BC_ITEM_IMPORT_TRIGGER_TYPE.MANUAL,
            itemNos: ['20000015', 'PC07040086000100N00'],
            deduplicationId: 'bc-item-import:20000015,PC07040086000100N00',
            reusedActiveRun: true,
        })
    })

    it('should reject more than 5 selected items', async () => {
        await expect(
            enqueueBcItemImportUseCase.execute({
                data: {
                    itemNos: ['I-1', 'I-2', 'I-3', 'I-4', 'I-5', 'I-6'],
                },
                triggeredByAccountId: 'account-1',
            })
        ).rejects.toMatchObject({
            num: 422,
        })
        expect(queueManagerMock.addJobToQueue).not.toHaveBeenCalled()
    })

    it('should reject when queue does not return a job id', async () => {
        queueManagerMock.addJobToQueue.mockResolvedValue(undefined)

        await expect(
            enqueueBcItemImportUseCase.execute({
                data: {
                    itemNos: ['20000015'],
                },
                triggeredByAccountId: 'account-1',
            })
        ).rejects.toMatchObject({
            num: 500,
        })
        expect(runWriterMock.executeEnqueue).toHaveBeenCalledWith(
            {
                runId: 987,
                queueName: QUEUE_NAMES.BC_ITEM_IMPORT,
                domain: 'ITEM',
            },
            expect.any(Function)
        )
    })
})
