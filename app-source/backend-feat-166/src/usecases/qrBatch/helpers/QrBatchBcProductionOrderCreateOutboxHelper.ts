import { Transaction } from 'sequelize'

import {
    BC_INTEGRATION_OUTBOX,
    BC_INTEGRATION_RUN,
    BC_PRODUCTION_ORDER_CREATE_STATUS,
    BC_SYNC,
} from '../../../constants/AppConstants'
import { QUEUE_NAMES } from '../../../config/BullMQConfig'
import QueueManager from '../../../queues/QueueManager'
import { buildBcPushOutboxDeduplicationOptions } from '../../../queues/QueueDeduplication'
import { badRequest } from '../../../helpers/ErrorHelper'
import { logError } from '../../../telemetry/logger'
import { bcIntegrationRunWriterUseCase } from '../../bcIntegration/run'

export type QrBatchProductionOrderCreateSnapshot = {
    qrBatchId: string
    batchCode: string
    itemId: string
    totalPieces: number
    dueDate: string
    locationCode: string
}

export type EnsureQrBatchBcProductionOrderCreateOutboxResult = {
    outboxId: string
    runId: string | null
    enqueued: boolean
}

type BcProductionOrderCreatePayload = {
    qrBatchId: string
    batchCode: string
    sourceType: 'Item'
    sourceNo: string
    quantity: number
    unitOfMeasureCode: string
    dueDate: string
    locationCode: string
    totalPieces: number
    pcQtyPerUom: number
}

const BC_PRODUCTION_ORDER_CREATE_TRIGGER_TYPE = 'QR_BATCH_CREATED'
const BC_ITEM_EXTERNAL_KEY_PREFIX = `${BC_SYNC.EXTERNAL_KEY_PREFIX.ITEM}:`

/**
 * Enqueue BC Create Production Order push after commit. If BullMQ rejects the
 * committed job, Log Center is marked failed through the shared run writer.
 */
function enqueueProductionOrderCreatePushAfterCommit(params: {
    outboxId: string
    runId: string
    transaction: Transaction
}) {
    params.transaction.afterCommit(async () => {
        await bcIntegrationRunWriterUseCase.executeEnqueue(
            {
                runId: params.runId,
                queueName: QUEUE_NAMES.BC_PUSH_OUTBOX,
                domain: BC_INTEGRATION_RUN.DOMAIN.PRODUCTION_ORDER,
            },
            async () => QueueManager.addJobToQueue(
                QUEUE_NAMES.BC_PUSH_OUTBOX,
                {
                    outboxId: params.outboxId,
                    runId: params.runId,
                    triggerType: BC_PRODUCTION_ORDER_CREATE_TRIGGER_TYPE,
                },
                buildBcPushOutboxDeduplicationOptions(params.outboxId)
            )
        ).catch((error) => {
            logError('BC.ProductionOrderCreate', 'enqueuePushAfterCommit', error)
        })
    })
}

/** Extract the BC Item No. from an E-Ordering Item externalKey. */
function extractBcItemNo(externalKey: string | null): string | null {
    if (!externalKey?.startsWith(BC_ITEM_EXTERNAL_KEY_PREFIX)) {
        return null
    }

    const itemNo = externalKey.slice(BC_ITEM_EXTERNAL_KEY_PREFIX.length).trim()
    return itemNo || null
}

/** Convert persisted decimal-like values into a positive number for BC quantity math. */
function toPositiveNumber(value: unknown): number | null {
    const numberValue = Number(value)
    return Number.isFinite(numberValue) && numberValue > 0 ? numberValue : null
}

/**
 * Build the BC Create Production Order outbox payload from trusted local BC
 * item references. Local quantity is captured in PCS and converted to base UOM.
 */
