import { html } from "../../lib/dom.js";
import { formatLaneLabel } from "../../lib/lane-label.js";
import { formatPackingInstruction } from "../../lib/packing-instruction.js";
import { table } from "../inventories/inventory-ui.js";
import { formatPlanningCount as count } from "../inventories/planning-shared.js";

const m3 = value => value == null ? "—" : value.toFixed(2);
const productionDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const writeIn = () => html`<span class="cutting-write-in" aria-hidden="true"></span>`;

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

function productLabel(row) {
  const name = row.productName ?? row.itemCode;
  const label = name.replace(/^JOE Green Wall Panel\s*(?:[-–]\s*)?/i, "") || name;
  return html`<strong class="cutting-full-product">${name}</strong>${label !== name
    ? html`<strong class="cutting-compact-product">${label}</strong>` : ""}`;
}

function cuttingSummary(data, date, shiftLabel) {
  const parsedDate = new Date(date);
  return html`<header class="cutting-header">
    <div class="cutting-masthead">
      <div><img src="assets/logo.png" alt="JOE Green"><h1>Cutting List</h1></div>
      <span>Printed <time data-cutting-printed-at></time></span>
    </div>
    <div class="cutting-summary">
      <div class="cutting-slot">
        <span class="cutting-summary-label">Yard / shift</span>
        <h2>${data.yard.code} · ${shiftLabel} shift</h2>
        <time datetime="${date}">${Number.isNaN(+parsedDate) ? date : productionDate.format(parsedDate)}</time>
      </div>
      <div class="cutting-pcs-summary">
        <span class="cutting-summary-label">Planned cut</span>
        <strong>${count(data.totalPcs)}</strong> <span class="cutting-unit">pcs</span>
      </div>
      <div class="cutting-capacity" data-over="${data.overShiftVolumeLimit}">
        <span class="cutting-summary-label">Concrete volume</span>
        <strong>${m3(data.totalM3)}</strong> <span class="cutting-unit">/ ${count(data.shiftVolumeLimitM3)} m³</span>
        ${data.totalM3 != null && data.shiftVolumeLimitM3 > 0 ? html`
          <meter aria-label="Concrete volume against shift limit" min="0" max="${data.shiftVolumeLimitM3}" value="${Math.min(data.totalM3, data.shiftVolumeLimitM3)}"></meter>` : ""}
        ${data.overShiftVolumeLimit ? html`<span class="cutting-overtime">Over shift limit · Overtime</span>` : ""}
      </div>
      ${data.volumeByPanelType.length ? html`<div class="cutting-types">
        <span class="cutting-summary-label">Concrete by panel type</span>
        <dl>${data.volumeByPanelType.map(({ label, volumeM3, volumeMissing }) => html`
          <div><dt>${label ?? "Unclassified"}</dt><dd>${volumeMissing ? "—" : html`${m3(volumeM3)} <span class="cutting-unit">m³</span>`}</dd></div>`)}</dl>
      </div>` : ""}
    </div>
  </header>`;
}

export function renderCuttingSheet(data, { date, shift }) {
  const shiftLabel = shift === "NIGHT" ? "Night" : "Day";
  return html`<div class="cutting-sheet" data-dense-print="${data.rows.length > 10}">
    ${cuttingSummary(data, date, shiftLabel)}
    ${data.rows.length ? html`${table({ rows: data.rows, columns: [
      { title: "LANE", className: "cutting-lane font-bold whitespace-nowrap", render: row => formatLaneLabel(row.laneCode, data.yard.code) },
      { title: "MACHINE NO.", className: "cutting-machine whitespace-nowrap", render: () => html`
        <span class="cutting-on-screen text-muted-foreground" aria-label="Recorded on printout">—</span>${writeIn()}` },
      { title: "PRODUCT", className: "cutting-product whitespace-normal! wrap-anywhere", render: row => html`${productLabel(row)}
        <p class="cutting-item-code text-xs text-muted-foreground">Item<span class="print:hidden"> code</span> ${row.itemCode}</p>
        ${row.productCode ? html`<p class="text-xs text-muted-foreground print:hidden">Product ID ${row.productCode}</p>` : ""}` },
      { title: "LENGTH (mm)", className: "cutting-length text-right tabular-nums", render: row => count(row.lengthMm) },
      { title: "PCS", className: "cutting-pieces text-right font-bold tabular-nums", render: row => count(row.pcs) },
      { title: "m³", className: "cutting-volume text-right tabular-nums", render: row => row.volumeMissing ? "—" : m3(row.volumeM3) },
      { title: "CUSTOMER", className: "cutting-customer whitespace-normal! wrap-anywhere", render: row => row.customers.length > 1
        ? html`<ul class="list-disc space-y-0.5 pl-4">${row.customers.map(customer => html`<li>${customer}</li>`)}</ul>` : row.customers[0] ?? "Stock" },
      { title: "PACKING", className: "cutting-packing min-w-24 whitespace-normal! wrap-anywhere print:min-w-0", render: packing },
      { title: "ACTUAL CUT", className: "cutting-actual cutting-print-cell", render: writeIn },
      { title: html`SHORT <span class="cutting-column-unit">Uncut pcs</span>`, className: "cutting-short cutting-print-cell", render: writeIn },
    ] })}`
      : html`<p class="text-muted-foreground">No processed production plan for ${data.yard.code}, ${shiftLabel.toLowerCase()} shift on ${date}. Pick another date, shift or yard.</p>`}
  </div>`;
}
