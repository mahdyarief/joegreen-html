import { bcIntegrationLogs, bcDetails, bcStatusLabels } from "../mock/settings.js";
import { scheduleSave } from "../mock/persist.js";
import { stagedBcPulls } from "../mock/bc-pull-responses.js";
import { delay, fail } from "./_util.js";
import { emit } from "../tour/events.js";
import { bcRunLabels } from "../mock/bc-run-labels.js";

// Mock only: share queue state and the Integration Logs record across master-data pulls.
export function bcPull(syncDomain, queueName, apply) {
  let active = false, lastSuccess = null;
  const status = () => delay({ syncDomain, queueName, isQueuedOrRunning: active,
    counts: { waiting: 0, active: Number(active), delayed: 0 }, lastSuccess });
  function enqueue(options) {
    if (active) return fail("A sync is already running.");
    const request = structuredClone(options ?? stagedBcPulls.get(syncDomain) ?? {});
    stagedBcPulls.delete(syncDomain);
    active = true;
    const runId = crypto.randomUUID(), startedAt = new Date().toISOString();
    const head = { domain: syncDomain, direction: "BC_TO_EORDERING", action: "PULL", triggerType: "MANUAL" };
    const run = { id: runId, ...head, ...bcRunLabels(head),
      status: "PROCESSING", statusLabel: bcStatusLabels.PROCESSING, queueName, queueJobId: runId, startedAt,
      createdAt: startedAt, updatedAt: startedAt, totalCount: 0, successCount: 0, skippedCount: 0, failedCount: 0,
      actions: { canRetry: false } };
    bcIntegrationLogs.unshift(run);
    setTimeout(() => {
      let details = [], error = null;
      try { details = apply(request); } catch (cause) { error = cause.message; }
      const skippedCount = details.filter(row => ["SKIPPED", "CONFLICT"].includes(row.status)).length;
      const finishedAt = new Date().toISOString(), status = error ? "FAILED" : skippedCount ? "PARTIAL_SUCCESS" : "SUCCESS";
      Object.assign(run, { status, statusLabel: bcStatusLabels[status], updatedAt: finishedAt, finishedAt,
        lastErrorMessage: error, totalCount: details.length, skippedCount, failedCount: Number(Boolean(error)),
        successCount: details.length - skippedCount });
      bcDetails[runId] = { outbox: null, soStagingEntries: [], syncLogs: details.map((row, i) => ({ id: i + 1, ...row })) };
      active = false;
      if (!error) lastSuccess = { runId };
      scheduleSave();
      emit("bc:pull-finished", { domain: syncDomain, status, runId });
    }, 850);
    return delay({ ok: true, runId, queueName, syncDomain, triggerType: "MANUAL" });
  }
  return { status, enqueue };
}

// Mock only: record an E-Ordering → BC push the way the backend's outbox helpers do (createRun with direction
// EORDERING_TO_BC, action PUSH, trigger EVENT: OrderBcSoStagingOutboxHelper, StockMovementBcProductionEntryOutboxHelper).
export function bcPushRun({ domain, sourceType, sourceId }) {
  const id = crypto.randomUUID(), at = new Date().toISOString();
  const head = { direction: "EORDERING_TO_BC", domain, action: "PUSH", triggerType: "EVENT" };
  const run = { id, ...head, ...bcRunLabels(head),
    sourceType, sourceId: String(sourceId), referenceType: "OUTBOX", referenceId: id, queueName: "bc-push-outbox", queueJobId: id,
    status: "PENDING", statusLabel: bcStatusLabels.PENDING, startedAt: at, createdAt: at, updatedAt: at,
    totalCount: 1, successCount: 0, skippedCount: 0, failedCount: 0, retryCount: 0, retryable: false, actions: { canRetry: false } };
  bcIntegrationLogs.unshift(run);
  bcDetails[id] = { outbox: { id, flowType: domain, sourceType, sourceId: String(sourceId), status: "PENDING" }, soStagingEntries: [], syncLogs: [] };
  scheduleSave();
  return run;
}
export function settleBcPushRun(runOrId, status, { error = null, documentNo = null } = {}) {
  const run = typeof runOrId === "string" ? bcIntegrationLogs.find(r => r.id === runOrId) : runOrId;
  if (!run) return;
  delete run.displayStatus; delete run.displayStatusLabel;
  const at = new Date().toISOString(), failed = status === "FAILED";
  Object.assign(run, { status, statusLabel: bcStatusLabels[status], updatedAt: at, finishedAt: ["PENDING", "PROCESSING", "RETRY_SCHEDULED"].includes(status) ? null : at,
    successCount: Number(status === "SUCCESS"), failedCount: Number(failed), retryable: failed, lastErrorMessage: error, actions: { canRetry: failed } });
  if (bcDetails[run.id]?.outbox) Object.assign(bcDetails[run.id].outbox, { status, bcDocumentNo: documentNo, lastErrorCode: failed ? "BC_PUSH_FAILED" : null });
  scheduleSave();
}