async function buildProductionOrderCreatePayload(
    snapshot: QrBatchProductionOrderCreateSnapshot,
    transaction: Transaction
): Promise<BcProductionOrderCreatePayload> {
    const { Item, BcItem, BcItemUom } = DB_PRIMARY

    // Lock the local Item row while the transaction builds the outbox payload from its BC mapping.
    const item = await Item.findByPk(snapshot.itemId, {
        attributes: ['id', 'externalKey'],
        transaction,
        lock: transaction.LOCK.UPDATE,
    })
    if (!item) {
        throw badRequest('ProductItemInvalid')
    }

    const bcItemNo = extractBcItemNo(item.externalKey)
    if (!bcItemNo) {
        throw badRequest('BcCreateProdOrderItemMappingMissing')
    }

    // BC Create Production Order expects base UOM quantity; QR bundles are counted in PCS.
    const [bcItem, pcUom] = await Promise.all([
        BcItem.findOne({
            where: { no: bcItemNo },
            attributes: ['no', 'baseUOM'],
            transaction,
        }),
        BcItemUom.findOne({
            where: {
                itemNo: bcItemNo,
                code: 'PC',
            },
            attributes: ['itemNo', 'code', 'qtyPerUOM'],
            transaction,
        }),
    ])

    if (!bcItem) {
        throw badRequest('BcCreateProdOrderItemReferenceMissing')
    }

    const unitOfMeasureCode = bcItem.baseUOM?.trim()
    if (!unitOfMeasureCode) {
        throw badRequest('BcCreateProdOrderBaseUomMissing')
    }

    const pcQtyPerUom = toPositiveNumber(pcUom?.qtyPerUOM)
    if (!pcQtyPerUom) {
        throw badRequest('BcItemPcUomConversionMissing')
    }

    // Convert pieces into BC base UOM using synced PC conversion, preserving totalPieces for audit.
    return {
        qrBatchId: snapshot.qrBatchId,
        batchCode: snapshot.batchCode,
        sourceType: 'Item',
        sourceNo: bcItemNo,
        quantity: Number((snapshot.totalPieces * pcQtyPerUom).toFixed(6)),
        unitOfMeasureCode,
        dueDate: snapshot.dueDate,
        locationCode: snapshot.locationCode,
        totalPieces: snapshot.totalPieces,
        pcQtyPerUom,
    }
}

/**
 * Create one Create Production Order outbox for a newly created QR Batch.
 *
 * The worker owns all BC writes. This function only persists the outbox/run and
 * schedules a small `BC_PUSH_OUTBOX` job after the QR Batch transaction commits.
 */
export async function ensureQrBatchBcProductionOrderCreateOutbox(params: {
    snapshot: QrBatchProductionOrderCreateSnapshot
    transaction: Transaction
}): Promise<EnsureQrBatchBcProductionOrderCreateOutboxResult> {
    const { BcIntegrationOutbox } = DB_PRIMARY
    const { snapshot, transaction } = params
    const idempotencyKey = `PRODUCTION_ORDER_CREATE:QR_BATCH:${snapshot.qrBatchId}`
    const payload = await buildProductionOrderCreatePayload(snapshot, transaction)

    // The idempotency key is deterministic per QR Batch; callers should create this once per batch.
    const outbox = await BcIntegrationOutbox.create(
        {
            flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.PRODUCTION_ORDER_CREATE,
            sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.QR_BATCH,
            sourceId: snapshot.qrBatchId,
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
    // Log Center run is created in the same transaction so the worker can update it after dequeue.
    const run = await bcIntegrationRunWriterUseCase.createRun(
        {
            direction: BC_INTEGRATION_RUN.DIRECTION.EORDERING_TO_BC,
            domain: BC_INTEGRATION_RUN.DOMAIN.PRODUCTION_ORDER,
            action: BC_INTEGRATION_RUN.ACTION.PUSH,
            triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.EVENT,
            sourceType: BC_INTEGRATION_RUN.SOURCE_TYPE.QR_BATCH,
            sourceId: snapshot.qrBatchId,
            referenceType: BC_INTEGRATION_RUN.REFERENCE_TYPE.OUTBOX,
            referenceId: outboxId,
        },
        { transaction }
    )

    // Mirror the pending BC state on QR Batch for list/detail screens immediately after creation.
    await DB_PRIMARY.QrBatch.update(
        {
            bcProductionOrderCreateStatus: BC_PRODUCTION_ORDER_CREATE_STATUS.PENDING,
            bcProdOrderDueDate: snapshot.dueDate,
            bcProdOrderLocationCode: snapshot.locationCode,
            bcProductionOrderCreateError: null,
        },
        {
            where: { id: snapshot.qrBatchId },
            transaction,
        }
    )

    enqueueProductionOrderCreatePushAfterCommit({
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
