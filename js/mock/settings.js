// In-memory Settings fixtures; mutations intentionally reset on a full reload.
import { roles as roleRegistry } from "./roles.js";
const createdAt = "2026-11-01T08:00:00.000Z";
export const systemSettings = [
  { id: 1, key: "delivery.leadTimeDays", value: "3", valueType: "INT", status: "ACTIVE", description: null, createdAt, updatedAt: null },
  { id: 2, key: "collection.leadTimeDays", value: "1", valueType: "INT", status: "ACTIVE", description: null, createdAt, updatedAt: null },
];
export const deliveryBlackouts = Array.from({ length: 14 }, (_, i) => ({
  id: i + 1, type: i % 2 ? "OPERATIONAL" : "HOLIDAY",
  startDate: `2026-12-${String(i + 1).padStart(2, "0")}`, endDate: `2026-12-${String(i + 2).padStart(2, "0")}`,
  reason: i % 4 ? (i % 2 ? "Yard maintenance" : "Public holiday") : null,
  status: i % 3 ? "ACTIVE" : "INACTIVE", createdAt, updatedAt: null,
}));
export const guideRoles = [
  { id: "mock-role-production", name: "Production Team", roleType: "INTERNAL" },
  { id: "mock-role-loading", name: "Loading Team", roleType: "INTERNAL" },
  { id: "mock-role-customer", name: "Customer Admin", roleType: "EXTERNAL" },
].map(role => { const registered = roleRegistry.find(r => r.name === role.name); return registered ? { id: registered.id, name: registered.name, roleType: registered.roleType } : role; });
const titles = [
  "Maximum Length Guide Title — This title intentionally fills the complete one hundred and fifty character limit to verify truncation and table alignment behavior".slice(0, 150),
  "Getting Started with Joe Green Portal", "Create Order & Delivery Period", "QR Code Generator Manual", "Stock Adjustment & Reporting",
  "Scanning QR at the Yard", "Project Configuration and Customer Access", "Panel Production Workflow", "Delivery Confirmation Guide", "Replacement Order Operations",
];
const upload = (i, kind) => ({ id: `mock-${kind}-upload-${i}`, objectKey: `permanent/user-guides/${kind}/mock-${i}`, isPublic: true,
  originalName: i === 1 ? `joe-green-operational-training-and-complete-administrator-reference-manual-version-2026-final-approved.${kind === "pdf" ? "pdf" : "mp4"}` : `user-guide-${i}.${kind === "pdf" ? "pdf" : "mp4"}`, url: "about:blank" });
