import { systemSettings, deliveryBlackouts, userGuides, bcIntegrationLogs, bcDetails, bcStatusLabels } from "../mock/settings.js";
import { auth } from "../auth.js";
import { roles } from "./roles.js";
import { roles as roleRegistry } from "../mock/roles.js";
import { delay, fail, paginate, nextId } from "./_util.js";
import { concreteDensity } from "../mock/concrete-density.js";
import { itemLengthSettings } from "../mock/bc-mapping.js";
import { canSelectPanelType } from "../lib/panel-types.js";

const now = () => new Date().toISOString();
const get = (rows, id) => rows.find(r => String(r.id) === String(id));
const patch = (rows, id, body) => { const row = get(rows, id); if (!row) return fail("Record not found"); Object.assign(row, body, { updatedAt: now() }); return delay(row); };
const remove = (rows, id) => { const i = rows.findIndex(r => String(r.id) === String(id)); if (i < 0) return fail("Record not found"); rows.splice(i, 1); return delay({ ok: true }); };
const uploads = new Map();
const positive = value => Number.isFinite(value) && value > 0;
// MD-05 default applies until the local admin saves a setting.
const autoSaveDefault = { id: null, key: "planning.autoSaveMinutes", value: "1", valueType: "INT", status: "ACTIVE" };
const displayStatus = r => r.lastErrorCode === "RESOURCE_SYNC_SUPERSEDED" ? "SKIPPED" : r.displayStatus ?? r.status;
function filteredLogs(f = {}) {
  const search = (f.search ?? "").trim().toLowerCase();
  return bcIntegrationLogs.filter(r => {
    const fields = { RUN_ID: r.id.toLowerCase() === search, SOURCE_ID: String(r.sourceId ?? "").toLowerCase().startsWith(search), REFERENCE_ID: String(r.referenceId ?? "").toLowerCase().startsWith(search), QUEUE_JOB_ID: String(r.queueJobId ?? "").toLowerCase().includes(search), ERROR: `${r.lastErrorCode ?? ""} ${r.lastErrorMessage ?? ""}`.toLowerCase().includes(search) };
    return (!search || (f.searchField && f.searchField !== "ALL" ? fields[f.searchField] : Object.values(fields).some(Boolean))) &&
      ["status", "direction", "domain", "action"].every(k => !f[k] || f[k] === "ALL" || (k === "status" ? displayStatus(r) : r[k]) === f[k]) &&
      (!f.createdFrom || new Date(r.createdAt) >= new Date(f.createdFrom)) && (!f.createdTo || new Date(r.createdAt) <= new Date(f.createdTo));
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
function guideBody(body, current = {}) {
  const result = { title: body.title, description: body.description };
  for (const key of ["PdfUpload", "VideoUpload"]) {
    if (Object.hasOwn(body, `${key}Id`)) {
      const id = body[`${key}Id`];
      if (id != null && !uploads.has(id)) throw new Error("Upload not found");
      result[key] = id == null ? null : uploads.get(id);
    } else result[key] = current[key] ?? null;
  }
  result.VisibleToRoles = body.VisibleToRoleIds ? roleRegistry.filter(r => body.VisibleToRoleIds.includes(r.id)).map(({ id, name, roleType }) => ({ id, name, roleType })) : current.VisibleToRoles ?? [];
  if (!result.title?.trim() || !result.description?.trim() || result.title.length > 150 || result.description.length > 500) throw new Error("Invalid guide title or description");
  if (!result.PdfUpload && !result.VideoUpload) throw new Error("Keep or upload at least one PDF or MP4 file.");
  return result;
}
export const settings = {
  itemLengths: () => delay(itemLengthSettings),
  updateItemLengths({ standardLengths }) {
    if (!auth.has("settings.system_setting.manage")) return fail("You do not have permission to change standard lengths.");
    if (!Array.isArray(standardLengths) || standardLengths.some(length => !Number.isInteger(length) || length < 1 || length > 9999)) {
      return fail("Enter standard lengths in whole millimetres from 1 to 9999.");
    }
    itemLengthSettings.standardLengths = [...new Set(standardLengths)].sort((a, b) => a - b);
    return delay(itemLengthSettings);
  },
  concreteDensity: () => delay(concreteDensity),
  updateConcreteDensity({ fallback, rows, shiftVolumeLimitM3 = concreteDensity.shiftVolumeLimitM3 }) {
    if (!auth.has("settings.system_setting.manage")) return fail("You do not have permission to change concrete settings.");
    if (!positive(shiftVolumeLimitM3)) return fail("Enter a concrete volume limit greater than 0 m³.");
    if (!positive(fallback)) return fail("Enter a fallback density greater than 0 kg/m³.");
    if (rows?.some(({ panelType, density }) => {
      const current = Object.hasOwn(concreteDensity.byPanelType, panelType) ? panelType : undefined;
      return !canSelectPanelType(panelType, current) || !positive(density);
    })) {
      return fail("Choose an active panel type or keep an existing type, and enter a positive density for each row.");
    }
    if (rows && new Set(rows.map(row => row.panelType)).size !== rows.length) return fail("Each panel type can appear once.");
    Object.assign(concreteDensity, { fallback, shiftVolumeLimitM3 });
    if (rows) concreteDensity.byPanelType = Object.fromEntries(rows.map(row => [row.panelType, row.density]));
    return delay(concreteDensity);
  },
  leadTimes() {
    return delay(systemSettings.some(row => row.key === autoSaveDefault.key) ? systemSettings : [...systemSettings, autoSaveDefault]);
  },
  updateSystemSetting(id, body) {
    if (id != null) return patch(systemSettings, id, body);
    if (body.key !== autoSaveDefault.key) return fail("Record not found");
    const existing = systemSettings.find(row => row.key === autoSaveDefault.key);
    if (existing) return patch(systemSettings, existing.id, body);
    const row = { ...autoSaveDefault, ...body, id: nextId(systemSettings), createdAt: now() };
    systemSettings.push(row);
    return delay(row);
  },
  blackouts: (params = {}) => delay(paginate(deliveryBlackouts, params)),
  createBlackout(body) { const row = { ...body, id: nextId(deliveryBlackouts), createdAt: now(), updatedAt: null }; deliveryBlackouts.push(row); return delay(row); },
  updateBlackout: (id, body) => patch(deliveryBlackouts, id, body),
  patchBlackoutStatus: (id, status) => patch(deliveryBlackouts, id, { status }),
  removeBlackout: id => remove(deliveryBlackouts, id),
  bcLogs: (filters = {}) => delay(paginate(filteredLogs(filters), filters)),
  bcLogSummary(filters) {
    const rows = filteredLogs(filters), count = status => rows.filter(r => displayStatus(r) === status).length;
    return delay({ totalCount: rows.length, pendingCount: count("PENDING"), processingCount: count("PROCESSING"), successCount: count("SUCCESS"), partialSuccessCount: count("PARTIAL_SUCCESS"), failedCount: count("FAILED"), retryScheduledCount: count("RETRY_SCHEDULED"), cancelledCount: count("CANCELLED"), retryableCount: rows.filter(r => r.actions.canRetry && displayStatus(r) !== "SKIPPED").length,
      byStatus: Object.keys(bcStatusLabels).map(status => ({ status, count: count(status) })), byDomain: [...new Set(rows.map(r => r.domain))].map(domain => ({ domain, count: rows.filter(r => r.domain === domain).length })) });
  },
  bcLogDetail(id) { const run = get(bcIntegrationLogs, id); return run ? delay({ run, details: { ...(bcDetails[id] ?? { syncLogs: [], outbox: null, soStagingEntries: [] }), detailLimit: 100 } }) : fail("Activity not found"); },
  retryBcLog(id) {
    const row = get(bcIntegrationLogs, id);
    if (!row?.actions.canRetry || displayStatus(row) === "SKIPPED") return fail(row?.actions.retryDisabledReason || "Retry is not available for this activity");
    Object.assign(row, { status: "RETRY_SCHEDULED", displayStatus: "RETRY_SCHEDULED", statusLabel: "Retry scheduled", displayStatusLabel: "Retry scheduled", retryable: false, updatedAt: now(), actions: { canRetry: false, retryDisabledReason: "Retry has already been scheduled" } });
    return delay({ originalRunId: id, retry: { runId: id, queueName: row.queueName, jobId: row.queueJobId, triggerType: "RETRY", deduplicationId: null, reusedActiveRun: false } });
  },
  userGuides({ page = 1, pageSize = 10, search = "", format } = {}) {
    if (!auth.has("settings.user_guide.read")) return fail("User Guide permission required.");
    const manager = auth.has(["settings.user_guide.create", "settings.user_guide.update", "settings.user_guide.delete"]);
    const viewerRoleId = auth.user?.RoleId ?? auth.user?.roleId;
    const rows = userGuides.filter(r => (manager || r.VisibleToRoles.some(role => viewerRoleId ? role.id === viewerRoleId : role.name === auth.user?.roleName)) && r.title.toLowerCase().includes(search.toLowerCase()) && (!format || format === "ALL" || (format === "pdf" && r.PdfUpload) || (format === "video" && r.VideoUpload) || (format === "both" && r.PdfUpload && r.VideoUpload)))
      .sort((a, b) => (b.updatedAt ?? b.createdAt).localeCompare(a.updatedAt ?? a.createdAt))
      .map(r => manager ? r : { ...r, VisibleToRoles: [] });
    return delay(paginate(rows, { page, pageSize }));
  },
  userGuideRoles: async (search = "") => (await roles.dropdown({ permissionCode: "settings.user_guide.read", search })).map(({ id, name, roleType }) => ({ id, name, roleType })),
  createUserGuide(body) { if (!auth.has("settings.user_guide.create")) return fail("User Guide create permission required."); const row = { ...guideBody(body), id: crypto.randomUUID(), createdAt: now(), updatedAt: null }; userGuides.unshift(row); return delay(row); },
  patchUserGuide(id, body) { if (!auth.has("settings.user_guide.update")) return fail("User Guide update permission required."); const row = get(userGuides, id); return row ? patch(userGuides, id, guideBody(body, row)) : fail("Guide not found"); },
  removeUserGuide: id => auth.has("settings.user_guide.delete") ? remove(userGuides, id) : fail("User Guide delete permission required."),
  uploadGuideFile(file, kind, onProgress, { signal } = {}) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(new DOMException("Upload cancelled", "AbortError"));
      let progress = 0;
      const abort = () => { clearInterval(timer); reject(new DOMException("Upload cancelled", "AbortError")); };
      const timer = setInterval(() => {
        progress += 20; onProgress?.(progress);
        if (progress < 100) return;
        clearInterval(timer); signal?.removeEventListener("abort", abort);
        const row = { id: crypto.randomUUID(), originalName: file.name, url: URL.createObjectURL(file), objectKey: `temporary/user-guide/${kind}/${file.name}`, isPublic: true };
        uploads.set(row.id, row); resolve({ ...row });
      }, 120);
      signal?.addEventListener("abort", abort, { once: true });
    });
  },
};
