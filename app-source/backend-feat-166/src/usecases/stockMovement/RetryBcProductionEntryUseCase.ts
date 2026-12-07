import { QueryTypes, Transaction } from 'sequelize'

import { QUEUE_NAMES } from '../../config/BullMQConfig'
import {
    BC_INTEGRATION_OUTBOX,
    BC_INTEGRATION_RUN,
    BcIntegrationOutboxStatusType,
} from '../../constants/AppConstants'
import { badRequest } from '../../helpers/ErrorHelper'
import { validate } from '../../helpers/ZodHelper'
import QueueManager from '../../queues/QueueManager'
import { buildBcPushOutboxDeduplicationOptions } from '../../queues/QueueDeduplication'
import {
    StockMovementIdParamDto,
    StockMovementIdParamSchema,
} from '../../schemas/StockMovementSchema'
import { bcIntegrationRunWriterUseCase } from '../bcIntegration/run'
import { lockActiveStockMovementBcSource } from './helpers/StockMovementBcSourceGuardHelper'

const BC_PRODUCTION_ENTRY_RETRY_TRIGGER_TYPE = 'MANUAL_RETRY'

type ProductionEntryOutboxRow = {
    id: number
    status: BcIntegrationOutboxStatusType
}

type RetryBcProductionEntryResult = {
    outboxId: string
    runId: string
    queueName: typeof QUEUE_NAMES.BC_PUSH_OUTBOX
    triggerType: typeof BC_PRODUCTION_ENTRY_RETRY_TRIGGER_TYPE
    deduplicationId: string
}

/**
 * Lock the latest Production Entry outbox row for one Stock Movement.
 *
 * @param stockMovementId - Local Stock Movement ID.
 * @param transaction - Active retry transaction.
 * @returns Locked outbox row or null.
 */
async function findProductionEntryOutboxForUpdate(
    stockMovementId: number,
    transaction: Transaction
): Promise<ProductionEntryOutboxRow | null> {
    const { sequelize } = DB_PRIMARY
    const rows = await sequelize.query<ProductionEntryOutboxRow>(
        `
        SELECT id, status
        FROM tb_bc_integration_outbox
        WHERE flowType = :flowType
          AND sourceType = :sourceType
          AND sourceId = :sourceId
        ORDER BY id DESC
        LIMIT 1
        FOR UPDATE
        `,
        {
            replacements: {
                flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.PRODUCTION_ENTRY,
                sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.STOCK_MOVEMENT,
                sourceId: String(stockMovementId),
            },
            type: QueryTypes.SELECT,
            transaction,
        }
    )

    return rows[0] || null
}

/**
 * Reset a failed/retryable Production Entry outbox back to pending.
 *
 * The original request payload and BC identifiers are preserved; retry only changes
 * retry state and error metadata.
 *
 * @param params.outboxId - Outbox row ID.
 * @param params.transaction - Active retry transaction.
 */
async function resetRetryableProductionEntryOutbox(params: {
    outboxId: number
    transaction: Transaction
}) {
    const { sequelize } = DB_PRIMARY

    await sequelize.query(
        `
        UPDATE tb_bc_integration_outbox
        SET
            status = :pendingStatus,
            nextRetryAt = NULL,
            lastErrorCode = NULL,
            lastErrorMessage = NULL,
            processedAt = NULL,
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

/**
 * Use case for manually retrying a BC Production Entry outbox from Stock Movement detail/logs.
 */
class RetryBcProductionEntryUseCase {
    /**
     * Validate an active Stock Movement, reset its outbox and create a retry run before queueing push.
     * Item-first locking serializes retry with undo; cancelled outboxes cannot be revived.
     *
     * @param params.stockMovementId - Stock Movement ID from route param.
     * @returns Queue metadata for the retry request.
     */
    async execute(params: { stockMovementId: string | number }): Promise<RetryBcProductionEntryResult> {
        const dto = validate(
            StockMovementIdParamSchema,
            params
        ) as StockMovementIdParamDto
        const { sequelize } = DB_PRIMARY
        const identified = await DB_PRIMARY.StockMovement.findByPk(dto.stockMovementId, { attributes: ['id', 'ItemId'] })
        if (!identified) throw badRequest('StockMovementNotFound')

        // Step 1: lock and reset the outbox together with the new Log Center run.
        const result = await sequelize.transaction(async (transaction: Transaction) => {
            await lockActiveStockMovementBcSource(dto.stockMovementId, transaction, identified.ItemId)

            const outbox = await findProductionEntryOutboxForUpdate(
                dto.stockMovementId,
                transaction
            )
            if (!outbox) {
                throw badRequest('BcProductionEntryOutboxNotFound')
            }

            if (outbox.status === BC_INTEGRATION_OUTBOX.STATUS.CANCELLED) {
                throw badRequest('StockMovementBcOutboxCancelled')
            }

            if (outbox.status === BC_INTEGRATION_OUTBOX.STATUS.PROCESSING) {
                throw badRequest('BcProductionEntryOutboxProcessing')
            }

            if (outbox.status === BC_INTEGRATION_OUTBOX.STATUS.SUCCESS) {
                throw badRequest('BcProductionEntryOutboxAlreadySuccess')
            }

            // Step 2: return outbox to PENDING without mutating the original BC payload.
            await resetRetryableProductionEntryOutbox({
                outboxId: outbox.id,
                transaction,
            })

            // Step 3: create a retry run linked to the same outbox row.
            const run = await bcIntegrationRunWriterUseCase.createRun(
                {
                    direction: BC_INTEGRATION_RUN.DIRECTION.EORDERING_TO_BC,
                    domain: BC_INTEGRATION_RUN.DOMAIN.PRODUCTION_ENTRY,
                    action: BC_INTEGRATION_RUN.ACTION.PUSH,
                    triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.RETRY,
                    sourceType: BC_INTEGRATION_RUN.SOURCE_TYPE.STOCK_MOVEMENT,
                    sourceId: String(dto.stockMovementId),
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

        const opts = buildBcPushOutboxDeduplicationOptions(result.outboxId)
        // Step 4: enqueue after transaction commit; failed enqueue marks the run as failed.
        await bcIntegrationRunWriterUseCase.executeEnqueue(
            {
                runId: result.runId,
                queueName: QUEUE_NAMES.BC_PUSH_OUTBOX,
                domain: BC_INTEGRATION_RUN.DOMAIN.PRODUCTION_ENTRY,
            },
            async () => QueueManager.addJobToQueue(
                QUEUE_NAMES.BC_PUSH_OUTBOX,
                {
                    outboxId: result.outboxId,
                    runId: result.runId,
                    triggerType: BC_PRODUCTION_ENTRY_RETRY_TRIGGER_TYPE,
                },
                opts
            )
        )

        return {
            outboxId: result.outboxId,
            runId: result.runId,
            queueName: QUEUE_NAMES.BC_PUSH_OUTBOX,
            triggerType: BC_PRODUCTION_ENTRY_RETRY_TRIGGER_TYPE,
            deduplicationId: opts.deduplication.id,
        }
    }
}

export const retryBcProductionEntryUseCase = new RetryBcProductionEntryUseCase()
