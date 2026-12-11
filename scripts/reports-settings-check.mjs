import assert from "node:assert/strict";
import { reports, bucket } from "../js/api/reports.js";
import { reportOrders } from "../js/mock/reports.js";
import { bcIntegrationLogs } from "../js/mock/settings.js";
import { settings } from "../js/api/settings.js";
import { auth } from "../js/auth.js";
import { todayInput } from "../js/lib/format.js";
import { readFilters, writeFilters } from "../js/pages/reports/broken-products-logic.js";
import { buildContributionSlices } from "../js/pages/reports/product-contribution.js";

const storage = new Map();
globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k) };
auth.save({ roleName: "Admin", permissions: ["*"] });
const stagedDate = todayInput(new Date(reportOrders[0].orderDate));
const f = { dateFrom: stagedDate, dateTo: stagedDate, page: 1, pageSize: 10 };
const dayOrders = reportOrders.filter(order => todayInput(new Date(order.orderDate)) === stagedDate);
const [summary, history, trend, volume, productRows, top] = await Promise.all([reports.orderTrendSummary(f), reports.orderHistory(f), reports.orderTrendSeries(f), reports.volumeTrendSeries({ ...f, metric: "pieces" }), reports.productContributionList(f), reports.productContributionTop({ ...f, limit: 10 })]);
assert.equal(summary.totalOrders, dayOrders.length); assert.equal(history.data.length, Math.min(f.pageSize, dayOrders.length)); assert.equal(summary.totalOrders, history.meta.total);
assert.equal(trend.reduce((s,r) => s + r.value, 0), summary.totalOrders);
assert.equal(volume.reduce((s,r) => s + r.value, 0), summary.totalPieces);
assert.equal(productRows.meta.total, new Set(dayOrders.flatMap(order => order.productIds)).size); assert.equal(top.items.length, Math.min(10, productRows.meta.total));
const slices = buildContributionSlices(Array.from({ length: 8 }, (_,i) => ({ value: i + 1, percentage: i + 1 })), null);
assert.equal(slices.length, 6); assert.equal(slices[5].productName, "Others"); assert.equal(slices[5].value, 21);
assert.equal(bucket("2026-11-29", "weekly"), "2026-11-23");
assert.equal(bucket("2026-11-30", "monthly"), "2026-11");
const filtered = { ...f, customer: reportOrders[0].customer.id };
const [filteredSummary, filteredTop, filteredList] = await Promise.all([reports.customerActivitySummary(filtered), reports.customerActivityTop(filtered), reports.customerActivityList(filtered)]);
assert.equal(filteredList.meta.total, 1); assert.equal(filteredTop.length, 1); assert.equal(filteredSummary.topCustomerByM2.id, filtered.customer);
assert.equal((await reports.orderHistory({ ...f, product: "missing" })).meta.total, 0);
const zeroDays = await reports.orderTrendSeries({ dateFrom: "2026-11-01", dateTo: "2026-11-03", customer: "missing" });
assert.deepEqual(zeroDays.map(row => row.period), ["2026-11-01", "2026-11-02", "2026-11-03"]);
assert(zeroDays.every(row => row.value === 0));
const zeroMonths = await reports.customerActivityTrend({ dateFrom: "2026-11-15", dateTo: "2027-01-02", customer: "missing" });
assert.deepEqual(zeroMonths.map(row => [row.year, row.month, row.value]), [[2026, 11, 0], [2026, 12, 0], [2027, 1, 0]]);

const messages = [
  ["dateFrom=2026-13-01", "Enter a valid date range."],
  ["dateFrom=1000-01-01&dateTo=1000-02-01", "Dates must be between 01 Jan 1001 and 31 Dec 9998."],
  ["dateFrom=2026-11-02&dateTo=2026-11-01", "End date must be on or after start date."],
  ["dateFrom=2026-01-01&dateTo=2026-08-01", "Date range must not exceed 6 months."],
];
for (const [query, message] of messages) assert.equal(readFilters(new URLSearchParams(query)).validationError, message);
assert.equal(readFilters(new URLSearchParams("dateFrom=2026-08-31&dateTo=2027-02-28")).validationError, undefined);
assert.equal(readFilters(new URLSearchParams("dateFrom=2026-02-30")).validationError, "Enter a valid date range.");
const written = writeFilters(new URLSearchParams("dateRange=x&status=FAILED&pageSize=50&page=2&reasonCode=CRACK_BROKEN_PANEL"), { category: "ACCESSORY", reasonCode: undefined }, true);
assert.equal(written.get("page"), "1"); assert(!written.has("reasonCode") && !written.has("status") && !written.has("pageSize") && written.has("dateFrom"));
const complaintF = readFilters(new URLSearchParams());
const { orderData: complaintSeed } = await import("../js/mock/staging-data.js");
const complaintsSeedTotal = complaintSeed.replacementClaims.flatMap(c => c.items.filter(i => ["UNDER_REVIEW", "APPROVED", "REJECTED", "CANCELLED"].includes(c.status)
  && complaintSeed.orders.find(o => o.id === c.OrderId)?.Items.find(x => x.id === i.OrderItemId)?.category === "PANEL"
  && c.createdAt.slice(0, 7) === complaintF.dateFrom.slice(0, 7))).length;
