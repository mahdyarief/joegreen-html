import { QueryTypes, Transaction } from 'sequelize'

import { QUEUE_NAMES } from '../../../config/BullMQConfig'
import {
    BC_INTEGRATION_RUN,
    BC_INTEGRATION_OUTBOX,
    BC_SO_STAGING_ENTRY_LOG,
    BcIntegrationOutboxStatusType,
} from '../../../constants/AppConstants'
import { badRequest } from '../../../helpers/ErrorHelper'
import { nextSequenceRangeFrom } from '../../../helpers/SequenceHelper'
import QueueManager from '../../../queues/QueueManager'
import { buildBcPushOutboxDeduplicationOptions } from '../../../queues/QueueDeduplication'
import { logError } from '../../../telemetry/logger'
import { bcIntegrationRunWriterUseCase } from '../../bcIntegration/run'
import type { OrderBsoConfirmAllocatedEntry } from './OrderBsoConfirmAllocationPlanner'

type OrderBcSoStagingOrderRow = {
    id: number
    orderCode: string
    customerPoNumber: string | null
    bcBlanketOrderNo: string | null
}

type ExistingSoStagingOutbox = {
    id: number
    status: BcIntegrationOutboxStatusType
}

type ExistingSoStagingEntryLog = {
    entryNo: number | null
    status: string
    bcStagingId: string | null
    blanketOrderNo: string
    blanketOrderLineNo: number
}

type SoStagingEntryPayload = {
    orderItemId: string
    entryNo: number
    blanketOrderNo: string
    blanketOrderLineNo: number
    quantity: number
    externalDocumentNo: string
    uomCode?: string
    quantity2nd?: number
    uom2ndCode?: string
}

type SoStagingConfirmContext = {
    actionByAccountId: string
    actorRole: string
    note?: string | null
}

/** Worker snapshot: final PO is local UAT metadata, not an entry field sent to BC. */
type SoStagingOutboxPayload = {
    orderId: number
    orderCode: string
    customerPoNumber?: string
    entries: SoStagingEntryPayload[]
    processAfterPost: true
    confirmContext?: SoStagingConfirmContext
}

type EnsureOrderBcSoStagingOutboxResult =
    | {
        skipped: true
        reason: 'ORDER_NOT_BSO_MAPPED'
    }
    | {
        skipped: false
        outboxId: string
        runId: string | null
        enqueued: boolean
    }

const BC_SO_STAGING_TRIGGER_TYPE = 'ORDER_CONFIRMED'
const BC_SO_STAGING_ENTRY_NO_SEQUENCE = 'bc_so_staging_entry_no'
const BC_SO_STAGING_ENTRY_NO_PERIOD = '0'
const BC_SO_STAGING_ENTRY_NO_INT32_MAX = 2147483647
const BC_SO_STAGING_PROCESSING_STATUSES = new Set<string>([
    BC_INTEGRATION_OUTBOX.STATUS.PENDING,
    BC_INTEGRATION_OUTBOX.STATUS.PROCESSING,
    BC_INTEGRATION_OUTBOX.STATUS.RETRY_SCHEDULED,
])

type EntryNoSource = {
    entryKey: string
}

/** Read an external-entry sequence bound, rejecting invalid supplied configuration instead of coercing it. */
function readPositiveIntegerEnv(name: string, fallback: number): number {
    const rawValue = process.env[name]
    if (!rawValue) {
        return fallback
    }

    const value = Number(rawValue)
    if (!Number.isSafeInteger(value) || value <= 0) {
        throw badRequest('OrderBcSoStagingEntryNoInvalid')
    }

    return value
}

/** Validate the configured BC Int32 entry range; this sequence is independent of PO suffix IDs. */
function getBcSoStagingEntryNoRange(): { start: number; max: number } {
    const start = readPositiveIntegerEnv('BC_SO_STAGING_ENTRY_NO_START', 900000000)
    const max = readPositiveIntegerEnv('BC_SO_STAGING_ENTRY_NO_MAX', 999999999)

    if (start > max || max > BC_SO_STAGING_ENTRY_NO_INT32_MAX) {
        throw badRequest('OrderBcSoStagingEntryNoInvalid')
    }

    return { start, max }
}

