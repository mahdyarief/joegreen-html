import { html } from "../../lib/dom.js";
import { api } from "../../api.js";
import { planningToday } from "../../api/production-plannings.js";
import { auth } from "../../auth.js";
import { pageTitle } from "../../components/page-title.js";
import { openModal } from "../../components/modal.js";
import { controls, input, select, table, loading, errorBlock, saveSearch } from "./inventory-ui.js";
import { formatPlanningMeters, formatPlanningPercentage, sourceColorIndex } from "./planning-shared.js";
import { getStockReportPeriodError } from "./stock-logic.js";

const meter = value => value == null ? "N/A" : formatPlanningMeters(value);
const usage = (length, capacity) => capacity > 0 ? formatPlanningPercentage(length / capacity * 100) : "N/A";
const barWidth = (length, capacity) => Math.min(100, Math.max(0, length / capacity * 100));

function laneBars(lane) {
  const { capacityMm, plannedMm, plans } = lane;
  return html`<article class="min-w-0 rounded-lg border bg-background p-3">
    <h3 class="flex flex-wrap items-center justify-between gap-2 font-semibold">
      ${laneButton(lane)} <span class="text-sm font-normal text-muted-foreground">${lane.thicknessMm} × ${lane.diameterMm} mm</span>
    </h3>
    ${capacityMm > 0 ? html`
      <div class="mt-3 flex flex-col gap-3 text-sm">
        <div>
          <p class="mb-1">Occupancy · ${meter(plannedMm)} / ${meter(capacityMm)} m (${usage(plannedMm, capacityMm)})</p>
          <div class="flex h-6 w-full overflow-hidden rounded bg-muted" aria-hidden="true">
            ${plans.map(plan => html`<span class="shrink-0" title="${plan.code} · ${meter(plan.plannedMm)} m" style="width:${barWidth(plan.plannedMm, capacityMm)}%;background:var(--chart-${sourceColorIndex(plan.id)})"></span>`)}
          </div>
          ${plans.length ? html`<ul class="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">${plans.map(plan => html`<li class="flex items-center gap-1.5"><span class="size-2 rounded-sm" style="background:var(--chart-${sourceColorIndex(plan.id)})" aria-hidden="true"></span>${plan.code} · ${meter(plan.plannedMm)} m</li>`)}</ul>` : ""}
        </div>
      </div>` : html`<p class="mt-3 text-sm text-muted-foreground">Capacity not configured</p>`}
  </article>`;
}

const laneButton = lane => html`<button type="button" class="cursor-pointer text-primary underline underline-offset-4" data-lane-detail="${lane.BcResourceId}" aria-haspopup="dialog" aria-label="View ${lane.laneCode} details">${lane.laneCode}</button>`;

function showLaneDetail(lane, { path, productionDueDate, shift, yard }) {
  return openModal({
    title: `${yard.code} / ${lane.laneCode}`,
    description: `${productionDueDate} · ${shift === "NIGHT" ? "Night" : "Day"} shift`,
    size: "lg",
    body: html`<div class="max-h-[60dvh] overflow-y-auto pr-2">
      <p class="mb-4 text-sm">Occupancy ${meter(lane.plannedMm)} m · Capacity ${lane.capacityMm > 0 ? `${meter(lane.capacityMm)} m` : "N/A"}</p>
      ${lane.plans.length ? lane.plans.map(plan => html`<details class="mb-3 rounded-lg border p-3" open>
        <summary class="cursor-pointer font-semibold">${plan.code} · ${meter(plan.plannedMm)} m</summary>
        <div class="mt-3">${table({ rows: plan.orders, columns: [
          { title: "SALES ORDER / SOURCE", render: row => row.type === "SO" ? row.code ?? "—" : row.type === "EXTRA" ? "Extra" : "Product Without Sales Order" },
          { title: "CUSTOMER PO", render: row => row.customerPO ?? "—" },
          { title: "CUSTOMER / PROJECT", render: row => [row.customer, row.project].filter(Boolean).join(" / ") || "—" },
          { title: "PRODUCTS", render: row => row.products.join(", ") || "—" },
          { title: "PCS", render: row => row.pieces },
          { title: "BUNDLES", render: row => row.bundles },
          { title: "PLANNED (m)", render: row => meter(row.plannedMm) },
        ] })}</div>
        <a class="mt-3 inline-block text-sm text-primary underline" href="#${path}/${plan.id}">Open ${plan.code} report</a>
      </details>`) : html`<p class="text-muted-foreground">No production plans use this lane for the selected date and shift.</p>`}
    </div>`,
  });
}

