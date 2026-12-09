// Executes the real markup/event helpers. DOM stand-ins exercise lifecycle;
// this does not claim browser rendering, CSS layout or screenshot verification.
import assert from "node:assert/strict";
import { dataTable } from "../js/components/data-table.js";
import { statusBadge } from "../js/components/status-badge.js";
import { filterMarkup, renderReportTable, chartOptions, chartManager } from "../js/pages/reports/report-ui.js";
import { openModal } from "../js/components/modal.js";
import { initImageZooms } from "../js/components/image-zoom.js";
import { dateRangePatch } from "../js/pages/settings/bc-integration-logs-logic.js";

class Element extends EventTarget {
  constructor() { super(); this.dataset = {}; this.children = []; this.open = false; this.attributes = new Map(); this.classList = { add() {}, contains: () => false }; }
  set innerHTML(value) { this.markup = String(value); }
  get innerHTML() { return this.markup ?? ""; }
  setAttribute(key, value) { this.attributes.set(key, value); }
  querySelector(selector) {
    if (selector === "table") return this.table ??= new Element();
    if (["section", "footer"].includes(selector)) return this[selector] ??= new Element();
    return null;
  }
  querySelectorAll() { return []; }
  append(...children) { this.children.push(...children); }
  remove() { this.removed = true; }
  showModal() { this.open = true; }
  close() { this.open = false; this.dispatchEvent(new Event("close")); }
  closest() { return this.button ?? null; }
}
const globalEvents = new EventTarget(), dialogs = [];
globalThis.addEventListener = globalEvents.addEventListener.bind(globalEvents);
globalThis.removeEventListener = globalEvents.removeEventListener.bind(globalEvents);
globalThis.document = { body: new Element(), documentElement: new Element(), head: new Element(), getElementById: () => null, createElement(tag) { const el = new Element(); if (tag === "dialog") dialogs.push(el); return el; } };
globalThis.getComputedStyle = () => ({ getPropertyValue: key => ({ "--chart-1": "green", "--chart-4": "blue", "--muted-foreground": "gray", "--border": "silver" })[key] ?? "purple" });

const defaultTable = String(dataTable({ columns: [{ title: "NAME", render: r => r.name }], rows: [{ name: '<img src=x onerror="alert(1)">' }] }));
assert(defaultTable.includes("bg-table-header") && defaultTable.includes("odd:bg-table-stripe"));
assert(defaultTable.includes("&lt;img") && !defaultTable.includes("<img"));
assert(String(statusBadge("SUBMITTED")).includes("var(--status-lime)"));
assert(String(statusBadge("on_delivery")).includes("var(--status-lime)"));
const state = { dateFrom: "2026-11-01", dateTo: "2026-11-30" };
const { markup } = await filterMarkup(state, { product: true, status: true });
for (const label of ["Customer", "Product", "Order Status", "Date Range"]) assert(String(markup).includes(label));
assert.equal((String(markup).match(/class="[^"]*\bh-9\b[^"]*\btext-sm\b/g) ?? []).length, 5);
assert.doesNotMatch(String(markup), /h-\[79px\]|pt-\[43px\]/);
assert(!String(markup).includes("undefined"));
assert.equal(dateRangePatch("2026-11-01", ""), null, "First date must not navigate away and lose the partial range");
assert.deepEqual(dateRangePatch("2026-11-01", "2026-11-30"), { dateRange: "2026-11-01,2026-11-30" });
assert.deepEqual(dateRangePatch("", "2026-11-30", true), { dateRange: "" });

const host = new Element();
const disposeTable = renderReportTable(host, { minWidth: 1100, rows: [{ name: "Two", quantity: 2 }, { name: "Ten", quantity: 10 }, { name: "One", quantity: 1 }], columns: [{ title: "PRODUCT", render: r => r.name }, { title: "PCS", sortValue: r => r.quantity, render: r => r.quantity }] });
host.button = { dataset: { reportSort: "1" } };
host.dispatchEvent(new Event("click"));
const tbody = () => host.innerHTML.split("<tbody>")[1].split("</tbody>")[0];
assert(tbody().indexOf("One") < tbody().indexOf("Two") && tbody().indexOf("Two") < tbody().indexOf("Ten"));
host.dispatchEvent(new Event("click")); assert(tbody().indexOf("Ten") < tbody().indexOf("Two"));
host.dispatchEvent(new Event("click")); assert(tbody().indexOf("Two") < tbody().indexOf("Ten"));
disposeTable(); const before = host.innerHTML; host.dispatchEvent(new Event("click")); assert.equal(host.innerHTML, before);

let closed = 0;
const first = openModal({ title: "First", footer: "Close", onClose: () => closed++ });
const second = openModal({ title: "Second", footer: "Close" });
assert.notEqual(first.el.attributes.get("aria-labelledby"), second.el.attributes.get("aria-labelledby"));
assert(first.el.innerHTML.includes("bg-primary") && first.el.innerHTML.includes("p-6"));
first.close("saved"); assert.equal(await first.closed, "saved"); first.close(); assert.equal(closed, 1);
second.el.open = false; second.el.dispatchEvent(new Event("close")); await second.closed; assert(second.el.removed);
const root = new Element();
root.button = { dataset: { zoom: "assets/truck.png", zoomAlt: "Truck" } };
const cleanup = initImageZooms(root); assert.equal(initImageZooms(root), cleanup);
const beforeDialogs = dialogs.length;
root.dispatchEvent(new Event("click")); assert.equal(dialogs.length, beforeDialogs + 1);
assert(dialogs.at(-1).open); globalEvents.dispatchEvent(new Event("hashchange")); assert.equal(dialogs.at(-1).open, false);
cleanup(); root.dispatchEvent(new Event("click")); assert.equal(dialogs.length, beforeDialogs + 1);

const active = new Set();
globalThis.window = { ApexCharts: class {
  constructor(el, options) { this.el = el; this.options = options; }
  async render() { active.add(this); }
  updateOptions(options) { this.options = { ...this.options, ...options }; }
  destroy() { active.delete(this); }
} };
const chartHost = new Element(); chartHost.id = "chart";
const horizontal = chartOptions(["A long product name with specification"], [10], { horizontal: true });
assert.equal(horizontal.yaxis.labels.formatter("A long product name with specification"), "A long product nam...");
const manager = chartManager();
await Promise.all([manager.render("line", chartHost, { series: [{ name: "old", data: [1] }] }), manager.render("line", chartHost, { colors: ["red", "green"], series: [{ name: "current", data: [2] }] })]);
assert.equal(active.size, 1); assert.equal([...active][0].options.series[0].name, "current");
globalEvents.dispatchEvent(new Event("basecoat:themechange")); assert.deepEqual([...active][0].options.colors, ["red", "green"]);
const replacement = new Element(); replacement.id = "chart";
await manager.render("bar", replacement, horizontal); assert.equal(active.size, 1);
manager.destroy(); assert.equal(active.size, 0);
await manager.render("line", replacement, {}); assert.equal(active.size, 0);
console.log("PASS: source table/header/field markup, safe text, numeric sorting/reset/cleanup, native modal close, image zoom idempotence/navigation cleanup, chart race/theme/disposal");
