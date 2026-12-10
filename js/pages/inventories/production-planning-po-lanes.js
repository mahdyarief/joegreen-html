import { html } from "../../lib/dom.js";
import { formatLaneLabel } from "../../lib/lane-label.js";
import { statusBadge } from "../../components/status-badge.js";
import { table } from "./inventory-ui.js";
import { formatPlanningCount, formatPlanningMeters } from "./planning-shared.js";

const creationStatus = {
  1: { tone: "PENDING", label: "Waiting to create in Business Central" },
  2: { tone: "PROCESSING", label: "Creating in Business Central" },
  3: { tone: "SUCCESS", label: "Created in Business Central" },
  4: { tone: "FAILED", label: "Business Central creation failed" },
};

// PRD-11.1 (Q9 decided 2026-12-06): Under < 95%, Optimal 95–100%, Over > 100%.
export function laneUtilization(usedMm, capacityMm) {
  if (!(capacityMm > 0)) return null;
  const ratio = usedMm / capacityMm;
  const pct = Math.round(ratio * 1000) / 10;
  if (usedMm > capacityMm) return { pct, state: "Over", tone: "FAILED", bar: "bg-destructive" };
  if (ratio >= 0.95) return { pct, state: "Optimal", tone: "ACTIVE", bar: "bg-primary" };
  return { pct, state: "Under", tone: "WARNING", bar: "bg-amber-500" };
}

export function planningLaneRows(detail) {
  const sources = new Map(detail.sources.map(source => [source.id, source]));
  const orders = new Map(detail.pos.map(order => [order.id, order]));
  const lanes = new Map(detail.lanes.map(lane => [lane.id, {
    ...lane, orders: new Map(), products: new Map(), usedMm: 0, pcs: 0, bundles: 0,
  }]));
  for (const line of detail.poLines) {
    const order = orders.get(line.ProductionPlanningPoId);
    const lane = lanes.get(line.ProductionPlanningLaneId ?? order?.ProductionPlanningLaneId);
    const source = sources.get(line.ProductionPlanningSourceId);
    if (!lane || !source) continue;

    if (order && !lane.orders.has(order.id)) lane.orders.set(order.id, order);
    const productId = source.ProductMasterId ?? source.productCodeSnapshot ?? source.itemCodeSnapshot;
    if (!lane.products.has(productId)) {
      lane.products.set(productId, { code: source.productCodeSnapshot ?? source.ProductMasterId, name: source.productNameSnapshot, items: new Map() });
    }
    const product = lane.products.get(productId);
    const itemKey = JSON.stringify([source.itemCodeSnapshot, source.lengthMm]);
    if (!product.items.has(itemKey)) {
      product.items.set(itemKey, { code: source.itemCodeSnapshot, lengthMm: source.lengthMm, pcs: 0, bundles: 0 });
    }
    const item = product.items.get(itemKey);
    item.pcs += line.allocatedQty;
    item.bundles += line.bundleCount;
    lane.pcs += line.allocatedQty;
    lane.bundles += line.bundleCount;
    lane.usedMm += source.lengthMm * line.allocatedQty;
  }

  return [...lanes.values()].sort((a, b) => a.laneCode.localeCompare(b.laneCode, "en", { numeric: true }));
}

function renderOrders(orders) {
  if (!orders.size) return "—";
  return html`<ul class="space-y-2">${[...orders.values()].map(order => {
    const status = creationStatus[order.bcProductionOrderCreateStatus];
    return html`<li>
      <strong class="break-words">${order.bcProdOrderNo ?? "—"}</strong>
      <div class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
        <span class="text-xs text-muted-foreground">${order.poType === "EXTRA" ? "Extra for stock" : "From plan sources"}</span>
        ${status ? statusBadge(status.tone, { label: status.label }) : ""}
      </div>
    </li>`;
  })}</ul>`;
}

function renderProducts(products) {
  if (!products.size) return "—";
  return html`<ul class="space-y-3">${[...products.values()].map(product => html`<li>
    <strong>${product.name ?? product.code}</strong>
    ${product.code ? html`<p class="text-xs text-muted-foreground">Product ID ${product.code}</p>` : ""}
    <ul class="mt-1 space-y-1">${[...product.items.values()].sort((a, b) => b.lengthMm - a.lengthMm).map(item => html`<li class="flex flex-wrap items-baseline gap-x-3 text-xs">
      <span class="font-medium">${item.code}</span>
      <span class="text-muted-foreground">${formatPlanningCount(item.lengthMm)} mm · ${formatPlanningCount(item.pcs)} pcs · ${formatPlanningCount(item.bundles)} ${item.bundles === 1 ? "bundle" : "bundles"}</span>
    </li>`)}</ul>
  </li>`)}</ul>`;
}

export function renderPlanningPoLanes(detail) {
  return table({ rows: planningLaneRows(detail), empty: "No lanes assigned.", columns: [
    { title: "LANE", className: "whitespace-nowrap font-bold", render: lane => formatLaneLabel(lane.laneCode, detail.yardCode) },
    { title: "PRODUCTION ORDER", render: lane => renderOrders(lane.orders) },
    { title: "PRODUCTS", render: lane => renderProducts(lane.products) },
    { title: "TOTAL PCS / BUNDLES", className: "text-right whitespace-nowrap", render: lane => html`<strong>${formatPlanningCount(lane.pcs)} / ${formatPlanningCount(lane.bundles)}</strong>` },
    { title: "USED / CAPACITY (m)", className: "text-right whitespace-nowrap", render: lane => {
      const remaining = lane.capacityMm - lane.usedMm;
      const util = laneUtilization(lane.usedMm, lane.capacityMm);
      const fill = util ? Math.min(100, Math.max(0, util.pct)) : 0;
      return html`<div>${formatPlanningMeters(lane.usedMm)} / ${formatPlanningMeters(lane.capacityMm)}</div>
        ${util ? html`<div class="mt-1 flex items-center justify-end gap-2">
          <div class="h-1.5 w-24 overflow-hidden rounded-full bg-muted" aria-hidden="true"><div class="h-full ${util.bar}" style="width:${fill}%"></div></div>
          ${statusBadge(util.tone, { label: `${util.state} (${util.pct}%)` })}
        </div>` : ""}
        ${lane.capacityMm == null ? "" : html`<p class="mt-0.5 text-xs ${remaining < 0 ? "text-destructive" : "text-muted-foreground"}">
          ${remaining < 0 ? "Over by" : "Remaining"} ${formatPlanningMeters(Math.abs(remaining))} m
        </p>`}`;
    } },
  ] });
}
