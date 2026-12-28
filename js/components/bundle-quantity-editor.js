import { html } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

function impact(planned, actual, linked) {
  if (!Number.isInteger(actual) || actual < 1) return "";
  const returned = linked ? Math.max(0, planned - actual) : 0;
  return `Inventory +${actual} PCS · Return to SO ${returned} PCS`;
}

export function bundleQuantityEditor(bundle, edit, { mobile = false, max } = {}) {
  if (!bundle.canChangeQuantity) return "";
  const control = mobile ? "w-full rounded-lg border border-neutral-30 px-3 py-2" : "input h-9 w-full";
  const field = mobile ? "block space-y-1 text-sm font-medium" : "grid gap-1 text-sm font-medium";
  const actual = edit ? (Number.isFinite(edit.piecesCount) ? edit.piecesCount : "") : bundle.piecesCount;
  const hasMax = Number.isFinite(mobile ? bundle.maxPackedPieces : max);
  const preview = html`<p class="text-xs font-medium" aria-live="polite" data-impact data-so="${bundle.linkedToSo ? "yes" : "no"}">${impact(bundle.piecesCount, actual, bundle.linkedToSo)}</p>`;
  const packed = html`<label class="${field}">Packed pieces
    <input class="${control}" type="number" inputmode="numeric" step="1" min="1" ${hasMax ? html`max="${mobile ? bundle.maxPackedPieces : max}"` : ""}
      required data-actual-pcs data-tour="stock-actual-pcs" value="${actual}">
  </label>`;
  // D2: the mobile redesign calls it "Reason for quantity change"; the web keeps "Reason for adjustment".
  const reason = html`<label class="${field}" ${mobile ? html`data-packed-reason ${edit ? "" : "hidden"}` : ""}>${mobile ? "Reason for quantity change" : "Reason for adjustment"}
      <input class="${control}" type="text" data-quantity-reason data-tour="stock-quantity-reason" value="${edit?.reason ?? ""}">
    </label>`;
  if (mobile) return html`<div class="mt-3 space-y-3 border-t border-neutral-20 pt-3"
    data-bundle-quantity="${bundle.id}" data-original-pcs="${bundle.piecesCount}">
      <div class="grid grid-cols-2 items-start gap-3">
        <div class="space-y-1 text-sm"><p>Planned pieces</p><strong class="tabular-nums">${bundle.piecesCount}</strong>
          ${hasMax ? html`<p class="text-xs text-neutral-60">Maximum ${bundle.maxPackedPieces} per bundle</p>` : ""}
        </div>
        ${packed}
      </div>
      ${reason}
    ${preview}
    </div>`;
  return html`<details class="group space-y-2" data-bundle-quantity="${bundle.id}" data-original-pcs="${bundle.piecesCount}">
    <summary class="flex cursor-pointer list-none items-center gap-1 text-sm font-semibold" data-tour="stock-adjust-quantity">Custom quantity${icon("chevronDown", 'class="size-4 shrink-0 text-muted-foreground group-open:rotate-180"')}</summary>
    <p class="text-xs text-muted-foreground" data-planned-line>Planned ${bundle.piecesCount} pcs · packed <span data-packed-pcs>${actual}</span> pcs${hasMax ? ` · maximum ${max} per bundle` : ""}</p>
    <div class="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">${packed}${reason}</div>
    ${preview}
  </details>`;
}

export function updateBundleQuantityEdit(event, edits) {
  const editor = event.target.closest("[data-bundle-quantity]");
  if (!editor) return false;
  const id = editor.dataset.bundleQuantity;
  const input = editor.querySelector("[data-actual-pcs]");
  const piecesCount = input.valueAsNumber;
  const preview = editor.querySelector("[data-impact]");
  preview.textContent = input.validity.rangeOverflow ? "" : impact(Number(editor.dataset.originalPcs), piecesCount, preview.dataset.so === "yes");
  if (piecesCount === Number(editor.dataset.originalPcs)) delete edits[id];
  else edits[id] = { piecesCount, reason: editor.querySelector("[data-quantity-reason]").value };
  const reason = editor.querySelector("[data-packed-reason]");
  if (reason) {
    reason.hidden = !edits[id];
    reason.querySelector("input").setCustomValidity("");
  } else {
    // Web: explain a missing reason inline (Confirm lock is computed by the movement modal).
    const note = editor.querySelector("[data-quantity-reason]");
    const missing = Boolean(edits[id]) && !(edits[id]?.reason ?? "").trim();
    note.setCustomValidity(missing ? "Enter a reason for changing the bundle quantity." : "");
  }
  return true;
}

export const revisedQuantities = (bundles, edits) => bundles.map(bundle => {
  const actual = edits[bundle.id]?.piecesCount;
  return Number.isInteger(actual) && actual > 0 ? { ...bundle, piecesCount: actual } : bundle;
});
