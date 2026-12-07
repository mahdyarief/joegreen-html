import { useRef, useState } from "react";
import { AxiosError, AxiosHeaders } from "axios";
import type { undoStockMovement, UndoStockMovementBody } from "~/queries/stock-movement";
import type {
  V1StockMovementsGet200ResponseDataRecordsInner as Movement,
  V1StockMovementsStockMovementIdUndoPreviewGet200ResponseData as Preview,
} from "~/sdk";

export const STOCK_MOVEMENT_DEBUG_ENABLED =
  import.meta.env.VITE_STOCK_MOVEMENT_UNDO_DEBUG_ENABLED === "true";

export const DEBUG_SCENARIOS = {
  history: "Mixed history",
  in: "Idle Stock In / success",
  out: "Idle Stock Out / success",
  minus: "Negative projected stock",
  zero: "Projected stock exactly zero",
  "submit-500": "Submit server error (500)",
  "refresh-blocked": "Allowed preview becomes blocked on refresh",
  "non-json-error": "Non-JSON submit error (HTML)",
  "long-text": "Long names, references, notes and BC error",
  "bc-blocked": "BC blocked preview",
  "bundle-blocked": "Bundle blocked preview",
  loading: "Slow preview and submit (5s)",
  "preview-error": "Preview error",
  "submit-error": "Submit error",
  conflict: "Submit conflict (409)",
  empty: "Empty history",
} as const;

export type DebugScenario = keyof typeof DEBUG_SCENARIOS;
type SubmitResult = Awaited<ReturnType<typeof undoStockMovement>>;
export type StockMovementDebugAdapter = {
  queryKey: readonly unknown[];
  preview: (movementId: number) => Promise<Preview>;
  submit: (movementId: number, body: UndoStockMovementBody) => Promise<SubmitResult>;
};

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const allowed: Movement["actions"]["undo"] = {
  canPreview: true, blockedReasonCode: null, blockedReasonMessage: null,
};
const blocked = (
  code: Movement["actions"]["undo"]["blockedReasonCode"],
  message: string,
): Movement["actions"] => ({
  undo: { canPreview: false, blockedReasonCode: code, blockedReasonMessage: message },
});

function row(itemId: string, id: number, options: Partial<Movement> = {}): Movement {
  return {
    id, ItemId: itemId, movementCode: `MOV-2610-${String(id).padStart(5, "0")}`,
    movementType: "IN", qty: 13, qtyBefore: 6, qtyAfter: 19,
    refType: "BATCH", refId: "debug-batch", refCode: "BATCH-26100001",
    CreatedByAccount: { id: "debug-account", fullName: "Debug Admin" },
    createdAt: "2026-10-12T03:30:00.000Z", bcProductionEntryOutbox: null,
    undoOf: null, undoneBy: null, undoReasonCode: null, undoNote: null,
    actions: { undo: { ...allowed } }, ...options,
  };
}

