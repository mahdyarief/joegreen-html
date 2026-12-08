import { emit } from "../../tour/events.js";
import { statusBadge } from "../../components/status-badge.js";
import { html } from "../../lib/dom.js";
import { formatLaneLabel } from "../../lib/lane-label.js";
import { api } from "../../api.js";
import { planningToday } from "../../api/production-plannings.js";
import { auth } from "../../auth.js";
import { pageTitle } from "../../components/page-title.js";
import { openModal } from "../../components/modal.js";
import { controls, input, select, table, loading, errorBlock, saveSearch } from "./inventory-ui.js";
import { formatPlanningCount, formatPlanningMeters, sourceColorIndex } from "./planning-shared.js";
import { getStockReportPeriodError } from "./stock-logic.js";

const meter = value => value == null ? "N/A" : formatPlanningMeters(value);
const barWidth = (length, capacity) => Math.min(100, Math.max(0, length / capacity * 100));

const percent = (length, capacity) => capacity > 0 ? Math.round(length / capacity * 100) : null;

function usageCell(lane) {
  const { capacityMm, plannedMm, plans } = lane;
  if (!(capacityMm > 0)) return html`<span class="text-muted-foreground">Capacity not configured</span>`;
  const pct = percent(plannedMm, capacityMm);
  return html`<div class="flex min-w-44 items-center gap-2">
    <div class="flex h-2.5 w-32 shrink-0 overflow-hidden rounded bg-muted" aria-hidden="true">
      ${plans.map(plan => html`<span class="shrink-0" title="${plan.code} · ${meter(plan.plannedMm)} m" style="width:${barWidth(plan.plannedMm, capacityMm)}%;background:var(--chart-${sourceColorIndex(plan.id)})"></span>`)}
    </div>
    <span class="tabular-nums">${pct}%</span>
    ${pct > 100 ? html`<span class="badge" data-variant="destructive">Over</span>` : ""}
  </div>`;
}

const laneButton = (lane, yardCode) => {
  const label = formatLaneLabel(lane.laneCode, yardCode);
  return html`<button type="button" class="cursor-pointer text-primary underline underline-offset-4" data-lane-detail="${lane.BcResourceId}" data-tour="plan-report-lane-${lane.laneCode}" aria-haspopup="dialog" aria-label="View ${label} details">${label}</button>`;
};

const laneAvailability = lane => {
  if (lane.ready && lane.plans.length) return statusBadge("INACTIVE", { label: "Used this shift" });
  return statusBadge(lane.ready ? "ACTIVE" : "INACTIVE", {
    label: lane.ready ? "Available" : lane.status === "MISSING_FROM_BC" ? "Missing from BC" : "Unavailable",
  });
};

function stockInHref(path, planId, lane, filters) {
  const query = new URLSearchParams(filters);
  query.set("tab", "stock-in");
  query.set("lane", lane.BcResourceId);
  return `#${path}/${planId}?${query}`;
}

