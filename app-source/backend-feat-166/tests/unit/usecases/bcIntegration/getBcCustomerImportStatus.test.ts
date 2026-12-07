import { beforeEach, describe, expect, it, vi } from 'vitest'

const queueManagerMock = vi.hoisted(() => ({
    getQueue: vi.fn(),
    addJobToQueue: vi.fn(),
}))

vi.mock('../../../../src/queues/QueueManager', () => ({
    default: queueManagerMock,
}))

import { QUEUE_NAMES } from '../../../../src/config/BullMQConfig'
import { getBcCustomerImportStatusUseCase } from '../../../../src/usecases/bcIntegration/customer/GetBcCustomerImportStatusUseCase'

describe('GetBcCustomerImportStatusUseCase', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('should return completed job status from BullMQ', async () => {
        const job = {
            getState: vi.fn().mockResolvedValue('completed'),
            progress: 100,
            returnvalue: { imported: 2, failed: 0 },
            failedReason: undefined,
        }
        queueManagerMock.getQueue.mockReturnValue({
            getJob: vi.fn().mockResolvedValue(job),
            getJobs: vi.fn().mockResolvedValue([]),
        })

        const result = await getBcCustomerImportStatusUseCase.execute({ jobId: 'job-123' })

        expect(queueManagerMock.getQueue).toHaveBeenCalledWith(QUEUE_NAMES.BC_CUSTOMER_IMPORT)
        expect(result).toEqual({
            queueName: QUEUE_NAMES.BC_CUSTOMER_IMPORT,
            jobId: 'job-123',
            state: 'completed',
            isProcessing: false,
            isFinished: true,
            progress: 100,
            result: { imported: 2, failed: 0 },
            failedReason: null,
        })
    })

    it('should return unknown finished status when Redis no longer has the job', async () => {
        queueManagerMock.getQueue.mockReturnValue({
            getJob: vi.fn().mockResolvedValue(null),
            getJobs: vi.fn().mockResolvedValue([]),
        })

        const result = await getBcCustomerImportStatusUseCase.execute({ jobId: 'missing-job' })

        expect(result).toEqual({
            queueName: QUEUE_NAMES.BC_CUSTOMER_IMPORT,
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
