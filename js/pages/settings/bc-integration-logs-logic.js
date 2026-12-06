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
