import { html } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { formatDate, formatNumber } from "../../lib/format.js";
import { auth } from "../../auth.js";
import { api } from "../../api.js";
import { dataTable } from "../../components/data-table.js";
import { statusBadge, labelize } from "../../components/status-badge.js";
import { imageZoom, initImageZooms } from "../../components/image-zoom.js";
import { openModal } from "../../components/modal.js";
import { mountOrderApproval } from "./order-actions.js";
import { replacementActions, mountReplacementActions } from "./replacement-actions.js";
import { formatReplacementClaimReason } from "./replacement-claim-reasons.js";
import { calculateOrderItemsTotalWeight } from "./order-logic.js";
import { typeLabel, orderDate, orderDateTime } from "./order-ui.js";
import { sampleDeliveryProof } from "./sample-delivery-note.js";

// Compact metadata (DESIGN.md "Metadata block"): label over value in a dense grid, no per-row icons or dividers.
// `wide` labels span two columns; `aside` sits on the header's right.
const info = (title, rows, { wide = [], aside = "" } = {}) => html`<div class="card min-w-0 gap-3 py-4">
  <header class="flex items-center justify-between gap-2"><h2 class="flex items-center gap-2 text-base font-bold">${icon(title === "Order Detail" ? "folder" : "box", 'class="size-4 shrink-0"')}${title}</h2>${aside}</header>
  <section><dl class="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-5 gap-x-6 gap-y-3">${rows.map(([key, value]) => html`<div class="min-w-0${wide.includes(key) ? " col-span-2" : ""}"><dt class="text-xs text-muted-foreground">${key}</dt><dd class="text-sm font-medium break-words">${value ?? "-"}</dd></div>`)}</dl></section>
</div>`;
export async function renderOrderDetail(el, order, { onChanged, isBcProcessing = false } = {}) {
  const self = order.fulfillmentMethod === "SELF_COLLECTION", internal = auth.user?.permissionType === "INTERNAL";
  const hasPanels = order.Items.some(item => item.category === "PANEL");
  const accessoryDate = order.accessoryCollectionDate;
  const showCollectionPeriod = hasPanels || !accessoryDate || order.deliveryStartDate !== accessoryDate || order.deliveryEndDate !== accessoryDate;
  el.innerHTML = html`<div class="flex flex-col gap-4">${order.status.startsWith("order_rejected") ? html`<div class="alert" data-variant="destructive">${icon("alert")}<section><p>${order.rejectNote || "This order was rejected and needs revision before resubmitting."}</p></section></div>` : ""}<div class="flex flex-col gap-4 min-w-0">${info("Order Detail", [
    // ORDER ID is left out: the page title shows it.
    ["SO NUMBER", order.bcSalesOrderNo || "-"], ["ORDER TYPE", typeLabel(order)], ["CUSTOMER PO", order.customerPoNumber || "-"],
    ...(self && showCollectionPeriod ? [[hasPanels ? "PANEL COLLECTION PERIOD" : "COLLECTION PERIOD", `${formatDate(order.deliveryStartDate)} - ${formatDate(order.deliveryEndDate)}`]] : []),
    ...(self && accessoryDate ? [["ACCESSORY COLLECTION DATE", formatDate(accessoryDate)]] : []),
    ["PROJECT NAME", order.Project.name], ["PROJECT CODE", order.Project.code], ["ORDER DATE", orderDate(order.createdAt)],
    ...(!self ? [["TRUCK CAPACITY", `${labelize(order.truckSize)} (${order.truckMaxLoadTon} tons)`], ["TRUCK TOLERANCE", `-${formatNumber(order.truckBelowToleranceTon)} / +${formatNumber(order.truckAboveToleranceTon)} tons`], ["NUMBER OF TRUCKS", order.truckCount]] : []),
  ], { wide: ["PANEL COLLECTION PERIOD"], aside: statusBadge(order.status, { label: internal && order.status === "order_sent" ? "Incoming Order" : undefined }) })}${!self ? info("Shipping Address", // PROJECT is left out: it repeats PROJECT NAME in Order Detail.
    [["COMPANY", order.shippingCompany], ["REGISTRATION NUMBER", order.Project.Customer?.businessRegistrationNumber], ["CONTACT", order.shippingName], ["FULL ADDRESS", order.shippingAddress], ["POSTAL CODE", order.postalCode || "-"], ["OTHER DETAILS", order.shippingOtherDetails || "-"], ["DELIVERY PERIOD", `${formatDate(order.deliveryStartDate)} - ${formatDate(order.deliveryEndDate)}`]], { wide: ["FULL ADDRESS", "DELIVERY PERIOD"] }) : ""}</div><div id="claims" class="min-w-0 print:hidden"></div><div id="order-logs" class="min-w-0"></div>${["PANEL", "ACCESSORY"].map(category => {
    const rows = order.Items.filter(i => i.category === category); return rows.length ? html`<section class="min-w-0"><h2 class="font-semibold text-lg mb-3">${category === "PANEL" ? "Panel List" : "Accessories List"}</h2>${dataTable({ rows: rows.map((r, i) => ({ ...r, n: i + 1 })), columns: [{ title: "#", render: r => r.n }, { title: "ITEM NAME", render: r => html`<div class="flex gap-3 items-center">${imageZoom({ src: r.ProductMaster?.ImageUpload?.url, alt: r.snapProductName })}<div>${r.snapProductName}<p class="text-primary">${r.itemCode ?? r.snapProductCode}</p></div></div>` }, { title: "DESCRIPTION", render: r => r.snapDisplaySpecification }, ...(category === "PANEL" ? [{ title: "LENGTH (mm)", className: "text-right", render: r => formatNumber(r.lengthMm) }] : []), { title: "QUANTITY", className: "text-right", render: r => formatNumber(r.quantity) }, { title: "WEIGHT (KG)", className: "text-right font-semibold", render: r => formatNumber(r.totalWeightKg) }] })}</section>` : "";
  })}<div class="card bg-primary/5"><section class="flex items-center gap-4"><span class="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">${icon("box")}</span><div><h2 class="uppercase font-semibold">Total Weight</h2><p class="text-2xl font-bold">${formatNumber(calculateOrderItemsTotalWeight(order.Items))} KG</p></div></section></div><div id="approval" class="print:hidden"></div></div>`;
  const cleanImages = initImageZooms(el);
  let cleanApproval, cleanClaims, modal;
  if (order.permissions.canReview || isBcProcessing) cleanApproval = mountOrderApproval(el.querySelector("#approval"), order, { isBcProcessing, onChanged });
  const [claims, logs] = await Promise.all([api.orders.listOrderReplacementClaims(order.id, { page: 1, pageSize: 100 }), api.orders.listLogs(order.id, { page: 1, pageSize: 100 })]);
  const logView = el.querySelector("#order-logs");
  logView.dataset.tour = "order-log";
  logView.innerHTML = html`<h2 class="font-semibold text-lg mb-3">Order Log</h2>${dataTable({ rows: logs.data.map((r, i) => ({ ...r, n: i + 1 })), empty: "No log yet", columns: [{ title: "#", render: r => r.n }, { title: "DATE TIME", render: r => orderDateTime(r.createdAt) }, { title: "STATUS", render: r => r.toStatus ? statusBadge(r.toStatus, { label: internal && r.toStatus === "order_sent" ? "Incoming Order" : undefined }) : "-" }, { title: "NOTE", render: r => r.note || "-" }] })}`;
  const target = el.querySelector("#claims");
  if (claims.meta.total) {
    const canApprove = auth.has("order.replacement_claim.approve");
    target.innerHTML = html`<h2 class="font-semibold text-lg mb-3">Replacement Order</h2><div class="card p-0"><div class="table-container overflow-x-auto"><table class="table min-w-[1500px]"><thead class="bg-primary text-primary-foreground"><tr>${["#", "REPLACEMENT ID", "REPLACEMENT TYPE", "REPLACEMENT REQUEST DATE", "ITEM NAME", "CLAIM QUANTITY", "APPROVED QUANTITY", "STATUS", "PROOF", "CLAIM REASON", "REPLACEMENT APPROVED DATE", "REJECT REASON", ...(canApprove ? ["ACTIONS"] : [])].map(s => html`<th>${s}</th>`)}</tr></thead><tbody>${claims.data.map((claim, group) => claim.items.map((item, index) => html`<tr class="${group % 2 ? "bg-muted/40" : ""}">${index === 0 ? html`<td rowspan="${claim.items.length}">${group + 1}</td><td rowspan="${claim.items.length}">${claim.code ?? "-"}</td><td rowspan="${claim.items.length}">${labelize(claim.type)}</td><td rowspan="${claim.items.length}">${orderDate(claim.createdAt)}</td>` : ""}<td>${item.OrderItem?.snapProductName}<p class="text-primary">${item.OrderItem?.itemCode}</p></td><td>${item.claimQty}</td><td>${item.approvedQty}</td>${index === 0 ? html`<td rowspan="${claim.items.length}">${statusBadge(claim.status)}</td>` : ""}<td><button class="btn" data-variant="outline" data-size="sm" data-proof="${item.id}">Detail Proof</button></td><td>${formatReplacementClaimReason(item.reasonCode)}</td>${index === 0 ? html`<td rowspan="${claim.items.length}">${orderDate(claim.reviewedAt)}</td><td rowspan="${claim.items.length}">${claim.rejectReason || "-"}</td>${canApprove ? html`<td rowspan="${claim.items.length}"><div class="flex gap-2">${replacementActions(claim)}</div></td>` : ""}` : ""}</tr>`))}</tbody></table></div></div>`;
    cleanClaims = mountReplacementActions(target, { onChanged });
    target.addEventListener("click", e => {
      const b = e.target.closest("[data-proof]"); if (!b) return;
      const item = claims.data.flatMap(r => r.items).find(i => i.id === b.dataset.proof);
      modal = openModal({ title: "PROOF OF REPLACEMENT", size: "lg", body: html`<div class="border rounded-lg p-3 mb-4">${item.OrderItem?.snapProductName}<p class="text-primary">${item.OrderItem?.itemCode}</p></div>${item.DeliveryNote ? sampleDeliveryProof(item.DeliveryNote) : ""}<h3>Proof of Replacement (${(item.Photos?.length ?? 0) + Number(Boolean(item.DeliveryNote))})</h3>${item.Photos?.length ? html`<p class="text-xs text-muted-foreground">Click for preview</p>` : ""}<div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">${(item.Photos ?? []).map(file => /\.pdf(?:[?#]|$)/i.test(file.originalName || file.url) ? html`<a class="btn h-auto break-all p-4" data-variant="outline" href="${file.url}" target="_blank" rel="noopener noreferrer">${file.originalName}</a>` : imageZoom({ src: file.url, alt: file.originalName, className: "aspect-square w-full object-cover rounded border" }))}</div>`, footer: html`<button class="btn w-full" data-close>Close</button>` });
      const currentProof = modal, cleanProofImages = initImageZooms(currentProof.body); currentProof.closed.then(() => cleanProofImages?.()); currentProof.footer.querySelector("[data-close]").onclick = () => currentProof.close();
    });
  }
  return () => { cleanImages?.(); cleanApproval?.(); cleanClaims?.(); modal?.close(); };
}
