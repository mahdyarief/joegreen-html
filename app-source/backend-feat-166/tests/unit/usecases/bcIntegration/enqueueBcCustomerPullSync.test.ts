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
import { enqueueBcCustomerPullSyncUseCase } from '../../../../src/usecases/bcIntegration/customer/EnqueueBcCustomerPullSyncUseCase'
import { installMockBcIntegrationRunDb } from '../../../mocks/MockBcIntegrationRun'

describe('EnqueueBcCustomerPullSyncUseCase', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        installMockBcIntegrationRunDb({ id: 101 })
        queueManagerMock.addJobToQueue.mockResolvedValue({ id: 'job-101' })
    })

    it('should enqueue a small CUSTOMER pull sync job with deduplication metadata', async () => {
        const triggeredByAccountId = 'account-123'

        const result = await enqueueBcCustomerPullSyncUseCase.execute({
            triggeredByAccountId,
        })

        expect(queueManagerMock.addJobToQueue).toHaveBeenCalledTimes(1)
        expect(queueManagerMock.addJobToQueue).toHaveBeenCalledWith(
            QUEUE_NAMES.BC_MASTER_PULL_SYNC,
            {
                runId: '101',
                syncDomain: BC_PULL_SYNC_DOMAIN.CUSTOMER,
                triggerType: BC_PULL_SYNC_TRIGGER_TYPE.MANUAL,
                triggeredByAccountId,
            },
            {
                deduplication: {
                    id: 'bc-pull-sync:CUSTOMER',
                },
            }
        )

        expect(result).toEqual({
            runId: '101',
            queueName: QUEUE_NAMES.BC_MASTER_PULL_SYNC,
            jobId: 'job-101',
            syncDomain: BC_PULL_SYNC_DOMAIN.CUSTOMER,
            triggerType: BC_PULL_SYNC_TRIGGER_TYPE.MANUAL,
            deduplicationId: 'bc-pull-sync:CUSTOMER',
            reusedActiveRun: false,
        })
    })
})
