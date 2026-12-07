import { QueryTypes, Transaction } from 'sequelize'

import { BC_INTEGRATION_OUTBOX } from '../../../constants/AppConstants'
import { badRequest } from '../../../helpers/ErrorHelper'

export type OrderBcSoStagingProcessingRow = {
    orderId: number
    status: string
}

export const BC_SO_STAGING_PROCESSING_STATUSES = new Set<string>([
    BC_INTEGRATION_OUTBOX.STATUS.PENDING,
    BC_INTEGRATION_OUTBOX.STATUS.PROCESSING,
    BC_INTEGRATION_OUTBOX.STATUS.RETRY_SCHEDULED,
])

/**
 * Read latest SO staging processing state for many orders in one query.
 * Callers supply the visible/requested SO IDs; invalid IDs are discarded and an empty batch skips SQL.
 * String parameters match persisted source IDs without casting the indexed WHERE column.
 * Select the latest attempt before filtering status so old processing attempts cannot block a settled SO.
 */
export async function listProcessingBcSoStagingOrderIds(params: {
    orderIds: Array<number | string>
    transaction?: Transaction
}): Promise<Set<number>> {
    const numericOrderIds = [...new Set(
        params.orderIds
            .map(orderId => Number(orderId))
            .filter(orderId => Number.isSafeInteger(orderId) && orderId > 0)
    )]

    if (numericOrderIds.length === 0) {
        return new Set()
    }

    const { sequelize } = DB_PRIMARY
    const rows = await sequelize.query<OrderBcSoStagingProcessingRow>(
        `
        SELECT
            CAST(outbox.sourceId AS UNSIGNED) AS orderId,
            outbox.status
        FROM tb_bc_integration_outbox outbox
        INNER JOIN (
            SELECT sourceId, MAX(id) AS latestId
            FROM tb_bc_integration_outbox
            WHERE flowType = :flowType
              AND sourceType = :sourceType
              AND sourceId IN (:sourceIds)
            GROUP BY sourceId
        ) latest
            ON latest.latestId = outbox.id
        WHERE outbox.status IN (:processingStatuses)
        `,
        {
            replacements: {
                flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.SO_STAGING,
                sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.ORDER,
                // Match the writer's canonical string IDs without casting the indexed column.
                sourceIds: numericOrderIds.map(String),
                processingStatuses: [...BC_SO_STAGING_PROCESSING_STATUSES],
            },
            type: QueryTypes.SELECT,
            transaction: params.transaction,
        }
    )

    return new Set(rows.map((row: OrderBcSoStagingProcessingRow) => Number(row.orderId)))
}

/** Reuse the batched lookup for one SO, including an optional caller-owned transaction. */
export async function isBcSoStagingProcessing(params: {
    orderId: number | string
    transaction?: Transaction
}): Promise<boolean> {
    const processingOrderIds = await listProcessingBcSoStagingOrderIds({
        orderIds: [params.orderId],
        transaction: params.transaction,
    })

    return processingOrderIds.has(Number(params.orderId))
}

/** Reject mutations while the latest SO staging attempt is pending, processing or scheduled for retry. */
export async function assertNoProcessingBcSoStaging(params: {
    orderId: number | string
    transaction?: Transaction
}) {
    if (await isBcSoStagingProcessing(params)) {
        throw badRequest('OrderBcSoStagingOutboxProcessing')
    }
}
