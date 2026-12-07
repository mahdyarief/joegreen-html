// Cutting List + Packing List (PRD-08): printable A4 tables per yard + date + shift for the yard supervisor, cutter
// and packer. ?view=packing switches to the packing list (bundles / QR per lane, with the QR label sheet).
import { html } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { api } from "../../api.js";
import { planningToday } from "../../api/production-plannings.js";
import { auth } from "../../auth.js";
import { pageTitle } from "../../components/page-title.js";
import { controls, input, select, loading, errorBlock } from "../inventories/inventory-ui.js";
import { formatPlanningCount } from "../inventories/planning-shared.js";
import { confirm } from "../../components/confirm.js";
import { bundleQrSheet, printBundleQrSheet } from "../../lib/bundle-qr-sheet.js";
import { bindPackingBundlePreview, renderPackingRows } from "./packing-list-view.js";
import { renderCuttingSheet } from "./cutting-list-view.js";

const blank = () => html`<span class="block min-h-5 min-w-16 border-b border-dashed border-muted-foreground/40 print:min-w-8"></span>`;

function printPage() {
  // Same pattern as order print: hide the app shell only while printing.
  const shell = [...document.querySelectorAll("#app > .sidebar, #app > div > header")].filter(node => !node.classList.contains("print:hidden"));
  shell.forEach(node => node.classList.add("print:hidden"));
  try { window.print(); } finally { shell.forEach(node => node.classList.remove("print:hidden")); }
}

