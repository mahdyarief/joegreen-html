import { html } from "../../lib/dom.js";
import { formatLaneLabel } from "../../lib/lane-label.js";
import { formatPackingInstruction } from "../../lib/packing-instruction.js";
import { table } from "../inventories/inventory-ui.js";
import { formatPlanningCount as count } from "../inventories/planning-shared.js";

function packingPlan(row) {
  return html`<ul class="space-y-0.5">${row.bundleSizes.map(({ count: bundles, pieces }) => html`
    <li class="font-semibold tabular-nums">${count(bundles)} ${bundles === 1 ? "bundle" : "bundles"} × ${count(pieces)} pcs each</li>`)}
  </ul>
  <p class="text-xs text-muted-foreground" ${row.instruction ? html`data-tour="packing-special-instruction"` : ""}>${row.bundleSizes.length > 1 ? html`${count(row.bundles)} bundles · ` : ""}${count(row.pcs)} pcs total · ${formatPackingInstruction(row.instruction)}</p>`;
}

function bundleQrDetails(row) {
  return html`<p class="font-medium tabular-nums">${count(row.qrReady)} / ${count(row.bundles)}</p>
  <details class="print:hidden">
    <summary class="cursor-pointer text-xs font-medium text-primary">View bundles</summary>
    <ul class="mt-1 max-h-48 min-w-48 space-y-2 overflow-auto rounded border bg-background p-2 text-xs">
      ${row.bundleDetails.map(bundle => html`<li>
        <span class="block break-words font-medium">${bundle.bundleCode ?? "QR pending"}</span>
        <span>${count(bundle.plannedPieces)} pcs${bundle.orderCode ? html` · ${bundle.orderCode}` : ""}
          ${bundle.status === "INVALID" ? html`<span class="text-destructive"> · Invalid QR</span>` : ""}</span>
      </li>`)}
    </ul>
  </details>`;
}

export function renderPackingRows(rows, yardCode, packed) {
  return table({ rows, striped: true, columns: [
    { title: "LANE", className: "font-bold whitespace-nowrap", render: row => formatLaneLabel(row.laneCode, yardCode) },
    { title: "PRODUCT / ITEM CODE", render: row => html`<span class="font-medium">${row.productName ?? row.productCode ?? row.itemCode}</span> · ${count(row.lengthMm)} mm
      ${row.productCode ? html`<p class="text-xs text-muted-foreground">Product ID ${row.productCode}</p>` : ""}
      <p class="text-xs text-muted-foreground">Item ${row.itemCode}</p>` },
    { title: "CUSTOMER / SALES ORDER", render: row => html`${row.customer}${row.orderCodes.length ? html`
      <p class="text-xs text-muted-foreground">${row.orderCodes.join(", ")}</p>` : ""}` },
    { title: "PACKING PLAN", render: packingPlan },
    { title: "QR READY", render: bundleQrDetails },
    { title: "PACKED", render: packed },
  ] });
}
