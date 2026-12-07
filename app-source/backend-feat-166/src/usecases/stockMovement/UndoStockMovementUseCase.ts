import { literal, Transaction } from "sequelize";
import { validate } from "../../helpers/ZodHelper";
import { entityNotFound, internalError } from "../../helpers/ErrorHelper";
import { nowSg } from "../../helpers/TimeHelper";
import {
  BC_INTEGRATION_OUTBOX,
  QR_BUNDLE,
  STOCK_MOVEMENT,
} from "../../constants/AppConstants";
import {
  StockMovementIdParamSchema,
  UndoStockMovementSchema,
} from "../../schemas/StockMovementSchema";
import type {
  StockMovementActor,
  UndoStockMovementResult,
} from "../../types/StockMovement";
import type { StockMovementBundleModel } from "../../models/StockMovementBundleModel";
import type { QrBundleModel } from "../../models/QrBundleModel";
import type { BcIntegrationOutboxModel } from "../../models/BcIntegrationOutboxModel";
import type { UndoOutbox } from "./helpers/StockMovementUndoEligibilityHelper";
import { allocateStockMovementCodes } from "./helpers/StockMovementCodeHelper";
import {
  assertUndoPermission,
  getUndoMovementBlocker,
  getUndoLocalBlocker,
  getUndoStockProjection,
  getUndoStockBlocker,
  hasUnsafeSubsequentStockInForUpdate,
  isNeverAttemptedUndoOutbox,
  throwUndoBlocker,
} from "./helpers/StockMovementUndoEligibilityHelper";

