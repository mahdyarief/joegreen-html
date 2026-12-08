import { replacementClaimReasonOptions } from "../orders/replacement-claim-reasons.js";
import { todayInput, formatDate } from "../../lib/format.js";
export const REASON_COLORS = ["--chart-4", "--chart-1", "--chart-3", "--chart-5", "--chart-6", "--muted-foreground"];
export const STATUS_META = [{ key: "underReview", label: "Under Review", color: "--chart-3" }, { key: "approved", label: "Approved", color: "--chart-1" }, { key: "rejected", label: "Rejected", color: "--destructive" }, { key: "cancelled", label: "Cancelled", color: "--muted-foreground" }];
export function isDateOnly(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T12:00:00`);
  return !Number.isNaN(+d) && todayInput(d) === value;
}
function sixMonthsAfter(value) {
  const d = new Date(`${value}T12:00:00`), day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + 7); d.setDate(0);
  d.setDate(Math.min(day, d.getDate())); return todayInput(d);
}
export function readFilters(query, now = new Date()) {
  const dateFrom = query.get("dateFrom") ?? todayInput(new Date(now.getFullYear(), now.getMonth(), 1));
  const dateTo = query.get("dateTo") ?? todayInput(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  const category = query.get("category") === "ACCESSORY" ? "ACCESSORY" : "PANEL";
  const reasonCode = replacementClaimReasonOptions[category].find(o => o.value === query.get("reasonCode"))?.value;
  const granularity = ["weekly", "monthly"].includes(query.get("granularity")) ? query.get("granularity") : "daily";
  const rawPage = query.get("page") ?? "1", n = /^\d+$/.test(rawPage) ? Number(rawPage) : 1;
  const page = Number.isSafeInteger(n) && n > 0 && n <= 900719925474099 ? n : 1;
  let validationError;
  if (!isDateOnly(dateFrom) || !isDateOnly(dateTo)) validationError = "Enter a valid date range.";
  else if ([dateFrom, dateTo].some(d => d < "1001-01-01" || d > "9998-12-31")) validationError = "Dates must be between 01 Jan 1001 and 31 Dec 9998.";
  else if (dateFrom > dateTo) validationError = "End date must be on or after start date.";
  else if (dateTo > sixMonthsAfter(dateFrom)) validationError = "Date range must not exceed 6 months.";
  return { dateFrom, dateTo, category, reasonCode, granularity, page, validationError, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone };
}
export function writeFilters(query, changes, resetPage = true) {
  const current = readFilters(query), next = new URLSearchParams(query);
  for (const key of ["dateRange", "Status", "Reason", "reason", "status", "keyword", "limit", "pageSize"]) next.delete(key);
  next.set("dateFrom", current.dateFrom); next.set("dateTo", current.dateTo);
  Object.entries(changes).forEach(([key, value]) => value === undefined ? next.delete(key) : next.set(key, value));
  if (resetPage) next.set("page", "1"); return next;
}
export function trendLabel(period, granularity) {
  if (granularity === "monthly") return new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" }).format(new Date(`${period}-01T12:00:00`));
  return `${granularity === "weekly" ? "Week of " : ""}${formatDate(`${period}T12:00:00`)}`;
}
export function errorMessage(err) {
  const status = err?.status ?? err?.response?.status;
  return status === 503 ? "Customer complaint report is temporarily unavailable." : status === 403 ? "You do not have permission to view this report." : status === 422 ? err.message || "The report filters are invalid." : "Unable to load this report. Please try again.";
}
