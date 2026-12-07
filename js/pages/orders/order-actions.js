import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { validate, values } from "../../lib/form.js";
import { auth } from "../../auth.js";
import { api } from "../../api.js";
import { openModal } from "../../components/modal.js";
import { emit } from "../../tour/events.js";
import { dataTable } from "../../components/data-table.js";

export async function printOrder(id) {
  try {
    const route = location.hash;
    await api.orders.printPdf(id);
    if (location.hash !== route) return;
    const shell = [...document.querySelectorAll("#app > .sidebar, #app > div > header")], added = shell.filter(node => !node.classList.contains("print:hidden"));
    added.forEach(node => node.classList.add("print:hidden"));
    try { window.print(); } finally { added.forEach(node => node.classList.remove("print:hidden")); }
  } catch (err) { toast("error", "Failed", err.message || "Failed to print order PDF."); }
}

export const cancelOrderButton = (id, { showLabel = false } = {}) => html`<button type="button" class="btn print:hidden" data-variant="outline" data-size="${showLabel ? "default" : "icon-sm"}" title="Cancel Order" aria-label="Cancel Order" data-order-cancel="${id}">${icon("xCircle")}${showLabel ? "Cancel Order" : ""}</button>`;
export const allowCustomerEditButton = id => html`<button type="button" class="btn" data-variant="outline" data-size="icon-sm" title="Allow Customer Edit" aria-label="Allow Customer Edit" data-order-allow="${id}">${icon("shield")}</button>`;
export function mountOrderActions(el, { onChanged }) {
  let modal, disposed = false;
  const listener = async e => {
    const cancel = e.target.closest("[data-order-cancel]"), allow = e.target.closest("[data-order-allow]");
    if (allow) {
      if (modal?.el.open) return;
      modal = openModal({ title: "Allow customer to edit this order?", footer: html`<button class="btn" data-variant="outline" data-close>Cancel</button><button class="btn" data-allow>Allow</button>` });
      const current = modal;
      current.footer.querySelector("[data-close]").onclick = () => current.close();
      current.footer.querySelector("[data-allow]").onclick = async () => {
        current.footer.querySelectorAll("button").forEach(b => b.disabled = true);
        try { await api.orders.allowCustomerEdit(allow.dataset.orderAllow); if (disposed) return; toast("success", "Customer Edit Allowed", "The customer can now edit this confirmed order once."); current.close(); onChanged(); }
        catch (err) { if (!disposed) toast("error", "Failed to allow customer edit", err.message); current.close(); }
      };
    }
    if (!cancel) return;
    if (modal?.el.open) return;
    modal = openModal({ title: "Cancel Order", dismissible: false, body: html`<p>This action will cancel the order and cannot be undone. Are you sure you want to proceed?</p>`, footer: html`<button class="btn" data-variant="outline" data-back>Back</button><button class="btn" data-variant="destructive" data-confirm>Cancel Order</button>` });
    const current = modal; let busy = false;
    current.el.addEventListener("cancel", e => { e.preventDefault(); if (!busy) current.close(); });
    current.footer.querySelector("[data-back]").onclick = () => { if (!busy) current.close(); };
    current.footer.querySelector("[data-confirm]").onclick = async () => {
      if (busy) return; busy = true; current.footer.querySelectorAll("button").forEach(b => b.disabled = true);
      try { await api.orders.cancel(cancel.dataset.orderCancel); toast("success", "Order Cancelled", "The order has been cancelled successfully."); current.close(); if (!disposed) await onChanged(); }
      catch (err) { toast("error", "Failed to cancel order", err.message); }
      finally { busy = false; current.footer.querySelectorAll("button").forEach(b => b.disabled = false); }
    };
  };
  el.addEventListener("click", listener);
  return () => { disposed = true; el.removeEventListener("click", listener); modal?.close(); };
}
export function mountOrderApproval(el, order, { isBcProcessing = false, onChanged } = {}) {
  const internal = auth.user?.permissionType === "INTERNAL";
  el.innerHTML = html`<div class="flex flex-wrap justify-end gap-3 print:hidden"><button class="btn min-w-40" data-variant="outline" data-revise data-tour="order-revise" ${isBcProcessing ? "disabled" : ""}>REVISE</button><button class="btn min-w-40" data-approve data-tour="order-approve" ${isBcProcessing ? "disabled" : ""} title="${isBcProcessing ? "Order is being sent to Business Central." : ""}">${icon("shield")}${internal ? "CONFIRM" : "APPROVE"}</button></div>`;
  let modal, interval, timeout, disposed = false, busy = false;
  const stop = () => { clearInterval(interval); clearTimeout(timeout); };
  function showError(err, current) {
    const mapping = err.code === "ORDER_BSO_LINE_MAPPING_REQUIRED", shortage = err.code === "ORDER_BSO_QUANTITY_INSUFFICIENT", unavailable = err.code === "ORDER_BSO_AVAILABILITY_CHECK_FAILED";
    if (!mapping && !shortage && !unavailable) { toast("error", "Failed to approve order", err.message); return; }
    current.el.querySelector("h2").textContent = mapping ? "BSO MAPPING REQUIRED" : shortage ? "QUANTITY NOT AVAILABLE" : "UNABLE TO VERIFY QUANTITY";
    if (unavailable) {
      current.body.innerHTML = html`<p>Unable to verify quantity availability.</p><p class="text-muted-foreground">${err.message || "Unable to verify BSO availability from Business Central. Please try again."}</p>`;
      current.footer.innerHTML = html`<button class="btn" data-variant="outline" data-close>Close</button>${err.details?.retryable ? html`<button class="btn" data-retry>Try Again</button>` : ""}`;
      current.footer.querySelector("[data-retry]")?.addEventListener("click", () => submitApproval(current));
    } else {
      current.el.dataset.size = "xl";
      const d = err.details ?? {}, summary = d.summary ?? {}, items = d.items ?? (mapping ? d.unmappedItems : d.unavailableItems) ?? [];
      current.body.innerHTML = html`<p>${mapping ? "BSO mapping is required for this order." : "Quantity is not available for this order."}</p>${mapping ? html`<p class="text-muted-foreground">${err.message}</p><p>Quantity availability has not been checked.</p>` : ""}<p class="my-3 text-sm">${mapping ? `${summary.totalItems ?? items.length} item(s) checked, ${summary.unmappedItems ?? items.length} require BSO mapping. Showing ${items.length} item(s).` : `${summary.totalItems ?? items.length} item(s) checked, ${summary.fulfilledItems ?? 0} fulfilled, ${summary.unavailableItems ?? items.length} need adjustment.`}</p><div class="max-h-96 overflow-auto">${dataTable({ rows: items.map((r, i) => ({ ...r, n: i + 1 })), columns: [{ title: "#", render: r => r.n }, { title: "ITEM NAME", render: r => html`${r.productName}<p class="text-primary">${r.itemCode ?? r.productCode}</p>` }, { title: "DESCRIPTION", render: r => r.displaySpecification ?? `${r.lengthMm} mm` }, { title: "LENGTH", render: r => `${r.lengthMm} mm` }, ...(!mapping ? [{ title: "REQUESTED", render: r => `${r.requestedQty} ${r.uom2ndCode ?? "PC"}` }, { title: "AVAILABLE", render: r => `${r.availableQty} ${r.uom2ndCode ?? "PC"}` }, { title: "SHORTAGE", className: "text-destructive", render: r => `${r.shortageQty} ${r.uom2ndCode ?? "PC"}` }] : [])] })}</div>${summary.truncated ? html`<p>Showing ${items.length} of ${summary.unmappedItems ?? summary.unavailableItems} ${mapping ? "items requiring BSO mapping" : "unavailable items"}</p>` : ""}`;
      current.footer.innerHTML = html`<button class="btn w-full" data-close>Close</button>`;
    }
    current.footer.querySelector("[data-close]").onclick = () => current.close();
    emit("order:approval-blocked", { code: err.code });
  }
  async function submitApproval(current) {
    if (busy || disposed) return; busy = true; current.el.querySelectorAll("button").forEach(b => b.disabled = true);
    try {
      const result = await api.orders.approval(order.id, { action: "approve" });
      if (disposed) return;
      if (!result.isBcProcessing) { toast("success", "Order Approved", "Order has been approved successfully."); current.close(); emit("order:approved", { id: order.id }); await onChanged(); return; }
      toast("info", "Confirming Order", "Order is being sent to Business Central.");
      current.body.innerHTML = html`<p>Sending order to Business Central...</p><p class="text-muted-foreground">This may take a moment. Please keep this dialog open.</p>`;
      current.footer.innerHTML = "";
      let polling = false;
      interval = setInterval(async () => {
        if (polling || disposed) return; polling = true;
        try { const status = await api.orders.bcSoStagingStatus(order.id); if (!status.isProcessing) { stop(); current.close(); if (status.isSuccess) emit("order:confirmed", { id: order.id }); else emit("order:approval-blocked", { code: "BC_CONFIRMATION_FAILED" }); toast(status.isSuccess ? "success" : "error", status.isSuccess ? "Order Confirmed" : "Failed to Confirm Order", status.isSuccess ? "Order has been confirmed successfully." : "Failed to send order to Business Central."); if (!disposed) await onChanged(); } }
        catch (err) { stop(); current.close(); toast("error", "Unable to Check Confirmation Status", err.message || "Failed to check confirmation status."); }
        finally { polling = false; }
      }, 3000);
      timeout = setTimeout(() => { stop(); current.close(); toast("warning", "Order Still Processing", "Order is still being processed. Please refresh this page for the latest status."); }, 120000);
    } catch (err) { if (!disposed) showError(err, current); }
    finally { busy = false; current.el.querySelectorAll("button").forEach(b => b.disabled = false); }
  }
  el.querySelector("[data-approve]").onclick = () => {
    if (modal?.el.open) return;
    modal = openModal({ title: internal ? "CONFIRM ORDER" : "APPROVE ORDER", dismissible: false, body: html`<p>Are you sure you want to ${internal ? "confirm" : "approve"} this order?</p>`, footer: html`<button class="btn" data-variant="outline" data-close>Close</button><button class="btn" data-submit data-tour="order-approve-submit">${internal ? "Confirm" : "Approve"}</button>` });
    const current = modal;
    current.el.addEventListener("cancel", e => { e.preventDefault(); if (!busy && !interval) current.close(); });
    current.footer.querySelector("[data-close]").onclick = () => { if (!busy) current.close(); };
    current.footer.querySelector("[data-submit]").onclick = () => submitApproval(current);
    current.closed.then(stop);
    emit("order:approval-opened");
  };
  el.querySelector("[data-revise]").onclick = () => {
    if (modal?.el.open) return;
    modal = openModal({ title: "REVISE ORDER", dismissible: false, body: html`<form novalidate><div class="field"><label for="revise-reason">Reasons for rejection</label><textarea id="revise-reason" data-tour="order-revise-reason" name="reason" rows="4" maxlength="1000" required data-required="Please provide reasons for rejection" placeholder="Enter reasons for rejection"></textarea><p class="text-xs text-muted-foreground" data-count>0 / 1000</p></div><button class="btn mt-4 w-full" type="submit" data-tour="order-revise-save">Save</button><button class="btn mt-2 w-full" data-variant="outline" type="button" data-close>Close</button></form>` });
    const current = modal, form = current.body.querySelector("form");
    current.el.addEventListener("cancel", e => { e.preventDefault(); if (!busy) current.close(); });
    form.querySelector("[data-close]").onclick = () => { if (!busy) current.close(); };
    form.elements.reason.oninput = e => { form.querySelector("[data-count]").textContent = `${e.target.value.length} / 1000`; e.target.setCustomValidity(""); };
    form.onsubmit = async e => { e.preventDefault(); form.elements.reason.setCustomValidity(form.elements.reason.value.trim() ? "" : "Please provide reasons for rejection"); if (busy || !validate(form)) return; const note = values(form).reason; busy = true; form.querySelectorAll("button,textarea").forEach(b => b.disabled = true);
      try { await api.orders.approval(order.id, { action: "reject", note }); toast("success", "Order Revised", "Order has been revised successfully."); current.close(); emit("order:revision-requested", { id: order.id }); if (!disposed) await onChanged(); } catch (err) { toast("error", "Failed to revise order", err.message); } finally { busy = false; form.querySelectorAll("button,textarea").forEach(b => b.disabled = false); } };
  };
  return () => { disposed = true; stop(); modal?.close(); };
}
