import { QueryTypes, Transaction } from 'sequelize'

import { QUEUE_NAMES } from '../../config/BullMQConfig'
import {
    BC_INTEGRATION_RUN,
    BC_INTEGRATION_OUTBOX,
    BC_SO_STAGING_ENTRY_LOG,
    BcIntegrationOutboxStatusType,
} from '../../constants/AppConstants'
import { badRequest } from '../../helpers/ErrorHelper'
import { validate } from '../../helpers/ZodHelper'
import QueueManager from '../../queues/QueueManager'
import { buildBcPushOutboxDeduplicationOptions } from '../../queues/QueueDeduplication'
import { OrderIdSchema } from '../../schemas/OrderSchema'
import { bcIntegrationRunWriterUseCase } from '../bcIntegration/run'

const BC_SO_STAGING_RETRY_TRIGGER_TYPE = 'MANUAL_RETRY'

type SoStagingOutboxRow = {
    id: number
    status: BcIntegrationOutboxStatusType
}

type RetryBcSoStagingResult = {
    outboxId: string
    runId: string
    queueName: typeof QUEUE_NAMES.BC_PUSH_OUTBOX
    triggerType: typeof BC_SO_STAGING_RETRY_TRIGGER_TYPE
    deduplicationId: string
}

/**
 * Locks the latest SO staging outbox for an order before retry mutation.
 * The lock prevents two internal users from resetting/enqueuing the same outbox concurrently.
 */
async function findSoStagingOutboxForUpdate(
    orderId: number,
    transaction: Transaction
): Promise<SoStagingOutboxRow | null> {
    const { sequelize } = DB_PRIMARY
    const rows = await sequelize.query<SoStagingOutboxRow>(
        `
        SELECT id, status
        FROM tb_bc_integration_outbox
        WHERE flowType = :flowType
          AND sourceType = :sourceType
          AND CAST(sourceId AS UNSIGNED) = :sourceId
        ORDER BY id DESC
        LIMIT 1
        FOR UPDATE
        `,
        {
            replacements: {
                flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.SO_STAGING,
                sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.ORDER,
                sourceId: orderId,
            },
            type: QueryTypes.SELECT,
            transaction,
        }
    )

    return rows[0] || null
}

/**
 * Resets only retryable SO staging state.
 *
 * Successful item logs are intentionally preserved so manual retry sends only
 * the entries still pending/failed according to worker-side behavior.
 */
async function resetRetryableOutboxAndLogs(params: {
    outboxId: number
    transaction: Transaction
}) {
    const { sequelize } = DB_PRIMARY

    await sequelize.query(
        `
        UPDATE tb_bc_so_staging_entry_logs
        SET
            status = :pendingStatus,
            lastErrorCode = NULL,
            lastErrorMessage = NULL,
            updatedAt = CURRENT_TIMESTAMP
        WHERE BcIntegrationOutboxId = :outboxId
          AND status <> :successStatus
        `,
        {
            replacements: {
                outboxId: params.outboxId,
                pendingStatus: BC_SO_STAGING_ENTRY_LOG.STATUS.PENDING,
                successStatus: BC_SO_STAGING_ENTRY_LOG.STATUS.SUCCESS,
            },
            type: QueryTypes.UPDATE,
            transaction: params.transaction,
        }
    )

    await sequelize.query(
        `
        UPDATE tb_bc_integration_outbox
        SET
            status = :pendingStatus,
            nextRetryAt = NULL,
            lastErrorCode = NULL,
            lastErrorMessage = NULL,
            updatedAt = CURRENT_TIMESTAMP
        WHERE id = :outboxId
        `,
        {
            replacements: {
                outboxId: params.outboxId,
                pendingStatus: BC_INTEGRATION_OUTBOX.STATUS.PENDING,
            },
            type: QueryTypes.UPDATE,
            transaction: params.transaction,
        }
    )
}

class RetryBcSoStagingUseCase {
    /**
     * Requeues a failed/pending SO staging outbox for internal/admin retry.
     */
    async execute(params: { orderId: string | number }): Promise<RetryBcSoStagingResult> {
        const { orderId } = validate(OrderIdSchema, { orderId: params.orderId })
        const { sequelize, Order } = DB_PRIMARY

        const result = await sequelize.transaction(async (transaction: Transaction) => {
            // Step 1: Validate the order exists and lock the staging outbox row.
            const order = await Order.findByPk(orderId, {
                attributes: ['id'],
                transaction,
            })
            if (!order) {
                throw badRequest('OrderNotFound')
            }

            const outbox = await findSoStagingOutboxForUpdate(orderId, transaction)
            if (!outbox) {
                throw badRequest('OrderBcSoStagingOutboxNotFound')
            }

            if (outbox.status === BC_INTEGRATION_OUTBOX.STATUS.PROCESSING) {
                throw badRequest('OrderBcSoStagingOutboxProcessing')
            }

            if (outbox.status === BC_INTEGRATION_OUTBOX.STATUS.SUCCESS) {
                throw badRequest('OrderBcSoStagingOutboxAlreadySuccess')
            }

            // Step 2: Clear retryable error state while preserving successful item logs.
            await resetRetryableOutboxAndLogs({
                outboxId: outbox.id,
                transaction,
            })
            const run = await bcIntegrationRunWriterUseCase.createRun(
                {
                    direction: BC_INTEGRATION_RUN.DIRECTION.EORDERING_TO_BC,
                    domain: BC_INTEGRATION_RUN.DOMAIN.SO_STAGING,
                    action: BC_INTEGRATION_RUN.ACTION.PUSH,
                    triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.RETRY,
                    sourceType: BC_INTEGRATION_RUN.SOURCE_TYPE.ORDER,
                    sourceId: String(orderId),
                    referenceType: BC_INTEGRATION_RUN.REFERENCE_TYPE.OUTBOX,
                    referenceId: String(outbox.id),
                },
                { transaction }
            )

            return {
                outboxId: String(outbox.id),
                runId: String(run.id),
            }
        })

        // Step 3: Enqueue outside the transaction after the retry state is committed.
        const opts = buildBcPushOutboxDeduplicationOptions(result.outboxId)
        await bcIntegrationRunWriterUseCase.executeEnqueue(
            {
                runId: result.runId,
                queueName: QUEUE_NAMES.BC_PUSH_OUTBOX,
                domain: BC_INTEGRATION_RUN.DOMAIN.SO_STAGING,
            },
            async () => QueueManager.addJobToQueue(
                QUEUE_NAMES.BC_PUSH_OUTBOX,
                {
                    outboxId: result.outboxId,
                    runId: result.runId,
                    triggerType: BC_SO_STAGING_RETRY_TRIGGER_TYPE,
                },
                opts
            )
        )

        return {
            outboxId: result.outboxId,
            runId: result.runId,
            queueName: QUEUE_NAMES.BC_PUSH_OUTBOX,
            triggerType: BC_SO_STAGING_RETRY_TRIGGER_TYPE,
            deduplicationId: opts.deduplication.id,
        }
    }
}

export const retryBcSoStagingUseCase = new RetryBcSoStagingUseCase()
