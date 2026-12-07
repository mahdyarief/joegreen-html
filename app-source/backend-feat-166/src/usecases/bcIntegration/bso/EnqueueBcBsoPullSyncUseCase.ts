import { QUEUE_NAMES } from '../../../config/BullMQConfig'
import { BC_INTEGRATION_RUN } from '../../../constants/AppConstants'
import QueueManager from '../../../queues/QueueManager'
import {
    BC_PULL_SYNC_DOMAIN,
    BC_PULL_SYNC_TRIGGER_TYPE,
    buildBcPullSyncDeduplicationOptions,
} from '../../../queues/QueueDeduplication'
import {
    bcIntegrationRunWriterUseCase,
    shouldReuseActiveRunOrCancelStale,
} from '../run'

const STALE_ACTIVE_RUN_ERROR_MESSAGE =
    'Manual BSO sync run was pending but BullMQ job is no longer active.'

export type EnqueueBcBsoPullSyncResult = {
    runId: string
    queueName: typeof QUEUE_NAMES.BC_BSO_PULL_SYNC
    jobId: string | null
    triggerType: typeof BC_PULL_SYNC_TRIGGER_TYPE.MANUAL
    deduplicationId: string
    reusedActiveRun: boolean
}

/**
 * Enqueue a manual BSO pull sync without carrying BC data in Redis.
 */
export class EnqueueBcBsoPullSyncUseCase {
    /**
     * Publish a small manual BSO sync job to the dedicated BSO pull queue.
     */
    async execute(params: {
        triggeredByAccountId: string
    }): Promise<EnqueueBcBsoPullSyncResult> {
        // Step 1: use the BSO domain key so repeated manual clicks reuse the
        // same waiting job/run instead of creating duplicate BC pulls.
        const opts = buildBcPullSyncDeduplicationOptions(
            BC_PULL_SYNC_DOMAIN.BLANKET_SALES_ORDER
        )
        const activeRun = await bcIntegrationRunWriterUseCase.findActiveRun({
            direction: BC_INTEGRATION_RUN.DIRECTION.BC_TO_EORDERING,
            domain: BC_INTEGRATION_RUN.DOMAIN.BLANKET_SALES_ORDER,
            action: BC_INTEGRATION_RUN.ACTION.PULL,
            triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.MANUAL,
        })

        if (activeRun) {
            const shouldReuseActiveRun = await shouldReuseActiveRunOrCancelStale({
                run: activeRun,
                queueName: QUEUE_NAMES.BC_BSO_PULL_SYNC,
                staleErrorMessage: STALE_ACTIVE_RUN_ERROR_MESSAGE,
            })

            if (shouldReuseActiveRun) {
                return {
                    runId: String(activeRun.id),
                    queueName: QUEUE_NAMES.BC_BSO_PULL_SYNC,
                    jobId: activeRun.queueJobId,
                    triggerType: BC_PULL_SYNC_TRIGGER_TYPE.MANUAL,
                    deduplicationId: opts.deduplication.id,
                    reusedActiveRun: true,
                }
            }
        }

        // Step 2: create the Log Center run before enqueueing so enqueue failure
        // is still visible to admins.
        const run = await bcIntegrationRunWriterUseCase.createRun({
            direction: BC_INTEGRATION_RUN.DIRECTION.BC_TO_EORDERING,
            domain: BC_INTEGRATION_RUN.DOMAIN.BLANKET_SALES_ORDER,
            action: BC_INTEGRATION_RUN.ACTION.PULL,
            triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.MANUAL,
            createdBy: params.triggeredByAccountId,
        })

        // Step 3: enqueue only metadata; worker fetches BSO data from BC.
        const job = await bcIntegrationRunWriterUseCase.executeEnqueue(
            {
                runId: run.id,
                queueName: QUEUE_NAMES.BC_BSO_PULL_SYNC,
                domain: BC_INTEGRATION_RUN.DOMAIN.BLANKET_SALES_ORDER,
            },
            async () => QueueManager.addJobToQueue(
                QUEUE_NAMES.BC_BSO_PULL_SYNC,
                {
                    runId: String(run.id),
                    triggerType: BC_PULL_SYNC_TRIGGER_TYPE.MANUAL,
                    triggeredByAccountId: params.triggeredByAccountId,
                },
                opts
            )
        )
        const jobId = job?.id ? String(job.id) : null

        await bcIntegrationRunWriterUseCase.attachQueueJobMetadata({
            runId: run.id,
            queueName: QUEUE_NAMES.BC_BSO_PULL_SYNC,
            queueJobId: jobId,
        })

        // Step 4: return queue metadata for FE feedback and manual smoke checks.
        return {
            runId: String(run.id),
            queueName: QUEUE_NAMES.BC_BSO_PULL_SYNC,
            jobId,
            triggerType: BC_PULL_SYNC_TRIGGER_TYPE.MANUAL,
            deduplicationId: opts.deduplication.id,
            reusedActiveRun: false,
        }
    }
}

export const enqueueBcBsoPullSyncUseCase = new EnqueueBcBsoPullSyncUseCase()
