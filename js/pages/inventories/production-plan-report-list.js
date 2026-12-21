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
import { formatPlanningCount, formatPlanningMeters, planningBadge } from "./planning-shared.js";
import { laneUtilization } from "./production-planning-po-lanes.js";
import { getStockReportPeriodError } from "./stock-logic.js";

const meter = value => value == null ? "N/A" : formatPlanningMeters(value);

// MD-13: a configured lane can have 0 m. Only a lane without a saved capacity shows N/A.
const capacityOf = lane => lane.capacityMm > 0 || lane.status === "CONFIGURED" ? lane.capacityMm : null;

function usageCell(plannedMm, capacityMm) {
  const usage = laneUtilization(plannedMm, capacityMm);
  if (!usage) return "N/A";
  const pct = Math.round(plannedMm / capacityMm * 100);
  return statusBadge(plannedMm === 0 ? "INACTIVE" : usage.tone, {
    label: usage.state === "Over" ? `${pct}% · Over` : `${pct}%`,
  });
}

const laneButton = (lane, yardCode) => {
  const label = formatLaneLabel(lane.laneCode, yardCode);
  return html`<button type="button" class="cursor-pointer text-primary underline underline-offset-4" data-lane-detail="${lane.BcResourceId}" data-tour="plan-report-lane-${lane.laneCode}" aria-haspopup="dialog" aria-label="View ${label} details">${label}</button>`;
};

const laneAvailability = lane => {
  if (lane.ready && lane.plans.some(plan => plan.status === "PROCESSED")) return statusBadge("INACTIVE", { label: "Used this shift" });
  if (lane.ready && lane.plans.some(plan => plan.status === "DRAFT")) return statusBadge("INACTIVE", { label: "Reserved (Draft)" });
  return statusBadge(lane.ready ? "ACTIVE" : "INACTIVE", {
    label: lane.ready ? "Available" : capacityOf(lane) === 0 ? "No capacity" : lane.status === "MISSING_FROM_BC" ? "Missing from BC" : "Unavailable",
  });
};

function stockInHref(path, planId, lane, filters) {
  const query = new URLSearchParams(filters);
  query.set("tab", "stock-in");
  if (lane) query.set("lane", lane.BcResourceId);
  return `#${path}/${planId}?${query}`;
}

function draftLaneHref(plan, lane) {
  return `#/inventories/production-planning/${plan.id}/edit?${new URLSearchParams({ reportLane: lane.BcResourceId })}`;
}