export default async function PlanReports(el, ctx) {
  if (auth.user?.permissionType !== "INTERNAL") return ctx.navigate("/403", { replace: true });
  document.title = "Production Plan Report | JOE Green";
  saveSearch("report-list-search", ctx.query);

  const productionDueDate = ctx.query.get("productionDueDate") ?? planningToday();
  const shift = ctx.query.get("shift") ?? "DAY";
  const yardId = ctx.query.get("yard") ?? "";
  const view = ctx.query.get("view") === "table" ? "table" : "visualization";
  const yards = await api.productionPlannings.yards();
  if (!el.isConnected) return;

  const q = new URLSearchParams({ productionDueDate, shift, yard: yardId });
  const action = html`<div class="ml-auto grid w-full min-w-0 max-w-lg grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)_minmax(0,1.3fr)] items-end gap-2 sm:gap-3 [&_input]:w-full [&_select]:w-full">
    <div class="field min-w-0"><label>Production Due Date</label>${input(q, "productionDueDate", "Production Due Date", "date")}</div>
    <div class="field min-w-0"><label>Shift</label>${select(q, "shift", "Select shift", [["DAY", "Day"], ["NIGHT", "Night"]])}</div>
    <div class="field min-w-0"><label>Yard</label>${select(q, "yard", "Select yard", yards.map(yard => [yard.id, `${yard.code} - ${yard.name}`]))}</div>
  </div>`;
  const viewHref = value => {
    const query = new URLSearchParams(q);
    if (value === "table") query.set("view", value);
    return `#${ctx.path}?${query}`;
  };
  el.innerHTML = html`${pageTitle({ title: "Production Plan Report", action })}<section class="p-4 lg:px-12 min-w-0" aria-label="Lane usage">
    <nav class="mb-4 flex gap-2" aria-label="Lane usage views">
      ${[["visualization", "Visualization"], ["table", "Table"]].map(([value, label]) => html`<a href="${viewHref(value)}" class="btn" data-variant="${view === value ? "default" : "outline"}" ${view === value ? html`aria-current="page"` : ""}>${label}</a>`)}
    </nav>
    <div id="lane-usage" aria-live="polite">${loading()}</div>
  </section>`;
  const state = controls(el, ctx, { pagination: false });
  const target = el.querySelector("#lane-usage");
  const showError = message => {
    target.innerHTML = errorBlock(message);
    target.querySelector("[data-reset]").onclick = () => ctx.navigate(ctx.path);
  };
  const date = el.querySelector('input[type="date"]');
  date.min = "1001-01-01";
  date.max = "9998-12-31";

  if (getStockReportPeriodError(productionDueDate, productionDueDate) || !["DAY", "NIGHT"].includes(shift)) {
    showError("Select a valid production date and shift.");
    return state.cleanup;
  }
  const yard = yards.find(yard => yard.id === yardId);
  if (!yard) {
    target.innerHTML = html`<p class="text-muted-foreground">Select a yard to view lane usage.</p>`;
    return state.cleanup;
  }
  try {
    const rows = await api.productionPlanReports.laneUsage({ productionDueDate, shift, yardId });
    if (!target.isConnected) return state.cleanup;
    const details = view === "table" ? table({
      rows,
      empty: "No lanes configured for this yard.",
      columns: [
        { title: "LANE", render: laneButton },
        { title: "CAPACITY (m)", render: lane => meter(lane.capacityMm > 0 ? lane.capacityMm : null) },
        { title: "OCCUPANCY (m)", render: lane => meter(lane.plannedMm) },
        { title: "CAPACITY USAGE", render: lane => usage(lane.plannedMm, lane.capacityMm) },
        { title: "REMAINING (m)", render: lane => meter(lane.capacityMm > 0 ? Math.max(0, lane.capacityMm - lane.plannedMm) : null) },
        { title: "PRODUCTION PLANS", render: lane => lane.plans.length ? html`<div class="flex flex-wrap gap-2">${lane.plans.map(plan => html`<a class="text-primary underline" href="#${ctx.path}/${plan.id}">${plan.code}</a>`)}</div>` : "—" },
      ],
    }) : rows.length ? html`<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">${rows.map(laneBars)}</div>` : html`<p>No lanes configured for this yard.</p>`;
    target.innerHTML = details;
    const byId = new Map(rows.map(lane => [lane.BcResourceId, lane]));
    let modal;
    target.onclick = event => {
      const trigger = event.target.closest("[data-lane-detail]");
      const lane = byId.get(trigger?.dataset.laneDetail);
      if (lane) modal = showLaneDetail(lane, { path: ctx.path, productionDueDate, shift, yard });
    };
    return () => { modal?.close(); state.cleanup(); };
  } catch (error) {
    if (target.isConnected) showError(error.message);
  }
  return state.cleanup;
}
