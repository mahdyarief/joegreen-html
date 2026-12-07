import { QueryTypes } from 'sequelize'
import type { Transaction } from 'sequelize'
import { BC_INTEGRATION_OUTBOX, QR_BUNDLE, STOCK_MOVEMENT, StockMovementUndoBlockerType } from '../../../constants/AppConstants'
import { langHelper } from '../../../helpers/LangHelper'
import { accessDenied, badRequestWithDetails } from '../../../helpers/ErrorHelper'
import config from '../../../config/AllConfig'
import { permissionCheckHelper } from '../../../helpers/PermissionCheckHelper'
import { PERMISSION_CODE } from '../../../constants/permissions'
import type { StockMovementModel } from '../../../models/StockMovementModel'
import type { StockMovementActor, StockMovementUndoBlocker, StockMovementUndoPreviewResult } from '../../../types/StockMovement'

const B = STOCK_MOVEMENT.UNDO_BLOCKER
const messages: Record<StockMovementUndoBlockerType, string> = {
    UNDO_PERMISSION_REQUIRED: 'StockMovementUndoPermissionRequired',
    UNSUPPORTED_MOVEMENT: 'StockMovementUndoUnsupported',
    ALREADY_UNDONE: 'StockMovementAlreadyUndone',
    MOVEMENT_CODE_MISSING: 'StockMovementCodeMissing',
    INSUFFICIENT_STOCK: 'StockMovementUndoInsufficientStock',
    STOCK_LIMIT_EXCEEDED: 'StockMovementUndoStockLimitExceeded',
    BUNDLE_DATA_MISMATCH: 'StockMovementUndoBundleDataMismatch',
    BUNDLE_STATUS_MISMATCH: 'StockMovementUndoBundleStatusMismatch',
    BC_UNDO_BLOCKED: 'StockMovementUndoBcBlocked',
    SUBSEQUENT_BC_UNDO_BLOCKED: 'StockMovementUndoSubsequentBcBlocked',
}

/** Build localized eligibility with one stable blocker code; null means allowed. */
export function undoEligibility(code: StockMovementUndoBlockerType | null): StockMovementUndoBlocker & { canUndo: boolean } {
    return { canUndo: code === null, blockedReasonCode: code, blockedReasonMessage: code ? langHelper.t(messages[code]) : null }
}

/** Check trusted actor identity and the configured RBAC policy without auditing movement state. */
export async function canActorUndo(actor?: StockMovementActor): Promise<boolean> {
    return Boolean(actor?.id && actor.RoleId) && (!config.env.RBAC_ENFORCEMENT ||
        await permissionCheckHelper.hasAll(actor!.RoleId, [PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.UNDO]))
}

/** Enforce undo authorization for direct use-case callers as well as HTTP routes. */
export async function assertUndoPermission(actor: StockMovementActor): Promise<void> {
    if (!await canActorUndo(actor)) {
        throw accessDenied('InsufficientPermission')
    }
}

/** Reject blocked submissions with HTTP 400, or 409 for an already-compensated movement. */
export function throwUndoBlocker(code: StockMovementUndoBlockerType | null): void {
    if (!code) return
    const error = badRequestWithDetails(messages[code], code, undefined)
    if (code === B.ALREADY_UNDONE) error.num = 409
    throw error
}

export type UndoMovement = Pick<StockMovementModel, 'id' | 'ItemId' | 'movementCode' | 'movementType' | 'refType' | 'refId' | 'qty' | 'UndoOfStockMovementId'>
export type UndoDetail = { BundleId: string; piecesCount: number }
export type UndoBundle = { id: string; QrBatchId: string; piecesCount: number; status: string }
export type UndoBatch = { id: string; ItemId: string }
export type UndoOutbox = {
    status: string
    attemptCount: number
    responsePayload: unknown
    bcDocumentNo: string | null
    bcEntryNo: string | null
    processedAt: Date | null
    lastErrorCode: string | null
    lastErrorMessage: string | null
    nextRetryAt: Date | null
}

/**
 * Accept only clean, never-attempted outboxes, not merely a retryable status.
 * Target movements may allow PENDING; later touching Stock In movements require CANCELLED.
 * A preallocated Entry No in the request payload is not evidence of an actual BC attempt.
 */
