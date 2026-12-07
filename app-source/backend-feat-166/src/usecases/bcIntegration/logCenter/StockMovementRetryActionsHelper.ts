import { Op } from "sequelize";
import {
  BC_INTEGRATION_OUTBOX,
  BC_INTEGRATION_RUN,
} from "../../../constants/AppConstants";
import { langHelper } from "../../../helpers/LangHelper";
import type { StockMovementModel } from "../../../models/StockMovementModel";
import {
  BcIntegrationLogActionAvailability,
  BcIntegrationRunRow,
  getRetryAvailability,
} from "./BcIntegrationLogCenterHelpers";

type SourceState = { isCompensation: boolean; isUndone: boolean };
type OutboxState = {
  sourceId: string;
  sourceType: string;
  flowType: string;
  status: string;
};
/** Restrict stock-movement retry enrichment to outbound Production Entry push runs. */
export const isStockMovementRetryRun = (run: BcIntegrationRunRow) =>
  run.action === BC_INTEGRATION_RUN.ACTION.PUSH &&
  run.domain === BC_INTEGRATION_RUN.DOMAIN.PRODUCTION_ENTRY;

/** Normalize numeric source IDs for shared lookup maps; reject malformed or unsafe integers. */
const sourceKey = (id: string | null) => {
  const number = id && /^\d+$/.test(id) ? Number(id) : NaN;
  return Number.isSafeInteger(number) && number > 0 ? String(number) : null;
};

/**
 * Load source and reverse-undo identities in one page-bounded query, avoiding per-run reads.
 * Missing sources remain absent so action mapping can deny them without loading bundles or BC payloads.
 */
export async function loadStockMovementRetryStates(
  runs: BcIntegrationRunRow[],
) {
  const ids = [
    ...new Set(
      runs
        .filter(isStockMovementRetryRun)
        .map((run) => sourceKey(run.sourceId))
        .filter((id): id is string => id !== null),
    ),
  ];
  const states = new Map<string, SourceState>();
  if (!ids.length) return states;
  const rows: StockMovementModel[] = await DB_PRIMARY.StockMovement.findAll({
    where: {
      [Op.or]: [
        { id: { [Op.in]: ids } },
        { UndoOfStockMovementId: { [Op.in]: ids } },
      ],
    },
    attributes: ["id", "UndoOfStockMovementId"],
  });
  const undoneIds = new Set(
    rows
      .filter((row) => row.UndoOfStockMovementId != null)
      .map((row) => String(row.UndoOfStockMovementId)),
  );
  for (const row of rows)
    states.set(String(row.id), {
      isCompensation: row.UndoOfStockMovementId != null,
      isUndone: undoneIds.has(String(row.id)),
    });
  return states;
}

/**
 * Refine historical run retry eligibility using current source and outbox state.
 * Preserve the existing action shape and other domains' behavior; these display hints do not
 * replace the retry use case's transactional source/outbox guards.
 */
export function getStockMovementRetryActions(
  run: BcIntegrationRunRow,
  states: Map<string, SourceState>,
  outbox: OutboxState | null,
): BcIntegrationLogActionAvailability {
  const base = getRetryAvailability(run);
  if (!base.canRetry || !isStockMovementRetryRun(run)) return base;
  const key = sourceKey(run.sourceId);
  const state = key ? states.get(key) : undefined;
  // Keep denials in the existing localized Log Center contract rather than exposing undo actions.
  const denied = (message: string) => ({
    canRetry: false,
    retryDisabledReason: langHelper.t(message),
  });
  if (!state) return denied("StockMovementNotFound");
  if (state.isCompensation || state.isUndone)
    return denied("StockMovementBcSourceUndone");
  if (
    !outbox ||
    outbox.sourceId !== key ||
    outbox.sourceType !== BC_INTEGRATION_OUTBOX.SOURCE_TYPE.STOCK_MOVEMENT ||
    outbox.flowType !== BC_INTEGRATION_OUTBOX.FLOW_TYPE.PRODUCTION_ENTRY
  ) {
    return denied("BcProductionEntryOutboxNotFound");
  }
  if (outbox.status === BC_INTEGRATION_OUTBOX.STATUS.CANCELLED)
    return denied("StockMovementBcOutboxCancelled");
  if (outbox.status === BC_INTEGRATION_OUTBOX.STATUS.PROCESSING)
    return denied("BcProductionEntryOutboxProcessing");
  if (outbox.status === BC_INTEGRATION_OUTBOX.STATUS.SUCCESS)
    return denied("BcProductionEntryOutboxAlreadySuccess");
  if (
    ![
      BC_INTEGRATION_OUTBOX.STATUS.PENDING,
      BC_INTEGRATION_OUTBOX.STATUS.FAILED,
      BC_INTEGRATION_OUTBOX.STATUS.RETRY_SCHEDULED,
    ].some((status) => status === outbox.status)
  ) {
    return denied("BcIntegrationRunRetryNotAvailable");
  }
  return base;
}

/**
 * Load lightweight current outbox state for all relevant page sources in one query.
 * Ascending IDs followed by map assignment retain the latest row if multiple rows exist.
 */
export async function loadStockMovementRetryOutboxes(
  runs: BcIntegrationRunRow[],
) {
  const ids = [
    ...new Set(
      runs
        .filter(isStockMovementRetryRun)
        .map((run) => sourceKey(run.sourceId))
        .filter((id): id is string => id !== null),
    ),
  ];
  const map = new Map<string, OutboxState>();
  if (!ids.length) return map;
  const outboxes = await DB_PRIMARY.BcIntegrationOutbox.findAll({
    where: {
      flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.PRODUCTION_ENTRY,
      sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.STOCK_MOVEMENT,
      sourceId: ids,
    },
    attributes: ["sourceId", "sourceType", "flowType", "status"],
    order: [["id", "ASC"]],
  });
  for (const box of outboxes) map.set(box.sourceId, box);
  return map;
}