/**
 * Enqueue SO staging push after commit and mark the run failed if BullMQ
 * rejects the job after the outbox/run rows are already committed.
 */
function enqueueSoStagingPushAfterCommit(params: {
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
                domain: BC_INTEGRATION_RUN.DOMAIN.SO_STAGING,
            },
            async () => QueueManager.addJobToQueue(
                QUEUE_NAMES.BC_PUSH_OUTBOX,
                {
                    outboxId: params.outboxId,
                    runId: params.runId,
                    triggerType: BC_SO_STAGING_TRIGGER_TYPE,
                },
                buildBcPushOutboxDeduplicationOptions(params.outboxId)
            )
        ).catch((error) => {
            logError('BC.SOStaging', 'enqueuePushAfterCommit', error)
        })
    })
}

/** Build the final BC-row identity used for entry number reuse and duplicate guards. */
function buildEntryKey(blanketOrderNo: string, blanketOrderLineNo: number | string): string {
    return `${blanketOrderNo}:${Number(blanketOrderLineNo)}`
}

/** Convert a precomputed allocation entry into the final BC row identity. */
function buildEntryNoSourceFromAllocation(entry: OrderBsoConfirmAllocatedEntry): EntryNoSource {
    return {
        entryKey: buildEntryKey(entry.blanketOrderNo, entry.blanketOrderLineNo),
    }
}

/** Prevent duplicate final BSO lines from reaching BC in one SO staging payload. */
function assertUniqueEntrySources(items: EntryNoSource[]) {
    const seenEntryKeys = new Set<string>()

    for (const item of items) {
        if (seenEntryKeys.has(item.entryKey)) {
            throw badRequest('OrderBcSoStagingOutboxProcessing')
        }

        seenEntryKeys.add(item.entryKey)
    }
}

/** Build one allocated staging entry without customerPoNo; local item identity is retained for worker tracking. */
function buildEntryFromAllocation(params: {
    order: OrderBcSoStagingOrderRow
    allocation: OrderBsoConfirmAllocatedEntry
    entryNo: number
}): SoStagingEntryPayload {
    return {
        orderItemId: params.allocation.representativeOrderItemId,
        entryNo: params.entryNo,
        blanketOrderNo: params.allocation.blanketOrderNo,
        blanketOrderLineNo: params.allocation.blanketOrderLineNo,
        quantity: params.allocation.quantity,
        externalDocumentNo: params.order.orderCode,
        ...(params.allocation.uomCode ? { uomCode: params.allocation.uomCode } : {}),
        ...(params.allocation.quantity2nd != null ? { quantity2nd: params.allocation.quantity2nd } : {}),
        ...(params.allocation.uom2ndCode ? { uom2ndCode: params.allocation.uom2ndCode } : {}),
    }
}

/** Read stored order references for the payload snapshot without deriving a new PO/base/suffix. */
async function loadOrderForSoStaging(
    orderId: number,
    transaction: Transaction
): Promise<OrderBcSoStagingOrderRow | null> {
    const { sequelize } = DB_PRIMARY
    const rows = (await sequelize.query(
        `
        SELECT
            id,
            orderCode,
            customerPoNumber,
            bcBlanketOrderNo
        FROM tb_order
        WHERE id = :orderId
        LIMIT 1
        `,
        {
            replacements: { orderId },
            type: QueryTypes.SELECT,
            transaction,
        }
    )) as OrderBcSoStagingOrderRow[]

    return rows[0] || null
}

/**
 * Lock the order-level SO staging outbox before allocating entry numbers.
 *
 * This prevents duplicate confirms from burning sequence numbers while an
 * existing outbox is already queued/running.
 */
