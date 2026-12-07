/**
 * ListJobSchedulersUseCase — List all job schedulers, optionally filtered by queue
 */
import { validate } from '../../helpers/ZodHelper'
import { ListJobSchedulersQuerySchema, type ListJobSchedulersQueryDto } from '../../schemas/JobSchedulerSchema'
import QueueManager from '../../queues/QueueManager'
import { QUEUE_NAMES, type TypeQueueName } from '../../config/BullMQConfig'

export class ListJobSchedulersUseCase {
    async execute(input: unknown) {
        const dto = validate(ListJobSchedulersQuerySchema, input) as ListJobSchedulersQueryDto

        const queuesToCheck = dto.queueName
            ? [dto.queueName]
            : Object.values(QUEUE_NAMES)

        const schedulers = []

        for (const name of queuesToCheck) {
            const queue = QueueManager.getQueue(name as TypeQueueName)
            // Paginated, ascending by next execution time
            const queueSchedulers = await queue.getJobSchedulers(0, 100, true)

            for (const scheduler of queueSchedulers) {
                schedulers.push({
                    schedulerId: scheduler.key,
                    queueName: name,
                    pattern: scheduler.pattern,
                    next: scheduler.next,
                })
            }
        }

        return {
            schedulers,
            total: schedulers.length,
        }
    }
}

export const listJobSchedulersUseCase = new ListJobSchedulersUseCase()
