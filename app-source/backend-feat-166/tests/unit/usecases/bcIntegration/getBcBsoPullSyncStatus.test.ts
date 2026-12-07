import { beforeEach, describe, expect, it, vi } from 'vitest'

const queueManagerMock = vi.hoisted(() => ({
    getQueue: vi.fn(),
    addJobToQueue: vi.fn(),
}))

vi.mock('../../../../src/queues/QueueManager', () => ({
    default: queueManagerMock,
}))

import { QUEUE_NAMES } from '../../../../src/config/BullMQConfig'
import { getBcBsoPullSyncStatusUseCase } from '../../../../src/usecases/bcIntegration/bso/GetBcBsoPullSyncStatusUseCase'

type MockJob = {
    data?: unknown
}

function createMockQueue(jobsByStatus: Record<string, MockJob[]> = {}) {
    return {
        getJobs: vi.fn().mockImplementation(async (statuses: string[]) => {
            return statuses.flatMap(status => jobsByStatus[status] || [])
        }),
    }
}

describe('GetBcBsoPullSyncStatusUseCase', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('should return idle status when no BSO sync jobs are queued or running', async () => {
        const queue = createMockQueue()
        queueManagerMock.getQueue.mockReturnValue(queue)

        const result = await getBcBsoPullSyncStatusUseCase.execute()

        expect(queueManagerMock.getQueue).toHaveBeenCalledWith(QUEUE_NAMES.BC_BSO_PULL_SYNC)
        expect(queue.getJobs).toHaveBeenCalledTimes(3)
        expect(result).toEqual({
            queueName: QUEUE_NAMES.BC_BSO_PULL_SYNC,
            isQueuedOrRunning: false,
            counts: {
                waiting: 0,
                active: 0,
                delayed: 0,
            },
        })
    })

    it('should count all jobs in the dedicated BSO queue', async () => {
        const queue = createMockQueue({
            waiting: [{ data: { triggerType: 'MANUAL' } }],
            active: [{ data: { triggerType: 'MANUAL' } }],
            delayed: [{ data: { triggerType: 'SCHEDULED' } }],
        })
        queueManagerMock.getQueue.mockReturnValue(queue)

        const result = await getBcBsoPullSyncStatusUseCase.execute()

        expect(result).toEqual({
            queueName: QUEUE_NAMES.BC_BSO_PULL_SYNC,
            isQueuedOrRunning: true,
            counts: {
                waiting: 1,
                active: 1,
                delayed: 1,
            },
        })
    })

    it('should not mark sync as queued or running for delayed BSO jobs only', async () => {
        const queue = createMockQueue({
            delayed: [{ data: { triggerType: 'SCHEDULED' } }],
        })
        queueManagerMock.getQueue.mockReturnValue(queue)

        const result = await getBcBsoPullSyncStatusUseCase.execute()

        expect(result).toEqual({
            queueName: QUEUE_NAMES.BC_BSO_PULL_SYNC,
            isQueuedOrRunning: false,
            counts: {
                waiting: 0,
                active: 0,
                delayed: 1,
            },
        })
    })
})