async function loadExistingSoStagingOutbox(
    orderId: number,
    transaction: Transaction
): Promise<ExistingSoStagingOutbox | null> {
    const { BcIntegrationOutbox } = DB_PRIMARY
    const idempotencyKey = `SO_STAGING:ORDER:${orderId}`

    const existing = await BcIntegrationOutbox.findOne({
        where: {
            flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.SO_STAGING,
            idempotencyKey,
        },
        attributes: ['id', 'status'],
        transaction,
        lock: transaction.LOCK.UPDATE,
    })

    return existing
        ? {
            id: Number(existing.id),
            status: existing.status,
        }
        : null
}

/** Reuse entry numbers only for successfully staged BC lines with a stored BC identity. */
async function loadReusableEntryNos(
    outboxId: string | number | null,
    transaction: Transaction
): Promise<Map<string, number>> {
    if (!outboxId) {
        return new Map()
    }

    const { sequelize } = DB_PRIMARY
    const rows = await sequelize.query<ExistingSoStagingEntryLog>(
        `
        SELECT
            entryNo,
            status,
            bcStagingId,
            blanketOrderNo,
            blanketOrderLineNo
        FROM tb_bc_so_staging_entry_logs
        WHERE BcIntegrationOutboxId = :outboxId
        `,
        {
            replacements: { outboxId: Number(outboxId) },
            type: QueryTypes.SELECT,
            transaction,
        }
    )

    return new Map(
        rows
            .filter((row: ExistingSoStagingEntryLog) =>
                row.status === BC_SO_STAGING_ENTRY_LOG.STATUS.SUCCESS &&
                row.bcStagingId &&
                row.entryNo != null
            )
            .map((row: ExistingSoStagingEntryLog) => [
                buildEntryKey(row.blanketOrderNo, row.blanketOrderLineNo),
                Number(row.entryNo),
            ])
    )
}

/** Allocate or reuse BC Entry No. values using the final BC row identity. */
async function resolveEntryNosForItems(params: {
    items: EntryNoSource[]
    existingOutbox: ExistingSoStagingOutbox | null
    transaction: Transaction
}): Promise<number[]> {
    const reusableEntryNoByEntryKey = await loadReusableEntryNos(
        params.existingOutbox?.id ?? null,
        params.transaction
    )
    const newEntryNoCount = params.items.filter(item => !reusableEntryNoByEntryKey.has(item.entryKey)).length
    const range = getBcSoStagingEntryNoRange()
    const newEntryNos = await nextSequenceRangeFrom(
        BC_SO_STAGING_ENTRY_NO_SEQUENCE,
        BC_SO_STAGING_ENTRY_NO_PERIOD,
        newEntryNoCount,
        range.start - 1,
        params.transaction
    )
    if (newEntryNos.some(entryNo => entryNo > range.max)) {
        throw badRequest('OrderBcSoStagingEntryNoInvalid')
    }
    let nextNewEntryNoIndex = 0

    return params.items.map((item) => {
        const reusableEntryNo = reusableEntryNoByEntryKey.get(item.entryKey)
        if (reusableEntryNo != null) {
            return reusableEntryNo
        }

        const entryNo = newEntryNos[nextNewEntryNoIndex]
        nextNewEntryNoIndex += 1
        return entryNo
    })
}


/**
 * Build the full outbox payload stored in MySQL and later consumed by worker.
 * Final PO stays at the root for local UAT selection. It is copied from storage,
 * never generated here, and neither base metadata nor payload version is added.
 */
export function buildSoStagingPayload(params: {
    order: OrderBcSoStagingOrderRow
    entryNos: number[]
    confirmContext?: SoStagingConfirmContext
    allocatedEntries: OrderBsoConfirmAllocatedEntry[]
}): SoStagingOutboxPayload {
    if (params.allocatedEntries.length === 0) {
        throw badRequest('ProductItemInvalid')
    }
    if (params.entryNos.length !== params.allocatedEntries.length) {
        throw badRequest('OrderBcSoStagingEntryNoInvalid')
    }

    const payloadEntries = params.allocatedEntries.map((allocation, index) => buildEntryFromAllocation({
        order: params.order,
        allocation,
        entryNo: params.entryNos[index],
    }))

    return {
        orderId: params.order.id,
        orderCode: params.order.orderCode,
        ...(params.order.customerPoNumber ? { customerPoNumber: params.order.customerPoNumber } : {}),
        entries: payloadEntries,
        processAfterPost: true,
        ...(params.confirmContext ? { confirmContext: params.confirmContext } : {}),
    }
}

