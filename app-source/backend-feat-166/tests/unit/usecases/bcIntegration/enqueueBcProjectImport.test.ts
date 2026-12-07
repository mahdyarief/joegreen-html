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
import { enqueueBcProjectImportUseCase } from '../../../../src/usecases/bcIntegration/bso/EnqueueBcProjectImportUseCase'
import { BC_PROJECT_IMPORT_TRIGGER_TYPE } from '../../../../src/usecases/bcIntegration/bso/BcProjectImportTypes'

const IMPORT_BATCH_REFERENCE_ID = 'f9cbfe579711bfc339356d8376d570a11e03facea344cbbea2a40f39db5874c4'

describe('EnqueueBcProjectImportUseCase', () => {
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

    it('should enqueue one import job for normalized unique BSO numbers', async () => {
        const result = await enqueueBcProjectImportUseCase.execute({
            data: {
                bsoNos: [' bso-jgmpl25-00006 ', 'BSO-JGMPL21-00108', 'BSO-JGMPL21-00108'],
            },
            triggeredByAccountId: 'account-1',
        })

        expect(queueManagerMock.addJobToQueue).toHaveBeenCalledWith(
            QUEUE_NAMES.BC_PROJECT_IMPORT,
            {
                runId: '987',
                bsoNos: ['BSO-JGMPL21-00108', 'BSO-JGMPL25-00006'],
                triggerType: BC_PROJECT_IMPORT_TRIGGER_TYPE.MANUAL,
                triggeredByAccountId: 'account-1',
            },
            {
                deduplication: {
                    id: 'bc-project-import:BSO-JGMPL21-00108,BSO-JGMPL25-00006',
                },
                removeOnComplete: {
                    age: 300,
                    count: 1000,
                },
            }
        )
        expect(runWriterMock.findActiveRun).toHaveBeenCalledWith(
            expect.objectContaining({
                domain: 'BLANKET_SALES_ORDER',
                action: 'IMPORT',
                triggerType: 'MANUAL',
                referenceType: 'IMPORT_BATCH',
                referenceId: IMPORT_BATCH_REFERENCE_ID,
            })
        )
        expect(runWriterMock.findActiveRun).not.toHaveBeenCalledWith(
            expect.objectContaining({
                context: {
                    bsoNos: ['BSO-JGMPL21-00108', 'BSO-JGMPL25-00006'],
                },
            })
        )
        expect(runWriterMock.createRun).toHaveBeenCalledWith(
            expect.objectContaining({
                domain: 'BLANKET_SALES_ORDER',
                action: 'IMPORT',
                triggerType: 'MANUAL',
                createdBy: 'account-1',
                referenceType: 'IMPORT_BATCH',
                referenceId: IMPORT_BATCH_REFERENCE_ID,
                context: {
                    bsoNos: ['BSO-JGMPL21-00108', 'BSO-JGMPL25-00006'],
                },
            })
        )
        expect(result).toEqual({
            runId: '987',
            queueName: QUEUE_NAMES.BC_PROJECT_IMPORT,
            jobId: 'job-123',
            triggerType: BC_PROJECT_IMPORT_TRIGGER_TYPE.MANUAL,
            bsoNos: ['BSO-JGMPL21-00108', 'BSO-JGMPL25-00006'],
            deduplicationId: 'bc-project-import:BSO-JGMPL21-00108,BSO-JGMPL25-00006',
            reusedActiveRun: false,
        })
    })

    it('should reuse an active run for the same normalized selection', async () => {
        runWriterMock.findActiveRun.mockResolvedValue({
            id: 456,
            queueJobId: 'active-job-456',
        })

        const result = await enqueueBcProjectImportUseCase.execute({
            data: {
                bsoNos: ['BSO-JGMPL25-00006', 'bso-jgmpl21-00108'],
            },
            triggeredByAccountId: 'account-1',
        })

        expect(queueManagerMock.addJobToQueue).not.toHaveBeenCalled()
        expect(runWriterMock.createRun).not.toHaveBeenCalled()
        expect(result).toEqual({
            runId: '456',
            queueName: QUEUE_NAMES.BC_PROJECT_IMPORT,
            jobId: 'active-job-456',
            triggerType: BC_PROJECT_IMPORT_TRIGGER_TYPE.MANUAL,
            bsoNos: ['BSO-JGMPL21-00108', 'BSO-JGMPL25-00006'],
            deduplicationId: 'bc-project-import:BSO-JGMPL21-00108,BSO-JGMPL25-00006',
            reusedActiveRun: true,
        })
    })

    it('should reject when queue does not return a job id', async () => {
        queueManagerMock.addJobToQueue.mockResolvedValue(undefined)

        await expect(
            enqueueBcProjectImportUseCase.execute({
                data: {
                    bsoNos: ['BSO-JGMPL25-00006'],
                },
                triggeredByAccountId: 'account-1',
            })
        ).rejects.toMatchObject({
            num: 500,
        })
        expect(runWriterMock.executeEnqueue).toHaveBeenCalledWith(
            {
                runId: 987,
                queueName: QUEUE_NAMES.BC_PROJECT_IMPORT,
                domain: 'BLANKET_SALES_ORDER',
            },
            expect.any(Function)
        )
    })
})