export function isNeverAttemptedUndoOutbox(outbox: UndoOutbox, allowPending: boolean): boolean {
    return (outbox.status === BC_INTEGRATION_OUTBOX.STATUS.CANCELLED ||
        (allowPending && outbox.status === BC_INTEGRATION_OUTBOX.STATUS.PENDING)) &&
        Number(outbox.attemptCount) === 0 &&
        outbox.responsePayload == null && outbox.bcDocumentNo == null && outbox.bcEntryNo == null &&
        outbox.processedAt == null && outbox.lastErrorCode == null && outbox.lastErrorMessage == null && outbox.nextRetryAt == null
}

/** Apply cheap ledger-only gates before loading bundles or checking BC exposure. */
export function getUndoMovementBlocker(movement: UndoMovement, alreadyUndone: boolean): StockMovementUndoBlockerType | null {
    if (movement.UndoOfStockMovementId != null || movement.refType !== STOCK_MOVEMENT.REF_TYPE.BATCH ||
        ![STOCK_MOVEMENT.TYPE.IN, STOCK_MOVEMENT.TYPE.OUT].includes(movement.movementType)) return B.UNSUPPORTED_MOVEMENT
    if (alreadyUndone) return B.ALREADY_UNDONE
    if (!movement.movementCode) return B.MOVEMENT_CODE_MISSING
    return null
}

/** Project the inverse against current stock; keep negative values visible in blocked previews. */
export function getUndoStockProjection(movement: UndoMovement, stockPcs: number): StockMovementUndoPreviewResult['undo'] {
    return {
        movementType: movement.movementType === STOCK_MOVEMENT.TYPE.IN ? STOCK_MOVEMENT.TYPE.OUT : STOCK_MOVEMENT.TYPE.IN,
        qty: Number(movement.qty),
        qtyBefore: stockPcs,
        qtyAfter: stockPcs + (movement.movementType === STOCK_MOVEMENT.TYPE.IN ? -Number(movement.qty) : Number(movement.qty)),
    }
}

/** Check stock bounds before preview needs any bundle reads; submission reuses the same rules. */
export function getUndoStockBlocker(movement: UndoMovement, stockPcs: number): StockMovementUndoBlockerType | null {
    const qty = Number(movement.qty)
    if (!Number.isSafeInteger(qty) || qty <= 0 || qty > STOCK_MOVEMENT.MAX_QTY ||
        !Number.isSafeInteger(stockPcs) || stockPcs < 0 || stockPcs > STOCK_MOVEMENT.MAX_QTY) return B.BUNDLE_DATA_MISMATCH
    const projection = getUndoStockProjection(movement, stockPcs)
    if (projection.qtyAfter < 0) return B.INSUFFICIENT_STOCK
    if (projection.qtyAfter > STOCK_MOVEMENT.MAX_QTY) return B.STOCK_LIMIT_EXCEEDED
    return null
}

/**
 * Validate whole-bundle reversal against current stock, immutable details and current ownership/status.
 * Returns the first blocker in business-rule order; performs no reads or writes.
 * Preview supplies observed rows; submission must supply rows read under its locking protocol.
 * Later movements alone do not block undo: current bundle state and separate BC checks decide.
 */
export function getUndoLocalBlocker(input: {
    movement: UndoMovement
    stockPcs: number
    details: UndoDetail[]
    bundles: UndoBundle[]
    batches: UndoBatch[]
}): StockMovementUndoBlockerType | null {
    const { movement, stockPcs, details, bundles, batches } = input
    const qty = Number(movement.qty)
    const stockBlocker = getUndoStockBlocker(movement, stockPcs)
    if (stockBlocker) return stockBlocker
    // Every original detail must resolve exactly once; partial-bundle compensation is unsupported.
    if (details.length === 0 || new Set(details.map((detail) => detail.BundleId)).size !== details.length ||
        bundles.length !== details.length) return B.BUNDLE_DATA_MISMATCH
    const bundleMap = new Map(bundles.map((bundle) => [bundle.id, bundle]))
    const batchMap = new Map(batches.map((batch) => [batch.id, batch]))
    let sum = 0
    for (const detail of details) {
        const bundle = bundleMap.get(detail.BundleId)
        const pieces = Number(detail.piecesCount)
        const batch = bundle && batchMap.get(bundle.QrBatchId)
        if (!bundle || !batch || batch.ItemId !== movement.ItemId || bundle.QrBatchId !== movement.refId ||
            !Number.isSafeInteger(pieces) || pieces <= 0 || pieces !== Number(bundle.piecesCount)) return B.BUNDLE_DATA_MISMATCH
        sum += pieces
    }
    if (sum !== qty) return B.BUNDLE_DATA_MISMATCH
    const requiredStatus = movement.movementType === STOCK_MOVEMENT.TYPE.IN ? QR_BUNDLE.STATUS.IN_STOCK : QR_BUNDLE.STATUS.STOCK_OUT
    if (bundles.some((bundle) => bundle.status !== requiredStatus)) return B.BUNDLE_STATUS_MISMATCH
    return null
}

