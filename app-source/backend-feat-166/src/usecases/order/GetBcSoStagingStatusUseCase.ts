import { QueryTypes } from 'sequelize'
import { BC_INTEGRATION_OUTBOX, BcIntegrationOutboxStatusType } from '../../constants/AppConstants'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { validate } from '../../helpers/ZodHelper'
import { OrderIdSchema } from '../../schemas/OrderSchema'

type BcSoStagingStatusRow = {
    orderId: number
    orderStatus: string
    bcSoStagingStatus: BcIntegrationOutboxStatusType | null
    bcDocumentNo: string | null
    processedAt: Date | null
    updatedAt: Date | null
}

export type BcSoStagingStatusResult = {
    orderId: number
    orderStatus: string
    bcSoStagingStatus: BcIntegrationOutboxStatusType | null
    isProcessing: boolean
    isSuccess: boolean
    isFailed: boolean
    bcDocumentNo: string | null
    processedAt: Date | null
    updatedAt: Date | null
}

const PROCESSING_STATUSES = new Set<string>([
    BC_INTEGRATION_OUTBOX.STATUS.PENDING,
    BC_INTEGRATION_OUTBOX.STATUS.PROCESSING,
    BC_INTEGRATION_OUTBOX.STATUS.RETRY_SCHEDULED,
])

/**
 * Lightweight polling endpoint for admin confirm-to-BC progress.
 *
 * This intentionally avoids loading order items, product masters, uploads, or
 * item-level logs. FE should poll this endpoint instead of full order detail.
 */
class GetBcSoStagingStatusUseCase {
    async execute(params: { orderId: unknown }): Promise<BcSoStagingStatusResult> {
        const { orderId } = validate(OrderIdSchema, { orderId: params.orderId })
        const { sequelize } = DB_PRIMARY

        const rows = await sequelize.query<BcSoStagingStatusRow>(
            `
            SELECT
                o.id AS orderId,
                o.status AS orderStatus,
                outbox.status AS bcSoStagingStatus,
                outbox.bcDocumentNo,
                outbox.processedAt,
                outbox.updatedAt
            FROM tb_order o
            LEFT JOIN tb_bc_integration_outbox outbox
                ON outbox.id = (
                    SELECT latest.id
                    FROM tb_bc_integration_outbox latest
                    WHERE latest.flowType = :flowType
                      AND latest.sourceType = :sourceType
                      AND CAST(latest.sourceId AS UNSIGNED) = o.id
                    ORDER BY latest.id DESC
                    LIMIT 1
                )
            WHERE o.id = :orderId
            LIMIT 1
            `,
            {
                replacements: {
                    orderId,
                    flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.SO_STAGING,
                    sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.ORDER,
                },
                type: QueryTypes.SELECT,
            }
        )

        const row = rows[0]
        if (!row) {
            throw entityNotFound('Order')
        }

        const status = row.bcSoStagingStatus

        return {
            orderId: Number(row.orderId),
            orderStatus: row.orderStatus,
            bcSoStagingStatus: status,
            isProcessing: status ? PROCESSING_STATUSES.has(status) : false,
            isSuccess: status === BC_INTEGRATION_OUTBOX.STATUS.SUCCESS,
            isFailed: status === BC_INTEGRATION_OUTBOX.STATUS.FAILED,
            bcDocumentNo: row.bcDocumentNo || null,
            processedAt: row.processedAt || null,
            updatedAt: row.updatedAt || null,
        }
    }
}

export const getBcSoStagingStatusUseCase = new GetBcSoStagingStatusUseCase()
