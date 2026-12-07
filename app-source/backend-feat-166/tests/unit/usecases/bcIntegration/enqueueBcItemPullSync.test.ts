import { beforeEach, describe, expect, it, vi } from 'vitest'

const queueManagerMock = vi.hoisted(() => ({
    addJobToQueue: vi.fn(),
    getQueue: vi.fn(),
}))

vi.mock('../../../../src/queues/QueueManager', () => ({
    default: queueManagerMock,
}))

import { QUEUE_NAMES } from '../../../../src/config/BullMQConfig'
import {
    BC_PULL_SYNC_DOMAIN,
    BC_PULL_SYNC_TRIGGER_TYPE,
} from '../../../../src/queues/QueueDeduplication'
import { enqueueBcItemPullSyncUseCase } from '../../../../src/usecases/bcIntegration/item/EnqueueBcItemPullSyncUseCase'
import { installMockBcIntegrationRunDb } from '../../../mocks/MockBcIntegrationRun'

describe('EnqueueBcItemPullSyncUseCase', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        installMockBcIntegrationRunDb({ id: 102 })
        queueManagerMock.addJobToQueue.mockResolvedValue({ id: 'job-102' })
    })

    it('should enqueue a small ITEM pull sync job with deduplication metadata', async () => {
        const triggeredByAccountId = 'account-123'

        const result = await enqueueBcItemPullSyncUseCase.execute({
            triggeredByAccountId,
        })

        expect(queueManagerMock.addJobToQueue).toHaveBeenCalledTimes(1)
        expect(queueManagerMock.addJobToQueue).toHaveBeenCalledWith(
            QUEUE_NAMES.BC_MASTER_PULL_SYNC,
            {
                runId: '102',
                syncDomain: BC_PULL_SYNC_DOMAIN.ITEM,
                triggerType: BC_PULL_SYNC_TRIGGER_TYPE.MANUAL,
                triggeredByAccountId,
            },
            {
                deduplication: {
                    id: 'bc-pull-sync:ITEM',
                },
            }
        )

        expect(result).toEqual({
            runId: '102',
            queueName: QUEUE_NAMES.BC_MASTER_PULL_SYNC,
            jobId: 'job-102',
            syncDomain: BC_PULL_SYNC_DOMAIN.ITEM,
            triggerType: BC_PULL_SYNC_TRIGGER_TYPE.MANUAL,
            deduplicationId: 'bc-pull-sync:ITEM',
            reusedActiveRun: false,
        })
    })
})
