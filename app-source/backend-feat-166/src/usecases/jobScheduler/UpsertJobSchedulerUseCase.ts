/**
 * UpsertJobSchedulerUseCase — Create or update a BullMQ job scheduler
 */
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { UpsertJobSchedulerSchema, type UpsertJobSchedulerDto } from '../../schemas/JobSchedulerSchema'
import QueueManager from '../../queues/QueueManager'
import type { TypeQueueName } from '../../config/BullMQConfig'
import { QUEUE_NAMES } from '../../config/BullMQConfig'
import { badRequest } from '../../helpers/ErrorHelper'

export class UpsertJobSchedulerUseCase {
    async execute(input: unknown) {
        const dto = validateAllOrThrow(UpsertJobSchedulerSchema, input) as UpsertJobSchedulerDto

        // Keep inspection/removal available, but never recreate the retired full PO pull.
        if (dto.queueName === QUEUE_NAMES.BC_PROD_ORDER_PULL_SYNC) {
            throw badRequest('BcProdOrderPullDisabled')
        }

        const queue = QueueManager.getQueue(dto.queueName as TypeQueueName)

        // Upsert scheduler (idempotent)
        await queue.upsertJobScheduler(
            dto.schedulerId,
            { pattern: dto.pattern || '0 0 * * * *' },
            dto.jobTemplate
        )

        // Return updated scheduler info
        const scheduler = await queue.getJobScheduler(dto.schedulerId)

        return {
            schedulerId: dto.schedulerId,
            queueName: dto.queueName,
            scheduler,
        }
    }
}

export const upsertJobSchedulerUseCase = new UpsertJobSchedulerUseCase()
