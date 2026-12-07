/**
 * DeleteJobSchedulerUseCase — Remove a job scheduler by ID
 */
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { JobSchedulerParamsSchema, type JobSchedulerParamsDto } from '../../schemas/JobSchedulerSchema'
import { entityNotFound } from '../../helpers/ErrorHelper'
import QueueManager from '../../queues/QueueManager'
import type { TypeQueueName } from '../../config/BullMQConfig'

export class DeleteJobSchedulerUseCase {
    async execute(input: unknown) {
        const dto = validateAllOrThrow(JobSchedulerParamsSchema, input) as JobSchedulerParamsDto

        const queue = QueueManager.getQueue(dto.queueName as TypeQueueName)

        // removeJobScheduler returns true if removed, false if not found
        const removed = await queue.removeJobScheduler(dto.schedulerId)
        if (!removed) {
            throw entityNotFound('JobScheduler')
        }

        return {
            schedulerId: dto.schedulerId,
            queueName: dto.queueName,
        }
    }
}

export const deleteJobSchedulerUseCase = new DeleteJobSchedulerUseCase()
