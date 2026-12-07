import { beforeEach, describe, expect, it, vi } from 'vitest'

const queueManagerMock = vi.hoisted(() => ({
    getQueue: vi.fn(),
    addJobToQueue: vi.fn(),
}))

vi.mock('../../../../src/queues/QueueManager', () => ({
    default: queueManagerMock,
}))

import { QUEUE_NAMES } from '../../../../src/config/BullMQConfig'
import { getBcItemImportStatusUseCase } from '../../../../src/usecases/bcIntegration/item/GetBcItemImportStatusUseCase'

describe('GetBcItemImportStatusUseCase', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('should return completed job status from BullMQ', async () => {
        const job = {
            getState: vi.fn().mockResolvedValue('completed'),
            progress: { state: 'completed', selected: 2 },
            returnvalue: { imported: 2, failed: 0 },
            failedReason: undefined,
        }
        queueManagerMock.getQueue.mockReturnValue({
            getJob: vi.fn().mockResolvedValue(job),
            getJobs: vi.fn().mockResolvedValue([]),
        })

        const result = await getBcItemImportStatusUseCase.execute({ jobId: 'job-123' })

        expect(queueManagerMock.getQueue).toHaveBeenCalledWith(QUEUE_NAMES.BC_ITEM_IMPORT)
        expect(result).toEqual({
            queueName: QUEUE_NAMES.BC_ITEM_IMPORT,
            jobId: 'job-123',
            state: 'completed',
            isProcessing: false,
            isFinished: true,
            progress: { state: 'completed', selected: 2 },
            result: { imported: 2, failed: 0 },
            failedReason: null,
        })
    })

    it('should return unknown finished status when Redis no longer has the job', async () => {
        queueManagerMock.getQueue.mockReturnValue({
            getJob: vi.fn().mockResolvedValue(null),
            getJobs: vi.fn().mockResolvedValue([]),
        })

        const result = await getBcItemImportStatusUseCase.execute({ jobId: 'missing-job' })

        expect(result).toEqual({
            queueName: QUEUE_NAMES.BC_ITEM_IMPORT,
            jobId: 'missing-job',
            state: 'unknown',
            isProcessing: false,
            isFinished: true,
            progress: null,
            result: null,
            failedReason: 'Job status is no longer available',
        })
    })
})
