import { QUEUE_NAMES } from '../../../config/BullMQConfig'
import { validate } from '../../../helpers/ZodHelper'
import QueueManager from '../../../queues/QueueManager'
import {
    BcProjectImportStatusParamsDto,
    BcProjectImportStatusParamsSchema,
} from '../../../schemas/BcIntegrationSchema'
import {
    BC_PROJECT_IMPORT_JOB_STATE,
    TypeBcProjectImportJobState,
} from './BcProjectImportTypes'

export type GetBcProjectImportStatusResult = {
    queueName: typeof QUEUE_NAMES.BC_PROJECT_IMPORT
    jobId: string
    state: TypeBcProjectImportJobState
    isProcessing: boolean
    isFinished: boolean
    progress: unknown
    result: unknown
    failedReason: string | null
}

/**
 * Converts BullMQ states into the stable API enum expected by FE polling.
 */
function normalizeJobState(state: string | null | undefined): TypeBcProjectImportJobState {
    const values = Object.values(BC_PROJECT_IMPORT_JOB_STATE)
    return values.includes(state as TypeBcProjectImportJobState)
        ? state as TypeBcProjectImportJobState
        : BC_PROJECT_IMPORT_JOB_STATE.UNKNOWN
}

const PROCESSING_JOB_STATES: TypeBcProjectImportJobState[] = [
    BC_PROJECT_IMPORT_JOB_STATE.WAITING,
    BC_PROJECT_IMPORT_JOB_STATE.ACTIVE,
    BC_PROJECT_IMPORT_JOB_STATE.DELAYED,
]

const FINISHED_JOB_STATES: TypeBcProjectImportJobState[] = [
    BC_PROJECT_IMPORT_JOB_STATE.COMPLETED,
    BC_PROJECT_IMPORT_JOB_STATE.FAILED,
    BC_PROJECT_IMPORT_JOB_STATE.UNKNOWN,
]

/**
 * Reads the selected BC Project import job status from BullMQ for FE polling.
 */
export class GetBcProjectImportStatusUseCase {
    /**
     * Returns a compact, UI-friendly status snapshot for one import job.
     */
    async execute(params: unknown): Promise<GetBcProjectImportStatusResult> {
        // Step 1: validate route params and read the job from Redis.
        const dto = validate(
            BcProjectImportStatusParamsSchema,
            params
        ) as BcProjectImportStatusParamsDto
        const queue = QueueManager.getQueue(QUEUE_NAMES.BC_PROJECT_IMPORT)
        const job = await queue.getJob(dto.jobId)

        // Step 2: completed jobs expire from Redis; expose a terminal unknown state.
        if (!job) {
            return {
                queueName: QUEUE_NAMES.BC_PROJECT_IMPORT,
                jobId: dto.jobId,
                state: BC_PROJECT_IMPORT_JOB_STATE.UNKNOWN,
                isProcessing: false,
                isFinished: true,
                progress: null,
                result: null,
                failedReason: 'Job status is no longer available',
            }
        }

        const state = normalizeJobState(await job.getState())

        return {
            queueName: QUEUE_NAMES.BC_PROJECT_IMPORT,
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

export const getBcProjectImportStatusUseCase = new GetBcProjectImportStatusUseCase()
