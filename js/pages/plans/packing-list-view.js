import { emit } from "../../tour/events.js";
import { html } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { formatLaneLabel } from "../../lib/lane-label.js";
import { formatPackingInstruction } from "../../lib/packing-instruction.js";
import { statusBadge } from "../../components/status-badge.js";
import { table } from "../inventories/inventory-ui.js";
import { formatPlanningCount as count } from "../inventories/planning-shared.js";

function packingPlan(row) {
  return html`<ul class="space-y-0.5">${row.bundleSizes.map(({ count: bundles, pieces }) => html`
    <li class="font-semibold tabular-nums">${count(bundles)} ${bundles === 1 ? "bundle" : "bundles"} × ${count(pieces)} pcs each</li>`)}
  </ul>
  <p class="text-xs text-muted-foreground" ${row.instruction ? html`data-tour="packing-special-instruction"` : ""}>${row.bundleSizes.length > 1 ? html`${count(row.bundles)} bundles · ` : ""}${count(row.pcs)} pcs total · ${formatPackingInstruction(row.instruction)}</p>`;
}

function bundleQrStatus(bundle) {
  if (bundle.status === "INVALID") return statusBadge("INVALID", { label: "Invalid QR" });
  if (bundle.bundleCode && bundle.printedAt) return statusBadge("QR_PRINTED", { label: "QR Printed" });
  return statusBadge(bundle.bundleCode ? "GENERATED" : "NOT_GENERATED");
}

function bundlePreview(row) {
  return table({ rows: row.bundleDetails, wrapperClass: "rounded-md border bg-background [&_td]:py-0.5! [&_tbody_tr]:h-10", columns: [
    { title: "BUNDLE / QR CODE", className: "wrap-anywhere", render: bundle => bundle.bundleCode ?? "—" },
    { title: "CUSTOMER / SALES ORDER", className: "whitespace-normal! wrap-anywhere", render: bundle => html`${row.customer}
      ${bundle.orderCode ? html`<p class="text-xs text-muted-foreground">${bundle.orderCode}</p>` : ""}` },
    { title: "PLANNED PCS", className: "text-right whitespace-nowrap", render: bundle => count(bundle.plannedPieces) },
    { title: "QR STATUS", className: "whitespace-nowrap", render: bundleQrStatus },
  ] });
}

export function bindPackingBundlePreview(target, rows) {
  target.querySelectorAll("[data-view-bundles]").forEach(button => {
    const packingRow = button.closest("tr");
    const preview = document.createElement("tr");
    preview.id = button.getAttribute("aria-controls");
    preview.className = "print:hidden";
    preview.hidden = true;
    preview.innerHTML = html`<td colspan="${packingRow.cells.length}" class="bg-muted px-3 py-3 sm:px-4">${bundlePreview(rows[button.dataset.viewBundles])}</td>`;
    packingRow.after(preview);
    const label = button.querySelector("span");
    button.onclick = () => {
      const expanded = preview.hidden;
      preview.hidden = !expanded;
      button.setAttribute("aria-expanded", String(expanded));
      label.textContent = expanded ? "Hide bundles" : "View bundles";
      if (expanded) emit("packing:bundles-expanded", { index: Number(button.dataset.viewBundles) });
    };
  });
}

export function renderPackingRows(rows, yardCode, packed) {
  return table({ rows, striped: false, columns: [
    { title: "LANE", className: "font-bold whitespace-nowrap", render: row => formatLaneLabel(row.laneCode, yardCode) },
    { title: "PRODUCT / ITEM CODE", className: "whitespace-normal! wrap-anywhere", render: row => html`<span class="font-medium">${row.productName ?? row.productCode ?? row.itemCode} · ${count(row.lengthMm)} mm</span>
      ${row.productCode ? html`<p class="text-xs text-muted-foreground">Product ID ${row.productCode}</p>` : ""}
      <p class="text-xs text-muted-foreground">Item ${row.itemCode}</p>` },
    { title: "CUSTOMER / SALES ORDER", className: "whitespace-normal! wrap-anywhere", render: row => html`${row.customer}${row.orderCodes.length ? html`
      <p class="text-xs text-muted-foreground">${row.orderCodes.join(", ")}</p>` : ""}` },
    { title: "PACKING PLAN", className: "whitespace-normal! wrap-anywhere", render: packingPlan },
    { title: "QR READY", render: row => html`<p class="font-medium tabular-nums">${count(row.qrReady)} / ${count(row.bundles)}</p>
      <button type="button" class="btn group print:hidden" data-variant="ghost" data-size="sm" data-view-bundles="${row._index}" data-tour="packing-view-bundles-${row._index}"
        aria-expanded="false" aria-controls="packing-bundles-${row._index}">
        ${icon("chevronDown", 'class="size-4 group-aria-expanded:rotate-180"')}<span>View bundles</span>
      </button>` },
    { title: "PACKED", render: packed },
  ] });
}
