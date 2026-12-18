import { html } from "../../lib/dom.js";
import { formatLaneLabel } from "../../lib/lane-label.js";
import { table } from "./inventory-ui.js";
import { activePackingOptions, defaultPackingOption } from "../../lib/packing-instruction.js";
import { formatPlanningVolume, formatPlanningMeters } from "./planning-shared.js";
import { resolveDisplaySpecification } from "../../lib/product-dimension.js";
export const concreteVolumeCell = row => row.volumeM3 == null
  ? html`<span title="${row.error ?? "Volume cannot be calculated. Check the panel width and dry weight."}" tabindex="0">⚠ Not calculated</span>`
  : html`<span title="${row.error ?? ""}">${formatPlanningVolume(row.volumeM3)}${row.isDensityEstimated ? html`<span class="ml-1 text-chart-3" tabindex="0" title="${row.error}">⚠ Estimated volume</span>` : ""}</span>`;
export function renderAutoBundleResults(bundleResult) {
  if (!bundleResult) return html`<p class="text-muted-foreground py-6 text-center">No bundle results</p>`;
  return html`${table({ rows: bundleResult.groups, columns: [
    { title: "Source / Product", render: r => html`<strong>${r.line.orderCode ?? "Product Without SO"}</strong><p>${r.line.productNameSnapshot ?? r.line.snapProductName}</p><p class="text-xs text-muted-foreground">${r.line.itemCodeSnapshot ?? r.line.itemCode}</p>` },
    { title: "Product Dimension", render: r => resolveDisplaySpecification(r.line) },
    { title: "Length (mm)", className: "text-right", render: r => r.line.lengthMm },
    { title: html`<span title="Number of bundles in this group. Total PCS = Bundles × PCS per Bundle.">Bundles ⓘ</span>`, className: "text-right", render: r => r.bundleCount },
    { title: "PCS / Bundle", className: "text-right", render: r => html`${r.pcsPerBundle}${r.pcsPerBundle < r.line.minPcsPerBundle ? html`<span class="badge ml-1" data-variant="outline" title="Below the target minimum to preserve Qty to Plan.">Remainder</span>` : ""}` },
    { title: "Total PCS", className: "text-right", render: r => r.bundleCount * r.pcsPerBundle },
  ] })}<p class="p-3 border-t text-right font-semibold">Total · ${bundleResult.totalBundles} bundles · ${bundleResult.totalPcs} PCS</p>`;
}
export function renderSelectedSources(volumeSummary) {
  return html`${table({ rows: volumeSummary.rows.map((row, index) => ({ ...row, position: index + 1 })), columns: [
    { title: "Source / Product", render: r => html`<strong>${r.line.orderCode ?? (r.line.sourceType === "EXTRA" ? "Extra" : "Product Without SO")}</strong><p>${r.line.productNameSnapshot}</p><p class="text-xs text-muted-foreground">${r.line.itemCodeSnapshot}</p>` },
    { title: "Product Dimension", render: r => resolveDisplaySpecification(r.line) },
    { title: "Length (mm)", className: "text-right", render: r => r.line.lengthMm },
    { title: "Qty to Plan (PCS)", className: "text-right", render: r => r.line.quantity },
    { title: "Concrete Volume (m³)", className: "text-right", render: concreteVolumeCell },
    { title: "Packing instruction", render: r => {
      const current = r.line.packingInstruction?.trim() || defaultPackingOption(r.line.maxPcsPerBundle);
      // An older free-text note stays selectable so opening a saved plan does not drop it.
      const active = activePackingOptions(), options = current && !active.includes(current) ? [...active, current] : active;
      return html`<select class="select h-9 min-w-44" aria-label="Packing instruction for ${r.line.productNameSnapshot}, ${r.line.lengthMm} mm"
      data-packing-source="${r.line.id}" data-tour="planning-packing-instruction${r.position === 1 ? "" : `-${r.position}`}">
        ${options.map(option => html`<option value="${option}" ${option === current ? "selected" : ""}>${option}</option>`)}
      </select>`; } },
  ] })}<p class="p-3 border-t text-right font-semibold">Total · ${volumeSummary.availableM3 == null ? "Not calculated" : formatPlanningVolume(volumeSummary.availableM3)} m³${volumeSummary.unavailableLines ? " · Partial" : ""}</p>`;
}
export function renderSummaryExtraItems(summary, lanes, yardCode) {
  if (!summary.rows.length) return "";
  return table({ rows: summary.rows, columns: [
    { title: "Lane", render: r => formatLaneLabel(lanes.find(l => l.id === r.line.laneId)?.laneCode ?? r.line.laneCode, yardCode) ?? "-" },
    { title: "Product / Item Code", render: r => html`<strong>${r.line.productNameSnapshot}</strong><p class="text-xs text-muted-foreground">${r.line.itemCodeSnapshot}</p>` },
    { title: "Product Dimension", render: r => resolveDisplaySpecification(r.line) },
    { title: "Length (mm)", className: "text-right", render: r => r.line.lengthMm },
    { title: "Bundles", className: "text-right", render: () => 1 },
    { title: "PCS / Bundle", className: "text-right", render: r => r.line.quantity },
    { title: "Used (m)", className: "text-right", render: r => formatPlanningMeters(r.line.lengthMm * r.line.quantity) },
    { title: "Concrete Volume (m³)", className: "text-right", render: concreteVolumeCell },
  ] });
}
