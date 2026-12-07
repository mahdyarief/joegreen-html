import { QUEUE_NAMES } from '../../../config/BullMQConfig'
import { BC_INTEGRATION_RUN } from '../../../constants/AppConstants'
import QueueManager from '../../../queues/QueueManager'
import {
    BC_PULL_SYNC_DOMAIN,
    BC_PULL_SYNC_TRIGGER_TYPE,
    buildBcPullSyncDeduplicationOptions,
    TypeBcPullSyncDomain,
} from '../../../queues/QueueDeduplication'
import {
    bcIntegrationRunWriterUseCase,
    shouldReuseActiveRunOrCancelStale,
} from '../run'

const STALE_ACTIVE_RUN_ERROR_MESSAGE =
    'Manual Item sync run was pending but BullMQ job is no longer active.'

export type EnqueueBcItemPullSyncResult = {
    runId: string
    queueName: typeof QUEUE_NAMES.BC_MASTER_PULL_SYNC
    jobId: string | null
    syncDomain: typeof BC_PULL_SYNC_DOMAIN.ITEM
    triggerType: typeof BC_PULL_SYNC_TRIGGER_TYPE.MANUAL
    deduplicationId: string
    reusedActiveRun: boolean
}

/**
 * Enqueue a manual item pull sync without carrying BC data in Redis.
 *
 * Deduplication is per sync domain, so ITEM and CUSTOMER sync jobs can be
 * queued independently while repeated ITEM clicks collapse into one waiting job.
 */
export class EnqueueBcItemPullSyncUseCase {
    /**
     * Publish a small manual ITEM sync job to the shared BC master pull queue.
     */
    async execute(params: {
        triggeredByAccountId: string
    }): Promise<EnqueueBcItemPullSyncResult> {
        // Step 1: build domain-scoped deduplication options before enqueueing.
        const syncDomain: TypeBcPullSyncDomain = BC_PULL_SYNC_DOMAIN.ITEM
        const opts = buildBcPullSyncDeduplicationOptions(syncDomain)
        const activeRun = await bcIntegrationRunWriterUseCase.findActiveRun({
            direction: BC_INTEGRATION_RUN.DIRECTION.BC_TO_EORDERING,
            domain: BC_INTEGRATION_RUN.DOMAIN.ITEM,
            action: BC_INTEGRATION_RUN.ACTION.PULL,
            triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.MANUAL,
        })

        if (activeRun) {
            const shouldReuseActiveRun = await shouldReuseActiveRunOrCancelStale({
                run: activeRun,
                queueName: QUEUE_NAMES.BC_MASTER_PULL_SYNC,
                staleErrorMessage: STALE_ACTIVE_RUN_ERROR_MESSAGE,
            })

            if (shouldReuseActiveRun) {
                return {
                    runId: String(activeRun.id),
                    queueName: QUEUE_NAMES.BC_MASTER_PULL_SYNC,
                    jobId: activeRun.queueJobId,
                    syncDomain: BC_PULL_SYNC_DOMAIN.ITEM,
                    triggerType: BC_PULL_SYNC_TRIGGER_TYPE.MANUAL,
                    deduplicationId: opts.deduplication.id,
                    reusedActiveRun: true,
                }
            }
        }

        const run = await bcIntegrationRunWriterUseCase.createRun({
            direction: BC_INTEGRATION_RUN.DIRECTION.BC_TO_EORDERING,
            domain: BC_INTEGRATION_RUN.DOMAIN.ITEM,
            action: BC_INTEGRATION_RUN.ACTION.PULL,
            triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.MANUAL,
            createdBy: params.triggeredByAccountId,
        })

        // Step 2: enqueue metadata only; worker pulls BC payloads directly.
        const job = await bcIntegrationRunWriterUseCase.executeEnqueue(
            {
                runId: run.id,
                queueName: QUEUE_NAMES.BC_MASTER_PULL_SYNC,
                domain: BC_INTEGRATION_RUN.DOMAIN.ITEM,
            },
            async () => QueueManager.addJobToQueue(
                QUEUE_NAMES.BC_MASTER_PULL_SYNC,
                {
                    runId: String(run.id),
                    syncDomain: BC_PULL_SYNC_DOMAIN.ITEM,
                    triggerType: BC_PULL_SYNC_TRIGGER_TYPE.MANUAL,
                    triggeredByAccountId: params.triggeredByAccountId,
                },
                opts
            )
        )
        const jobId = job?.id ? String(job.id) : null

        await bcIntegrationRunWriterUseCase.attachQueueJobMetadata({
            runId: run.id,
            queueName: QUEUE_NAMES.BC_MASTER_PULL_SYNC,
            queueJobId: jobId,
        })

        // Step 3: return queue metadata so API callers can confirm deduplication.
        return {
            runId: String(run.id),
            queueName: QUEUE_NAMES.BC_MASTER_PULL_SYNC,
            jobId,
            syncDomain: BC_PULL_SYNC_DOMAIN.ITEM,
            triggerType: BC_PULL_SYNC_TRIGGER_TYPE.MANUAL,
            deduplicationId: opts.deduplication.id,
            reusedActiveRun: false,
        }
    }
}

export const enqueueBcItemPullSyncUseCase = new EnqueueBcItemPullSyncUseCase()
