import { QUEUE_NAMES } from '../../../config/BullMQConfig'
import { BC_INTEGRATION_RUN } from '../../../constants/AppConstants'
import QueueManager from '../../../queues/QueueManager'
import {
    buildBcCustomerImportDeduplicationOptions,
    buildBcCustomerImportDeduplicationId,
} from '../../../queues/QueueDeduplication'
import { internalError } from '../../../helpers/ErrorHelper'
import { validate } from '../../../helpers/ZodHelper'
import {
    BcCustomerImportBodyDto,
    BcCustomerImportBodySchema,
} from '../../../schemas/BcIntegrationSchema'
import {
    BC_CUSTOMER_IMPORT_TRIGGER_TYPE,
    BcCustomerImportJobPayload,
} from './BcCustomerImportTypes'
import { bcIntegrationRunWriterUseCase } from '../run'

export type EnqueueBcCustomerImportResult = {
    runId: string
    queueName: typeof QUEUE_NAMES.BC_CUSTOMER_IMPORT
    jobId: string | null
    triggerType: typeof BC_CUSTOMER_IMPORT_TRIGGER_TYPE.MANUAL
    customerNos: string[]
    deduplicationId: string
    reusedActiveRun: boolean
}

/**
 * Match worker-side normalization so duplicate selections collapse into one
 * deterministic batch and one deterministic deduplication id.
 */
function normalizeUniqueCustomerNos(customerNos: string[]): string[] {
    return [...new Set(customerNos.map(customerNo => customerNo.trim().toUpperCase()))].sort()
}

export class EnqueueBcCustomerImportUseCase {
    async execute(params: {
        data: unknown
        triggeredByAccountId: string
    }): Promise<EnqueueBcCustomerImportResult> {
        // Step 1: validate user input before touching BullMQ.
        const dto = validate(BcCustomerImportBodySchema, params.data) as BcCustomerImportBodyDto
        const customerNos = normalizeUniqueCustomerNos(dto.customerNos)
        const context = { customerNos }

        // Step 2: create a small job payload; worker owns BC fetch and DB writes.
        const opts = buildBcCustomerImportDeduplicationOptions(customerNos)
        const activeRun = await bcIntegrationRunWriterUseCase.findActiveRun({
            direction: BC_INTEGRATION_RUN.DIRECTION.BC_TO_EORDERING,
            domain: BC_INTEGRATION_RUN.DOMAIN.CUSTOMER,
            action: BC_INTEGRATION_RUN.ACTION.IMPORT,
            triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.MANUAL,
            context,
        })

        if (activeRun) {
            return {
                runId: String(activeRun.id),
                queueName: QUEUE_NAMES.BC_CUSTOMER_IMPORT,
                jobId: activeRun.queueJobId,
                triggerType: BC_CUSTOMER_IMPORT_TRIGGER_TYPE.MANUAL,
                customerNos,
                deduplicationId: buildBcCustomerImportDeduplicationId(customerNos),
                reusedActiveRun: true,
            }
        }

        const run = await bcIntegrationRunWriterUseCase.createRun({
            direction: BC_INTEGRATION_RUN.DIRECTION.BC_TO_EORDERING,
            domain: BC_INTEGRATION_RUN.DOMAIN.CUSTOMER,
            action: BC_INTEGRATION_RUN.ACTION.IMPORT,
            triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.MANUAL,
            createdBy: params.triggeredByAccountId,
            context,
        })
        const payload: BcCustomerImportJobPayload = {
            runId: String(run.id),
            customerNos,
            triggerType: BC_CUSTOMER_IMPORT_TRIGGER_TYPE.MANUAL,
            triggeredByAccountId: params.triggeredByAccountId,
        }

        // Step 3: enqueue exactly one batch job for up to five selected customers.
        const job = await bcIntegrationRunWriterUseCase.executeEnqueue(
            {
                runId: run.id,
                queueName: QUEUE_NAMES.BC_CUSTOMER_IMPORT,
                domain: BC_INTEGRATION_RUN.DOMAIN.CUSTOMER,
            },
            async () => {
                const queuedJob = await QueueManager.addJobToQueue(
                    QUEUE_NAMES.BC_CUSTOMER_IMPORT,
                    payload,
                    opts
                )

                // The FE cannot poll without a job ID, so treat an empty result as enqueue failure.
                if (!queuedJob?.id) throw internalError('FailedToEnqueueBcCustomerImport')
                return queuedJob
            }
        )
        const jobId = String(job.id)

        await bcIntegrationRunWriterUseCase.attachQueueJobMetadata({
            runId: run.id,
            queueName: QUEUE_NAMES.BC_CUSTOMER_IMPORT,
            queueJobId: jobId,
        })

        return {
            runId: String(run.id),
            queueName: QUEUE_NAMES.BC_CUSTOMER_IMPORT,
            jobId,
            triggerType: BC_CUSTOMER_IMPORT_TRIGGER_TYPE.MANUAL,
            customerNos,
            deduplicationId: buildBcCustomerImportDeduplicationId(customerNos),
            reusedActiveRun: false,
        }
    }
}

export const enqueueBcCustomerImportUseCase = new EnqueueBcCustomerImportUseCase()
