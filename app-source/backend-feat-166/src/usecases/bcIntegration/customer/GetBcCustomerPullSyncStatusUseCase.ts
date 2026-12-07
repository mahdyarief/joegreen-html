import { QUEUE_NAMES } from '../../../config/BullMQConfig'
import {
    BC_PULL_SYNC_DOMAIN,
    TypeBcPullSyncDomain,
} from '../../../queues/QueueDeduplication'
import QueueManager from '../../../queues/QueueManager'

type BcPullSyncJobData = {
    syncDomain?: TypeBcPullSyncDomain | string
}

type BcCustomerPullSyncQueueCounts = {
    waiting: number
    active: number
    delayed: number
}

export type BcCustomerPullSyncStatusResult = {
    queueName: typeof QUEUE_NAMES.BC_MASTER_PULL_SYNC
    syncDomain: typeof BC_PULL_SYNC_DOMAIN.CUSTOMER
    isQueuedOrRunning: boolean
    counts: BcCustomerPullSyncQueueCounts
}

const CUSTOMER_JOB_STATUSES = ['waiting', 'active', 'delayed'] as const

/**
 * Identify CUSTOMER-domain jobs inside the shared BC master pull queue.
 */
function isCustomerSyncJob(data: unknown): boolean {
    if (!data || typeof data !== 'object') return false

    const syncDomain = (data as BcPullSyncJobData).syncDomain
    return String(syncDomain || '').toUpperCase() === BC_PULL_SYNC_DOMAIN.CUSTOMER
}

/**
 * Reads BullMQ/Redis state for the customer pull sync button.
 *
 * This is intentionally queue-state only. Run history, last success/failure,
 * and conflict details belong to a future sync-run/audit view.
 */
export class GetBcCustomerPullSyncStatusUseCase {
    async execute(): Promise<BcCustomerPullSyncStatusResult> {
        // Step 1: inspect only the shared BC master queue; do not hit sync tables.
        const queue = QueueManager.getQueue(QUEUE_NAMES.BC_MASTER_PULL_SYNC)
        const counts: BcCustomerPullSyncQueueCounts = {
            waiting: 0,
            active: 0,
            delayed: 0,
        }

        // Step 2: count CUSTOMER jobs by BullMQ state. The bounded range keeps
        // this cheap for the customer list button.
        await Promise.all(
            CUSTOMER_JOB_STATUSES.map(async status => {
                const jobs = await queue.getJobs([status], 0, 100, false)
                counts[status] = jobs.filter(job => isCustomerSyncJob(job.data)).length
            })
        )

        // Step 3: delayed scheduler jobs are visible but do not disable manual
        // sync; only waiting/active work blocks the button.
        return {
            queueName: QUEUE_NAMES.BC_MASTER_PULL_SYNC,
            syncDomain: BC_PULL_SYNC_DOMAIN.CUSTOMER,
            isQueuedOrRunning: counts.waiting > 0 || counts.active > 0,
            counts,
        }
    }
}

export const getBcCustomerPullSyncStatusUseCase = new GetBcCustomerPullSyncStatusUseCase()
