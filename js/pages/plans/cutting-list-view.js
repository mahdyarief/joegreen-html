import { html } from "../../lib/dom.js";
import { formatLaneLabel } from "../../lib/lane-label.js";
import { formatPackingInstruction } from "../../lib/packing-instruction.js";
import { formatPlanningCount as count } from "../inventories/planning-shared.js";
// Company and project: first 4 words, no project code (user, 2026-12-10), e.g. "SINGTEL DATA CENTER TUAS".
const fourWords = name => name?.split(/\s+/).slice(0, 4).join(" ");

const m3 = value => value == null ? "—" : value.toFixed(2);
const productionDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const writeIn = () => html`<span class="cutting-write-in" aria-hidden="true"></span>`;
// Hand-written fields show a blank line on screen, so "—" only ever means "no value" (user, 2026-12-10).
const handCell = () => html`<span class="cutting-on-screen cutting-blank cutting-hand-line" role="img" aria-label="Written on printout"></span>${writeIn()}`;

function packing(row) {
  if (!row.packingNotes.length) return formatPackingInstruction();
  // Lines saved without an option (legacy) show their pieces with a dash.
  return html`<ul class="space-y-1.5 print:space-y-1">
    ${row.packingNotes.map(note => html`<li>
      <span class="whitespace-pre-line">${note.instruction}</span>
      ${note.pcs < row.pcs ? html`<p class="text-xs text-muted-foreground">${count(note.pcs)} pcs${note.customer ? ` · ${fourWords(note.customer)}` : ""}</p>` : ""}
    </li>`)}
    ${row.standardPackingPcs ? html`<li class="text-xs text-muted-foreground">${count(row.standardPackingPcs)} pcs · —</li>` : ""}
  </ul>`;
}

const blankLine = () => html`<span class="cutting-blank" role="img" aria-label="Written on printout"></span>`;
// UL always shows (user decision 2026-12-10); blank line when the shift has no UL panel.
const panelTypeVolumes = volumes => volumes.some(row => row.label?.startsWith("UL")) ? volumes : [...volumes, { label: "UL", volumeM3: null }];

// Header flags (user, 2026-12-10): X2 when the shift runs X series panels (X1 / X2 / X3, items XC / YC / ZC), G40 when
// it runs any other panel type.
const isXSeries = row => /^X[123]/.test(row.panelType ?? "");
const slotFlags = rows => [rows.some(isXSeries) && "X2", rows.some(row => !isXSeries(row)) && "G40"].filter(Boolean);

function cuttingSummary(data, date, shiftLabel) {
  const parsedDate = new Date(date);
  return html`<header class="cutting-header">
    <div class="cutting-masthead">
      <div><img src="assets/logo.png" alt="JOE Green"><h1>Production List</h1></div>
      <span>Printed <time data-cutting-printed-at></time></span>
    </div>
    <div class="cutting-summary">
      <div class="cutting-slot">
        <span class="cutting-summary-label">Yard / shift</span>
        <h2>${data.yard.code} · ${data.yard.name}</h2>
        <span class="cutting-shift tag-${shiftLabel.toLowerCase()}">${shiftLabel.toUpperCase()}</span>${slotFlags(data.rows).map(flag => html`<span class="cutting-shift tag-${flag.toLowerCase()}">${flag}</span>`)}
        <time datetime="${date}">${Number.isNaN(+parsedDate) ? date : productionDate.format(parsedDate)}</time>
      </div>
      <div class="cutting-pcs-summary cutting-times">
        <span class="cutting-summary-label">Start / End</span>
        <div class="cutting-time-fields">
          <span>Start:</span>${blankLine()}
          <span>End:</span>${blankLine()}
        </div>
      </div>
      <div class="cutting-capacity" data-over="${data.overShiftVolumeLimit}">
        <span class="cutting-summary-label">Concrete volume</span>
        <strong>${m3(data.totalM3)}</strong> <span class="cutting-unit">/ ${count(data.shiftVolumeLimitM3)} m³</span>
        ${data.totalM3 != null && data.shiftVolumeLimitM3 > 0 ? html`
          <meter aria-label="Concrete volume against shift limit" min="0" max="${data.shiftVolumeLimitM3}" value="${Math.min(data.totalM3, data.shiftVolumeLimitM3)}"></meter>` : ""}
        ${data.overShiftVolumeLimit ? html`<span class="cutting-overtime">Over shift limit · Overtime</span>` : ""}
      </div>
      <div class="cutting-batch">
        <span class="cutting-summary-label">Actual batch</span>
        <div class="cutting-batch-field">${blankLine()}<span class="cutting-unit">m³</span></div>
      </div>
      <div class="cutting-types">
        <span class="cutting-summary-label">Concrete by panel type</span>
        <dl>${panelTypeVolumes(data.volumeByPanelType).map(({ label, volumeM3, volumeMissing }) => html`
          <div><dt>${label ?? "Unclassified"}</dt><dd>${volumeM3 == null && !volumeMissing ? blankLine() : volumeMissing ? "—" : m3(volumeM3)} <span class="cutting-unit">m³</span></dd></div>`)}</dl>
      </div>
    </div>
  </header>`;
}