function createRows(itemId: string, scenario: DebugScenario): Movement[] {
  if (scenario === "empty") return [];
  const first = row(itemId, 1, scenario === "out" ? {
    movementType: "OUT", qty: 10, qtyBefore: 16, qtyAfter: 6,
  } : scenario === "minus" ? { qty: 4, qtyBefore: 6, qtyAfter: 10 } : {});
  if (scenario === "long-text") {
    const longText = "Debug long content for checking wrapping, truncation and tooltip visibility. ".repeat(7);
    return [
      { ...first, movementCode: `MOV-2610-${"1234567890".repeat(5)}`,
        refCode: `BATCH-${"1234567890".repeat(5)}`,
        CreatedByAccount: { id: "debug-account", fullName: longText },
        bcProductionEntryOutbox: { id: 1, status: "FAILED", lastErrorMessage: longText } },
      row(itemId, 2, { undoOf: { id: 3, movementCode: "MOV-2610-00003" },
        undoReasonCode: "OTHER", undoNote: longText.slice(0, 255),
        actions: blocked("UNSUPPORTED_MOVEMENT", longText) }),
    ];
  }
  if (scenario !== "history") return [first];
  return [
    first,
    row(itemId, 2, { movementType: "OUT", qty: 10, qtyBefore: 16, qtyAfter: 6 }),
    row(itemId, 3, { movementType: "OUT", undoOf: { id: 4, movementCode: "MOV-2610-00004" },
      undoReasonCode: "WRONG_QUANTITY", undoNote: "Dummy compensation note for UI testing.",
      actions: blocked("UNSUPPORTED_MOVEMENT", "Undo movements cannot be undone.") }),
    row(itemId, 4, { undoneBy: { id: 3, movementCode: "MOV-2610-00003" },
      actions: blocked("ALREADY_UNDONE", "This movement has already been undone.") }),
    row(itemId, 5, { movementCode: null,
      actions: blocked("MOVEMENT_CODE_MISSING", "This movement needs a permanent code.") }),
    row(itemId, 6, { refType: "REPACKING", refCode: "RPK-2610-00001",
      actions: blocked("UNSUPPORTED_MOVEMENT", "Only normal BATCH Stock In and Stock Out can be undone.") }),
    row(itemId, 7, { bcProductionEntryOutbox: { id: 7, status: "SUCCESS", bcEntryNo: "800000029" },
      actions: blocked("BC_UNDO_BLOCKED", "This movement has already been synced to BC.") }),
  ];
}

function debugError(message: string, code: string, status: number): AxiosError {
  const error = new AxiosError(message);
  // Use the same error parser as real requests, without issuing a request.
  error.response = { data: { message, code }, status, statusText: "Debug error", headers: {},
    config: { headers: new AxiosHeaders() } };
  return error;
}

