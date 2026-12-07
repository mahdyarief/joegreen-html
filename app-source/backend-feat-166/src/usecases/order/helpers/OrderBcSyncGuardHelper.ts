import { QueryTypes, Transaction } from 'sequelize'
import { badRequest } from '../../../helpers/ErrorHelper'
import { BC_INTEGRATION_OUTBOX } from '../../../constants/AppConstants'
import {
    ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD,
    OrderChangeLogSummaryJson,
} from '../../../types/OrderChangeLog'

const STAGING_RELEVANT_ORDER_FIELDS = new Set<string>([
    ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.CUSTOMER_PO_NUMBER,
    ORDER_CHANGE_LOG_ORDER_INFORMATION_FIELD.FULFILLMENT_METHOD,
])

/** Identify PO, fulfillment, or item diffs that cannot be reconciled with an existing staging attempt. */
export function hasBcStagingRelevantOrderChange(summary: OrderChangeLogSummaryJson): boolean {
    if (summary.panelItemsChanged || summary.accessoryItemsChanged) {
        return true
    }

    return summary.orderInformationChanges.some((change) =>
        STAGING_RELEVANT_ORDER_FIELDS.has(change.field)
    )
}

/**
 * Check any staging history, not only successful attempts. Canonical string ID
 * equality keeps the existing source index usable; one match is sufficient.
 */
async function hasSoStagingOutboxHistory(params: {
    orderId: number
    transaction?: Transaction
}): Promise<boolean> {
    const { sequelize } = DB_PRIMARY
    const rows = await sequelize.query<{ id: number }>(
        `
        SELECT id
        FROM tb_bc_integration_outbox
        WHERE flowType = :flowType
          AND sourceType = :sourceType
          AND sourceId = :sourceId
        LIMIT 1
        `,
        {
            replacements: {
                flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.SO_STAGING,
                sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.ORDER,
                sourceId: String(params.orderId),
            },
            type: QueryTypes.SELECT,
            transaction: params.transaction,
        }
    )

    return rows.length > 0
}

/**
 * Temporary MVP guard until BC update/cancel behavior is confirmed.
 * Only staging-relevant edits are blocked, so local lifecycle updates can keep working.
 * Failed/cancelled attempts count as history, and the guard remains active while
 * customer PO transmission to BC is deferred.
 */
export async function assertBcStagingRelevantUpdateAllowed(params: {
    orderId: number
    hasStagingRelevantChange: boolean
    transaction?: Transaction
}): Promise<void> {
    if (!params.hasStagingRelevantChange) {
        return
    }

    if (await hasSoStagingOutboxHistory(params)) {
        throw badRequest('OrderBcStagingUpdateBlocked')
    }
}