const uniq = values => [...new Set(values.filter(value => value != null))];
const th = (title, className = "") => html`<th class="px-3 py-2 bg-table-header text-table-header-foreground border-b text-xs font-semibold tracking-wide ${className}">${title}</th>`;

// One block per lane (Akhma Farzana, 2026-12-10: up to 10 items per lane confuse the floor). A lane runs one product,
// WIRE / NON names only wired panels; N00 (non-wire) prints a dash. Floor names for W30 / W45 / W60: user decision 2026-12-10.
const wireNames = { W30: "wire kecil", W45: "WIRE BESAR", W60: "WIRE BESAR" };
const wireCell = items => {
  const codes = uniq(items.map(item => item.wireCode)).filter(code => code && code !== "N00");
  // A lane cutting any length of 500 mm or less is flagged BLOCK (user, 2026-12-10).
  const block = items.some(item => item.lengthMm <= 500) ? html`<div><span class="cutting-block">BLOCK</span></div>` : "";
  return html`${codes.length ? codes.map(code => html`<div class="font-bold">${code}</div>${wireNames[code] ? html`<div class="text-[10px] text-muted-foreground print:text-[6pt]">${wireNames[code]}</div>` : ""}`) : block ? "" : "—"}${block}`;
};
// Lane specifications and the machine field are merged down each lane. Each item row
// records a length and customer, followed by a lane total. No product name or item code (user, 2026-12-10).
const customerEntry = ({ customer, project }) => html`${fourWords(customer)}${project ? html`<p class="cutting-project text-xs text-muted-foreground">${fourWords(project)}</p>` : ""}`;
const customerCell = row => !row.projects.length ? "Stock" : row.projects.length === 1 ? customerEntry(row.projects[0])
  : html`<ul class="list-disc space-y-0.5 pl-4">${row.projects.map(entry => html`<li>${customerEntry(entry)}</li>`)}</ul>`;
// Diameter 0 = solid lane. X series (X1 / X2 / X3, items XC / YC / ZC) is "X2 SOLID", other types "SOLID" (user, 2026-12-10).
const solidFlag = items => {
  const solid = items.filter(item => item.diameterMm === 0);
  if (!solid.length) return "";
  const x2 = solid.some(isXSeries);
  return html`<div><span class="cutting-block ${x2 ? "tag-x2" : "tag-solid"}">${x2 ? "X2 SOLID" : "SOLID"}</span></div>`;
};
const merged = (items, key) => uniq(items.map(item => item[key])).join(" / ") || "—";
const handFields = (columns, padding = "py-2") => columns.map(column => html`<td class="px-3 ${padding} ${column} cutting-hand">${handCell()}</td>`);
const cutResultFields = ["cutting-actual", "cutting-short"];
const markingColumns = ["lane", "panel", "dia", "wire", "machine", "length", "pieces", "actual", "short"];
const packingColumns = ["customer", "packing", "location", "packed", "remark"];
const columnGroup = names => html`<colgroup>${names.map(name => html`<col class="cutting-${name}">`)}</colgroup>`;

