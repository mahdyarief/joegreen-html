import { createHash } from 'crypto'

import { QUEUE_NAMES } from '../../../config/BullMQConfig'
import { BC_INTEGRATION_RUN } from '../../../constants/AppConstants'
import { internalError } from '../../../helpers/ErrorHelper'
import { validate } from '../../../helpers/ZodHelper'
import QueueManager from '../../../queues/QueueManager'
import {
    buildBcProjectImportDeduplicationId,
    buildBcProjectImportDeduplicationOptions,
} from '../../../queues/QueueDeduplication'
import {
    BcProjectImportBodyDto,
    BcProjectImportBodySchema,
} from '../../../schemas/BcIntegrationSchema'
import { bcIntegrationRunWriterUseCase } from '../run'
import {
    BC_PROJECT_IMPORT_TRIGGER_TYPE,
    BcProjectImportJobPayload,
} from './BcProjectImportTypes'

export type EnqueueBcProjectImportResult = {
    runId: string
    queueName: typeof QUEUE_NAMES.BC_PROJECT_IMPORT
    jobId: string | null
    triggerType: typeof BC_PROJECT_IMPORT_TRIGGER_TYPE.MANUAL
    bsoNos: string[]
    deduplicationId: string
    reusedActiveRun: boolean
}

/**
 * Normalizes selected BC BSO Nos for deterministic dedupe and queue payloads.
 */
function normalizeUniqueBsoNos(bsoNos: string[]): string[] {
    return [...new Set(bsoNos.map(bsoNo => bsoNo.trim().toUpperCase()))].sort()
}

/**
 * Keeps import-run dedupe searchable through indexed string columns, not JSON.
 */
function buildImportBatchReferenceId(deduplicationId: string): string {
    return createHash('sha256').update(deduplicationId).digest('hex')
}

/**
 * Creates or reuses a manual BC Project import run and enqueues the worker job.
 */
export class EnqueueBcProjectImportUseCase {
    /**
     * Enqueues selected BSO Nos only; the worker performs BC reads and DB writes.
     */
    async execute(params: {
        data: unknown
        triggeredByAccountId: string
    }): Promise<EnqueueBcProjectImportResult> {
        // Step 1: validate and normalize the selected BSO Nos.
        const dto = validate(BcProjectImportBodySchema, params.data) as BcProjectImportBodyDto
        const bsoNos = normalizeUniqueBsoNos(dto.bsoNos)
        const context = { bsoNos }

        // Step 2: reuse an active identical import run to avoid duplicate queue work.
        const deduplicationId = buildBcProjectImportDeduplicationId(bsoNos)
        const referenceId = buildImportBatchReferenceId(deduplicationId)
        const opts = buildBcProjectImportDeduplicationOptions(bsoNos)
        const activeRun = await bcIntegrationRunWriterUseCase.findActiveRun({
            direction: BC_INTEGRATION_RUN.DIRECTION.BC_TO_EORDERING,
            domain: BC_INTEGRATION_RUN.DOMAIN.BLANKET_SALES_ORDER,
            action: BC_INTEGRATION_RUN.ACTION.IMPORT,
            triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.MANUAL,
            referenceType: BC_INTEGRATION_RUN.REFERENCE_TYPE.IMPORT_BATCH,
            referenceId,
        })

        // A reused run means the previous request is still queued/running; no new Redis job is needed.
        if (activeRun) {
            return {
                runId: String(activeRun.id),
                queueName: QUEUE_NAMES.BC_PROJECT_IMPORT,
                jobId: activeRun.queueJobId,
                triggerType: BC_PROJECT_IMPORT_TRIGGER_TYPE.MANUAL,
                bsoNos,
                deduplicationId,
                reusedActiveRun: true,
            }
        }

        // Persist the integration run before queue enqueue so failures are traceable in sync logs.
        const run = await bcIntegrationRunWriterUseCase.createRun({
            direction: BC_INTEGRATION_RUN.DIRECTION.BC_TO_EORDERING,
            domain: BC_INTEGRATION_RUN.DOMAIN.BLANKET_SALES_ORDER,
            action: BC_INTEGRATION_RUN.ACTION.IMPORT,
            triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.MANUAL,
            createdBy: params.triggeredByAccountId,
            referenceType: BC_INTEGRATION_RUN.REFERENCE_TYPE.IMPORT_BATCH,
            referenceId,
            context,
        })

        // Keep the queue payload compact; BSO rows and lines are fetched by the worker.
        const payload: BcProjectImportJobPayload = {
            runId: String(run.id),
            bsoNos,
            triggerType: BC_PROJECT_IMPORT_TRIGGER_TYPE.MANUAL,
            triggeredByAccountId: params.triggeredByAccountId,
        }

        // Step 3: worker owns BC fetch, local upsert, customer auto-import, and line mapping.
        const job = await bcIntegrationRunWriterUseCase.executeEnqueue(
            {
                runId: run.id,
                queueName: QUEUE_NAMES.BC_PROJECT_IMPORT,
                domain: BC_INTEGRATION_RUN.DOMAIN.BLANKET_SALES_ORDER,
            },
            async () => {
                const queuedJob = await QueueManager.addJobToQueue(
                    QUEUE_NAMES.BC_PROJECT_IMPORT,
                    payload,
                    opts
                )

                // BullMQ should always return a job ID for an accepted import.
                if (!queuedJob?.id) throw internalError('FailedToEnqueueBcProjectImport')
                return queuedJob
            }
        )
        const jobId = String(job.id)

        // Attach queue metadata after enqueue so status polling can resolve the BullMQ job.
        await bcIntegrationRunWriterUseCase.attachQueueJobMetadata({
            runId: run.id,
            queueName: QUEUE_NAMES.BC_PROJECT_IMPORT,
            queueJobId: jobId,
        })

        return {
            runId: String(run.id),
            queueName: QUEUE_NAMES.BC_PROJECT_IMPORT,
            jobId,
            triggerType: BC_PROJECT_IMPORT_TRIGGER_TYPE.MANUAL,
            bsoNos,
            deduplicationId,
            reusedActiveRun: false,
        }
    }
}

export const enqueueBcProjectImportUseCase = new EnqueueBcProjectImportUseCase()
