import { QUEUE_NAMES } from '../../../config/BullMQConfig'
import { validate } from '../../../helpers/ZodHelper'
import QueueManager from '../../../queues/QueueManager'
import {
    BcItemImportStatusParamsDto,
    BcItemImportStatusParamsSchema,
} from '../../../schemas/BcIntegrationSchema'
import {
    BC_ITEM_IMPORT_JOB_STATE,
    TypeBcItemImportJobState,
} from './BcItemImportTypes'

export type GetBcItemImportStatusResult = {
    queueName: typeof QUEUE_NAMES.BC_ITEM_IMPORT
    jobId: string
    state: TypeBcItemImportJobState
    isProcessing: boolean
    isFinished: boolean
    progress: unknown
    result: unknown
    failedReason: string | null
}

function normalizeJobState(state: string | null | undefined): TypeBcItemImportJobState {
    const values = Object.values(BC_ITEM_IMPORT_JOB_STATE)
    return values.includes(state as TypeBcItemImportJobState)
        ? state as TypeBcItemImportJobState
        : BC_ITEM_IMPORT_JOB_STATE.UNKNOWN
}

const PROCESSING_JOB_STATES: TypeBcItemImportJobState[] = [
    BC_ITEM_IMPORT_JOB_STATE.WAITING,
    BC_ITEM_IMPORT_JOB_STATE.ACTIVE,
    BC_ITEM_IMPORT_JOB_STATE.DELAYED,
]

const FINISHED_JOB_STATES: TypeBcItemImportJobState[] = [
    BC_ITEM_IMPORT_JOB_STATE.COMPLETED,
    BC_ITEM_IMPORT_JOB_STATE.FAILED,
    BC_ITEM_IMPORT_JOB_STATE.UNKNOWN,
]

export class GetBcItemImportStatusUseCase {
    /**
     * Return a lightweight import-job status for FE polling.
     *
     * Missing BullMQ jobs are treated as finished UNKNOWN because completed
     * jobs can expire from Redis before the user reopens the page.
     */
    async execute(params: unknown): Promise<GetBcItemImportStatusResult> {
        // Step 1: validate route params and load the job from the import queue.
        const dto = validate(
            BcItemImportStatusParamsSchema,
            params
        ) as BcItemImportStatusParamsDto
        const queue = QueueManager.getQueue(QUEUE_NAMES.BC_ITEM_IMPORT)
        const job = await queue.getJob(dto.jobId)

        // Step 2: expired/missing jobs are treated as terminal UNKNOWN for FE polling.
        if (!job) {
            return {
                queueName: QUEUE_NAMES.BC_ITEM_IMPORT,
                jobId: dto.jobId,
                state: BC_ITEM_IMPORT_JOB_STATE.UNKNOWN,
                isProcessing: false,
                isFinished: true,
                progress: null,
                result: null,
                failedReason: 'Job status is no longer available',
            }
        }

        // Step 3: normalize BullMQ state into the small response contract used by FE.
        const state = normalizeJobState(await job.getState())

        return {
            queueName: QUEUE_NAMES.BC_ITEM_IMPORT,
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

export const getBcItemImportStatusUseCase = new GetBcItemImportStatusUseCase()
