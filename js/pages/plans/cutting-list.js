// Production List (PRD-08): printable floor worksheet per yard, date and shift.
import { html } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { api } from "../../api.js";
import { planningToday } from "../../api/production-plannings.js";
import { auth } from "../../auth.js";
import { pageTitle } from "../../components/page-title.js";
import { controls, input, select, loading, errorBlock } from "../inventories/inventory-ui.js";
import { renderCuttingSheet } from "./cutting-list-view.js";

const printTimestamp = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

export default async function CuttingList(el, ctx) {
  if (auth.user?.permissionType !== "INTERNAL") return ctx.navigate("/403", { replace: true });
  if (ctx.query.has("view")) {
    const filters = new URLSearchParams(ctx.query);
    filters.delete("view");
    return ctx.navigate(filters.size ? `${ctx.path}?${filters}` : ctx.path, { replace: true });
  }
  document.title = "Production List | JOE Green";
  const yards = await api.productionPlannings.yards();
  if (!el.isConnected) return;
  const latest = ctx.query.has("date") ? null : api.productionPlannings.latestProcessedSlot();
  const date = ctx.query.get("date") ?? latest?.date ?? planningToday();
  const shift = (ctx.query.get("shift") ?? latest?.shift) === "NIGHT" ? "NIGHT" : "DAY";
  const yardId = yards.some(yard => yard.id === ctx.query.get("yard")) ? ctx.query.get("yard") : latest?.yardId ?? yards[0]?.id ?? "";
  const q = new URLSearchParams({ date, shift, yard: yardId });
  const reportQuery = new URLSearchParams({ productionDueDate: date, shift, yard: yardId });

  const action = html`<div class="ml-auto grid w-full min-w-0 max-w-[52rem] grid-cols-2 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)_minmax(0,1.3fr)_auto] sm:gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)_minmax(0,1.3fr)_auto_auto] print:hidden [&_input]:w-full [&_select]:w-full">
    <div class="field min-w-0"><label>Production Date</label>${input(q, "date", "Production Date", "date")}</div>
    <div class="field min-w-0"><label>Shift</label>${select(q, "shift", "Shift", [["DAY", "Day"], ["NIGHT", "Night"]])}</div>
    <div class="field min-w-0"><label>Yard</label>${select(q, "yard", "Yard", yards.map(yard => [yard.id, `${yard.code} - ${yard.name}`]))}</div>
    <div class="button-group justify-self-end" role="group" aria-label="Print paper size">
      <button type="button" class="btn" data-variant="outline" data-print="a4">${icon("printer")}Print A4</button>
      <button type="button" class="btn" data-print="a3">Print A3</button>
    </div>
    ${yardId ? html`<a class="btn col-span-2 justify-self-end sm:col-span-4 xl:col-span-1" data-variant="outline"
      data-tour="cutting-plan-report" href="#/inventories/production-plan-report?${reportQuery}">Production Plan Report</a>` : ""}
  </div>`;
  el.innerHTML = html`<div class="print:hidden">${pageTitle({ title: "Production List", action })}</div><section class="cutting-list p-4 lg:px-6 min-w-0" aria-label="Production list">
    <div id="cutting-list">${loading()}</div></section>`;
  const state = controls(el, ctx, { pagination: false });
  const target = el.querySelector("#cutting-list");
  const sheet = el.querySelector(".cutting-list");
  el.querySelectorAll("[data-print]").forEach(button => {
    button.onclick = () => {
      sheet.dataset.printSize = button.dataset.print;
      window.print();
    };
  });
  if (!yardId) { target.innerHTML = html`<p class="text-muted-foreground">No yard configured. Add one in Master Data → Yard Configuration.</p>`; return state.cleanup; }

  const updatePrintTimestamp = () => {
    const timestamp = target.querySelector("[data-cutting-printed-at]");
    if (timestamp) {
      const now = new Date();
      timestamp.dateTime = now.toISOString();
      timestamp.textContent = printTimestamp.format(now);
    }
  };
  try {
    const data = await api.productionPlannings.cuttingList({ date, yardId, shift });
    if (!target.isConnected) return state.cleanup;
    target.innerHTML = renderCuttingSheet(data, { date, shift });
    window.addEventListener("beforeprint", updatePrintTimestamp);
    if (data.rows.length) target.dataset.tour = "cutting-results";
  } catch (error) {
    if (target.isConnected) {
      target.innerHTML = errorBlock(error.message);
      target.querySelector("[data-reset]").onclick = () => ctx.navigate(ctx.path);
    }
  }
  return () => {
    window.removeEventListener("beforeprint", updatePrintTimestamp);
    state.cleanup();
  };
}
