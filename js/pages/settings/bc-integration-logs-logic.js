export function buildSummaryText(r) {
  if ((r.totalCount ?? 0) <= 0) return "No item-level counts recorded";
  if (r.failedCount > 0 || r.skippedCount > 0) return `${r.successCount ?? 0} successful, ${r.failedCount ?? 0} failed, ${r.skippedCount ?? 0} skipped`;
  return `${r.successCount ?? 0} successful`;
}
export function mapApiLogToUi(r) {
  const superseded = r.lastErrorCode === "RESOURCE_SYNC_SUPERSEDED";
  const status = superseded ? "SKIPPED" : r.displayStatus ?? r.status ?? "PENDING";
  return { ...r, id: String(r.id ?? ""), status, statusLabel: superseded ? "Skipped" : r.displayStatusLabel ?? r.statusLabel ?? status,
    summaryText: superseded ? "Resource Sync superseded by a newer attempt" : buildSummaryText(r),
    triggeredByLabel: r.triggerTypeLabel ?? "-", retryable: !superseded && Boolean(r.actions?.canRetry), retryDisabledReason: r.actions?.retryDisabledReason,
    technicalReference: r.referenceType && r.referenceId ? `${r.referenceType} #${r.referenceId}` : r.sourceType && r.sourceId ? `${r.sourceType} #${r.sourceId}` : undefined };
}
export function mapDetailRows(detail) {
  const outbox = detail?.details?.outbox;
  const outboxRows = outbox ? [{ id: `outbox-${outbox.id ?? "push"}`, label: outbox.flowType === "PRODUCTION_ENTRY" ? "Production Output" : outbox.flowType === "SO_STAGING" ? "Sales Order Push" : "BC Push", status: outbox.status ?? "PENDING",
    message: outbox.lastErrorMessage || outbox.lastErrorCode || (outbox.bcEntryNo ? `BC entry no: ${outbox.bcEntryNo}` : outbox.bcDocumentNo ? `BC document no: ${outbox.bcDocumentNo}` : "Outbox processed."),
    reference: outbox.bcEntryNo || outbox.bcDocumentNo || outbox.idempotencyKey || (outbox.id ? `Outbox #${outbox.id}` : undefined) }] : [];
  const sync = (detail?.details?.syncLogs ?? []).map(r => ({ id: `sync-${r.id}`, label: r.externalNo || r.externalKey || `${r.entityType ?? "Record"} #${r.id}`, status: ["SYNCED", "MERGED"].includes(r.status) ? "SUCCESS" : r.status === "CONFLICT" ? "PARTIAL_SUCCESS" : r.status ?? "FAILED", message: r.message || r.reasonCode || "-", skipFix: r.skipFix, reference: r.localEntityId || r.externalKey }));
  const staging = (detail?.details?.soStagingEntries ?? []).map(r => ({ id: `so-${r.id}`, label: `${r.externalDocumentNo ?? "Order"} / line ${r.blanketOrderLineNo ?? "-"}`, status: r.status ?? "PENDING", message: r.lastErrorMessage || r.lastErrorCode || (r.bcStagingId ? "Staging entry was created in BC." : "-"), reference: r.bcStagingId ? `BC staging id: ${r.bcStagingId}` : r.blanketOrderNo }));
  return [...outboxRows, ...sync, ...staging];
}
export function parseDateRange(value = "") {
  const [from, to] = value.split(",");
  if (!from || !to || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return {};
  const start = new Date(`${from}T00:00:00`), end = new Date(`${to}T23:59:59.999`);
  return Number.isNaN(+start) || Number.isNaN(+end) || start > end ? {} : { createdFrom: start.toISOString(), createdTo: end.toISOString() };
}
export function dateRangePatch(from, to, hasCurrentRange = false) {
  if (from && to) return { dateRange: `${from},${to}` };
  return hasCurrentRange ? { dateRange: "" } : null;
}
// Detail rows grouped by status, problems first. `total` is the run counter when it has one: the staged detail is a
// sample (scripts/extract-staging-fixtures.py keeps 5 rows per status and reason), the counters are the real totals.
const GROUP_ORDER = ["FAILED", "SKIPPED", "PARTIAL_SUCCESS", "RETRY_SCHEDULED", "PROCESSING", "PENDING", "SUCCESS"];
const GROUP_TOTAL = { FAILED: "failedCount", SKIPPED: "skippedCount", SUCCESS: "successCount" };
export function groupDetailRows(rows, run = {}) {
  const groups = new Map();
  for (const row of rows) {
    const group = groups.get(row.status) ?? groups.set(row.status, { status: row.status, rows: [], reasons: new Map() }).get(row.status);
    group.rows.push(row);
    group.reasons.set(row.message, (group.reasons.get(row.message) ?? 0) + 1);
  }
  const rank = status => (GROUP_ORDER.indexOf(status) + 1 || GROUP_ORDER.length) - 1;
  return [...groups.values()].sort((a, b) => rank(a.status) - rank(b.status)).map(group => ({
    ...group, reasons: [...group.reasons].sort((a, b) => b[1] - a[1]).map(([message, count]) => ({ message, count })),
    total: Math.max(group.rows.length, Number(run[GROUP_TOTAL[group.status]] ?? 0)), open: group.status !== "SUCCESS" || group.rows.length <= 5, // a long success list starts collapsed
  }));
}
