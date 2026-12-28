import { html } from "../../lib/dom.js";
import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { pageTitle } from "../../components/page-title.js";
import { statusBadge } from "../../components/status-badge.js";
import { formatDate } from "../../lib/format.js";
import { adjustmentTypes, groupAdjustmentTypes, resultAdjustmentType } from "../../lib/adjustment-types.js";
import { formatAdjustmentDateTime } from "./planning-shared.js";
import { card, dl, loading } from "./inventory-ui.js";
import { bundleQrImageUrl, bundleQrSheet, printBundleQrSheet } from "../../lib/bundle-qr-sheet.js";

function bundleHistory(itemId, bundle) {
  const label = bundle.bundleCode ?? bundle.batchCode ?? "—";
  if (!itemId || !bundle.bundleCode || !auth.has("inventory.item.read")) return label;
  return html`<a class="text-primary underline" title="View bundle movements" href="#/inventories/inventory-management/${itemId}?${new URLSearchParams({ search: bundle.bundleCode })}">${label}</a>`;
}

function itemGroup(group, code) {
  const { sourceItem, summary, sourceBundles, resultConfigs } = group;
  return html`<section class="rounded-lg border p-4 mb-4" data-tour="adjustment-group-${group.groupNo}">
    <div class="flex flex-wrap items-center justify-between gap-2"><h3 class="font-semibold">${sourceItem.itemCode}</h3>
      <span class="text-sm font-medium">${groupAdjustmentTypes(group).join(" · ")}</span>
    </div>
    <p class="text-sm text-muted-foreground">${[sourceItem.displaySpecification, sourceItem.name].filter(Boolean).join(" ") || "—"}</p>
    <p class="my-3 text-sm">Before ${summary.sourceTotalPieces} pcs → After ${summary.resultTotalPieces} pcs ·
      ${summary.resultUsedLengthMm} / ${summary.sourceTotalLengthMm} mm${summary.offcutLengthMm > 0 ? ` · ${summary.offcutLengthMm} mm off-cut` : ""}</p>
    ${group.reason ? html`<p class="my-2 text-sm"><strong>Reason</strong> ${group.reason}</p>` : ""}
    ${group.returnedPcs ? html`<p class="my-2 text-sm">${group.returnedPcs} ${group.returnedPcs === 1 ? "pc" : "pcs"} returned to Sales Order planning</p>` : ""}
    ${(group.returnedTo ?? []).map(order => html`<p class="my-2 text-sm">
      ${order.open && auth.has("inventory.sales_order_planning_monitor.read") ? html`<a class="text-primary underline" data-tour="adjustment-so-${order.orderId}" href="#/inventories/sales-order-planning-monitor/${order.orderId}?${new URLSearchParams({ search: order.itemCode })}">${order.orderCode}</a>` : order.orderCode}
      <span class="text-muted-foreground"> · ${order.itemCode}</span></p>`)}
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-3">
      <div><h4 class="font-semibold mb-2">Source bundles</h4>${sourceBundles.map(bundle => html`
        <div class="rounded-lg border p-3 mb-2"><strong>${bundleHistory(sourceItem.id, bundle)}</strong>
          ${bundle.status === "INVALID" ? statusBadge(bundle.status) : ""}
          <p class="text-sm">${bundle.piecesCount} pcs · ${sourceItem.lengthMm} mm</p></div>`)}</div>
      <div><h4 class="font-semibold mb-2">New bundles</h4>${resultConfigs.length ? resultConfigs.map(result => html`
        <div class="rounded-lg border p-3 mb-2"><div class="flex flex-wrap items-center justify-between gap-2">
          <strong>${result.itemCode}</strong><span class="text-sm">${resultAdjustmentType(result, sourceItem.lengthMm)}</span></div>
          <p class="text-sm">${result.qty} × ${result.piecesCount} pcs · ${result.lengthMm} mm</p>
          <div class="flex flex-wrap gap-2 mt-2">${result.bundles.map(bundle => html`<span class="badge" data-variant="secondary">${bundleHistory(result.ItemId, bundle)}</span>`)}</div>
        </div>`) : html`<p class="text-sm text-muted-foreground">No new bundles configured.</p>`}</div>
    </div>
    ${auth.has("inventory.item.read") && sourceItem.id ? html`<a class="text-sm text-primary underline" data-tour="adjustment-stock-${group.groupNo}" href="#/inventories/inventory-management/${sourceItem.id}?${new URLSearchParams({ search: code })}">View stock movements</a>` : ""}
  </section>`;
}

export default async function AdjustmentDetail(el, { params }) {
  el.innerHTML = loading();
  try {
    const record = await api.adjustments.get(params.id);
    if (!el.isConnected) return;
    document.title = `${record.code} | JOE Green`;
    const printable = record.generatedBundles.filter(bundle => !["INVALID", "CANCELLED"].includes(bundle.status));
    const labels = printable.map(bundle => ({ bundleCode: bundle.bundleCode, piecesCount: bundle.piecesCount, itemCode: bundle.Item?.itemCode, laneCode: bundle.Lane?.laneCode ?? "Adjustment" }));
    el.innerHTML = html`${pageTitle({ title: record.code, backUrl: "/inventories/adjustment" })}
      <div class="p-4 lg:px-6 flex flex-col gap-4 min-w-0">
        <nav aria-label="Breadcrumb"><a href="#/">INVENTORY</a> › <a href="#/inventories/adjustment">ADJUSTMENT</a> › <span aria-current="page">${record.code}</span></nav>
        ${card("Adjustment", dl([["Type", adjustmentTypes(record).join(" · ")], ["Adjustment Date", formatAdjustmentDateTime(record.createdAt)],
          ["Total Bundle", `${record.summary.sourceBundleCount} → ${record.summary.resultBundleCount}`], ["Created By", record.CreatedByAccount?.fullName ?? "—"]]))}
        ${card("Item Groups", record.groups.length ? html`${record.groups.map(group => itemGroup(group, record.code))}` : "No item groups")}
        ${card("Bundle QR Codes", html`<div class="grid grid-cols-1 md:grid-cols-2 gap-4">${record.generatedBundles.length ? html`${auth.has("inventory.qr_batch.print") && printable.length ? html`<div class="md:col-span-2"><button class="btn" data-variant="outline" data-print-qr data-tour="adjustment-print-qr">Print QR labels</button></div>` : ""}${record.generatedBundles.map(bundle => html`
          <div class="rounded-lg border p-4 flex gap-4" data-tour="adjustment-qr-${bundle.id}">
            <img class="size-24 shrink-0 object-contain" src="${bundleQrImageUrl(bundle.bundleCode)}" alt="Bundle QR code ${bundle.bundleCode}">
            <div class="min-w-0 space-y-1 text-sm"><strong class="break-all">${bundle.bundleCode}</strong>
              <p>${statusBadge(bundle.status)}</p><p>${formatDate(bundle.createdAt)}</p><p>${bundle.piecesCount} pcs</p></div>
          </div>`)}` : "No generated QR bundles"}</div>`)}
      </div>`;
    // A7: printing follows the same rule as mobile, permission plus non-cancelled results only.
    el.querySelector("[data-print-qr]")?.addEventListener("click", () => printBundleQrSheet(bundleQrSheet(record.code, labels)));
  } catch (error) {
    if (el.isConnected) el.innerHTML = html`<div class="alert" data-variant="destructive" role="alert"><p>${error.message}</p><a class="btn" href="#/inventories/adjustment">Back to Adjustment</a></div>`;
  }
}
