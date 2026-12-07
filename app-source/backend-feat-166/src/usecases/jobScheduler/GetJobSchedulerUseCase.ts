/**
 * GetJobSchedulerUseCase — Get a single job scheduler by ID
 */
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { JobSchedulerParamsSchema, type JobSchedulerParamsDto } from '../../schemas/JobSchedulerSchema'
import { entityNotFound } from '../../helpers/ErrorHelper'
import QueueManager from '../../queues/QueueManager'
import type { TypeQueueName } from '../../config/BullMQConfig'

export class GetJobSchedulerUseCase {
    async execute(input: unknown) {
        const dto = validateAllOrThrow(JobSchedulerParamsSchema, input) as JobSchedulerParamsDto

        const queue = QueueManager.getQueue(dto.queueName as TypeQueueName)
        const scheduler = await queue.getJobScheduler(dto.schedulerId)

        if (!scheduler) {
            throw entityNotFound('JobScheduler')
        }

        return {
            schedulerId: dto.schedulerId,
            queueName: dto.queueName,
            scheduler,
        }
    }
}

export const getJobSchedulerUseCase = new GetJobSchedulerUseCase()
