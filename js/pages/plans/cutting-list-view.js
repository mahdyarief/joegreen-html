import { html } from "../../lib/dom.js";
import { formatLaneLabel } from "../../lib/lane-label.js";
import { formatPackingInstruction } from "../../lib/packing-instruction.js";
import { table } from "../inventories/inventory-ui.js";
import { formatPlanningCount as count } from "../inventories/planning-shared.js";

const m3 = value => value == null ? "—" : value.toFixed(2);

function packing(row) {
  if (!row.packingNotes.length) return formatPackingInstruction();
  return html`<ul class="space-y-1.5 print:space-y-1">
    ${row.packingNotes.map(note => html`<li>
      <span class="whitespace-pre-line">${note.instruction}</span>
      ${note.pcs < row.pcs ? html`<p class="text-xs text-muted-foreground">${count(note.pcs)} pcs${note.customer ? ` · ${note.customer}` : ""}</p>` : ""}
    </li>`)}
    ${row.standardPackingPcs ? html`<li class="text-xs text-muted-foreground">${count(row.standardPackingPcs)} pcs · ${formatPackingInstruction()}</li>` : ""}
  </ul>`;
}

export function renderCuttingSheet(data, { date, shift, printed, blank }) {
  const shiftLabel = shift === "NIGHT" ? "Night" : "Day";
  return html`<div class="cutting-sheet">
    <header class="mb-3 space-y-1 text-sm">
      <div class="flex flex-wrap items-baseline gap-x-6 gap-y-1 print:gap-x-3">
        <h2 class="text-base font-bold print:text-sm"><span class="hidden print:inline">Cutting List · </span>${data.yard.code} · ${shiftLabel} shift · ${date}</h2>
        <span>Concrete <strong class="tabular-nums">${m3(data.totalM3)} m³</strong> / ${data.shiftVolumeLimitM3} m³</span>
        ${data.overShiftVolumeLimit ? html`<span class="badge" data-variant="destructive">Over ${data.shiftVolumeLimitM3} m³: overtime</span>` : ""}
        <span><strong class="tabular-nums">${count(data.totalPcs)}</strong> pcs</span>
        <span class="hidden text-muted-foreground print:inline">Printed ${printed}</span>
      </div>
      ${data.volumeByPanelType.length ? html`
        <dl class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <dt class="text-muted-foreground">Concrete by panel type</dt>
          ${data.volumeByPanelType.map(({ label, volumeM3, volumeMissing }) => html`<dd>${label ?? "Unclassified"} <strong>${volumeMissing ? "—" : `${m3(volumeM3)} m³`}</strong></dd>`)}
        </dl>` : ""}
    </header>
    ${data.rows.length ? html`${table({ rows: data.rows, columns: [
      { title: "LANE", className: "cutting-lane font-bold whitespace-nowrap", render: row => formatLaneLabel(row.laneCode, data.yard.code) },
      { title: "MACHINE NO.", className: "cutting-machine hidden print:table-cell", render: blank },
      { title: "PRODUCT", className: "cutting-product", render: row => html`<strong>${row.productName ?? row.itemCode}</strong>
        <p class="text-xs text-muted-foreground">Item<span class="print:hidden"> code</span> ${row.itemCode}</p>
        ${row.productCode ? html`<p class="text-xs text-muted-foreground print:hidden">Product ID ${row.productCode}</p>` : ""}` },
      { title: "LENGTH (mm)", className: "cutting-length text-right tabular-nums", render: row => count(row.lengthMm) },
      { title: "PCS", className: "cutting-pieces text-right font-bold tabular-nums", render: row => count(row.pcs) },
      { title: "m³", className: "cutting-volume text-right tabular-nums", render: row => row.volumeMissing ? "—" : m3(row.volumeM3) },
      { title: "CUSTOMER", className: "cutting-customer", render: row => row.customers.length > 1
        ? html`<ul class="list-disc space-y-0.5 pl-4">${row.customers.map(customer => html`<li>${customer}</li>`)}</ul>` : row.customers[0] ?? "Stock" },
      { title: "PACKING", className: "cutting-packing wrap-anywhere", render: packing },
      { title: "ACTUAL CUT", className: "cutting-actual", render: blank },
      { title: "SHORT", className: "cutting-short", render: blank },
    ] })}<p class="mt-3 text-xs text-muted-foreground"><strong>SHORT</strong> is the number of planned pieces still uncut. If you planned 24 pcs and cut 22, enter 2.</p>`
      : html`<p class="text-muted-foreground">No processed production plan for ${data.yard.code}, ${shiftLabel.toLowerCase()} shift on ${date}. Pick another date, shift or yard.</p>`}
  </div>`;
}