function showLaneDetail(lane, { path, filters, yard, canEditDraft }) {
  return openModal({
    title: `${yard.code} / ${formatLaneLabel(lane.laneCode, yard.code)}`,
    description: `${filters.get("productionDueDate")} · ${filters.get("shift") === "NIGHT" ? "Night" : "Day"} shift`,
    size: "lg",
    onClose: () => emit("plan-report:lane-closed"),
    footer: html`<button type="button" class="btn" data-variant="outline" data-tour="plan-report-lane-close">Close</button>`,
    body: html`<div class="min-w-0">
      <p class="mb-4 text-sm">Processed ${meter(lane.plannedMm)} m · Capacity ${capacityOf(lane) == null ? "N/A" : `${meter(capacityOf(lane))} m`} · ${laneAvailability(lane)}</p>
      ${lane.plans.length ? lane.plans.map(plan => html`<details class="mb-3 rounded-lg border p-3" open>
        <summary class="cursor-pointer font-semibold">${plan.code} · ${meter(plan.plannedMm)} m ${planningBadge(plan.status)}</summary>
        <div class="mt-3">${table({ rows: plan.orders, columns: [
          { title: "SALES ORDER / SOURCE", render: row => row.type === "SO" ? row.code ?? "—" : row.type === "EXTRA" ? "Extra" : "Product Without Sales Order" },
          { title: "CUSTOMER PO", render: row => row.customerPO ?? "—" },
          { title: "CUSTOMER / PROJECT", render: row => [row.customer, row.project].filter(Boolean).join(" / ") || "—" },
          { title: "PRODUCTS", render: row => row.products.join(", ") || "—" },
          { title: "PCS", render: row => row.pieces },
          { title: "BUNDLES", render: row => row.bundles },
          { title: "PLANNED (m)", render: row => meter(row.plannedMm) },
        ] })}</div>
        ${plan.status === "PROCESSED"
          ? html`<a class="mt-3 inline-block text-sm text-primary underline" href="${stockInHref(path, plan.id, lane, filters)}">Stock In &amp; Validation</a>`
          : canEditDraft ? html`<a class="mt-3 inline-block text-sm text-primary underline" href="${draftLaneHref(plan, lane)}">Edit Draft Lane</a>` : ""}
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
  const action = html`<div class="ml-auto grid w-full min-w-0 max-w-lg grid-cols-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)_minmax(0,1.3fr)] items-end gap-2 sm:gap-3 [&_input]:w-full [&_select]:w-full">
    <div class="field min-w-0"><label>Production Due Date</label>${input(q, "productionDueDate", "Production Due Date", "date")}</div>
    <div class="field min-w-0"><label>Shift</label>${select(q, "shift", "Select shift", [["DAY", "Day"], ["NIGHT", "Night"]])}</div>
    <div class="field min-w-0 col-span-2 sm:col-span-1"><label>Yard</label>${select(q, "yard", "Select yard", yards.map(yard => [yard.id, `${yard.code} - ${yard.name}`]))}</div>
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
    const canEditDraft = auth.has("inventory.production_planning.update");
    // Keep legacy conflicts attributable without repeating a single plan in every lane.
    const allocations = rows.flatMap(lane => lane.plans.length
      ? [...lane.plans].sort((a, b) => b.status.localeCompare(a.status) || a.code.localeCompare(b.code))
        .map(plan => ({ lane, plan, plannedMm: plan.plannedMm }))
      : [{ lane, plan: null, plannedMm: 0 }]);
    const plans = new Map();
    for (const { plan } of allocations) if (plan) plans.set(plan.id, plan);
    const single = plans.size === 1 ? plans.values().next().value : null;
    const draftOnly = single?.status === "DRAFT";
    const planIdentity = (plan, lane) => {
      const link = plan.status === "PROCESSED" ? stockInHref(ctx.path, plan.id, lane, q)
        : !canEditDraft ? "" : lane ? draftLaneHref(plan, lane) : `#/inventories/production-planning/${plan.id}/edit`;
      const tour = `plan-report-plan-${plan.id}${lane ? "-" + lane.laneCode : ""}`;
      return html`<span class="inline-flex items-center gap-2 whitespace-nowrap">
        ${link ? html`<a class="text-primary underline underline-offset-4" href="${link}" data-tour="${tour}">${plan.code}</a>` : plan.code}
        ${planningBadge(plan.status)}
      </span>`;
    };
    const used = rows.filter(lane => lane.plannedMm > 0).length;
    const processedMm = rows.reduce((total, lane) => total + lane.plannedMm, 0);
    const drafts = allocations.filter(({ plan }) => plan?.status === "DRAFT");
    const draftMm = drafts.reduce((total, row) => total + row.plannedMm, 0);
    const over = allocations.filter(({ lane, plannedMm }) => capacityOf(lane) != null && plannedMm > lane.capacityMm).length;
    const cuttingHref = `#/plans/cutting-list?${new URLSearchParams({ date: productionDueDate, shift, yard: yardId })}`;
    const summary = html`<div data-report-summary class="mb-3 flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm">
      <strong class="text-base">${yard.code} · ${shift === "NIGHT" ? "Night" : "Day"} shift</strong>
      ${single ? planIdentity(single) : ""}
      <span><strong class="tabular-nums">${draftOnly ? drafts.length : used}</strong> / ${rows.length}
        ${draftOnly ? "lanes reserved" : plans.size > 1 ? "lanes used by Processed plans" : "lanes used"}</span>
      ${draftOnly ? "" : html`<span>${single ? "Length" : "Processed length"} <strong class="tabular-nums">${meter(processedMm)} m</strong></span>`}
      ${drafts.length ? html`<span>Draft length <strong class="tabular-nums">${meter(draftMm)} m</strong></span>` : ""}
      ${draftOnly ? "" : html`<span>${single ? "Concrete" : "Processed concrete"} <strong class="tabular-nums">${cutting.totalM3 == null ? "—" : cutting.totalM3.toFixed(2)} m³</strong></span>`}
      ${over ? html`<span class="badge" data-variant="destructive">${over} allocation${over === 1 ? "" : "s"} over capacity</span>` : ""}
      <a class="text-primary underline underline-offset-4" data-tour="plan-report-cutting-list" href="${cuttingHref}">Open Production List</a>
    </div>`;
    const tableContent = table({
      rows: allocations,
      empty: "No lanes configured for this yard.",
      columns: [
        { title: "LANE", className: "whitespace-nowrap", render: ({ lane, _index }) => {
          const duplicate = allocations[_index - 1]?.lane === lane;
          return html`${duplicate ? formatLaneLabel(lane.laneCode, yard.code) : laneButton(lane, yard.code)}
            <div class="mt-1">${laneAvailability(lane)}</div>`;
        } },
        { title: "SIZE (mm)", className: "whitespace-nowrap tabular-nums", render: ({ plan }) =>
          plan?.thicknessMm != null && plan.diameterMm != null ? `${plan.thicknessMm} × ${plan.diameterMm}` : "—" },
        { title: "ITEM · LENGTH · PCS", render: ({ lane, plan }) => plan?.items.length ? html`<ul class="space-y-0.5 text-xs tabular-nums">
          ${plan.items.map(item => html`<li>
            ${plan.status === "DRAFT" && canEditDraft
              ? html`<a class="text-primary underline" href="${draftLaneHref(plan, lane)}" title="Edit Draft Lane" data-report-draft-item>
                ${item.itemCode ?? item.productName}</a>` : item.itemCode ?? item.productName}
            <span class="whitespace-nowrap">· ${formatPlanningCount(item.lengthMm)} mm × ${formatPlanningCount(item.pcs)} pcs</span>
          </li>`)}
        </ul>` : "—" },
        { title: "USED / CAP (m)", className: "whitespace-nowrap text-right tabular-nums", render: ({ lane, plannedMm }) =>
          `${meter(plannedMm)} / ${meter(capacityOf(lane))}` },
        { title: "REMAINING (m)", className: "whitespace-nowrap text-right tabular-nums", render: ({ lane, plannedMm }) =>
          capacityOf(lane) == null ? "N/A" : meter(Math.max(0, lane.capacityMm - plannedMm)) },
        { title: "USAGE", className: "whitespace-nowrap text-right tabular-nums", render: ({ lane, plannedMm }) => usageCell(plannedMm, lane.capacityMm) },
        { title: "m³", className: "text-right tabular-nums", render: ({ lane, plan }) => plan?.status === "PROCESSED" ? laneM3(lane) : "—" },
        ...(plans.size > 1 ? [{ title: "PLAN / STATUS", render: ({ lane, plan }) =>
          plan ? planIdentity(plan, lane) : "—" }] : []),
      ],
    });
    target.innerHTML = html`${summary}${tableContent}`;
    const byId = new Map(rows.map(lane => [lane.BcResourceId, lane]));
    let modal;
    target.onclick = event => {
      const trigger = event.target.closest("[data-lane-detail]");
      const lane = byId.get(trigger?.dataset.laneDetail);
      if (!lane) return;
      modal = showLaneDetail(lane, { path: ctx.path, filters: q, yard, canEditDraft });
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
