import { beforeEach, describe, expect, it, vi } from 'vitest'

const queueManagerMock = vi.hoisted(() => ({
    getQueue: vi.fn(),
    addJobToQueue: vi.fn(),
}))

vi.mock('../../../../src/queues/QueueManager', () => ({
    default: queueManagerMock,
}))

import { QUEUE_NAMES } from '../../../../src/config/BullMQConfig'
import {
    BC_PULL_SYNC_DOMAIN,
} from '../../../../src/queues/QueueDeduplication'
import { getBcCustomerPullSyncStatusUseCase } from '../../../../src/usecases/bcIntegration/customer/GetBcCustomerPullSyncStatusUseCase'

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

describe('GetBcCustomerPullSyncStatusUseCase', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('should return idle status when no customer sync jobs are queued or running', async () => {
        const queue = createMockQueue()
        queueManagerMock.getQueue.mockReturnValue(queue)

        const result = await getBcCustomerPullSyncStatusUseCase.execute()

        expect(queueManagerMock.getQueue).toHaveBeenCalledWith(QUEUE_NAMES.BC_MASTER_PULL_SYNC)
        expect(queue.getJobs).toHaveBeenCalledTimes(3)
        expect(result).toEqual({
            queueName: QUEUE_NAMES.BC_MASTER_PULL_SYNC,
            syncDomain: BC_PULL_SYNC_DOMAIN.CUSTOMER,
            isQueuedOrRunning: false,
            counts: {
                waiting: 0,
                active: 0,
                delayed: 0,
            },
        })
    })

    it('should count only CUSTOMER jobs across waiting, active, and delayed statuses', async () => {
        const queue = createMockQueue({
            waiting: [
                { data: { syncDomain: BC_PULL_SYNC_DOMAIN.CUSTOMER } },
                { data: { syncDomain: BC_PULL_SYNC_DOMAIN.ITEM } },
            ],
            active: [
                { data: { syncDomain: 'customer' } },
                { data: { syncDomain: undefined } },
            ],
            delayed: [
                { data: { syncDomain: BC_PULL_SYNC_DOMAIN.CUSTOMER } },
            ],
        })
        queueManagerMock.getQueue.mockReturnValue(queue)

        const result = await getBcCustomerPullSyncStatusUseCase.execute()

        expect(result).toEqual({
            queueName: QUEUE_NAMES.BC_MASTER_PULL_SYNC,
            syncDomain: BC_PULL_SYNC_DOMAIN.CUSTOMER,
            isQueuedOrRunning: true,
            counts: {
                waiting: 1,
                active: 1,
                delayed: 1,
            },
        })
    })

    it('should not mark sync as queued or running for delayed customer jobs only', async () => {
        const queue = createMockQueue({
            delayed: [
                { data: { syncDomain: BC_PULL_SYNC_DOMAIN.CUSTOMER } },
            ],
        })
        queueManagerMock.getQueue.mockReturnValue(queue)

        const result = await getBcCustomerPullSyncStatusUseCase.execute()

        expect(result).toEqual({
            queueName: QUEUE_NAMES.BC_MASTER_PULL_SYNC,
            syncDomain: BC_PULL_SYNC_DOMAIN.CUSTOMER,
            isQueuedOrRunning: false,
            counts: {
                waiting: 0,
                active: 0,
                delayed: 1,
            },
        })
    })
})
