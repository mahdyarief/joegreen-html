import { Transaction } from 'sequelize'

import {
    BC_INTEGRATION_OUTBOX,
    BC_INTEGRATION_RUN,
} from '../../../constants/AppConstants'
import { QUEUE_NAMES } from '../../../config/BullMQConfig'
import QueueManager from '../../../queues/QueueManager'
import { buildBcPushOutboxDeduplicationOptions } from '../../../queues/QueueDeduplication'
import { badRequest } from '../../../helpers/ErrorHelper'
import { nextSequenceRangeFrom } from '../../../helpers/SequenceHelper'
import { logError } from '../../../telemetry/logger'
import { bcIntegrationRunWriterUseCase } from '../../bcIntegration/run'
import { lockActiveStockMovementBcSource } from './StockMovementBcSourceGuardHelper'

export type StockMovementProductionEntrySnapshot = {
    stockMovementId: number
    batchId: string
    orderNo: string
    documentNo: string
    itemNo: string
    orderLineNo: number
    outputQuantity2nd: number
    uom2nd: string
    unitOfMeasureCode: string
    pcQtyPerUom: number
    actualResourceCode: string
}

export type EnsureStockMovementBcProductionEntryOutboxResult = {
    outboxId: string
    runId: string | null
    enqueued: boolean
}

type ProductionEntryPayloadSource = StockMovementProductionEntrySnapshot & {
    entryNo: number
}

const BC_PRODUCTION_ENTRY_TRIGGER_TYPE = 'STOCK_IN'
const BC_PRODUCTION_ENTRY_NO_SEQUENCE = 'bc_production_entry_no'
const BC_PRODUCTION_ENTRY_NO_PERIOD = '0'
const BC_PRODUCTION_ENTRY_NO_INT32_MAX = 2147483647

/**
 * Read a positive integer env value with a safe local fallback.
 */
function readPositiveIntegerEnv(name: string, fallback: number): number {
    const rawValue = process.env[name]
    if (!rawValue) {
        return fallback
    }

    const value = Number(rawValue)
    if (!Number.isSafeInteger(value) || value <= 0) {
        throw badRequest('BcProductionEntryNoInvalid')
    }

    return value
}

/**
 * Resolve the BC Production Entry number range for the current environment.
 */
function getBcProductionEntryNoRange(): { start: number; max: number } {
    const start = readPositiveIntegerEnv('BC_PRODUCTION_ENTRY_NO_START', 900000000)
    const max = readPositiveIntegerEnv('BC_PRODUCTION_ENTRY_NO_MAX', 999999999)

    if (start > max || max > BC_PRODUCTION_ENTRY_NO_INT32_MAX) {
        throw badRequest('BcProductionEntryNoInvalid')
    }

    return { start, max }
}

/**
 * Preserve the entry number already stored in an existing outbox payload.
 */
function extractProductionEntryNoFromPayload(payload: unknown): number | null {
    if (!payload || typeof payload !== 'object' || !('entryNo' in payload)) {
        return null
    }

    const entryNo = Number((payload as { entryNo?: unknown }).entryNo)
    if (!Number.isSafeInteger(entryNo) || entryNo <= 0) {
        return null
    }

    return entryNo
}

/**
 * Allocate one environment-scoped BC Production Entry number atomically.
 */
async function allocateProductionEntryNo(transaction: Transaction): Promise<number> {
    const range = getBcProductionEntryNoRange()
    const [entryNo] = await nextSequenceRangeFrom(
        BC_PRODUCTION_ENTRY_NO_SEQUENCE,
        BC_PRODUCTION_ENTRY_NO_PERIOD,
        1,
        range.start - 1,
        transaction
    )

    if (!entryNo || entryNo > range.max) {
        throw badRequest('BcProductionEntryNoInvalid')
    }

    return entryNo
}

/**
 * Enqueue production entry push after commit and mark the run failed if the
 * queue write fails after the database rows are already committed.
 *
 * @param params.outboxId - Persisted BC outbox row ID.
 * @param params.runId - Log Center run ID tied to the push.
 * @param params.transaction - Transaction that owns the Stock In write.
 */
function enqueueProductionEntryPushAfterCommit(params: {
    outboxId: string
    runId: string
    transaction: Transaction
}) {
    params.transaction.afterCommit(async () => {
        // The transaction is committed; the wrapper attempts audit persistence before rejection.
        await bcIntegrationRunWriterUseCase.executeEnqueue(
            {
                runId: params.runId,
                queueName: QUEUE_NAMES.BC_PUSH_OUTBOX,
                domain: BC_INTEGRATION_RUN.DOMAIN.PRODUCTION_ENTRY,
            },
            async () => QueueManager.addJobToQueue(
                QUEUE_NAMES.BC_PUSH_OUTBOX,
                {
                    outboxId: params.outboxId,
                    runId: params.runId,
                    triggerType: BC_PRODUCTION_ENTRY_TRIGGER_TYPE,
                },
                buildBcPushOutboxDeduplicationOptions(params.outboxId)
            )
        ).catch((error) => {
            logError('BC.ProductionEntry', 'enqueuePushAfterCommit', error)
        })
    })
}

/**
 * Build the BC Production Entry request payload from a Stock Movement snapshot.
 *
 * Local Stock In is captured in PCS (`outputQuantity2nd`). BC primary quantity is derived
 * with the synced PC UOM conversion.
 *
 * @param snapshot - Stock Movement and QR Batch BC mapping snapshot.
 * @returns Worker-ready request payload stored in the outbox.
 */