function showLaneDetail(lane, { path, filters, yard }) {
  return openModal({
    title: `${yard.code} / ${formatLaneLabel(lane.laneCode, yard.code)}`,
    description: `${filters.get("productionDueDate")} · ${filters.get("shift") === "NIGHT" ? "Night" : "Day"} shift`,
    size: "lg",
    onClose: () => emit("plan-report:lane-closed"),
    footer: html`<button type="button" class="btn" data-variant="outline" data-tour="plan-report-lane-close">Close</button>`,
    body: html`<div class="min-w-0">
      <p class="mb-4 text-sm">Used ${meter(lane.plannedMm)} m · Capacity ${lane.capacityMm > 0 ? `${meter(lane.capacityMm)} m` : "N/A"} · ${laneAvailability(lane)}</p>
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
        <a class="mt-3 inline-block text-sm text-primary underline" href="${stockInHref(path, plan.id, lane, filters)}">Stock In &amp; Validation</a>
      </details>`) : html`<p class="text-muted-foreground">No production plans use this lane for the selected date and shift.</p>`}
    </div>`,
  });
}

export default async function PlanReports(el, ctx) {
  if (auth.user?.permissionType !== "INTERNAL") return ctx.navigate("/403", { replace: true });
  document.title = "Production Plan Report | JOE Green";
  saveSearch("report-list-search", ctx.query);

  const latest = ctx.query.has("productionDueDate") ? null : api.productionPlannings.latestProcessedSlot();
  const productionDueDate = ctx.query.get("productionDueDate") ?? latest?.date ?? planningToday();
  const shift = ctx.query.get("shift") ?? latest?.shift ?? "DAY";
  const yards = await api.productionPlannings.yards();
  if (!el.isConnected) return;
  const yardId = yards.some(yard => yard.id === ctx.query.get("yard")) ? ctx.query.get("yard") : latest?.yardId ?? yards[0]?.id ?? "";

  const q = new URLSearchParams({ productionDueDate, shift, yard: yardId });
  const action = html`<div class="ml-auto grid w-full min-w-0 max-w-lg grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)_minmax(0,1.3fr)] items-end gap-2 sm:gap-3 [&_input]:w-full [&_select]:w-full">
    <div class="field min-w-0"><label>Production Due Date</label>${input(q, "productionDueDate", "Production Due Date", "date")}</div>
    <div class="field min-w-0"><label>Shift</label>${select(q, "shift", "Select shift", [["DAY", "Day"], ["NIGHT", "Night"]])}</div>
    <div class="field min-w-0"><label>Yard</label>${select(q, "yard", "Select yard", yards.map(yard => [yard.id, `${yard.code} - ${yard.name}`]))}</div>
  </div>`;
  el.innerHTML = html`${pageTitle({ title: "Production Plan Report", action })}<section class="p-4 lg:px-6 min-w-0" aria-label="Lane usage">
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
    target.innerHTML = html`<p class="text-muted-foreground">No yard configured. Add one in Master Data → Yard Configuration.</p>`;
    return state.cleanup;
  }
  try {
    const [rows, cutting] = await Promise.all([
      api.productionPlanReports.laneUsage({ productionDueDate, shift, yardId }),
      api.productionPlannings.cuttingList({ date: productionDueDate, yardId, shift }),
    ]);
    if (!target.isConnected) return state.cleanup;
    const byLane = new Map();
    for (const row of cutting.rows) byLane.set(row.laneCode, [...(byLane.get(row.laneCode) ?? []), row]);
    const laneM3 = lane => { const items = byLane.get(lane.laneCode) ?? []; return items.length ? items.some(row => row.volumeMissing) ? "—" : items.reduce((sum, row) => sum + row.volumeM3, 0).toFixed(2) : "—"; };
    const view = ctx.query.get("view") === "table" ? "table" : "visualization";
    const used = rows.filter(lane => lane.plannedMm > 0).length, over = rows.filter(lane => percent(lane.plannedMm, lane.capacityMm) > 100).length;
    const totalPlannedMm = rows.reduce((total, lane) => total + lane.plannedMm, 0);
    const cuttingHref = `#/plans/cutting-list?${new URLSearchParams({ date: productionDueDate, shift, yard: yardId })}`;
    const summary = html`<div class="mb-3 flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm">
      <strong class="text-base">${yard.code} · ${shift === "NIGHT" ? "Night" : "Day"} shift</strong>
      <span><strong class="tabular-nums">${used}</strong> / ${rows.length} lanes used</span>
      <span>Total planned length <strong class="tabular-nums">${meter(totalPlannedMm)} m</strong></span>
      <span>Concrete <strong class="tabular-nums">${cutting.totalM3 == null ? "—" : cutting.totalM3.toFixed(2)} m³</strong></span>
      ${over ? html`<span class="badge" data-variant="destructive">${over} lane${over > 1 ? "s" : ""} over capacity</span>` : ""}
      <a class="text-primary underline underline-offset-4" data-tour="plan-report-cutting-list" href="${cuttingHref}">Open cutting list</a>
    </div>`;
    const tabs = html`<div class="mb-4 flex gap-2" role="tablist" aria-label="Lane usage view">
      <button type="button" class="btn" data-variant="${view === "visualization" ? "primary" : "outline"}" data-view="visualization" role="tab" aria-selected="${String(view === "visualization")}">Visualization</button>
      <button type="button" class="btn" data-variant="${view === "table" ? "primary" : "outline"}" data-view="table" role="tab" aria-selected="${String(view === "table")}">Table</button>
    </div>`;
    const visualization = html`<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      ${rows.map(lane => html`<article class="min-w-0 rounded-lg border p-4">
        <div class="mb-2 flex items-center justify-between gap-2">
          <div class="font-semibold">${laneButton(lane, yard.code)}</div>
          ${laneAvailability(lane)}
        </div>
        <p class="mb-3 text-xs text-muted-foreground">${lane.thicknessMm != null && lane.diameterMm != null ? `${lane.thicknessMm} × ${lane.diameterMm} mm` : "—"}</p>
        ${lane.capacityMm > 0 ? html`
          <div class="flex h-2.5 w-full overflow-hidden rounded border border-border bg-muted" role="img" aria-label="${formatLaneLabel(lane.laneCode, yard.code)} usage">
            ${lane.plans.map(plan => html`<span class="shrink-0 border-r border-white/70 last:border-r-0" title="${plan.code} · ${meter(plan.plannedMm)} m" style="width:${barWidth(plan.plannedMm, lane.capacityMm)}%;background:var(--chart-${sourceColorIndex(plan.id)})"></span>`)}
          </div>
          <p class="mt-2 text-xs tabular-nums">${meter(lane.plannedMm)} / ${meter(lane.capacityMm)} m · ${percent(lane.plannedMm, lane.capacityMm)}%</p>
          ${percent(lane.plannedMm, lane.capacityMm) > 100 ? html`<span class="badge" data-variant="destructive">Over</span>` : ""}
          <p class="mt-1 text-xs text-muted-foreground">Balance ${meter(Math.max(0, lane.capacityMm - lane.plannedMm))} m · ${lane.plans.length} plan${lane.plans.length === 1 ? "" : "s"}</p>
          ${lane.plans.length ? html`<div class="mt-2 flex flex-wrap gap-2 text-xs">
            ${lane.plans.map(plan => html`<a class="text-primary underline" href="${stockInHref(ctx.path, plan.id, lane, q)}" data-tour="plan-report-plan-${plan.id}-${lane.laneCode}">${plan.code}</a>`)}
          </div>` : ""}`
        : html`<p class="text-muted-foreground">Capacity not configured</p>`}
      </article>`)}
    </div>`;
    const tableContent = table({
      rows,
      empty: "No lanes configured for this yard.",
      columns: [
        { title: "LANE", className: "whitespace-nowrap", render: lane => laneButton(lane, yard.code) },
        { title: "AVAILABILITY", render: laneAvailability },
        { title: "SIZE (mm)", className: "whitespace-nowrap tabular-nums", render: lane => lane.thicknessMm != null && lane.diameterMm != null ? `${lane.thicknessMm} × ${lane.diameterMm}` : "—" },
        { title: "PRODUCT · LENGTH · PCS", render: lane => {
          const items = byLane.get(lane.laneCode);
          return items?.length ? html`<ul class="list-disc space-y-0.5 pl-4 text-xs tabular-nums">
            ${items.map(row => html`<li>${row.itemCode} · <span class="whitespace-nowrap">(${formatPlanningCount(row.lengthMm)} mm × ${formatPlanningCount(row.pcs)} pcs)</span></li>`)}
          </ul>` : "—";
        } },
        { title: "USED / CAP (m)", className: "whitespace-nowrap text-right tabular-nums", render: lane => `${meter(lane.plannedMm)} / ${meter(lane.capacityMm > 0 ? lane.capacityMm : null)}` },
        { title: "USAGE", render: usageCell },
        { title: "m³", className: "text-right tabular-nums", render: laneM3 },
        { title: "PLANS", render: lane => lane.plans.length ? html`<div class="flex flex-wrap gap-2">
          ${lane.plans.map(plan => html`<a class="text-primary underline" href="${stockInHref(ctx.path, plan.id, lane, q)}"
            data-tour="plan-report-plan-${plan.id}-${lane.laneCode}">${plan.code}</a>`)}
        </div>` : "—" },
      ],
    });
    const details = html`${tabs}${summary}${view === "table" ? tableContent : visualization}`;
    target.innerHTML = details;
    target.querySelectorAll("[data-view]").forEach(button => {
      button.onclick = () => {
        const next = new URLSearchParams(ctx.query);
        if (button.dataset.view === "table") next.set("view", "table"); else next.delete("view");
        ctx.navigate(`${ctx.path}${next.size ? `?${next}` : ""}`);
      };
    });
    const byId = new Map(rows.map(lane => [lane.BcResourceId, lane]));
    let modal;
    target.onclick = event => {
      const trigger = event.target.closest("[data-lane-detail]");
      const lane = byId.get(trigger?.dataset.laneDetail);
      if (!lane) return;
      modal = showLaneDetail(lane, { path: ctx.path, filters: q, yard });
      const current = modal;
      current.footer.querySelector("button").onclick = () => current.close();
      emit("plan-report:lane-opened", { laneCode: lane.laneCode, ready: lane.ready });
    };
    return () => { modal?.close(); state.cleanup(); };
  } catch (error) {
    if (target.isConnected) showError(error.message);
  }
  return state.cleanup;
}
