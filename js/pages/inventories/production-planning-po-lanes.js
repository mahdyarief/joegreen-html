import { html } from "../../lib/dom.js";
import { table } from "./inventory-ui.js";
import { headerHint, planningBadge, formatPlanningMeters } from "./planning-shared.js";
export function planningPoRows(detail) {
  const sources = new Map(detail.sources.map(s => [s.id, s])), lanes = new Map(detail.lanes.map(l => [l.id, l]));
  return detail.pos.map(po => {
    const items = new Map(), usedLanes = new Set(), groups = new Set(); let usage = 0;
    for (const line of detail.poLines.filter(l => l.ProductionPlanningPoId === po.id)) {
      const source = sources.get(line.ProductionPlanningSourceId); if (!source) continue;
      usedLanes.add(line.ProductionPlanningLaneId); groups.add(`${source.thicknessMm} x ${source.diameterMm} mm`);
      usage += source.lengthMm * line.allocatedQty;
      const key = JSON.stringify([source.itemCodeSnapshot, source.lengthMm]);
      if (!items.has(key)) items.set(key, { id: key, code: source.itemCodeSnapshot, length: source.lengthMm, pcs: 0, bundles: 0 });
      const item = items.get(key); item.pcs += line.allocatedQty; item.bundles += line.bundleCount;
    }
    const refs = [...usedLanes].map(id => lanes.get(id)).filter(Boolean);
    return { ...po, items: [...items.values()], codes: refs.map(l => l.laneCode).sort(), group: [...groups].join(", "), usage, capacity: refs.reduce((n, l) => n + l.capacityMm, 0) };
  });
}
export function renderPlanningPoItems(row) {
  return table({ rows: row.items, columns: [
    { title: "ITEM CODE", render: i => i.code }, { title: "LENGTH (mm)", className: "text-right", render: i => i.length },
    { title: "PCS", className: "text-right", render: i => i.pcs }, { title: "BUNDLES", className: "text-right", render: i => i.bundles },
  ] });
}
export function renderPlanningPoLanes(detail) {
  const rows = planningPoRows(detail);
  return html`<div class="flex justify-end mb-3"><button class="btn" id="expand" data-variant="outline" ${rows.some(r => r.items.length) ? "" : "disabled"}>Expand All</button></div>${table({ rows, empty: "No Production Orders.", columns: [
    { title: html`<span class="sr-only">Expand PO items</span>`, render: row => row.items.length ? html`<button class="btn" data-variant="outline" data-expand="${row.id}" aria-expanded="false" aria-label="Expand ${row.bcProdOrderNo ?? "Production Order"}">⌄</button>` : "" },
    { title: headerHint("PO NUMBER (BC)", "Production Order number assigned by Business Central. It is shown when available."), render: r => r.bcProdOrderNo ?? "-" },
    { title: "LANE", render: r => r.poType === "EXTRA" ? planningBadge("EXTRA") : html`<div class="flex flex-wrap gap-1">${r.codes.map(code => html`<span class="badge" data-variant="secondary">${code}</span>`)}</div>` },
    { title: headerHint("PO TYPE", "Regular: One PO per lane for panels from Sales Orders or Without Sales Order. Extra: One PO for all extra panels in the plan, displayed as lane Extra. Panels use remaining capacity in their original lanes."), render: r => html`${planningBadge(r.poType === "EXTRA" ? "EXTRA" : "REGULAR")}<p class="text-xs text-muted-foreground">${r.group}</p>` },
    { title: headerHint("USED / CAPACITY (m)", "Length used by this PO / total capacity of its distinct lanes. Regular and Extra can share the same lane capacity."), className: "text-right", render: r => `${formatPlanningMeters(r.usage)} / ${formatPlanningMeters(r.capacity)}` },
    { title: "PCS / BUNDLES", className: "text-right", render: r => `${r.items.reduce((n, i) => n + i.pcs, 0)} / ${r.items.reduce((n, i) => n + i.bundles, 0)}` },
    { title: headerHint("BC STATUS", "Shows the progress of creating this Production Order in Business Central. A dash means no status is available."), render: r => ({ 1: planningBadge("PENDING"), 2: planningBadge("PROCESSING"), 3: planningBadge("SUCCESS"), 4: planningBadge("FAILED") })[r.bcProductionOrderCreateStatus] ?? "-" },
    { title: "ACTION", render: () => "-" },
  ] })}`;
}
export function mountPlanningPoExpansion(target, detail) {
  const rows = planningPoRows(detail);
  target.querySelectorAll("[data-expand]").forEach(button => {
    const item = rows.find(r => r.id === button.dataset.expand), row = document.createElement("tr");
    row.hidden = true; row.dataset.expansion = item.id; row.innerHTML = html`<td colspan="8" class="p-2">${renderPlanningPoItems(item)}</td>`;
    button.closest("tr").after(row); button.onclick = () => { row.hidden = !row.hidden; button.setAttribute("aria-expanded", String(!row.hidden)); };
  });
}