export default async function CuttingList(el, ctx) {
  if (auth.user?.permissionType !== "INTERNAL") return ctx.navigate("/403", { replace: true });
  document.title = "Cutting List | JOE Green";
  const yards = await api.productionPlannings.yards();
  if (!el.isConnected) return;
  const latest = ctx.query.has("date") ? null : api.productionPlannings.latestProcessedSlot();
  const date = ctx.query.get("date") ?? latest?.date ?? planningToday();
  const shift = (ctx.query.get("shift") ?? latest?.shift) === "NIGHT" ? "NIGHT" : "DAY";
  const yardId = yards.some(yard => yard.id === ctx.query.get("yard")) ? ctx.query.get("yard") : latest?.yardId ?? yards[0]?.id ?? "";
  const view = ctx.query.get("view") === "packing" ? "packing" : "cutting";
  const q = new URLSearchParams({ date, shift, yard: yardId });

  const action = html`<div class="ml-auto grid w-full min-w-0 max-w-2xl grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)_minmax(0,1.3fr)_auto] items-end gap-2 sm:gap-3 print:hidden [&_input]:w-full [&_select]:w-full">
    <div class="field min-w-0"><label>Production Date</label>${input(q, "date", "Production Date", "date")}</div>
    <div class="field min-w-0"><label>Shift</label>${select(q, "shift", "Shift", [["DAY", "Day"], ["NIGHT", "Night"]])}</div>
    <div class="field min-w-0"><label>Yard</label>${select(q, "yard", "Yard", yards.map(yard => [yard.id, `${yard.code} - ${yard.name}`]))}</div>
    <button type="button" class="btn" data-print>${icon("printer")}Print</button>
  </div>`;
  el.innerHTML = html`<div class="print:hidden">${pageTitle({ title: "Cutting List", action })}</div><section class="cutting-list p-4 lg:px-6 min-w-0" aria-label="${view === "packing" ? "Packing list" : "Cutting list"}">
    <div class="button-group mb-4 w-fit print:hidden" role="tablist">${[["cutting", "Cutting List"], ["packing", "Packing List"]].map(([value, label]) => html`<button type="button" class="btn" data-variant="${view === value ? "primary" : "outline"}" role="tab" aria-selected="${String(view === value)}" data-view="${value}" data-tour="planning-view-${value}">${label}</button>`)}</div>
    <div id="cutting-list">${loading()}</div></section>`;
  const state = controls(el, ctx, { pagination: false });
  const target = el.querySelector("#cutting-list");
  el.querySelector("[data-print]").onclick = printPage;
  el.querySelectorAll("[data-view]").forEach(button => button.onclick = () => {
    const next = new URLSearchParams(ctx.query); if (button.dataset.view === "packing") next.set("view", "packing"); else next.delete("view");
    ctx.navigate(`${ctx.path}?${next}`);
  });
  if (!yardId) { target.innerHTML = html`<p class="text-muted-foreground">No yard configured. Add one in Master Data → Yard Configuration.</p>`; return state.cleanup; }

  const slot = `${shift === "NIGHT" ? "night" : "day"} shift on ${date}`;
  if (view === "packing") {
    try {
      const data = await api.productionPlannings.packingList({ date, yardId, shift });
      if (!target.isConnected) return state.cleanup;
      const shiftLabel = shift === "NIGHT" ? "Night" : "Day";
      const printed = new Date().toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" });
      target.innerHTML = html`<header class="mb-3 flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm">
        <h2 class="text-base font-bold">Packing List · ${data.yard.code} · ${shiftLabel} shift · ${date}</h2>
        <span><strong class="tabular-nums">${formatPlanningCount(data.totalBundles)}</strong> bundles · <strong class="tabular-nums">${formatPlanningCount(data.totalQrReady)}</strong> QR ready</span>
        <span class="hidden text-muted-foreground print:inline">Printed ${printed}</span>
        <button type="button" class="btn ml-auto print:hidden" data-variant="outline" data-print-qr ${data.qrBundles.length ? "" : "disabled"}>${icon("qr")}Print QR Labels</button>
      </header>${data.rows.length ? renderPackingRows(data.rows, data.yard.code, blank)
        : html`<p class="text-muted-foreground">No processed production plan for ${data.yard.code}, ${slot}. Pick another date, shift or yard.</p>`}`;
      if (data.rows.length) target.dataset.tour = "packing-results";
      target.querySelector("[data-print-qr]").onclick = async event => {
        const button = event.currentTarget; button.disabled = true;
        let closeSheet;
        try {
          closeSheet = await printBundleQrSheet(bundleQrSheet(`${data.yard.code} ${shiftLabel} ${date}`, data.qrBundles));
          if (!target.isConnected || !await confirm({ title: "Confirm bundle QR printing",
            description: `Did all ${data.qrBundles.length} labels print successfully?`, action: "Mark as Printed",
            destructive: false })) return;
          const byPlan = new Map();
          for (const bundle of data.qrBundles) {
            if (!byPlan.has(bundle.planId)) byPlan.set(bundle.planId, []);
            byPlan.get(bundle.planId).push(bundle.id);
          }
          await Promise.all([...byPlan].map(([planId, bundleIds]) => api.productionPlanReports.markQrPrinted(planId, bundleIds)));
        }
        catch (error) { target.querySelector("header").insertAdjacentHTML("beforeend", String(html`<p class="w-full text-destructive" role="alert">${error.message}</p>`)); }
        finally { closeSheet?.(); button.disabled = false; }
      };
      bindPackingBundlePreview(target, data.rows);
    } catch (error) {
      if (target.isConnected) { target.innerHTML = errorBlock(error.message); target.querySelector("[data-reset]").onclick = () => ctx.navigate(ctx.path); }
    }
    return state.cleanup;
  }

  try {
    const data = await api.productionPlannings.cuttingList({ date, yardId, shift });
    if (!target.isConnected) return state.cleanup;
    const printed = new Date().toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" });
    target.innerHTML = renderCuttingSheet(data, { date, shift, printed, blank });
    if (data.rows.length) target.dataset.tour = "cutting-results";
  } catch (error) {
    if (target.isConnected) {
      target.innerHTML = errorBlock(error.message);
      target.querySelector("[data-reset]").onclick = () => ctx.navigate(ctx.path);
    }
  }
  return state.cleanup;
}