export class UndoStockMovementUseCase {
  /**
   * Reverse a whole eligible BATCH movement with an append-only compensation.
   * One transaction owns the stock/bundle changes, monthly code and target outbox cancellation;
   * the original ledger entry is never rewritten. No BC compensation or queue deletion occurs.
   * Preview is advisory: current bundle, stock and BC state are validated again under locks.
   */
  async execute(input: {
    stockMovementId: unknown;
    data: unknown;
    actor: StockMovementActor;
  }): Promise<UndoStockMovementResult> {
    await assertUndoPermission(input.actor);
    const { stockMovementId } = validate(StockMovementIdParamSchema, {
      stockMovementId: input.stockMovementId,
    });
    const dto = validate(UndoStockMovementSchema, input.data);
    const {
      sequelize,
      StockMovement,
      StockMovementBundle,
      Item,
      QrBundle,
      QrBatch,
      BcIntegrationOutbox,
    } = DB_PRIMARY;
    // Step 1: identify the parent Item only; do not trust this read as business state.
    const identified = await StockMovement.findByPk(stockMovementId, {
      attributes: ["id", "ItemId"],
    });
    if (!identified) throw entityNotFound("Stock Movement");
    try {
      return await sequelize.transaction(
        async (transaction: Transaction): Promise<UndoStockMovementResult> => {
          // Step 2: serialize with stock writers and BC retries using the Item-first lock order.
          const item = await Item.findByPk(identified.ItemId, {
            transaction,
            lock: transaction.LOCK.UPDATE,
          });
          if (!item) throw entityNotFound("Item");
          const movement = await StockMovement.findByPk(stockMovementId, {
            transaction,
            lock: transaction.LOCK.UPDATE,
          });
          if (!movement) throw entityNotFound("Stock Movement");
          if (movement.ItemId !== item.id)
            throw internalError("InternalServerError");
          const undoneBy = await StockMovement.findOne({
            // First snapshot read after Item/original locks; avoid missing-key gap locks.
            where: { UndoOfStockMovementId: movement.id },
            attributes: ["id"],
            transaction,
          });
          throwUndoBlocker(getUndoMovementBlocker(movement, undoneBy !== null));
          // Reject invalid stock/quantity or an impossible reversal before reading and locking bundles.
          const stockPcs = Number(item.stockPcs);
          throwUndoBlocker(getUndoStockBlocker(movement, stockPcs));
          // Step 3: validate immutable details against current bundles locked in stable ID order.
          const details: StockMovementBundleModel[] =
            await StockMovementBundle.findAll({
              where: { StockMovementId: movement.id },
              attributes: ["BundleId", "piecesCount"],
              // Original detail snapshots are immutable; range locks can block new ledger details.
              order: [["id", "ASC"]],
              transaction,
            });
          const bundleIds = [
            ...new Set(details.map((detail) => detail.BundleId)),
          ].sort();
          const bundles: QrBundleModel[] = bundleIds.length
            ? await QrBundle.findAll({
                where: { id: bundleIds },
                attributes: ["id", "QrBatchId", "piecesCount", "status"],
                order: [["id", "ASC"]],
                transaction,
                lock: transaction.LOCK.UPDATE,
              })
            : [];
          const batchIds = [
            ...new Set(bundles.map((bundle) => bundle.QrBatchId)),
          ].sort();
          const batches = batchIds.length
            ? await QrBatch.findAll({
                where: { id: batchIds },
                attributes: ["id", "ItemId"],
                order: [["id", "ASC"]],
                transaction,
                lock: transaction.LOCK.UPDATE,
              })
            : [];
          throwUndoBlocker(
            getUndoLocalBlocker({
              movement,
              stockPcs,
              details,
              bundles,
              batches,
            }),
          );
          // Step 4: gate target and subsequent BC exposure before allocating any compensation.
          // Identify under the post-Item-lock snapshot, then lock only existing primary keys.
          // An empty source-range gap must not be held while waiting for movement sequence.
          const identifiedOutboxes: BcIntegrationOutboxModel[] =
            await BcIntegrationOutbox.findAll({
              where: {
                flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.PRODUCTION_ENTRY,
                sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.STOCK_MOVEMENT,
                sourceId: String(movement.id),
              },
              attributes: ["id"],
              transaction,
            });
          const outboxes: (UndoOutbox & Pick<BcIntegrationOutboxModel, "id">)[] = identifiedOutboxes.length
            ? await BcIntegrationOutbox.findAll({
                where: { id: identifiedOutboxes.map((outbox) => outbox.id) },
                attributes: [
                  "id",
                  "status",
                  "attemptCount",
                  // Preserve null/non-null evidence without loading upstream JSON under the lock.
                  [literal("IF(responsePayload IS NULL, NULL, 1)"), "responsePayload"],
                  "bcDocumentNo",
                  "bcEntryNo",
                  "processedAt",
                  "lastErrorCode",
                  "lastErrorMessage",
                  "nextRetryAt",
                ],
                order: [["id", "ASC"]],
                transaction,
                lock: transaction.LOCK.UPDATE,
              })
            : [];
          if (
            outboxes.some((outbox) => !isNeverAttemptedUndoOutbox(outbox, true))
          ) {
            throwUndoBlocker(STOCK_MOVEMENT.UNDO_BLOCKER.BC_UNDO_BLOCKED);
          }
          if (
            await hasUnsafeSubsequentStockInForUpdate(
              Number(movement.id),
              bundleIds,
              transaction,
            )
          ) {
            throwUndoBlocker(
              STOCK_MOVEMENT.UNDO_BLOCKER.SUBSEQUENT_BC_UNDO_BLOCKED,
            );
          }
          // Step 5: append the compensation and restore all bundles and Item stock atomically.
          const projection = getUndoStockProjection(
            movement,
            stockPcs,
          );
          const movementCreatedAt = nowSg();
          const [movementCode] = await allocateStockMovementCodes(
            1,
            transaction,
            movementCreatedAt,
          );
          const compensation = await StockMovement.create(
            {
              movementCode,
              createdAt: movementCreatedAt,
              UndoOfStockMovementId: movement.id,
              undoReasonCode: dto.reasonCode,
              undoNote: dto.note,
              ItemId: movement.ItemId,
              CreatedByAccountId: input.actor.id,
              ...projection,
              refType: movement.refType,
              refId: movement.refId,
              refCode: movement.refCode,
            },
            { transaction },
          );
          await StockMovementBundle.bulkCreate(
            details.map((detail) => ({
              StockMovementId: compensation.id,
              BundleId: detail.BundleId,
              piecesCount: detail.piecesCount,
            })),
            { transaction },
          );
          const [updatedBundles] = await QrBundle.update(
            {
              status:
                movement.movementType === STOCK_MOVEMENT.TYPE.IN
                  ? QR_BUNDLE.STATUS.QR_GENERATED
                  : QR_BUNDLE.STATUS.IN_STOCK,
            },
            { where: { id: bundleIds }, transaction },
          );
          if (updatedBundles !== bundleIds.length)
            throw internalError("InternalServerError");
          await item.update({ stockPcs: projection.qtyAfter }, { transaction });
          // Step 6: retain target outboxes as CANCELLED audit rows; queued workers skip them.
          const pendingIds = outboxes
            .filter(
              (outbox) =>
                outbox.status === BC_INTEGRATION_OUTBOX.STATUS.PENDING,
            )
            .map((outbox) => outbox.id);
          if (pendingIds.length) {
            const [cancelled] = await BcIntegrationOutbox.update(
              {
                status: BC_INTEGRATION_OUTBOX.STATUS.CANCELLED,
                nextRetryAt: null,
              },
              {
                where: { id: pendingIds },
                transaction,
              },
            );
            if (cancelled !== pendingIds.length)
              throw internalError("InternalServerError");
          }
          // No compensation outbox, BC request, queue deletion or external I/O.
          return {
            movement: {
              id: Number(compensation.id),
              movementCode,
              ...projection,
            },
            undoOf: {
              id: Number(movement.id),
              movementCode: movement.movementCode!,
            },
          };
        },
      );
    } catch (error: unknown) {
      // Only the undo-link uniqueness failure means duplicate undo; preserve unrelated errors.
      const unique = error as {
        name?: string;
        fields?: Record<string, unknown>;
        parent?: { sqlMessage?: string };
      };
      if (
        unique?.name === "SequelizeUniqueConstraintError" &&
        (Object.keys(unique.fields ?? {}).includes("UndoOfStockMovementId") ||
          unique.parent?.sqlMessage?.includes(
            "idx_stock_movement_undo_of_unique",
          ))
      ) {
        throwUndoBlocker(STOCK_MOVEMENT.UNDO_BLOCKER.ALREADY_UNDONE);
      }
      throw error;
    }
  }
}

export const undoStockMovementUseCase = new UndoStockMovementUseCase();
