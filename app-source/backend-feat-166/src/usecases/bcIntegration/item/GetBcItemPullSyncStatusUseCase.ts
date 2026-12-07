import { QUEUE_NAMES } from '../../../config/BullMQConfig'
import {
    BC_PULL_SYNC_DOMAIN,
    TypeBcPullSyncDomain,
} from '../../../queues/QueueDeduplication'
import QueueManager from '../../../queues/QueueManager'

type BcPullSyncJobData = {
    syncDomain?: TypeBcPullSyncDomain | string
}

type BcItemPullSyncQueueCounts = {
    waiting: number
    active: number
    delayed: number
}

export type BcItemPullSyncStatusResult = {
    queueName: typeof QUEUE_NAMES.BC_MASTER_PULL_SYNC
    syncDomain: typeof BC_PULL_SYNC_DOMAIN.ITEM
    isQueuedOrRunning: boolean
    counts: BcItemPullSyncQueueCounts
}

const ITEM_JOB_STATUSES = ['waiting', 'active', 'delayed'] as const

/**
 * Check whether a BullMQ job belongs to the ITEM sync domain.
 */
function isItemSyncJob(data: unknown): boolean {
    if (!data || typeof data !== 'object') return false

    const syncDomain = (data as BcPullSyncJobData).syncDomain
    return String(syncDomain || '').toUpperCase() === BC_PULL_SYNC_DOMAIN.ITEM
}

/**
 * Reads BullMQ/Redis state for the item pull sync button.
 *
 * This is intentionally queue-state only. Sync history and conflict details
 * belong to tb_bc_sync_logs / a future run-level sync view.
 */
export class GetBcItemPullSyncStatusUseCase {
    /**
     * Count queued/running ITEM sync jobs without scanning sync tables.
     */
    async execute(): Promise<BcItemPullSyncStatusResult> {
        // Step 1: read only bounded queue state from the shared master pull queue.
        const queue = QueueManager.getQueue(QUEUE_NAMES.BC_MASTER_PULL_SYNC)
        const counts: BcItemPullSyncQueueCounts = {
            waiting: 0,
            active: 0,
            delayed: 0,
        }

        // Step 2: count ITEM jobs per status; other master sync domains are ignored.
        await Promise.all(
            ITEM_JOB_STATUSES.map(async status => {
                const jobs = await queue.getJobs([status], 0, 100, false)
                counts[status] = jobs.filter(job => isItemSyncJob(job.data)).length
            })
        )

        // Step 3: expose a compact response for UI/manual sync controls.
        return {
            queueName: QUEUE_NAMES.BC_MASTER_PULL_SYNC,
            syncDomain: BC_PULL_SYNC_DOMAIN.ITEM,
            isQueuedOrRunning: counts.waiting > 0 || counts.active > 0,
            counts,
        }
    }
}

export const getBcItemPullSyncStatusUseCase = new GetBcItemPullSyncStatusUseCase()
