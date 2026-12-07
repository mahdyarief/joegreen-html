import { QUEUE_NAMES } from '../../../config/BullMQConfig'
import QueueManager from '../../../queues/QueueManager'
import { validate } from '../../../helpers/ZodHelper'
import {
    BcCustomerImportStatusParamsDto,
    BcCustomerImportStatusParamsSchema,
} from '../../../schemas/BcIntegrationSchema'
import {
    BC_CUSTOMER_IMPORT_JOB_STATE,
    TypeBcCustomerImportJobState,
} from './BcCustomerImportTypes'

export type GetBcCustomerImportStatusResult = {
    queueName: typeof QUEUE_NAMES.BC_CUSTOMER_IMPORT
    jobId: string
    state: TypeBcCustomerImportJobState
    isProcessing: boolean
    isFinished: boolean
    progress: unknown
    result: unknown
    failedReason: string | null
}

/**
 * BullMQ can return plugin/version-specific states. Keep the API response
 * inside the enum that Swagger and FE understand.
 */
function normalizeJobState(state: string | null | undefined): TypeBcCustomerImportJobState {
    const values = Object.values(BC_CUSTOMER_IMPORT_JOB_STATE)
    return values.includes(state as TypeBcCustomerImportJobState)
        ? state as TypeBcCustomerImportJobState
        : BC_CUSTOMER_IMPORT_JOB_STATE.UNKNOWN
}

const PROCESSING_JOB_STATES: TypeBcCustomerImportJobState[] = [
    BC_CUSTOMER_IMPORT_JOB_STATE.WAITING,
    BC_CUSTOMER_IMPORT_JOB_STATE.ACTIVE,
    BC_CUSTOMER_IMPORT_JOB_STATE.DELAYED,
]

const FINISHED_JOB_STATES: TypeBcCustomerImportJobState[] = [
    BC_CUSTOMER_IMPORT_JOB_STATE.COMPLETED,
    BC_CUSTOMER_IMPORT_JOB_STATE.FAILED,
    BC_CUSTOMER_IMPORT_JOB_STATE.UNKNOWN,
]

export class GetBcCustomerImportStatusUseCase {
    async execute(params: unknown): Promise<GetBcCustomerImportStatusResult> {
        // Step 1: validate the job id and read BullMQ state directly from Redis.
        const dto = validate(
            BcCustomerImportStatusParamsSchema,
            params
        ) as BcCustomerImportStatusParamsDto
        const queue = QueueManager.getQueue(QUEUE_NAMES.BC_CUSTOMER_IMPORT)
        const job = await queue.getJob(dto.jobId)

        // Step 2: completed jobs expire from Redis after retention. Return a
        // clear unknown state so FE can avoid showing a false success message.
        if (!job) {
            return {
                queueName: QUEUE_NAMES.BC_CUSTOMER_IMPORT,
                jobId: dto.jobId,
                state: BC_CUSTOMER_IMPORT_JOB_STATE.UNKNOWN,
                isProcessing: false,
                isFinished: true,
                progress: null,
                result: null,
                failedReason: 'Job status is no longer available',
            }
        }

        const state = normalizeJobState(await job.getState())

        // Step 3: expose progress/returnvalue without interpreting the worker
        // summary here; the FE owns presentation.
        return {
            queueName: QUEUE_NAMES.BC_CUSTOMER_IMPORT,
            jobId: dto.jobId,
            state,
            isProcessing: PROCESSING_JOB_STATES.includes(state),
            isFinished: FINISHED_JOB_STATES.includes(state),
            progress: job.progress,
            result: job.returnvalue ?? null,
            failedReason: job.failedReason || null,
        }
    }
}

export const getBcCustomerImportStatusUseCase = new GetBcCustomerImportStatusUseCase()
