import { html } from "../../lib/dom.js";
import { statusBadge } from "../../components/status-badge.js";
import { openModal } from "../../components/modal.js";
export function normalizeCode(input) {
  const value = input.trim();
  if (/[\r\n]/.test(value)) throw new Error("Enter one bundle code at a time.");
  const query = value.includes("?") ? value.slice(value.indexOf("?") + 1) : value.startsWith("code=") || value.startsWith("type=") ? value : undefined;
  const params = query === undefined ? undefined : new URLSearchParams(query.split("#")[0]);
  if (params && (params.getAll("code").length !== 1 || (params.has("type") && params.get("type") !== "bundle"))) throw new Error("Scan a bundle QR code or enter its bundle code.");
  const code = params ? params.get("code")?.trim() : value;
  if (!code || code.length > 52 || /[\r\n]/.test(code)) throw new Error("Enter one valid bundle code of up to 52 characters.");
  return code;
}
export function parseQR(value) { try { return { type: "bundle", code: normalizeCode(value) }; } catch { return {}; } }
// PM-INV-01: Stock In groups by item + planning; without a planning by item + BC order + line (mobile review.js groups()).
// Stock Out keeps item + planning.
export const summaryKey = (b, direction) => direction === "IN" && !b.ProductionPlanning?.id
  ? `${b.Item.id}:${b.bcProdOrderNo ?? ""}:${b.bcProdOrderLineNo ?? ""}` : `${b.ProductionPlanning?.id}:${b.Item.id}`;
export function summarize(bundles, direction) {
  const groups = new Map();
  for (const b of bundles) {
    const key = summaryKey(b, direction);
    if (!groups.has(key)) groups.set(key, { ...b, totalBundles: 0, totalPcs: 0, packings: new Set() });
    const r = groups.get(key);
    r.totalBundles++; r.totalPcs += b.piecesCount;
    if (b.packingInstruction) r.packings.add(b.packingInstruction);
  }
  return [...groups.values()];
}
export const isUuid = value => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value ?? "");
export const isStockReportTimezone = tz => { try { new Intl.DateTimeFormat("en", { timeZone: tz }).format(); return Boolean(tz); } catch { return false; } };
export const isDateOnly = value => { if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? "")) return false; const d = new Date(`${value}T00:00:00Z`); return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === value; };
export const getStockReportPaginationError = (page, size, max = 100) => Number.isInteger(Number(page)) && Number(page) > 0 && Number.isInteger(Number(size)) && Number(size) > 0 && Number(size) <= max ? "" : "Enter a valid page and page size (1-100).";
export function getStockReportPeriodError(from, to) {
  if (!isDateOnly(from) || !isDateOnly(to)) return "Enter a valid date range.";
  if (from < "1001-01-01" || to > "9998-12-31") return "Dates must be between 01 Jan 1001 and 31 Dec 9998.";
  if (to < from) return "End date must be on or after start date.";
  const d = new Date(`${from}T00:00:00Z`), day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 3); const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(day, end));
  return to > d.toISOString().slice(0, 10) ? "Date range must not exceed 3 months." : "";
}
export const typeBadge = type => statusBadge(type);
export function resultModal({ type, state, successItems = [], failedItems = [] }) {
  const noun = type === "stock-out" ? "Stock out" : "Stock in", total = successItems.length + failedItems.length;
  // Scanner receipt reasons (mobile/screens/review.js REASON).
  const REASON = { ALREADY_IN_STOCK: "This bundle is already in stock.", INVALID_STATUS: "This bundle cannot be stocked in from its current status.", NOT_FOUND: "Bundle not found. Please check the QR code and try again.", BC_MAPPING_INCOMPLETE: "This bundle is missing production data. Please contact the admin.", INSUFFICIENT_STOCK: "Insufficient stock.", QUANTITY_ADJUSTMENT_INVALID: "The quantity change was rejected. Review the packed pieces and reason." };
  const pcs = r => Number.isFinite(r.piecesCount) ? `${r.piecesCount} pcs${r.quantityChange ? ` · Returned to SO ${r.quantityChange.returnedPcs} PCS` : ""}` : "";
  const counts = html`<div class="grid grid-cols-3 gap-2">${[["Total", total], ["Completed", successItems.length], ["Failed", failedItems.length]].map(([label, n]) => html`<div class="rounded-lg border p-3 text-center"><p class="text-xs text-muted-foreground">${label}</p><p class="text-xl font-bold tabular-nums ${label === "Failed" && n ? "text-destructive" : ""}">${n}</p></div>`)}</div>`;
  const modal = openModal({ title: type === "stock-out" ? "STOCK OUT RECEIPT" : "STOCK IN RECEIPT", size: "sm", body: html`<div class="flex flex-col gap-4"><div class="rounded-lg border-2 p-4 ${state === "failed" ? "border-destructive" : "border-primary"}"><strong>${state === "failed" ? `${noun} Completed with Error` : `${noun} Done`}</strong><p>${state === "success" ? `Your ${noun.toLowerCase()} process is done. Successfully processed items are listed below.` : state === "partial" ? "Your stock process is done. Successfully processed and rejected items are listed below." : "There are rejected items. Please hand them over to the warehouse admin."}</p></div>${counts}<div class="max-h-[45vh] overflow-auto flex flex-col gap-3">${state !== "failed" ? html`<h3>Stock list (${successItems.length})</h3>${successItems.length ? successItems.map(r => html`<div class="border rounded-lg p-3"><strong>${r.bundleCode}</strong>${statusBadge("SUCCESS", { label: "Completed" })}<p class="text-xs text-muted-foreground">${pcs(r)}</p></div>`) : "No successful bundles."}` : ""}${state !== "success" ? html`<h3>Rejected Items List (${failedItems.length})</h3>${failedItems.length ? failedItems.map(r => html`<div class="border rounded-lg p-3"><strong>${r.bundleCode}</strong>${statusBadge("FAILED")}${pcs(r) ? html`<p class="text-xs text-muted-foreground">${pcs(r)}</p>` : ""}<p class="text-xs font-medium uppercase">Reason</p><p>${r.reasonMessage ?? REASON[r.reason] ?? r.reason ?? "We couldn't process this bundle. Please contact the admin."}</p></div>`) : "No failed bundles."}` : ""}</div></div>`, footer: html`<button class="btn w-full">Done</button>` }); modal.footer.querySelector("button").onclick = () => modal.close(); return modal;
}
