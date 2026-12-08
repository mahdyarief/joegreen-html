import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { validate, values } from "../../lib/form.js";
import { api } from "../../api.js";
import { openModal } from "../../components/modal.js";
import { dataTable } from "../../components/data-table.js";
import { emit } from "../../tour/events.js";
export const replacementActions = claim => html`${claim.permissions.canMarkUnderReview ? html`<button class="btn" data-variant="outline" data-size="icon-sm" title="Set as Under Review" aria-label="Set replacement claim status to under review" data-claim="${claim.id}" data-review="under_review" data-tour="replacement-under_review-${claim.id}">${icon("clock")}</button>` : ""}${claim.permissions.canApprove ? html`<button class="btn" data-variant="outline" data-size="icon-sm" title="Approve replacement claim" aria-label="Approve replacement claim" data-claim="${claim.id}" data-review="approve" data-tour="replacement-approve-${claim.id}">${icon("shield")}</button>` : ""}${claim.permissions.canReject ? html`<button class="btn" data-variant="outline" data-size="icon-sm" title="Reject replacement claim" aria-label="Reject replacement claim" data-claim="${claim.id}" data-review="reject" data-tour="replacement-reject-${claim.id}">${icon("xCircle")}</button>` : ""}`;
export function mountReplacementActions(el, { onChanged }) {
  let modal, disposed = false;
  const listener = async e => {
    const button = e.target.closest("[data-review]"); if (!button) return;
    if (modal?.el.open) return;
    const action = button.dataset.review, id = button.dataset.claim;
    modal = openModal({ title: action === "approve" ? "APPROVE REPLACEMENT CLAIM" : action === "reject" ? "REJECT REPLACEMENT CLAIM" : "UNDER REVIEW REPLACEMENT CLAIM", size: action === "approve" ? "xl" : "md", dismissible: false, body: html`<p>Loading...</p>` });
    const current = modal; let busy = false, claim;
    current.el.addEventListener("cancel", e => { e.preventDefault(); if (!busy) current.close(); });
    try { claim = await api.orders.getReplacementClaim(id); if (!current.el.open || disposed) return; }
    catch (err) { toast("error", "Failed", err.message); current.close(); return; }
    current.body.innerHTML = html`<form novalidate>${action === "approve" ? html`<h3 class="font-semibold mb-3">Item List</h3><div class="max-h-[500px] overflow-auto">${dataTable({ rows: claim.items.map((r, n) => ({ ...r, n: n + 1 })), columns: [{ title: "#", render: r => r.n }, { title: "ITEM NAME", render: r => html`${r.OrderItem?.snapProductName}<p class="text-primary">${r.OrderItem?.itemCode}</p>` }, { title: "CLAIM QUANTITY", render: r => r.claimQty }, { title: "TOTAL APPROVED QUANTITY", render: r => html`<div class="field"><label class="sr-only" for="qty-${r.id}">Approved quantity</label><input class="input" id="qty-${r.id}" data-tour="replacement-approve-qty-${r.id}" type="number" min="0" max="${r.claimQty}" name="${r.id}" value="0" required data-required="Please enter approved quantity" data-invalid="Approved quantity cannot exceed claimed quantity (${r.claimQty})"></div>` }] })}</div>` : action === "reject" ? html`<div class="field"><label for="claim-reason">Reasons for rejection</label><textarea id="claim-reason" data-tour="replacement-reject-reason" name="reason" rows="4" maxlength="1000" placeholder="Enter reasons for rejection" required data-required="Please provide reasons for rejection"></textarea><p class="text-xs text-muted-foreground" data-count>0 / 1000</p></div>` : html`<div class="flex flex-col gap-5 items-center"><img class="size-28 object-contain" src="assets/replacement-claim-under-review.png" alt=""><p>Are you sure you want to change the replacement claim status to <strong>Under Review?</strong></p></div>`}<div class="flex gap-3 mt-5"><button class="btn min-w-0 flex-1" data-variant="outline" type="button" data-cancel>CANCEL</button><button class="btn min-w-0 flex-1" type="submit" data-tour="replacement-review-submit">${action === "reject" ? "SAVE" : "SUBMIT"}</button></div></form>`;
    const form = current.body.querySelector("form"); form.querySelector("[data-cancel]").onclick = () => { if (!busy) current.close(); };
    if (action === "reject") form.elements.reason.oninput = e => { form.querySelector("[data-count]").textContent = `${e.target.value.length} / 1000`; e.target.setCustomValidity(""); };
    form.onsubmit = async e => {
      e.preventDefault(); if (busy) return;
      if (action === "reject") form.elements.reason.setCustomValidity(form.elements.reason.value.trim() ? "" : "Please provide reasons for rejection");
      if (!validate(form)) return;
      const v = values(form), body = { action, ...(action === "reject" ? { note: v.reason } : action === "approve" ? { items: claim.items.map(r => ({ id: r.id, approvedQty: Number(v[r.id]) })) } : {}) };
      busy = true; form.querySelectorAll("button,input,textarea").forEach(i => i.disabled = true);
      try { const reviewed = await api.orders.reviewReplacementClaim(id, body); toast("success", action === "approve" ? "Order Replacement Approved" : action === "reject" ? "Order Replacement Rejected" : "Replacement Claim Under Review", action === "approve" ? "Order replacement has been approved successfully." : action === "reject" ? "Order replacement has been rejected successfully." : "The replacement claim is now under review for further verification."); current.close(); if (!disposed) await onChanged(); emit("replacement:reviewed", reviewed); }
      catch (err) { toast("error", action === "approve" ? "Failed to approve order replacement" : action === "reject" ? "Failed to reject order replacement" : "Failed to Mark Claim for Review", err.message); }
      finally { busy = false; form.querySelectorAll("button,input,textarea").forEach(i => i.disabled = false); }
    };
  };
  el.addEventListener("click", listener); return () => { disposed = true; el.removeEventListener("click", listener); modal?.close(); };
}