function laneTable(rows, yardCode) {
  const lanes = [...Map.groupBy(rows, row => row.laneCode)];
  return html`<div class="card p-0"><div class="table-container scrollbar scrollbar-thin overflow-x-auto">
    <table class="table text-sm leading-5 cutting-table">
      ${columnGroup(markingColumns)}${columnGroup(packingColumns)}
      <thead>
        <tr class="cutting-team-groups">
          <th scope="colgroup" colspan="${markingColumns.length}">Marking &amp; Cutting</th>
          <th scope="colgroup" colspan="${packingColumns.length}" class="cutting-packing-start">Packing &amp; QR Labelling</th>
        </tr>
        <tr>
          ${th("LANE", "cutting-lane")}${th("PANEL TYPE", "cutting-panel")}${th("DIA (mm)", "cutting-dia text-right")}${th("WIRE / NON", "cutting-wire")}
          ${th("MACHINE NO. / OPERATOR", "cutting-machine")}${th("LENGTH (mm)", "cutting-length text-right")}${th("PCS", "cutting-pieces text-right")}
          ${th("ACTUAL CUT", "cutting-actual")}${th(html`SHORT <span class="cutting-column-unit">Uncut pcs</span>`, "cutting-short")}
          ${th("CUSTOMER", "cutting-customer cutting-packing-start")}${th("PACKING", "cutting-packing")}${th("LOCATION", "cutting-location")}
          ${th("FINAL PCS PACKED", "cutting-packed")}${th("REMARK", "cutting-remark")}
      </tr></thead>
      ${lanes.map(([laneCode, items]) => {
        const span = items.length + 1;
        const total = items.reduce((sum, row) => sum + row.pcs, 0);
        return html`<tbody class="cutting-lane-block">${items.map((row, index) => html`<tr>
          ${index ? "" : html`
            <td rowspan="${span}" class="px-3 py-2 cutting-lane font-bold whitespace-nowrap">${formatLaneLabel(laneCode, yardCode)}${solidFlag(items)}</td>
            <td rowspan="${span}" class="px-3 py-2 cutting-panel font-bold whitespace-nowrap print:whitespace-normal">${uniq(items.map(item => item.thicknessMm == null ? item.panelTypeLabel : `${item.panelTypeLabel} (${item.thicknessMm})`)).join(" / ") || "—"}</td>
            <td rowspan="${span}" class="px-3 py-2 cutting-dia text-right tabular-nums">${merged(items, "diameterMm")}</td>
            <td rowspan="${span}" class="px-3 py-2 cutting-wire whitespace-nowrap">${wireCell(items)}</td>
            <td rowspan="${span}" class="px-3 py-2 cutting-machine cutting-hand">${handCell()}</td>`}
          <td class="px-3 py-2 cutting-length text-right tabular-nums">${count(row.lengthMm)}</td>
          <td class="px-3 py-2 cutting-pieces text-right font-bold tabular-nums">${count(row.pcs)}</td>
          ${handFields(cutResultFields)}
          <td class="px-3 py-2 cutting-customer cutting-packing-start min-w-44 print:min-w-0">${customerCell(row)}</td>
          <td class="px-3 py-2 cutting-packing min-w-24 wrap-anywhere print:min-w-0">${packing(row)}</td>
          ${handFields(["cutting-location", "cutting-packed", "cutting-remark"])}
        </tr>`)}
        <tr class="cutting-lane-total">
          <td class="px-3 py-1.5 text-right text-xs font-semibold tabular-nums">${count(items.reduce((sum, row) => sum + row.lengthMm * row.pcs, 0))}</td>
          <td class="px-3 py-1.5 text-right font-bold tabular-nums">${count(total)}</td>
          ${handFields(cutResultFields, "py-1.5")}
          <td colspan="3" class="cutting-packing-start"></td>
          ${handFields(["cutting-packed", "cutting-remark"], "py-1.5")}
        </tr></tbody>`;
      })}
    </table></div></div>`;
}

function laneStrip(lanes, yardCode, { fullYard = false } = {}) {
  const titleId = fullYard ? "cutting-supervisor-full" : "cutting-supervisor";
  const line = (title, cell, rowClass = "") => html`<tr class="${rowClass}">
    ${th(title, "cutting-strip-head whitespace-nowrap")}
    ${lanes.map(([laneCode, items]) => html`<td class="px-2 py-1.5 text-center">${cell(laneCode, items)}</td>`)}
  </tr>`;
  return html`<section class="cutting-strip ${fullYard ? "cutting-strip-full" : "cutting-strip-planned"}"
    aria-labelledby="${titleId}" style="--cutting-lane-count: ${lanes.length}">
    <h2 id="${titleId}" class="cutting-section-heading">Supervisor · Lane Summary</h2>
    <div class="card p-0"><div class="table-container scrollbar scrollbar-thin overflow-x-auto">
    <table class="table text-sm leading-5" aria-labelledby="${titleId}">
      ${line("LANE", (laneCode, items) => html`<strong>${formatLaneLabel(laneCode, yardCode)}</strong>${solidFlag(items)}`)}
      ${line("DIA (mm)", (_, items) => html`<span class="tabular-nums">${merged(items, "diameterMm")}</span>`)}
      ${line("THICK (mm)", (_, items) => html`<span class="tabular-nums">${merged(items, "thicknessMm")}</span>`)}
      ${line("WIRE / NON", (_, items) => wireCell(items))}
      ${line("CUSTOMISATION", (_, items) => html`<span class="cutting-customisation">${merged(items, "customisation")}</span>`, "cutting-customisation-row")}
    </table></div></div>
  </section>`;
}

export function renderCuttingSheet(data, { date, shift }) {
  const shiftLabel = shift === "NIGHT" ? "Night" : "Day";
  const plannedLanes = Map.groupBy(data.rows, row => row.laneCode);
  const configuredLanes = data.yard.lanes.filter(lane => lane.status !== "MISSING_FROM_BC").map(lane => lane.laneCode);
  const fullLanes = [...new Set([...configuredLanes, ...plannedLanes.keys()])]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map(code => [code, plannedLanes.get(code) ?? []]);
  return html`<div class="cutting-sheet">
    ${cuttingSummary(data, date, shiftLabel)}
    ${plannedLanes.size ? laneStrip([...plannedLanes], data.yard.code) : ""}
    ${fullLanes.length ? laneStrip(fullLanes, data.yard.code, { fullYard: true }) : ""}
    ${data.rows.length ? laneTable(data.rows, data.yard.code)
      : html`<p class="text-muted-foreground">No processed production plan for ${data.yard.code}, ${shiftLabel.toLowerCase()} shift on ${date}. Pick another date, shift or yard.</p>`}
  </div>`;
}
