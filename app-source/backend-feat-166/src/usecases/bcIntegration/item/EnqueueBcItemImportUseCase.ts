import { createHash } from 'crypto'

import { QUEUE_NAMES } from '../../../config/BullMQConfig'
import { BC_INTEGRATION_RUN } from '../../../constants/AppConstants'
import { internalError } from '../../../helpers/ErrorHelper'
import { validate } from '../../../helpers/ZodHelper'
import QueueManager from '../../../queues/QueueManager'
import {
    buildBcItemImportDeduplicationId,
    buildBcItemImportDeduplicationOptions,
} from '../../../queues/QueueDeduplication'
import {
    BcItemImportBodyDto,
    BcItemImportBodySchema,
} from '../../../schemas/BcIntegrationSchema'
import {
    BC_ITEM_IMPORT_TRIGGER_TYPE,
    BcItemImportJobPayload,
} from './BcItemImportTypes'
import { bcIntegrationRunWriterUseCase } from '../run'

export type EnqueueBcItemImportResult = {
    runId: string
    queueName: typeof QUEUE_NAMES.BC_ITEM_IMPORT
    jobId: string | null
    triggerType: typeof BC_ITEM_IMPORT_TRIGGER_TYPE.MANUAL
    itemNos: string[]
    deduplicationId: string
    reusedActiveRun: boolean
}

function normalizeUniqueItemNos(itemNos: string[]): string[] {
    return [...new Set(itemNos.map(itemNo => itemNo.trim().toUpperCase()))].sort()
}

function buildImportBatchReferenceId(deduplicationId: string): string {
    return createHash('sha256').update(deduplicationId).digest('hex')
}

export class EnqueueBcItemImportUseCase {
    /**
     * Enqueue a bounded manual BC Item import job.
     *
     * Item Nos are sorted before deduplication-id generation so retrying the
     * same selection in a different order resolves to the same BullMQ job.
     */
    async execute(params: {
        data: unknown
        triggeredByAccountId: string
    }): Promise<EnqueueBcItemImportResult> {
        // Step 1: validate and normalize the selected Item Nos.
        const dto = validate(BcItemImportBodySchema, params.data) as BcItemImportBodyDto
        const itemNos = normalizeUniqueItemNos(dto.itemNos)
        const context = { itemNos }

        // Step 2: build a stable deduplication key from the sorted selection.
        const deduplicationId = buildBcItemImportDeduplicationId(itemNos)
        const referenceId = buildImportBatchReferenceId(deduplicationId)
        const opts = buildBcItemImportDeduplicationOptions(itemNos)
        const activeRun = await bcIntegrationRunWriterUseCase.findActiveRun({
            direction: BC_INTEGRATION_RUN.DIRECTION.BC_TO_EORDERING,
            domain: BC_INTEGRATION_RUN.DOMAIN.ITEM,
            action: BC_INTEGRATION_RUN.ACTION.IMPORT,
            triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.MANUAL,
            referenceType: BC_INTEGRATION_RUN.REFERENCE_TYPE.IMPORT_BATCH,
            referenceId,
        })

        if (activeRun) {
            return {
                runId: String(activeRun.id),
                queueName: QUEUE_NAMES.BC_ITEM_IMPORT,
                jobId: activeRun.queueJobId,
                triggerType: BC_ITEM_IMPORT_TRIGGER_TYPE.MANUAL,
                itemNos,
                deduplicationId,
                reusedActiveRun: true,
            }
        }

        const run = await bcIntegrationRunWriterUseCase.createRun({
            direction: BC_INTEGRATION_RUN.DIRECTION.BC_TO_EORDERING,
            domain: BC_INTEGRATION_RUN.DOMAIN.ITEM,
            action: BC_INTEGRATION_RUN.ACTION.IMPORT,
            triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.MANUAL,
            createdBy: params.triggeredByAccountId,
            referenceType: BC_INTEGRATION_RUN.REFERENCE_TYPE.IMPORT_BATCH,
            referenceId,
            context,
        })
        const payload: BcItemImportJobPayload = {
            runId: String(run.id),
            itemNos,
            triggerType: BC_ITEM_IMPORT_TRIGGER_TYPE.MANUAL,
            triggeredByAccountId: params.triggeredByAccountId,
        }

        // Step 3: enqueue the worker job; actual BC fetch/merge is owned by worker repo.
        const job = await bcIntegrationRunWriterUseCase.executeEnqueue(
            {
                runId: run.id,
                queueName: QUEUE_NAMES.BC_ITEM_IMPORT,
                domain: BC_INTEGRATION_RUN.DOMAIN.ITEM,
            },
            async () => {
                const queuedJob = await QueueManager.addJobToQueue(
                    QUEUE_NAMES.BC_ITEM_IMPORT,
                    payload,
                    opts
                )

                if (!queuedJob?.id) throw internalError('FailedToEnqueueBcItemImport')
                return queuedJob
            }
        )
        const jobId = String(job.id)

        await bcIntegrationRunWriterUseCase.attachQueueJobMetadata({
            runId: run.id,
            queueName: QUEUE_NAMES.BC_ITEM_IMPORT,
            queueJobId: jobId,
        })

        // Step 4: return queue metadata for FE polling.
        return {
            runId: String(run.id),
            queueName: QUEUE_NAMES.BC_ITEM_IMPORT,
            jobId,
            triggerType: BC_ITEM_IMPORT_TRIGGER_TYPE.MANUAL,
            itemNos,
            deduplicationId,
            reusedActiveRun: false,
        }
    }
}

export const enqueueBcItemImportUseCase = new EnqueueBcItemImportUseCase()