const [complaintSummary, complaintTrend, details, ranking] = await Promise.all([reports.complaintSummary(complaintF), reports.complaintTrend(complaintF), reports.complaintDetails(complaintF), reports.complaintTopProducts(complaintF)]);
// Seeded claims (staging-replacement-claims.js): 7 counted PANEL rows in the default current-month window.
assert.equal(complaintSummary.totalComplaints, complaintsSeedTotal);
assert.equal(details.count, complaintsSeedTotal);
assert.equal(details.records.length, Math.min(10, complaintsSeedTotal));
assert.equal(Object.values(complaintSummary.statusCounts).reduce((a,b) => a+b, 0), complaintSummary.totalComplaints);
assert.equal(complaintSummary.reasonDistribution.reduce((s,r) => s + r.count, 0), complaintSummary.totalComplaints);
assert.equal(complaintTrend.reduce((s,r) => s + r.complaintsReceived, 0), complaintSummary.totalComplaints);
assert(ranking.every((r,i) => i === 0 || r.totalQuantity <= ranking[i-1].totalQuantity));
const [reason] = complaintSummary.reasonDistribution;
assert.equal((await reports.complaintDetails({ ...complaintF, reasonCode: reason.reasonCode })).count, reason.count);
const empty = await reports.complaintSummary({ ...complaintF, dateFrom: "1001-01-01", dateTo: "1001-01-31" }); assert.equal(empty.totalComplaints, 0); assert(empty.reasonDistribution.every(r => r.count === 0));
console.log("PASS: report filters, aggregates, pages, Others, customer filter in all sections, complaint totals/reasons/rank/trend, four date validation errors + month-end clamp");

const lead = (await settings.leadTimes())[0]; await settings.updateSystemSetting(lead.id, { ...lead, value: "5" }); assert.equal((await settings.leadTimes())[0].value, "5");
assert.equal((await settings.blackouts({ pageSize: 10 })).meta.total, 0);
const blackout = await settings.createBlackout({ type: "HOLIDAY", startDate: "2026-12-25", endDate: "2026-12-26", reason: "QA", status: "ACTIVE" });
await settings.updateBlackout(blackout.id, { reason: "Updated" }); await settings.patchBlackoutStatus(blackout.id, "INACTIVE");
assert.equal((await settings.blackouts({ page: 1, pageSize: 100 })).data.find(r => r.id === blackout.id).status, "INACTIVE"); await settings.removeBlackout(blackout.id);
const logs = await settings.bcLogs({ pageSize: 100 }), failed = logs.data.find(r => r.actions.canRetry);
assert.equal(logs.meta.total, bcIntegrationLogs.length);
for (const status of new Set(logs.data.map(row => row.displayStatus ?? row.status))) {
  assert((await settings.bcLogs({ status })).meta.total > 0, status);
}
const detail = await settings.bcLogDetail(logs.data[0].id);
assert.equal(detail.run.id, logs.data[0].id);
if (failed) {
  await settings.retryBcLog(failed.id);
  assert.equal((await settings.bcLogDetail(failed.id)).run.displayStatus, "RETRY_SCHEDULED");
  await assert.rejects(settings.retryBcLog(failed.id));
}
const counts = await settings.bcLogSummary({ status: "RETRY_SCHEDULED" }); assert.equal(counts.totalCount, counts.retryScheduledCount);
auth.save({ roleName: "Customer Creator", permissions: ["settings.user_guide.read"] });
const visible = await settings.userGuides({ pageSize: 100 }); assert.equal(visible.meta.total, 0);
auth.save({ roleName: "Admin", permissions: ["*"] });
const file = new File(["%PDF-1.4\n%%EOF"], "guide.pdf", { type: "application/pdf" }), controller = new AbortController();
const aborted = settings.uploadGuideFile(file, "pdf", () => {}, { signal: controller.signal }); controller.abort(); await assert.rejects(aborted, { name: "AbortError" });
const uploaded = await settings.uploadGuideFile(file, "pdf");
const customerRole = (await settings.userGuideRoles()).find(r => r.name === "Customer Creator");
const approverRole = (await settings.userGuideRoles()).find(r => r.name === "Customer Approver");
assert.ok(customerRole && approverRole);
const created = await settings.createUserGuide({ title: "QA guide", description: "Description", PdfUploadId: uploaded.id, VisibleToRoleIds: [customerRole.id] });
assert.equal(created.VisibleToRoles[0].id, customerRole.id);
assert.equal(created.PdfUpload.originalName, "guide.pdf"); const updated = await settings.patchUserGuide(created.id, { title: "Updated", description: "Description" }); assert.equal(updated.PdfUpload.id, uploaded.id);
await assert.rejects(async () => settings.patchUserGuide(created.id, { title: "Updated", description: "Description", PdfUploadId: null }));
auth.save({ RoleId: customerRole.id, roleName: customerRole.name, permissions: ["settings.user_guide.read"] });
assert.deepEqual((await settings.userGuides()).data.map(row => row.id), [created.id]);
await assert.rejects(settings.removeUserGuide(created.id), /permission/);
auth.save({ RoleId: approverRole.id, roleName: approverRole.name, permissions: ["settings.user_guide.read"] });
assert.equal((await settings.userGuides()).meta.total, 0);
auth.save({ roleName: "Admin", permissions: ["*"] });
await settings.removeUserGuide(created.id);
console.log("PASS: lead times, blackout CRUD/status, staged BC status/filter/detail/summary, role visibility, upload cancellation, guide create/PATCH/file invariant/delete");
