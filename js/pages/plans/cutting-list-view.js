import { html } from "../../lib/dom.js";
import { formatLaneLabel } from "../../lib/lane-label.js";
import { formatPackingInstruction } from "../../lib/packing-instruction.js";
import { laneCementTypes } from "../../lib/production-plan-record.js";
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

// Header flags use the X series types present in the shift and G40 for the remaining panel types.
const xSeriesTypes = ["X1", "X2", "X3"];
const isXSeries = row => xSeriesTypes.includes(row.panelType);
function slotFlags(rows) {
  const panelTypes = new Set(rows.map(row => row.panelType));
  const flags = xSeriesTypes.filter(type => panelTypes.has(type));
  if (rows.some(row => !isXSeries(row))) flags.push("G40");
  return flags;
}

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
      </div>
      <div class="cutting-pcs-summary cutting-times">
        <span class="cutting-summary-label cutting-time-heading">
          Start / End <time datetime="${date}">${Number.isNaN(+parsedDate) ? date : productionDate.format(parsedDate)}</time>
        </span>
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

// Floor names for W30 / W45 / W60: user decision 2026-12-10.
const wireNames = { W30: "wire kecil", W45: "WIRE BESAR", W60: "WIRE BESAR" };
function wireSpec(row) {
  if (row.wireKind === "NON" || !row.wireCode) return "—";
  const wireName = wireNames[row.wireCode];
  return html`<div class="font-bold">${row.wireCode}</div>
    ${wireName ? html`<div class="text-[10px] text-muted-foreground print:text-[6pt]"><b>${wireName}</b></div>` : ""}`;
}
const wireDetail = (row, span) => html`<td rowspan="${span}" class="px-3 py-2 cutting-wire">${wireSpec(row)}</td>`;
function wireSummary(items) {
  if (!items.length) return "—";
  const wireGroups = Map.groupBy(items, item => item.wireCode);
  return [...wireGroups.values()].map(([row]) => wireSpec(row));
}
const laneCell = (laneCode, items, yardCode) => html`<strong>${formatLaneLabel(laneCode, yardCode)}</strong>
  ${items.some(item => item.isBlock) ? html`<div class="cutting-lane-flag">BLOCK</div>` : ""}`;
// Lane specifications and the machine field are merged down each lane. Each item row records a length and customer.
const customerEntry = ({ customer, project }) => html`${fourWords(customer)}${project ? html`<p class="cutting-project text-xs text-muted-foreground">${fourWords(project)}</p>` : ""}`;
const customerCell = row => !row.projects.length ? "Stock" : row.projects.length === 1 ? customerEntry(row.projects[0])
  : html`<ul class="list-disc space-y-0.5 pl-4">${row.projects.map(entry => html`<li>${customerEntry(entry)}</li>`)}</ul>`;
// Diameter 0 = solid lane. X series (X1 / X2 / X3, items XC / YC / ZC) is "X2 SOLID", other types "SOLID" (user, 2026-12-10).
function diameterCell(items) {
  const diameters = uniq(items.map(item => item.diameterMm)).filter(diameter => diameter !== 0).join(" / ");
  const solid = items.filter(item => item.diameterMm === 0);
  if (!solid.length) return diameters || "—";
  const x2 = solid.some(isXSeries);
  return html`${diameters}<div><span class="cutting-block ${x2 ? "tag-x2" : "tag-solid"}">${x2 ? "X2 SOLID" : "SOLID"}</span></div>`;
}
const merged = (items, key) => uniq(items.map(item => item[key])).join(" / ") || "—";
const handFields = columns => columns.map(column => html`<td class="px-3 py-2 ${column} cutting-hand">${handCell()}</td>`);
const cutResultFields = ["cutting-actual", "cutting-short"];
const markingColumns = ["lane", "panel", "dia", "wire", "machine", "length", "pieces", "actual", "short"];
const packingColumns = ["customer", "packing", "location", "packed", "remark"];
const columnGroup = names => html`<colgroup>${names.map(name => html`<col class="cutting-${name}">`)}</colgroup>`;

