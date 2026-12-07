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
    BC_PULL_SYNC_TRIGGER_TYPE,
} from '../../../../src/queues/QueueDeduplication'
import { enqueueBcBsoPullSyncUseCase } from '../../../../src/usecases/bcIntegration/bso/EnqueueBcBsoPullSyncUseCase'
import { installMockBcIntegrationRunDb } from '../../../mocks/MockBcIntegrationRun'

describe('EnqueueBcBsoPullSyncUseCase', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        installMockBcIntegrationRunDb({ id: 103 })
        queueManagerMock.addJobToQueue.mockResolvedValue({ id: 'job-103' })
    })

    it('should enqueue a small BSO pull sync job with deduplication metadata', async () => {
        const triggeredByAccountId = 'account-123'

        const result = await enqueueBcBsoPullSyncUseCase.execute({
            triggeredByAccountId,
        })

        expect(queueManagerMock.addJobToQueue).toHaveBeenCalledTimes(1)
        expect(queueManagerMock.addJobToQueue).toHaveBeenCalledWith(
            QUEUE_NAMES.BC_BSO_PULL_SYNC,
            {
                runId: '103',
                triggerType: BC_PULL_SYNC_TRIGGER_TYPE.MANUAL,
                triggeredByAccountId,
            },
            {
                deduplication: {
                    id: 'bc-pull-sync:BLANKET_SALES_ORDER',
                },
            }
        )

        expect(result).toEqual({
            runId: '103',
            queueName: QUEUE_NAMES.BC_BSO_PULL_SYNC,
            jobId: 'job-103',
            triggerType: BC_PULL_SYNC_TRIGGER_TYPE.MANUAL,
            deduplicationId: 'bc-pull-sync:BLANKET_SALES_ORDER',
            reusedActiveRun: false,
        })
    })
})