function buildProductionEntryPayload(snapshot: ProductionEntryPayloadSource) {
    return {
        entryNo: snapshot.entryNo,
        orderNo: snapshot.orderNo,
        documentNo: snapshot.documentNo,
        itemNo: snapshot.itemNo,
        orderLineNo: snapshot.orderLineNo,
        outputQuantity: Number((snapshot.outputQuantity2nd * snapshot.pcQtyPerUom).toFixed(6)),
        unitOfMeasureCode: snapshot.unitOfMeasureCode,
        outputQuantity2nd: snapshot.outputQuantity2nd,
        uom2nd: snapshot.uom2nd,
        actualResourceCode: snapshot.actualResourceCode,
    }
}

/**
 * Create or refresh the Production Entry outbox row for one Stock Movement.
 *
 * The idempotency key is per Stock Movement so duplicate Stock In retries cannot create
 * duplicate pending outbox rows. The BullMQ job is enqueued only after DB commit.
 *
 * @param params.snapshot - Stock Movement and BC mapping snapshot.
 * @param params.transaction - Active Stock In transaction.
 * @param params.ItemId - Trusted source Item ID; stock writer must already hold its Item lock.
 * @returns Outbox/run identifiers and enqueue intent.
 */
export async function ensureStockMovementBcProductionEntryOutbox(params: {
    snapshot: StockMovementProductionEntrySnapshot
    transaction: Transaction
    ItemId: string
}): Promise<EnsureStockMovementBcProductionEntryOutboxResult> {
    const { BcIntegrationOutbox } = DB_PRIMARY
    const { snapshot, transaction } = params
    await lockActiveStockMovementBcSource(snapshot.stockMovementId, transaction, params.ItemId)
    const idempotencyKey = `PRODUCTION_ENTRY:STOCK_MOVEMENT:${snapshot.stockMovementId}`

    // Step 1: lock by idempotency key to avoid duplicate pending outbox rows.
    const existing = await BcIntegrationOutbox.findOne({
        where: {
            flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.PRODUCTION_ENTRY,
            idempotencyKey,
        },
        attributes: ['id', 'status', 'requestPayload'],
        transaction,
        lock: transaction.LOCK.UPDATE,
    })

    if (existing?.status === BC_INTEGRATION_OUTBOX.STATUS.CANCELLED) {
        throw badRequest('StockMovementBcOutboxCancelled')
    }

    if (existing?.status === BC_INTEGRATION_OUTBOX.STATUS.PROCESSING) {
        throw badRequest('BcProductionEntryOutboxProcessing')
    }

    if (existing?.status === BC_INTEGRATION_OUTBOX.STATUS.SUCCESS) {
        return {
            outboxId: String(existing.id),
            runId: null,
            enqueued: false,
        }
    }

    const existingEntryNo = extractProductionEntryNoFromPayload(existing?.requestPayload)
    const entryNo = existingEntryNo ?? (await allocateProductionEntryNo(transaction))
    const payload = buildProductionEntryPayload({ ...snapshot, entryNo })

    // Step 2: create or refresh the outbox payload inside the Stock In transaction.
    const outbox = existing
        ? await existing.update(
            {
                sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.STOCK_MOVEMENT,
                sourceId: String(snapshot.stockMovementId),
                requestPayload: payload,
                responsePayload: null,
                status: BC_INTEGRATION_OUTBOX.STATUS.PENDING,
                nextRetryAt: null,
                lastErrorCode: null,
                lastErrorMessage: null,
                bcDocumentNo: null,
                bcEntryNo: null,
                processedAt: null,
            },
            { transaction }
        )
        : await BcIntegrationOutbox.create(
            {
                flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.PRODUCTION_ENTRY,
                sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.STOCK_MOVEMENT,
                sourceId: String(snapshot.stockMovementId),
                idempotencyKey,
                requestPayload: payload,
                responsePayload: null,
                status: BC_INTEGRATION_OUTBOX.STATUS.PENDING,
                attemptCount: 0,
                nextRetryAt: null,
                lastErrorCode: null,
                lastErrorMessage: null,
                bcDocumentNo: null,
                bcEntryNo: null,
                processedAt: null,
            },
            { transaction }
        )

    const outboxId = String(outbox.id)

    // Step 3: create the Log Center run in the same transaction as the outbox.
    const run = await bcIntegrationRunWriterUseCase.createRun(
        {
            direction: BC_INTEGRATION_RUN.DIRECTION.EORDERING_TO_BC,
            domain: BC_INTEGRATION_RUN.DOMAIN.PRODUCTION_ENTRY,
            action: BC_INTEGRATION_RUN.ACTION.PUSH,
            triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.EVENT,
            sourceType: BC_INTEGRATION_RUN.SOURCE_TYPE.STOCK_MOVEMENT,
            sourceId: String(snapshot.stockMovementId),
            referenceType: BC_INTEGRATION_RUN.REFERENCE_TYPE.OUTBOX,
            referenceId: outboxId,
        },
        { transaction }
    )

    // Step 4: enqueue after commit so the worker never sees uncommitted stock rows.
    enqueueProductionEntryPushAfterCommit({
        outboxId,
        runId: String(run.id),
        transaction,
    })

    return {
        outboxId,
        runId: String(run.id),
        enqueued: true,
    }
}