export function useStockMovementDebug(itemId: string) {
  const [scenario, setScenario] = useState<DebugScenario>("history");
  const [active, setActive] = useState(false);
  const [revision, setRevision] = useState(0);
  const [rows, setRows] = useState<Movement[]>([]);
  const [sessionItemId, setSessionItemId] = useState(itemId);
  const previewCounts = useRef(new Map<number, number>());
  const enabled = STOCK_MOVEMENT_DEBUG_ENABLED && active && sessionItemId === itemId;
  const reset = (nextActive: boolean, nextScenario: DebugScenario) => {
    setActive(nextActive);
    previewCounts.current.clear();
    setSessionItemId(itemId);
    setScenario(nextScenario);
    setRevision((value) => value + 1);
    setRows(nextActive ? createRows(itemId, nextScenario) : []);
  };

  const adapter: StockMovementDebugAdapter = {
    queryKey: ["stockMovementDebug", itemId, scenario, revision],
    preview: async (movementId) => {
      await wait(scenario === "loading" ? 5000 : 300);
      if (scenario === "preview-error") throw debugError("Debug preview is unavailable. Try Refresh Preview.", "DEBUG_PREVIEW_ERROR", 503);
      const source = rows.find((entry) => entry.id === movementId);
      if (!source?.id || !source.movementType || !source.movementCode) throw new Error("Debug movement is unavailable.");
      const isOut = source.movementType === "OUT";
      const qty = scenario === "minus" ? 4 : source.qty ?? 13;
      const qtyBefore = scenario === "zero" ? qty : scenario === "minus" ? 2 : isOut ? 6 : 19;
      const eligibility: Preview["eligibility"] = { canUndo: true, blockedReasonCode: null, blockedReasonMessage: null };
      if (scenario === "minus") Object.assign(eligibility, {
        canUndo: false, blockedReasonCode: "INSUFFICIENT_STOCK", blockedReasonMessage: "Stock would fall below zero. This movement cannot be undone.",
      });
      if (scenario === "bc-blocked") Object.assign(eligibility, {
        canUndo: false, blockedReasonCode: "SUBSEQUENT_BC_UNDO_BLOCKED", blockedReasonMessage: "A subsequent movement is being synced or has already been synced to BC.",
      });
      if (scenario === "bundle-blocked") Object.assign(eligibility, {
        canUndo: false, blockedReasonCode: "BUNDLE_STATUS_MISMATCH", blockedReasonMessage: "One or more bundles no longer have the required status for Undo.",
      });
      if (scenario === "refresh-blocked") {
        const count = previewCounts.current.get(movementId) ?? 0;
        previewCounts.current.set(movementId, count + 1);
        if (count > 0) Object.assign(eligibility, {
          canUndo: false, blockedReasonCode: "BUNDLE_STATUS_MISMATCH",
          blockedReasonMessage: "Bundle status changed after the first preview. This movement can no longer be undone.",
        });
      }
      return {
        movement: { id: source.id, ItemId: itemId, movementCode: source.movementCode,
          movementType: source.movementType, qty, refType: "BATCH", refId: "debug-batch",
          refCode: source.refCode ?? "-", createdAt: source.createdAt ?? "2026-10-12T03:30:00.000Z",
          CreatedByAccount: { id: "debug-account", fullName: source.CreatedByAccount?.fullName ?? "Debug Admin" } },
        undo: { movementType: isOut ? "IN" : "OUT", qty, qtyBefore, qtyAfter: qtyBefore + (isOut ? qty : -qty) },
        eligibility,
      };
    },
    submit: async (movementId, body) => {
      await wait(scenario === "loading" ? 5000 : 700);
      if (scenario === "submit-error") throw debugError("Debug submit failed. Refresh the preview before trying again.", "DEBUG_SUBMIT_ERROR", 400);
      if (scenario === "submit-500") throw debugError("Server error (debug simulation). The outcome could not be confirmed. Refresh the preview before trying again.", "DEBUG_SERVER_ERROR", 500);
      if (scenario === "non-json-error") {
        const error = debugError("Debug proxy failure", "DEBUG_PROXY_ERROR", 502);
        if (error.response) error.response.data = "<!doctype html><html><body>Bad Gateway</body></html>";
        throw error;
      }
      if (scenario === "conflict") throw debugError("This movement has already been undone (debug simulation).", "ALREADY_UNDONE", 409);
      const preview = await adapter.preview(movementId);
      if (!preview.eligibility.canUndo) throw new Error(preview.eligibility.blockedReasonMessage ?? "Debug Undo blocked.");
      const id = Math.max(...rows.map((entry) => entry.id ?? 0)) + 1;
      const compensation = row(itemId, id, {
        ...preview.undo, undoOf: { id: movementId, movementCode: preview.movement.movementCode },
        undoReasonCode: body.reasonCode, undoNote: body.note ?? null,
        actions: blocked("UNSUPPORTED_MOVEMENT", "Undo movements cannot be undone."),
      });
      setRows((current) => [compensation, ...current.map((entry) => entry.id === movementId
        ? { ...entry, undoneBy: { id, movementCode: compensation.movementCode },
          actions: blocked("ALREADY_UNDONE", "This movement has already been undone.") }
        : entry)]);
      return {
        movement: { id, movementCode: compensation.movementCode!, ...preview.undo },
        undoOf: { id: movementId, movementCode: preview.movement.movementCode! },
      };
    },
  };

  return { enabled, scenario, rows, adapter, reset };
}

export function getDebugMovementPage(rows: Movement[], filters: {
  search: string; createdAt: string; page: number; pageSize: number;
}) {
  const filtered = rows.filter((entry) => {
    const matchesSearch = !filters.search || [entry.movementCode, entry.refCode, entry.CreatedByAccount?.fullName]
      .some((value) => value?.toLowerCase().includes(filters.search.toLowerCase()));
    const date = entry.createdAt ? new Date(entry.createdAt) : null;
    const localDate = date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}` : "";
    return matchesSearch && (!filters.createdAt || localDate === filters.createdAt);
  });
  return {
    data: filtered.slice((filters.page - 1) * filters.pageSize, filters.page * filters.pageSize),
    total: filtered.length,
  };
}