/**
 * Probe later Stock In movements touching these bundles for unsafe Production Entry exposure.
 * Even clean PENDING is unsafe here: undo may cancel only the target movement's outboxes.
 * Uses a bounded existence result without locks; ASCII IDs avoid collation conflicts.
 */
export async function hasUnsafeSubsequentStockIn(movementId: number, bundleIds: string[], transaction?: Transaction): Promise<boolean> {
    if (bundleIds.length === 0) return false
    const rows = await DB_PRIMARY.sequelize.query<{ id: number }>(
        `SELECT d.id FROM tb_stock_movement_bundle d
         INNER JOIN tb_stock_movement m ON m.id = d.StockMovementId
         WHERE d.BundleId IN (:bundleIds) AND m.id > :movementId AND m.movementType = :stockIn
           AND EXISTS (
               SELECT 1 FROM tb_bc_integration_outbox o
               WHERE o.flowType = :flowType AND o.sourceType = :sourceType AND o.sourceId = CAST(m.id AS CHAR CHARACTER SET ascii)
                 AND (o.status <> :cancelled OR o.attemptCount <> 0 OR o.responsePayload IS NOT NULL
                      OR o.bcDocumentNo IS NOT NULL OR o.bcEntryNo IS NOT NULL OR o.processedAt IS NOT NULL
                      OR o.lastErrorCode IS NOT NULL OR o.lastErrorMessage IS NOT NULL OR o.nextRetryAt IS NOT NULL)
           ) LIMIT 1`,
        {
            replacements: {
                bundleIds, movementId, stockIn: STOCK_MOVEMENT.TYPE.IN,
                flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.PRODUCTION_ENTRY,
                sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.STOCK_MOVEMENT,
                cancelled: BC_INTEGRATION_OUTBOX.STATUS.CANCELLED,
            },
            type: QueryTypes.SELECT,
            transaction,
        }
    )
    return rows.length > 0
}

/**
 * Check subsequent BC exposure while the caller holds the Item lock.
 * The caller must acquire that lock before establishing its existing-source read snapshot;
 * scan, ensure and retry paths must follow the same Item-first protocol.
 * Probe without join-range locks, then lock only an identified unsafe outbox before rejection.
 * This avoids holding an empty gap while the transaction later waits for the movement sequence.
 */
export async function hasUnsafeSubsequentStockInForUpdate(movementId: number, bundleIds: string[], transaction: Transaction): Promise<boolean> {
    if (bundleIds.length === 0) return false
    const rows = await DB_PRIMARY.sequelize.query<{ id: number }>(
        `SELECT o.id FROM tb_stock_movement_bundle d
         INNER JOIN tb_stock_movement m ON m.id = d.StockMovementId
         INNER JOIN tb_bc_integration_outbox o ON o.sourceId = CAST(m.id AS CHAR CHARACTER SET ascii)
             AND o.flowType = :flowType AND o.sourceType = :sourceType
         WHERE d.BundleId IN (:bundleIds) AND m.id > :movementId AND m.movementType = :stockIn
             AND (o.status <> :cancelled OR o.attemptCount <> 0 OR o.responsePayload IS NOT NULL
                  OR o.bcDocumentNo IS NOT NULL OR o.bcEntryNo IS NOT NULL OR o.processedAt IS NOT NULL
                  OR o.lastErrorCode IS NOT NULL OR o.lastErrorMessage IS NOT NULL OR o.nextRetryAt IS NOT NULL)
         ORDER BY o.id ASC LIMIT 1`,
        {
            replacements: {
                bundleIds, movementId, stockIn: STOCK_MOVEMENT.TYPE.IN,
                flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.PRODUCTION_ENTRY,
                sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.STOCK_MOVEMENT,
                cancelled: BC_INTEGRATION_OUTBOX.STATUS.CANCELLED,
            }, type: QueryTypes.SELECT, transaction,
        }
    )
    if (rows.length === 0) return false
    // All-safe means absent or clean CANCELLED, neither claimable nor refreshable.
    // Pending exposure is already unsafe, so a worker claim cannot turn a passing probe unsafe.
    await DB_PRIMARY.BcIntegrationOutbox.findByPk(rows[0].id, {
        attributes: ['id'], transaction, lock: transaction.LOCK.UPDATE,
    })
    return true
}