/**
 * Creates or refreshes the order-level outbox row idempotently.
 *
 * One outbox row represents one E-Ordering order. Its payload contains the
 * flattened item entries; the worker posts those entries and only then calls
 * BC's process function.
 */
async function upsertSoStagingOutbox(params: {
    orderId: number
    payload: SoStagingOutboxPayload
    transaction: Transaction
    existingOutbox: ExistingSoStagingOutbox | null
}): Promise<{ outboxId: string; shouldEnqueue: boolean }> {
    const { BcIntegrationOutbox } = DB_PRIMARY
    const idempotencyKey = `SO_STAGING:ORDER:${params.orderId}`
    const existing = params.existingOutbox
        ? await BcIntegrationOutbox.findByPk(params.existingOutbox.id, {
            transaction: params.transaction,
            lock: params.transaction.LOCK.UPDATE,
        })
        : null

    if (existing?.status === BC_INTEGRATION_OUTBOX.STATUS.SUCCESS) {
        return {
            outboxId: String(existing.id),
            shouldEnqueue: false,
        }
    }

    if (existing) {
        if (BC_SO_STAGING_PROCESSING_STATUSES.has(existing.status)) {
            throw badRequest('OrderBcSoStagingOutboxProcessing')
        }

        await existing.update(
            {
                sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.ORDER,
                sourceId: String(params.orderId),
                requestPayload: params.payload,
                responsePayload: null,
                status: BC_INTEGRATION_OUTBOX.STATUS.PENDING,
                nextRetryAt: null,
                lastErrorCode: null,
                lastErrorMessage: null,
                bcDocumentNo: null,
                bcEntryNo: null,
                processedAt: null,
            },
            { transaction: params.transaction }
        )

        return {
            outboxId: String(existing.id),
            shouldEnqueue: true,
        }
    }

    const created = await BcIntegrationOutbox.create(
        {
            flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.SO_STAGING,
            sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.ORDER,
            sourceId: String(params.orderId),
            idempotencyKey,
            requestPayload: params.payload,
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
        { transaction: params.transaction }
    )

    return {
        outboxId: String(created.id),
        shouldEnqueue: true,
    }
}

/**
 * Bulk-upsert tracking rows while leaving existing success/error fields intact.
 * Only entry identity/reference fields are refreshed on duplicate keys; worker
 * success skipping remains tied to the persisted staging log.
 */
async function upsertSoStagingEntryLogs(params: {
    outboxId: string
    orderId: number
    entries: SoStagingEntryPayload[]
    transaction: Transaction
}) {
    if (params.entries.length === 0) {
        return
    }

    const now = new Date()
    const { BcSoStagingEntryLog } = DB_PRIMARY

    // Bulk upsert keeps retry visibility item-level without creating one DB
    // write per item. Successful rows are later preserved by the retry use case.
    await BcSoStagingEntryLog.bulkCreate(
        params.entries.map((entry) => ({
            BcIntegrationOutboxId: Number(params.outboxId),
            OrderId: params.orderId,
            OrderItemId: entry.orderItemId,
            entryNo: entry.entryNo,
            externalDocumentNo: entry.externalDocumentNo,
            blanketOrderNo: entry.blanketOrderNo,
            blanketOrderLineNo: entry.blanketOrderLineNo,
            bcStagingId: null,
            status: BC_SO_STAGING_ENTRY_LOG.STATUS.PENDING,
            attemptCount: 0,
            lastErrorCode: null,
            lastErrorMessage: null,
            postedAt: null,
            processedAt: null,
            createdAt: now,
            updatedAt: now,
        })),
        {
            transaction: params.transaction,
            updateOnDuplicate: [
                'externalDocumentNo',
                'entryNo',
                'blanketOrderNo',
                'blanketOrderLineNo',
                'updatedAt',
            ],
        }
    )
}

/**
 * Ensures a confirmed BSO-mapped order has one queued SO staging outbox job.
 *
 * This function is called inside the order-confirm transaction. The actual BC
 * write is deferred to the worker via after-commit enqueue, so request handling
 * never talks to BC directly.
 */
export async function ensureOrderBcSoStagingOutbox(params: {
    orderId: number
    transaction: Transaction
    confirmContext?: SoStagingConfirmContext
    allocatedEntries: OrderBsoConfirmAllocatedEntry[]
}): Promise<EnsureOrderBcSoStagingOutboxResult> {
    // Step 1: Load the stable order header snapshot needed by BC staging.
    const order = await loadOrderForSoStaging(params.orderId, params.transaction)
    if (!order) {
        throw badRequest('OrderNotFound')
    }

    if (!order.bcBlanketOrderNo) {
        return {
            skipped: true,
            reason: 'ORDER_NOT_BSO_MAPPED',
        }
    }

    // Step 2: Reserve BC Entry No. values in one atomic DB operation, then
    // build one staging payload containing allocation-based entries.
    const existingOutbox = await loadExistingSoStagingOutbox(params.orderId, params.transaction)
    if (existingOutbox?.status === BC_INTEGRATION_OUTBOX.STATUS.SUCCESS) {
        return {
            skipped: false,
            outboxId: String(existingOutbox.id),
            runId: null,
            enqueued: false,
        }
    }
    if (existingOutbox && BC_SO_STAGING_PROCESSING_STATUSES.has(existingOutbox.status)) {
        throw badRequest('OrderBcSoStagingOutboxProcessing')
    }

    const entryNoSources = params.allocatedEntries.map(buildEntryNoSourceFromAllocation)
    assertUniqueEntrySources(entryNoSources)
    const entryNos = await resolveEntryNosForItems({
        items: entryNoSources,
        existingOutbox,
        transaction: params.transaction,
    })
    const payload = buildSoStagingPayload({
        order,
        entryNos,
        confirmContext: params.confirmContext,
        allocatedEntries: params.allocatedEntries,
    })

    // Step 3: Upsert order-level outbox and item-level logs in the same DB transaction.
    const outbox = await upsertSoStagingOutbox({
        orderId: params.orderId,
        payload,
        transaction: params.transaction,
        existingOutbox,
    })
    await upsertSoStagingEntryLogs({
        outboxId: outbox.outboxId,
        orderId: params.orderId,
        entries: payload.entries,
        transaction: params.transaction,
    })
    // Create one run per actual enqueue so Log Center can track this order push.
    const run = outbox.shouldEnqueue
        ? await bcIntegrationRunWriterUseCase.createRun(
            {
                direction: BC_INTEGRATION_RUN.DIRECTION.EORDERING_TO_BC,
                domain: BC_INTEGRATION_RUN.DOMAIN.SO_STAGING,
                action: BC_INTEGRATION_RUN.ACTION.PUSH,
                triggerType: BC_INTEGRATION_RUN.TRIGGER_TYPE.EVENT,
                sourceType: BC_INTEGRATION_RUN.SOURCE_TYPE.ORDER,
                sourceId: String(params.orderId),
                referenceType: BC_INTEGRATION_RUN.REFERENCE_TYPE.OUTBOX,
                referenceId: outbox.outboxId,
            },
            { transaction: params.transaction }
        )
        : null

    // Step 4: Enqueue only after commit, preventing workers from reading rolled-back rows.
    if (outbox.shouldEnqueue && run) {
        enqueueSoStagingPushAfterCommit({
            outboxId: outbox.outboxId,
            runId: String(run.id),
            transaction: params.transaction,
        })
    }

    return {
        skipped: false,
        outboxId: outbox.outboxId,
        runId: run ? String(run.id) : null,
        enqueued: outbox.shouldEnqueue,
    }
}
