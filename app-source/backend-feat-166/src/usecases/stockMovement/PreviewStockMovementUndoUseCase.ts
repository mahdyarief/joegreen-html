import { literal } from "sequelize";
import { validate } from "../../helpers/ZodHelper";
import { entityNotFound } from "../../helpers/ErrorHelper";
import {
  BC_INTEGRATION_OUTBOX,
  STOCK_MOVEMENT,
} from "../../constants/AppConstants";
import { StockMovementIdParamSchema } from "../../schemas/StockMovementSchema";
import type {
  StockMovementActor,
  StockMovementUndoPreviewResult,
} from "../../types/StockMovement";
import type { StockMovementBundleModel } from "../../models/StockMovementBundleModel";
import type { QrBundleModel } from "../../models/QrBundleModel";
import type { StockMovementModel } from "../../models/StockMovementModel";
import type { UndoOutbox } from "./helpers/StockMovementUndoEligibilityHelper";
import {
  getUndoMovementBlocker,
  getUndoLocalBlocker,
  getUndoStockProjection,
  getUndoStockBlocker,
  hasUnsafeSubsequentStockIn,
  isNeverAttemptedUndoOutbox,
  undoEligibility,
  assertUndoPermission,
} from "./helpers/StockMovementUndoEligibilityHelper";

export class PreviewStockMovementUndoUseCase {
  /**
   * Return a read-only inverse projection and the first observed business blocker.
   * Found but ineligible movements still produce a normal result, not a submission error.
   * Reads are not a reservation or a locked snapshot; submission rechecks all mutable state.
   */
  async execute(input: {
    stockMovementId: unknown;
    actor: StockMovementActor;
  }): Promise<StockMovementUndoPreviewResult> {
    // Reject unauthorized callers before reading inventory; the actor comes from authenticated context.
    await assertUndoPermission(input.actor);
    const dto = validate(StockMovementIdParamSchema, {
      stockMovementId: input.stockMovementId,
    });
    const {
      StockMovement,
      Item,
      Account,
      StockMovementBundle,
      QrBundle,
      QrBatch,
      BcIntegrationOutbox,
    } = DB_PRIMARY;
    // Step 1: load the movement, current stock, creator and existing undo in one query.
    // Single-valued LEFT JOINs avoid duplicate rows and preserve missing/legacy associations.
    const movement: StockMovementModel | null = await StockMovement.findByPk(
      dto.stockMovementId,
      {
        attributes: [
          "id",
          "ItemId",
          "movementCode",
          "movementType",
          "qty",
          "refType",
          "refId",
          "refCode",
          "createdAt",
          "CreatedByAccountId",
          "UndoOfStockMovementId",
        ],
        include: [
          {
            model: Item,
            as: "Item",
            attributes: ["id", "stockPcs"],
            required: false,
          },
          {
            model: Account,
            as: "CreatedByAccount",
            attributes: ["id", "fullName"],
            required: false,
          },
          {
            model: StockMovement,
            as: "UndoneBy",
            attributes: ["id"],
            required: false,
          },
        ],
      },
    );

    if (!movement) throw entityNotFound("Stock Movement");
    const item = movement.Item;
    if (!item) throw entityNotFound("Item");
    const creator = movement.CreatedByAccount;
    const stockPcs = Number(item.stockPcs);
    // Always return the inverse projection, even when blocked; use current stock, not historical qtyAfter.
    // Ledger checks reject unsupported references/compensations, already-undone and uncoded movements first.
    const result: StockMovementUndoPreviewResult = {
      movement: {
        id: Number(movement.id),
        movementCode: movement.movementCode,
        ItemId: movement.ItemId,
        movementType: movement.movementType,
        qty: Number(movement.qty),
        refType: movement.refType,
        refId: movement.refId,
        refCode: movement.refCode,
        createdAt: movement.createdAt,
        CreatedByAccount: creator
          ? { id: creator.id, fullName: creator.fullName }
          : null,
      },
      undo: getUndoStockProjection(movement, stockPcs),
      eligibility: undoEligibility(
        getUndoMovementBlocker(movement, movement.UndoneBy != null),
      ),
    };
    if (!result.eligibility.canUndo) return result;

    // Skip all bundle/BC reads when invalid quantities, insufficient stock or overflow already block undo.
    result.eligibility = undoEligibility(
      getUndoStockBlocker(movement, stockPcs),
    );
    if (!result.eligibility.canUndo) return result;

    // Step 2: compare immutable movement snapshots with the bundles' current quantities and statuses.
    // Load each collection in bulk; missing/duplicate details must not disappear through INNER JOINs.
    const details: StockMovementBundleModel[] =
      await StockMovementBundle.findAll({
        where: { StockMovementId: movement.id },
        attributes: ["BundleId", "piecesCount"],
      });
    const bundleIds = [...new Set(details.map((detail) => detail.BundleId))];
    const bundles: QrBundleModel[] = bundleIds.length
      ? await QrBundle.findAll({
          where: { id: bundleIds },
          attributes: ["id", "QrBatchId", "piecesCount", "status"],
        })
      : [];
    const batchIds = [...new Set(bundles.map((bundle) => bundle.QrBatchId))];
    // Batch ownership must still match the original movement's Item and batch reference.
    const batches = batchIds.length
      ? await QrBatch.findAll({
          where: { id: batchIds },
          attributes: ["id", "ItemId"],
        })
      : [];
    result.eligibility = undoEligibility(
      getUndoLocalBlocker({
        movement,
        stockPcs,
        details,
        bundles,
        batches,
      }),
    );
    if (!result.eligibility.canUndo) return result;

    // Step 3: inspect only Production Entry outboxes belonging to the target movement.
    // No outbox, or clean never-attempted PENDING/CANCELLED, can pass this gate.
    const outboxes: UndoOutbox[] = await BcIntegrationOutbox.findAll({
      where: {
        flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.PRODUCTION_ENTRY,
        sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.STOCK_MOVEMENT,
        sourceId: String(movement.id),
      },
      attributes: [
        "status",
        "attemptCount",
        // The eligibility helper needs only null/non-null evidence, not the upstream JSON body.
        [literal("IF(responsePayload IS NULL, NULL, 1)"), "responsePayload"],
        "bcDocumentNo",
        "bcEntryNo",
        "processedAt",
        "lastErrorCode",
        "lastErrorMessage",
        "nextRetryAt",
      ],
    });
    // Later Stock In BC work can block undo even when these bundles are currently IN_STOCK.
    // Probe existence only; undo may cancel target outboxes, never another movement's work.
    if (outboxes.some((outbox) => !isNeverAttemptedUndoOutbox(outbox, true))) {
      result.eligibility = undoEligibility(
        STOCK_MOVEMENT.UNDO_BLOCKER.BC_UNDO_BLOCKED,
      );
    } else if (
      await hasUnsafeSubsequentStockIn(Number(movement.id), bundleIds)
    ) {
      result.eligibility = undoEligibility(
        STOCK_MOVEMENT.UNDO_BLOCKER.SUBSEQUENT_BC_UNDO_BLOCKED,
      );
    }
    // This read does not reserve stock or cancel jobs; submit must revalidate under transaction locks.
    return result;
  }
}

export const previewStockMovementUndoUseCase =
  new PreviewStockMovementUndoUseCase();
