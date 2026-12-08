import { html } from "../../lib/dom.js";
import { table } from "./inventory-ui.js";
import { planningBadge, formatPlanningVolume, headerHint } from "./planning-shared.js";
import { concreteVolumeCell } from "./production-planning-summary.js";
import { estimatedDensityMessage } from "./production-planning-volume.js";

// Preserve SO identity while grouping the two non-SO source categories together.
export function groupPlanningSources(detail) {
  const groups = new Map(), laneNames = new Map(detail.lanes.map(l => [l.id, l.laneCode]));
  for (const source of detail.sources) {
    const links = detail.poLines.filter(l => l.ProductionPlanningSourceId === source.id);
    const line = { ...source, bundleCount: links.reduce((n, l) => n + l.bundleCount, 0),
      laneCodes: [...new Set(links.map(l => laneNames.get(l.ProductionPlanningLaneId)).filter(Boolean))].sort(),
      volumeM3: source.concreteVolumeM3 == null ? null : Number(source.concreteVolumeM3),
      isDensityEstimated: source.isDensityEstimated,
      error: source.concreteVolumeM3 == null ? "Volume cannot be calculated. Check the panel width and dry weight."
        : source.isDensityEstimated ? estimatedDensityMessage(Number(source.densityUsedKgPerM3)) : null };
    const id = source.sourceType === "SO" ? `SO:${source.OrderId ?? source.id}` : source.sourceType;
    if (!groups.has(id)) groups.set(id, { id, type: source.sourceType, orderId: source.OrderId, label: source.sourceType === "SO" ? source.orderCode ?? "Order ID unavailable" : source.sourceType === "WITHOUT_SO" ? "Without Sales Order" : "Extra", project: source.sourceType === "SO" ? source.Project?.name : null, customer: source.sourceType === "SO" ? source.Customer?.company : null, customerPoNumber: source.customerPoNumber, lines: [], pcs: 0, bundles: 0, availableVolumeM3: null, volumeState: "AVAILABLE" });
    const group = groups.get(id); group.lines.push(line); group.pcs += source.plannedQty; group.bundles += line.bundleCount;
    if (line.volumeM3 == null || line.isDensityEstimated) group.volumeState = "INCOMPLETE";
    if (line.volumeM3 != null) group.availableVolumeM3 = (group.availableVolumeM3 ?? 0) + line.volumeM3;
  }
  const rank = { SO: 0, WITHOUT_SO: 1, EXTRA: 2 };
  return [...groups.values()].sort((a, b) => rank[a.type] - rank[b.type]);
}
export function renderPlanningSourceLines(group) {
  return table({ rows: group.lines, columns: [
    ...(group.type === "SO" ? [{ title: html`SALES ORDER<br>LINE`, className: "text-right", render: s => s.displayOrder ?? "-" }] : []),
    { title: "PRODUCT / ITEM CODE", render: s => html`<strong>${s.productNameSnapshot}</strong><p class="text-xs text-muted-foreground">${s.itemCodeSnapshot}</p>` },
    { title: "LENGTH (mm)", className: "text-right", render: s => s.lengthMm },
    { title: headerHint("PLANNED QTY (PCS)", "Quantity included in this planning only. Draft does not reserve remaining Sales Order quantity."), className: "text-right", render: s => s.plannedQty },
    { title: "BUNDLES", className: "text-right", render: s => s.bundleCount },
    { title: "LANES", render: s => s.laneCodes.length ? html`<div class="flex flex-wrap gap-1">${s.laneCodes.map(code => html`<span class="badge" data-variant="secondary">${code}</span>`)}</div>` : "-" },
    { title: html`CONCRETE<br>VOLUME (m³)`, className: "text-right", render: concreteVolumeCell },
  ] });
}
export function renderPlanningSources(detail, { canReadOrders = false } = {}) {
  const groups = groupPlanningSources(detail);
  return html`<div class="flex justify-end mb-3"><button class="btn" data-variant="outline" id="expand" ${!groups.length ? "disabled" : ""}>Expand All</button></div>${table({ rows: groups, empty: "No planning sources.", columns: [
    { title: html`<span class="sr-only">Expand source lines</span>`, render: g => html`<button class="btn" data-variant="outline" data-expand="${g.id}" aria-expanded="false" aria-label="Expand ${g.label}">⌄</button>` },
    { title: "TYPE", render: g => planningBadge(g.type) },
    { title: "SOURCE", className: "w-64 min-w-56 whitespace-normal [overflow-wrap:anywhere]", render: g => html`${canReadOrders && g.type === "SO" && g.orderId ? html`<a class="text-primary underline font-semibold" href="#/orders/order-list-and-tracking/${g.orderId}">${g.label}</a>` : html`<strong>${g.label}</strong>`}${g.type === "SO" ? html`<p class="text-xs text-muted-foreground">Customer PO: ${g.customerPoNumber?.trim() || "-"}</p>` : ""}` },
    { title: "PROJECT", className: "whitespace-normal", render: g => g.project ?? "-" },
    { title: "COMPANY NAME", className: "whitespace-normal", render: g => g.customer ?? "-" },
    { title: "LINES", className: "text-right", render: g => g.lines.length },
    { title: "PCS / BUNDLES", className: "text-right", render: g => `${g.pcs} / ${g.bundles}` },
    { title: html`CONCRETE<br>VOLUME`, render: g => html`${g.availableVolumeM3 == null ? "Not calculated" : html`${formatPlanningVolume(g.availableVolumeM3)} m³`}${g.volumeState === "INCOMPLETE" ? html`<p><span class="badge" data-variant="outline" tabindex="0" title="Some source volumes are estimated or cannot yet be calculated. Expand this source to review the details.">Partial</span></p>` : ""}` },
  ] })}`;
}
export function mountPlanningSourceExpansion(target, detail) {
  const groups = groupPlanningSources(detail);
  target.querySelectorAll("[data-expand]").forEach(button => {
    const group = groups.find(g => g.id === button.dataset.expand), row = document.createElement("tr");
    row.hidden = true; row.dataset.expansion = group.id;
    row.innerHTML = html`<td colspan="8" class="p-2">${renderPlanningSourceLines(group)}</td>`;
    button.closest("tr").after(row);
    button.onclick = () => { row.hidden = !row.hidden; button.setAttribute("aria-expanded", String(!row.hidden)); };
  });
}