function laneTable(rows, yardCode) {
  const lanes = [...Map.groupBy(rows, row => row.laneCode)];
  return html`<div class="card p-0 cutting-table-frame"><div class="table-container scrollbar scrollbar-thin overflow-x-auto">
    <table class="table text-sm leading-5 cutting-table">
      ${columnGroup(markingColumns)}${columnGroup(packingColumns)}
      <thead>
        <tr class="cutting-team-groups">
          <th scope="colgroup" colspan="${markingColumns.length}">Marking &amp; Cutting</th>
          <th scope="colgroup" colspan="${packingColumns.length}" class="cutting-packing-start">Packing &amp; QR Labelling</th>
        </tr>
        <tr>
          ${th("LANE", "cutting-lane")}${th("PANEL TYPE", "cutting-panel")}${th("DIA (mm)", "cutting-dia")}${th("WIRE / NON", "cutting-wire")}
          ${th("MACHINE NO. / OPERATOR", "cutting-machine")}${th("LENGTH (mm)", "cutting-length")}${th("PCS", "cutting-pieces")}
          ${th("ACTUAL CUT", "cutting-actual")}${th(html`SHORT <span class="cutting-column-unit">Uncut pcs</span>`, "cutting-short")}
          ${th("CUSTOMER", "cutting-customer cutting-packing-start")}${th("PACKING", "cutting-packing")}${th("LOCATION", "cutting-location")}
          ${th("FINAL PCS PACKED", "cutting-packed")}${th("REMARK", "cutting-remark")}
      </tr></thead>
      ${lanes.map(([laneCode, items]) => {
        const span = items.length;
        const first = items[0];
        const sharedWire = items.every(row => row.wireCode === first.wireCode);
        return html`<tbody class="cutting-lane-block">${items.map((row, index) => html`<tr>
          ${index ? "" : html`
            <td rowspan="${span}" class="px-3 py-2 cutting-lane whitespace-nowrap">${laneCell(laneCode, items, yardCode)}</td>
            <td rowspan="${span}" class="px-3 py-2 cutting-panel font-bold whitespace-nowrap print:whitespace-normal">${uniq(items.map(item => item.thicknessMm == null ? item.panelTypeLabel : `${item.panelTypeLabel} (${item.thicknessMm})`)).join(" / ") || "—"}</td>
            <td rowspan="${span}" class="px-3 py-2 cutting-dia tabular-nums">${diameterCell(items)}</td>`}
          ${sharedWire && index ? "" : wireDetail(row, sharedWire ? span : 1)}
          ${index ? "" : html`
            <td rowspan="${span}" class="px-3 py-2 cutting-machine cutting-hand">${handCell()}</td>`}
          <td class="px-3 py-2 cutting-length tabular-nums">${count(row.lengthMm)}</td>
          <td class="px-3 py-2 cutting-pieces font-bold tabular-nums">${count(row.pcs)}</td>
          ${handFields(cutResultFields)}
          <td class="px-3 py-2 cutting-customer cutting-packing-start min-w-44 print:min-w-0">${customerCell(row)}</td>
          <td class="px-3 py-2 cutting-packing min-w-24 wrap-anywhere print:min-w-0">${packing(row)}</td>
          ${handFields(["cutting-location", "cutting-packed", "cutting-remark"])}
        </tr>`)}</tbody>`;
      })}
    </table></div></div>`;
}

function laneStrip(lanes, yardCode, { fullYard = false } = {}) {
  const titleId = fullYard ? "cutting-supervisor-full" : "cutting-supervisor";
  const columns = lanes.map(([code, items]) => {
    const cementTypes = uniq(items.map(item => item.cementType));
    return { code, items, cementType: cementTypes.length === 1 ? cementTypes[0] : "" };
  });
  const line = (title, cell, rowClass = "") => html`<tr class="${rowClass}">
    ${th(title, "cutting-strip-head whitespace-nowrap")}
    ${columns.map(({ code, items, cementType }) => html`<td class="px-2 py-1.5 text-center" data-cement-type="${cementType}">
      ${cell(code, items, cementType)}
    </td>`)}
  </tr>`;
  return html`<section class="cutting-strip ${fullYard ? "cutting-strip-full" : "cutting-strip-planned"}"
    aria-labelledby="${titleId}" style="--cutting-lane-count: ${lanes.length}">
    <header class="cutting-strip-heading">
      <h2 id="${titleId}" class="cutting-section-heading">Supervisor · Lane Summary</h2>
      ${columns.some(column => column.cementType) ? html`<ul class="cutting-cement-legend" aria-label="Cement type legend">
        ${laneCementTypes.map(type => html`<li><span class="cutting-cement-swatch" data-cement-type="${type}" aria-hidden="true"></span>${type}</li>`)}
      </ul>` : ""}
    </header>
    <div class="card p-0 cutting-table-frame"><div class="table-container scrollbar scrollbar-thin overflow-x-auto">
    <table class="table text-sm leading-5" aria-labelledby="${titleId}">
      ${line("LANE", (laneCode, items, cementType) => html`${laneCell(laneCode, items, yardCode)}
        ${cementType ? html`<span class="sr-only">${cementType}</span>` : ""}`)}
      ${line("DIA (mm)", (_, items) => html`<div class="tabular-nums">${diameterCell(items)}</div>`)}
      ${line("THICK (mm)", (_, items) => html`<span class="tabular-nums">${merged(items, "thicknessMm")}</span>`)}
      ${line("WIRE", (_, items) => wireSummary(items))}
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
