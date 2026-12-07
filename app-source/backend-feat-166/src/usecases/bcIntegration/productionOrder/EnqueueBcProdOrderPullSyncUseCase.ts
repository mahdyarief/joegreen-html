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
    'Manual Production Order sync run was pending but BullMQ job is no longer active.'

export type EnqueueBcProdOrderPullSyncResult = {
    runId: string
    queueName: typeof QUEUE_NAMES.BC_PROD_ORDER_PULL_SYNC
    jobId: string | null
    triggerType: typeof BC_PULL_SYNC_TRIGGER_TYPE.MANUAL
    deduplicationId: string
    reusedActiveRun: boolean
}

/**
 * Enqueue a manual Released Production Order + Resource pull sync.
 */
export class EnqueueBcProdOrderPullSyncUseCase {
    /**
     * Create or reuse an active Production Order sync run and enqueue the worker job.
     *
     * @param params.triggeredByAccountId - Account ID that triggered manual sync.
     * @returns Queue/run metadata for FE toast/status handling.
     */
    async execute(params: {
        triggeredByAccountId: string
    }): Promise<EnqueueBcProdOrderPullSyncResult> {
        // Step 1: use the same deduplication key as worker/domain-level pull sync.
        const opts = buildBcPullSyncDeduplicationOptions(
            BC_PULL_SYNC_DOMAIN.RELEASED_PROD_ORDER
        )

        // Step 2: reuse an active manual run instead of creating duplicate jobs.
        const activeRun = await bcIntegrationRunWriterUseCase.findActiveRun({
            direction: BC_INTEGRATION_RUN.DIRECTION.BC_TO_EORDERING,
            domain: BC_INTEGRATION_RUN.DOMAIN.PRODUCTION_ORDER,
            action: BC_INTEGRATION_RUN.ACTION.PULL,
            triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.MANUAL,
        })

        if (activeRun) {
            const shouldReuseActiveRun = await shouldReuseActiveRunOrCancelStale({
                run: activeRun,
                queueName: QUEUE_NAMES.BC_PROD_ORDER_PULL_SYNC,
                staleErrorMessage: STALE_ACTIVE_RUN_ERROR_MESSAGE,
            })

            if (shouldReuseActiveRun) {
                return {
                    runId: String(activeRun.id),
                    queueName: QUEUE_NAMES.BC_PROD_ORDER_PULL_SYNC,
                    jobId: activeRun.queueJobId,
                    triggerType: BC_PULL_SYNC_TRIGGER_TYPE.MANUAL,
                    deduplicationId: opts.deduplication.id,
                    reusedActiveRun: true,
                }
            }
        }

        // Step 3: create a Log Center run before enqueue so enqueue failures are visible.
        const run = await bcIntegrationRunWriterUseCase.createRun({
            direction: BC_INTEGRATION_RUN.DIRECTION.BC_TO_EORDERING,
            domain: BC_INTEGRATION_RUN.DOMAIN.PRODUCTION_ORDER,
            action: BC_INTEGRATION_RUN.ACTION.PULL,
            triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.MANUAL,
            createdBy: params.triggeredByAccountId,
        })

        // Step 4: enqueue a small job payload; worker fetches BC payload itself.
        const job = await bcIntegrationRunWriterUseCase.executeEnqueue(
            {
                runId: run.id,
                queueName: QUEUE_NAMES.BC_PROD_ORDER_PULL_SYNC,
                domain: BC_INTEGRATION_RUN.DOMAIN.PRODUCTION_ORDER,
            },
            async () => QueueManager.addJobToQueue(
                QUEUE_NAMES.BC_PROD_ORDER_PULL_SYNC,
                {
                    runId: String(run.id),
                    syncDomain: BC_PULL_SYNC_DOMAIN.RELEASED_PROD_ORDER,
                    triggerType: BC_PULL_SYNC_TRIGGER_TYPE.MANUAL,
                    triggeredByAccountId: params.triggeredByAccountId,
                },
                opts
            )
        )

        const jobId = job?.id ? String(job.id) : null

        // Step 5: attach BullMQ job metadata after successful enqueue.
        await bcIntegrationRunWriterUseCase.attachQueueJobMetadata({
            runId: run.id,
            queueName: QUEUE_NAMES.BC_PROD_ORDER_PULL_SYNC,
            queueJobId: jobId,
        })

        return {
            runId: String(run.id),
            queueName: QUEUE_NAMES.BC_PROD_ORDER_PULL_SYNC,
            jobId,
            triggerType: BC_PULL_SYNC_TRIGGER_TYPE.MANUAL,
            deduplicationId: opts.deduplication.id,
            reusedActiveRun: false,
        }
    }
}

export const enqueueBcProdOrderPullSyncUseCase = new EnqueueBcProdOrderPullSyncUseCase()
