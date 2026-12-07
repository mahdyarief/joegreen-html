import { QUEUE_NAMES } from '../../../config/BullMQConfig'
import QueueManager from '../../../queues/QueueManager'

type BcProdOrderPullSyncQueueCounts = {
    waiting: number
    active: number
    delayed: number
}

export type BcProdOrderPullSyncStatusResult = {
    queueName: typeof QUEUE_NAMES.BC_PROD_ORDER_PULL_SYNC
    isQueuedOrRunning: boolean
    counts: BcProdOrderPullSyncQueueCounts
}

const PROD_ORDER_JOB_STATUSES = ['waiting', 'active', 'delayed'] as const

/**
 * Reads BullMQ state for the Production Order sync button.
 */
export class GetBcProdOrderPullSyncStatusUseCase {
    /**
     * Count waiting/active/delayed jobs without querying sync tables.
     *
     * @returns Queue name, counts, and whether manual sync should be disabled.
     */
    async execute(): Promise<BcProdOrderPullSyncStatusResult> {
        const queue = QueueManager.getQueue(QUEUE_NAMES.BC_PROD_ORDER_PULL_SYNC)
        const counts: BcProdOrderPullSyncQueueCounts = {
            waiting: 0,
            active: 0,
            delayed: 0,
        }

        await Promise.all(
            PROD_ORDER_JOB_STATUSES.map(async status => {
                const jobs = await queue.getJobs([status], 0, 100, false)
                counts[status] = jobs.length
            })
        )

        return {
            queueName: QUEUE_NAMES.BC_PROD_ORDER_PULL_SYNC,
            // Delayed scheduled jobs are visible but must not disable manual sync.
            isQueuedOrRunning: counts.waiting > 0 || counts.active > 0,
            counts,
        }
    }
}

export const getBcProdOrderPullSyncStatusUseCase = new GetBcProdOrderPullSyncStatusUseCase()
