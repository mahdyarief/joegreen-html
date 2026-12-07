import { api } from "../../api.js";
import { undoReasons } from "../../api/stock-movement-actions.js";
import { openModal } from "../../components/modal.js";
import { html, toast } from "../../lib/dom.js";
import { emit } from "../../tour/events.js";

export function openStockUndo(id, onSaved) {
  const modal = openModal({ title: "Undo Stock Movement", size: "sm", dismissible: false,
    body: html`<div data-undo-preview>Loading preview…</div>`,
    footer: html`<button class="btn" type="button" data-variant="outline" data-cancel>Cancel</button>
      <button class="btn" type="submit" form="stock-undo-form" data-tour="stock-post-undo" disabled>Post Undo</button>`,
  });
  const preview = modal.body.querySelector("[data-undo-preview]");
  const submit = modal.footer.querySelector('[type="submit"]');
  const cancel = modal.footer.querySelector("[data-cancel]");
  cancel.onclick = () => modal.close();
  api.stock.undoPreview(id).then(({ movement, undo, eligibility }) => {
    if (!preview.isConnected) return;
    if (!eligibility.canUndo) {
      preview.textContent = eligibility.blockedReasonMessage;
      return;
    }
    preview.innerHTML = html`<form id="stock-undo-form" class="flex flex-col gap-4">
      <p>${movement.movementCode} · ${undo.movementType === "IN" ? "+" : "−"}${undo.qty} pcs.
        Stock changes from ${undo.qtyBefore} to ${undo.qtyAfter} pcs.</p>
      <label class="field"><span class="label">Reason</span><select name="reason" class="select h-9" required data-tour="stock-undo-reason">
        <option value="">Select a reason</option>
        ${Object.entries(undoReasons).map(([code, label]) => html`<option value="${code}">${label}</option>`)}
      </select></label>
      <label class="field"><span class="label">Optional undo note</span><textarea class="textarea" name="note" maxlength="255"></textarea></label>
      <p data-error class="text-sm text-destructive" role="alert"></p>
    </form>`;
    const form = preview.querySelector("form");
    form.elements.reason.onchange = () => { submit.disabled = !form.elements.reason.value; };
    form.onsubmit = async event => {
      event.preventDefault();
      submit.disabled = cancel.disabled = true;
      try {
        const undo = await api.stock.undoStockMovement({ stockMovementId: movement.id, reasonCode: form.elements.reason.value, note: form.elements.note.value });
        modal.close();
        toast("success", "Stock movement undone");
        await onSaved();
        emit("stock:undone", { id: undo.id });
      } catch (error) {
        form.querySelector("[data-error]").textContent = error.message;
        cancel.disabled = false;
      }
    };
  }).catch(error => { if (preview.isConnected) preview.textContent = error.message; });
  return modal;
}