export const userGuides = Array.from({ length: 25 }, (_, offset) => {
  const i = offset + 1;
  return { id: `mock-user-guide-${i}`, title: i === 7 ? "UnbrokenTitleForOverflowTestingWithoutAnyWhitespaceCharactersABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789" : titles[offset % titles.length],
    description: i === 1 ? "This description intentionally contains the maximum supported content so the table can be checked for readable spacing and correct alignment. ".repeat(4).slice(0, 500) : i === 8 ? "UnbrokenDescriptionForOverflowTestingWithoutAnyWhitespaceCharactersABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789" : `Mock guide ${i} description for checking row spacing, typography, filters, and pagination behavior.`,
    PdfUpload: i % 3 !== 0 ? upload(i, "pdf") : null, VideoUpload: i % 3 !== 1 ? upload(i, "video") : null,
    VisibleToRoles: i % 5 === 0 ? [] : i % 3 === 0 ? guideRoles.slice(0, 2) : i % 2 === 0 ? guideRoles.slice(2) : [...guideRoles],
    createdAt: `2026-08-${String(((i + 4) % 28) + 1).padStart(2, "0")}T08:00:00.000Z`, updatedAt: i % 5 === 0 ? null : `2026-09-${String(i % 6 + 1).padStart(2, "0")}T08:00:00.000Z` };
});
export const bcStatusLabels = { PENDING: "Pending", PROCESSING: "Processing", SUCCESS: "Successful", PARTIAL_SUCCESS: "Partially successful", FAILED: "Failed", RETRY_SCHEDULED: "Retry scheduled", CANCELLED: "Cancelled", SKIPPED: "Skipped", STALE: "Stale" };
const domains = ["CUSTOMER", "ITEM", "BLANKET_SALES_ORDER", "PRODUCTION_ORDER", "RESOURCE", "SO_STAGING", "PRODUCTION_ENTRY"];
export const bcIntegrationLogs = Array.from({ length: 24 }, (_, i) => {
  const status = i < 4 ? "FAILED" : Object.keys(bcStatusLabels)[(i - 4) % 9];
  const domain = domains[i % domains.length], action = ["PULL", "IMPORT", "PUSH"][i % 3];
  const direction = action === "PUSH" ? "EORDERING_TO_BC" : "BC_TO_EORDERING";
  const canRetry = i < 3;
  return { id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, direction, directionLabel: direction === "BC_TO_EORDERING" ? "BC to E-Ordering" : "E-Ordering to BC",
    domain, domainLabel: domain.replaceAll("_", " "), action, actionLabel: action, activityLabel: `${domain.replaceAll("_", " ")} ${action.toLowerCase()}`,
    triggerType: ["MANUAL", "SCHEDULED", "EVENT", "RETRY"][i % 4], triggerTypeLabel: ["Admin user", "Schedule", "System process", "Retry"][i % 4],
    status, statusLabel: bcStatusLabels[status], displayStatus: status, displayStatusLabel: bcStatusLabels[status], sourceType: domain, sourceId: `SRC-${i + 1}`, referenceType: "OUTBOX", referenceId: String(i + 101),
    queueName: "bc-integration", queueJobId: `job-${i + 1}`, totalCount: i > 21 ? 0 : 10, successCount: i > 21 ? 0 : status === "SUCCESS" ? 10 : 7, failedCount: i > 21 || status === "SUCCESS" ? 0 : 2, skippedCount: i > 21 || status === "SUCCESS" ? 0 : 1,
    retryable: canRetry, retryCount: 0, lastErrorCode: i === 8 ? "RESOURCE_SYNC_SUPERSEDED" : status === "FAILED" ? "BC_TIMEOUT" : null, lastErrorMessage: status === "FAILED" ? "Business Central request timed out." : null,
    startedAt: createdAt, finishedAt: status === "PROCESSING" || status === "PENDING" ? null : createdAt,
    createdAt: `2026-11-${String(30 - i).padStart(2, "0")}T08:00:00.000Z`, updatedAt: createdAt,
    actions: { canRetry, retryDisabledReason: canRetry ? null : "Retry is not available for this activity" } };
});
bcIntegrationLogs[8].domain = "RESOURCE";
Object.assign(bcIntegrationLogs[6], { action: "PUSH", actionLabel: "Push", direction: "EORDERING_TO_BC", directionLabel: "E-Ordering to BC", activityLabel: "Production Output push" });
export const bcDetails = {
  [bcIntegrationLogs[2].id]: { outbox: { id: 103, flowType: "SO_STAGING", status: "FAILED", lastErrorMessage: "BC request timed out", idempotencyKey: "so-103" }, syncLogs: [], soStagingEntries: [{ id: 1, externalDocumentNo: "SO-001", blanketOrderLineNo: 10000, status: "SUCCESS", bcStagingId: "BC-101" }, { id: 2, externalDocumentNo: "SO-001", blanketOrderLineNo: 20000, status: "FAILED", lastErrorCode: "LINE_INVALID", blanketOrderNo: "BSO-001" }] },
  [bcIntegrationLogs[0].id]: { outbox: null, syncLogs: ["SYNCED", "MERGED", "CONFLICT", "FAILED", "SKIPPED"].map((status, i) => ({ id: i + 1, status, externalNo: `CUSTOMER-${i + 1}`, message: status === "CONFLICT" ? "Review matching customer" : "Customer sync result", localEntityId: String(i + 1) })), soStagingEntries: [] },
  [bcIntegrationLogs[6].id]: { outbox: { id: 107, flowType: "PRODUCTION_ENTRY", status: "SUCCESS", bcEntryNo: "PE-107" }, syncLogs: [], soStagingEntries: [] },
};
