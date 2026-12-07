import { QUEUE_NAMES } from '../../../config/BullMQConfig'
import QueueManager from '../../../queues/QueueManager'

type BcBsoPullSyncQueueCounts = {
    waiting: number
    active: number
    delayed: number
}

export type BcBsoPullSyncStatusResult = {
    queueName: typeof QUEUE_NAMES.BC_BSO_PULL_SYNC
    isQueuedOrRunning: boolean
    counts: BcBsoPullSyncQueueCounts
}

const BSO_JOB_STATUSES = ['waiting', 'active', 'delayed'] as const

/**
 * Reads BullMQ/Redis state for the BSO pull sync button.
 */
export class GetBcBsoPullSyncStatusUseCase {
    /**
     * Count queued/running BSO sync jobs without scanning sync tables.
     */
    async execute(): Promise<BcBsoPullSyncStatusResult> {
        const queue = QueueManager.getQueue(QUEUE_NAMES.BC_BSO_PULL_SYNC)
        const counts: BcBsoPullSyncQueueCounts = {
            waiting: 0,
            active: 0,
            delayed: 0,
        }

        await Promise.all(
            BSO_JOB_STATUSES.map(async status => {
                const jobs = await queue.getJobs([status], 0, 100, false)
                counts[status] = jobs.length
            })
        )

        return {
            queueName: QUEUE_NAMES.BC_BSO_PULL_SYNC,
            isQueuedOrRunning: counts.waiting > 0 || counts.active > 0,
            counts,
        }
    }
}

export const getBcBsoPullSyncStatusUseCase = new GetBcBsoPullSyncStatusUseCase()
