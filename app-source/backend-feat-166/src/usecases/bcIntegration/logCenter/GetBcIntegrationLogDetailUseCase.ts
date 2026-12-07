import { QueryTypes } from 'sequelize'
import { getStockMovementRetryActions, loadStockMovementRetryStates } from './StockMovementRetryActionsHelper'

import { BC_INTEGRATION_RUN } from '../../../constants/AppConstants'
import { notFound } from '../../../helpers/ErrorHelper'
import { validate } from '../../../helpers/ZodHelper'
import {
    BcIntegrationLogParamsDto,
    BcIntegrationLogParamsSchema,
} from '../../../schemas/BcIntegrationSchema'
import {
    BC_LOG_CENTER_DETAIL_LIMIT,
    BcIntegrationLogListItem,
    BcIntegrationRunRow,
    loadBcIntegrationRunById,
    mapBcIntegrationRunToListItem,
} from './BcIntegrationLogCenterHelpers'

type BcSyncLogDetailRow = {
    id: number
    entityType: string
    externalKey: string
    externalNo: string | null
    status: string
    reasonCode: string | null
    message: string | null
    localEntityId: string | null
    createdAt: Date
    updatedAt: Date
}

type BcSoStagingEntryLogDetailRow = {
    id: number
    OrderId: number
    OrderItemId: string
    externalDocumentNo: string
    blanketOrderNo: string
    blanketOrderLineNo: number
    entryNo: number | null
    bcStagingId: string | null
    status: string
    attemptCount: number
    lastErrorCode: string | null
    lastErrorMessage: string | null
    postedAt: Date | null
    processedAt: Date | null
    createdAt: Date
    updatedAt: Date
}

type BcIntegrationOutboxDetailRow = {
    id: number
    flowType: string
    sourceType: string
    sourceId: string
    idempotencyKey: string
    status: string
    attemptCount: number
    nextRetryAt: Date | null
    lastErrorCode: string | null
    lastErrorMessage: string | null
    bcDocumentNo: string | null
    bcEntryNo: string | null
    processedAt: Date | null
    createdAt: Date
    updatedAt: Date
}

export type GetBcIntegrationLogDetailResult = {
    run: BcIntegrationLogListItem & {
        context: Record<string, unknown> | null
        createdBy: string | null
    }
    details: {
        syncLogs: BcSyncLogDetailRow[]
        outbox: BcIntegrationOutboxDetailRow | null
        soStagingEntries: BcSoStagingEntryLogDetailRow[]
        detailLimit: number
    }
}

/**
 * Load bounded row-level pull/import details for one run.
 *
 * Detail pagination is intentionally deferred for MVP; the limit prevents a
 * single old sync run from making the admin detail page expensive.
 */
async function loadSyncLogDetails(runId: number): Promise<BcSyncLogDetailRow[]> {
    const { sequelize } = DB_PRIMARY
    return sequelize.query<BcSyncLogDetailRow>(
        `
        SELECT
            id,
            entityType,
            externalKey,
            externalNo,
            status,
            reasonCode,
            message,
            localEntityId,
            createdAt,
            updatedAt
        FROM tb_bc_sync_logs
        WHERE BcIntegrationRunId = :runId
        ORDER BY id DESC
        LIMIT :limit
        `,
        {
            replacements: {
                runId,
                limit: BC_LOG_CENTER_DETAIL_LIMIT,
            },
            type: QueryTypes.SELECT,
        }
    )
}

/**
 * Load the outbox header only when a run references an outbox-backed push flow.
 */
async function loadOutboxDetail(
    run: BcIntegrationRunRow
): Promise<BcIntegrationOutboxDetailRow | null> {
    if (
        run.referenceType !== BC_INTEGRATION_RUN.REFERENCE_TYPE.OUTBOX
        || !run.referenceId
    ) {
        return null
    }

    const { sequelize } = DB_PRIMARY
    const rows = await sequelize.query<BcIntegrationOutboxDetailRow>(
        `
        SELECT
            id,
            flowType,
            sourceType,
            sourceId,
            idempotencyKey,
            status,
            attemptCount,
            nextRetryAt,
            lastErrorCode,
            lastErrorMessage,
            bcDocumentNo,
            bcEntryNo,
            processedAt,
            createdAt,
            updatedAt
        FROM tb_bc_integration_outbox
        WHERE id = :outboxId
        LIMIT 1
        `,
        {
            replacements: { outboxId: run.referenceId },
            type: QueryTypes.SELECT,
        }
    )

    return rows[0] || null
}

/**
 * Load item-level SO staging push details for outbox-backed Sales Order runs.
 */
async function loadSoStagingEntryDetails(
    run: BcIntegrationRunRow
): Promise<BcSoStagingEntryLogDetailRow[]> {
    if (
        run.referenceType !== BC_INTEGRATION_RUN.REFERENCE_TYPE.OUTBOX
        || !run.referenceId
    ) {
        return []
    }

    const { sequelize } = DB_PRIMARY
    return sequelize.query<BcSoStagingEntryLogDetailRow>(
        `
        SELECT
            id,
            OrderId,
            OrderItemId,
            externalDocumentNo,
            blanketOrderNo,
            blanketOrderLineNo,
            entryNo,
            bcStagingId,
            status,
            attemptCount,
            lastErrorCode,
            lastErrorMessage,
            postedAt,
            processedAt,
            createdAt,
            updatedAt
        FROM tb_bc_so_staging_entry_logs
        WHERE BcIntegrationOutboxId = :outboxId
        ORDER BY id ASC
        LIMIT :limit
        `,
        {
            replacements: {
                outboxId: run.referenceId,
                limit: BC_LOG_CENTER_DETAIL_LIMIT,
            },
            type: QueryTypes.SELECT,
        }
    )
}

export class GetBcIntegrationLogDetailUseCase {
    /**
     * Return one run header plus its relevant bounded detail collections.
     */
    async execute(params: unknown): Promise<GetBcIntegrationLogDetailResult> {
        const dto = validate(BcIntegrationLogParamsSchema, params) as BcIntegrationLogParamsDto
        const run = await loadBcIntegrationRunById(dto.runId)
        if (!run) {
            throw notFound('BcIntegrationRunNotFound')
        }

        // Step 1: load detail collections in parallel. Non-applicable loaders
        // return null/empty arrays, so the response shape stays stable for FE.
        const [syncLogs, outbox, soStagingEntries] = await Promise.all([
            loadSyncLogDetails(dto.runId),
            loadOutboxDetail(run),
            loadSoStagingEntryDetails(run),
        ])
        const states = await loadStockMovementRetryStates([run])

        return {
            run: {
                ...mapBcIntegrationRunToListItem(run),
                actions: getStockMovementRetryActions(run, states, outbox),
                context: run.context,
                createdBy: run.createdBy,
            },
            details: {
                syncLogs,
                outbox,
                soStagingEntries,
                detailLimit: BC_LOG_CENTER_DETAIL_LIMIT,
            },
        }
    }
}

export const getBcIntegrationLogDetailUseCase = new GetBcIntegrationLogDetailUseCase()
