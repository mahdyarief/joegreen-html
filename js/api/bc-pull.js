import { bcIntegrationLogs, bcDetails, bcStatusLabels } from "../mock/settings.js";
import { scheduleSave } from "../mock/persist.js";
import { stagedBcPulls } from "../mock/bc-pull-responses.js";
import { delay, fail } from "./_util.js";
import { emit } from "../tour/events.js";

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
    const domainLabel = syncDomain.replaceAll("_", " ");
    const run = { id: runId, domain: syncDomain, domainLabel, direction: "BC_TO_EORDERING", directionLabel: "BC to E-Ordering",
      action: "PULL", actionLabel: "Pull", activityLabel: `${domainLabel} pull`, triggerType: "MANUAL", triggerTypeLabel: "Admin user",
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
