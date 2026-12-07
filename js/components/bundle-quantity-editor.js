import { html } from "../lib/dom.js";

export function bundleQuantityEditor(bundle, edit, { mobile = false } = {}) {
  if (!bundle.canChangeQuantity) return "";
  const control = mobile ? "w-full rounded-lg border border-neutral-30 px-3 py-2" : "input h-9 w-full";
  return html`<details class="mt-2 space-y-2" data-bundle-quantity="${bundle.id}" data-original-pcs="${bundle.piecesCount}">
    <summary class="cursor-pointer text-sm font-semibold" data-tour="stock-adjust-quantity">Adjust quantity</summary>
    <label class="block text-sm">Packed pieces
      <input class="${control}" type="number" step="1" min="1" data-actual-pcs data-tour="stock-actual-pcs"
        value="${edit?.piecesCount ?? bundle.piecesCount}">
    </label>
    <label class="block text-sm">Reason for adjustment
      <input class="${control}" type="text" data-quantity-reason data-tour="stock-quantity-reason" value="${edit?.reason ?? ""}">
    </label>
  </details>`;
}

export function updateBundleQuantityEdit(event, edits) {
  const editor = event.target.closest("[data-bundle-quantity]");
  if (!editor) return false;
  const id = editor.dataset.bundleQuantity;
  const input = editor.querySelector("[data-actual-pcs]");
  const piecesCount = input.valueAsNumber;
  if (piecesCount === Number(editor.dataset.originalPcs)) delete edits[id];
  else edits[id] = { piecesCount, reason: editor.querySelector("[data-quantity-reason]").value };
  return true;
}

export const revisedQuantities = (bundles, edits) => bundles.map(bundle => {
  const actual = edits[bundle.id]?.piecesCount;
  return Number.isInteger(actual) && actual > 0 ? { ...bundle, piecesCount: actual } : bundle;
});
