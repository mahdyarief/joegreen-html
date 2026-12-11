// stock-in/review.tsx and stock-out/review.tsx: scan summary, compact bundle rows, confirm, then the receipt sheet.
import { html, icon, button, bottomBar, bundleRow, emptyState, dialog, fmt, frame } from "../ui.js";
import { emit } from "../../js/tour/events.js";
import { bundleQuantityEditor, revisedQuantities, updateBundleQuantityEdit } from "../../js/components/bundle-quantity-editor.js";
import { submitStock } from "../data.js";

const FLOW = {
  "stock-in": { title: "Review Stock In", confirm: "Confirm Stock In", receipt: "STOCK IN RECEIPT", back: "/stock-in", bc: true, fail: "Failed to process stock in." },
  "stock-out": { title: "Review Stock Out", confirm: "Confirm Stock Out", receipt: "STOCK OUT RECEIPT", back: "/stock-out", bc: false, fail: "Failed to process stock out." },
};
// Receipt failure reasons (scanner src/constants/messages.ts).
const REASON = {
  ALREADY_IN_STOCK: "This bundle is already in stock.", INVALID_STATUS: "This bundle cannot be stocked in from its current status.",
  NOT_FOUND: "Bundle not found. Please check the QR code and try again.", BC_MAPPING_INCOMPLETE: "This bundle is missing production data. Please contact the admin.",
  BC_PC_UOM_MISSING: "This item is missing PC unit setup. Please contact the admin.", SYSTEM_ERROR: "Something went wrong while processing this bundle. Please try again.",
  BUNDLE_NOT_FOUND: "Bundle not found. Please check the QR code and try again.", INVALID_BUNDLE_STATUS: "This bundle is not available for stock out.",
};

// Stock In groups by item + BC order + line; Stock Out by item only.
function groups(list, bc) {
  const map = new Map();
  for (const b of list) {
    const key = bc ? `${b.itemCode}|${b.bcPo}|${b.bcLine}` : b.itemCode;
    const g = map.get(key) ?? { ...b, pcs: 0, count: 0 };
    g.pcs += b.piecesCount; g.count += 1; map.set(key, g);
  }
  return [...map.values()];
}

function receipt(flow, results, onDone) {
  const f = FLOW[flow], ok = results.filter(r => r.status === "SUCCESS").length, failed = results.length - ok;
  const tone = failed === 0 ? ["bg-green-50 border-green-200", "checkmark-circle", "text-green-600"] : ok === 0 && flow === "stock-in" ? ["bg-red-50 border-red-200", "close-circle", "text-red-600"] : ["bg-amber-50 border-amber-500/40", "warning", "text-amber-500"];
  const title = flow === "stock-in" ? (failed === 0 ? "Stock in Done" : ok === 0 ? "Stock in Not Completed" : "Stock in Partially Completed") : "Stock out Done";
  const sub = ok === 0 && flow === "stock-in" ? "No bundles were stocked in. Review the reasons below." : `Your ${flow === "stock-in" ? "stock in" : "stock out"} process is done. ${failed ? "Successfully processed and rejected items are listed below." : "Successfully processed items are listed below."}`;
  const el = document.createElement("div");
  el.className = "absolute inset-0 z-40 flex flex-col bg-neutral-10";
  el.innerHTML = html`<header class="flex h-14 shrink-0 items-center justify-between border-b border-neutral-20 bg-white px-4"><h2 class="text-lg font-bold uppercase">${f.receipt}</h2><button type="button" class="flex size-10 items-center justify-center" aria-label="Close" data-done>${icon("close", "text-2xl")}</button></header>
    <div class="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
      <div class="flex gap-3 rounded-xl border p-4 ${tone[0]}">${icon(tone[1], `text-3xl ${tone[2]}`)}<div><p class="font-bold">${title}</p><p class="text-sm text-neutral-70">${sub}</p></div></div>
      <div class="grid grid-cols-3 gap-2">${[["Total", results.length], ["Completed", ok], ["Failed", failed]].map(([l, n]) => html`<div class="rounded-lg border border-neutral-20 bg-white p-3 text-center"><p class="text-xs text-neutral-50">${l}</p><p class="text-xl font-bold tabular-nums">${n}</p></div>`)}</div>
      <h3 class="font-bold">Stock list (${results.length})</h3>
      <div class="overflow-hidden rounded-xl border border-neutral-20 bg-white">${results.map((r, i) => html`<div class="border-b border-neutral-20 p-4 last:border-0">
        <div class="flex items-center gap-2"><span class="w-5 shrink-0 text-right text-sm font-bold tabular-nums text-neutral-50">${i + 1}</span>${icon("cube-outline", "text-lg text-neutral-60")}<p class="min-w-0 flex-1 font-bold wrap-anywhere">${r.bundleCode}</p>
        <span class="rounded-full border px-3 py-1 text-xs font-bold ${r.status === "SUCCESS" ? "border-green-600 text-green-600" : "border-red-500 text-red-500"}">${r.status === "SUCCESS" ? "Completed" : "Failed"}</span></div>
        ${r.status === "SUCCESS" ? "" : html`<p class="ml-7 mt-2 text-xs font-bold uppercase text-neutral-50">Reason</p><p class="ml-7 text-sm text-neutral-70">${r.reasonMessage ?? REASON[r.reason] ?? "We couldn't process this bundle. Please contact the admin."}</p>`}</div>`)}</div>
    </div>
    <div class="border-t border-neutral-20 bg-white p-4" data-done data-tour="mobile-receipt-done">${button("Done")}</div>`;
  el.addEventListener("click", e => { if (e.target.closest("[data-done]")) { el.remove(); onDone(); } });
  frame().append(el);
}

function validatePackedPieces(screen, edits) {
  for (const editor of screen.querySelectorAll("[data-bundle-quantity]")) {
    if (!edits[editor.dataset.bundleQuantity]) continue;
    const packed = editor.querySelector("[data-actual-pcs]");
    if (!packed.reportValidity()) return false;
    const reason = editor.querySelector("[data-quantity-reason]");
    reason.setCustomValidity(reason.value.trim() ? "" : "Enter a reason for changing the bundle quantity.");
    if (!reason.reportValidity()) return false;
  }
  return true;
}

export default function Review(ctx) {
  const f = FLOW[ctx.flow];
  let list = ctx.drafts.get(ctx.flow);
  const edits = Object.fromEntries(list.filter(bundle => bundle.canChangeQuantity && bundle.quantityEdit)
    .map(bundle => [bundle.id, bundle.quantityEdit]));
  const saveDraft = () => ctx.drafts.set(ctx.flow, list.map(bundle => ({ ...bundle, quantityEdit: edits[bundle.id] })));
  const packedPieces = bundle => Number.isInteger(edits[bundle.id]?.piecesCount) && edits[bundle.id].piecesCount > 0 ? edits[bundle.id].piecesCount : bundle.piecesCount;
  const packedLine = bundle => `Planned ${fmt(bundle.piecesCount)} pcs · packed ${fmt(packedPieces(bundle))} pcs`;
  const totals = () => {
    const revised = revisedQuantities(list, edits);
    const planned = list.reduce((sum, b) => sum + b.piecesCount, 0);
    const packed = revised.reduce((sum, b) => sum + b.piecesCount, 0);
    const stats = f.bc
      ? [["Total Bundles", fmt(revised.length)], ["Total Planned", `${fmt(planned)} pcs`], ["Total Packed", `${fmt(packed)} pcs`]]
      : [["Total Bundles", fmt(revised.length)], ["Total Quantity", `${fmt(packed)} pcs`]];
    return html`<div class="overflow-hidden rounded-xl border border-neutral-20">
      <div class="grid ${stats.length === 3 ? "grid-cols-3" : "grid-cols-2"} gap-3 bg-neutral-90 p-4 text-white">${stats.map(([l, v]) => html`<div><p class="text-[10px] uppercase leading-tight tracking-wide text-neutral-40">${l}</p><p class="text-xl font-bold tabular-nums">${v}</p></div>`)}</div>
      <div class="bg-white p-4"><p class="mb-2 text-sm font-bold uppercase text-neutral-50">Summary Breakdown</p>
        ${groups(revisedQuantities(list, edits), f.bc).map(g => html`<div class="border-t border-neutral-20 py-3 first:border-0"><div class="flex gap-3"><div class="min-w-0 flex-1"><p class="font-bold">${g.itemCode ?? "No Code"}</p><p class="text-sm text-neutral-60">${g.productName ?? "Unknown Product"}</p><p class="text-xs text-neutral-50">${g.spec ?? ""}</p>
          ${f.bc && g.packingInstruction ? html`<p class="mt-0.5 text-sm font-semibold">Packing: ${g.packingInstruction}</p>` : ""}</div>
          <div class="h-fit rounded-lg border border-neutral-20 bg-neutral-10 px-3 py-1.5 text-right"><p class="font-bold tabular-nums">${fmt(g.pcs)} pcs</p><p class="text-xs text-neutral-60">${g.count} ${g.count === 1 ? "bundle" : "bundles"}</p></div></div>
          ${f.bc ? html`<div class="mt-2 grid grid-cols-2 gap-x-3 text-sm"><p class="wrap-anywhere"><span class="block text-xs uppercase text-neutral-50">BC Production Order</span><span class="font-semibold">${g.bcPo ?? "-"}</span></p><p><span class="block text-xs uppercase text-neutral-50">BC Prod. Line</span><span class="font-semibold">${g.bcLine ?? "-"}</span></p></div>` : ""}</div>`)}</div></div>`;
  };
  // SYNC-05: the packed count is edited per bundle; the existing editor opens behind "Change quantity".
  const rowDetails = bundle => {
    if (!f.bc || !bundle.canChangeQuantity) return "";
    const changed = packedPieces(bundle) !== bundle.piecesCount;
    return html`<div class="ml-9 mt-1">
      <p data-packed-line="${bundle.id}" class="text-sm ${changed ? "font-semibold text-amber-800" : "text-neutral-60"}">${packedLine(bundle)}</p>
      <details class="mt-1" ${edits[bundle.id] ? "open" : ""}>
        <summary class="cursor-pointer text-sm font-semibold text-green-600" data-tour="stock-change-quantity">Change quantity</summary>
        <div class="mt-2">${bundleQuantityEditor(bundle, edits[bundle.id], { mobile: true })}</div>
      </details></div>`;
  };
  const body = () => list.length ? html`<div class="space-y-4 p-4"><div data-review-totals>${totals()}</div><p class="text-sm font-bold uppercase tracking-wider text-neutral-50">Bundle Details</p>
    <div class="overflow-hidden rounded-xl border border-neutral-20 bg-white">${list.map((bundle, i) => bundleRow(bundle, list.length - i, { packing: f.bc, details: rowDetails(bundle) }))}</div></div>`
    : emptyState("document-text-outline", "No bundles to review.", html`<div class="w-40" data-goback>${button("Go Back", { size: "sm" })}</div>`);
  return {
    title: f.title, back: f.back,
    body: body(),
    bottom: list.length ? bottomBar(html`<div data-confirm data-tour="mobile-stock-confirm">${button(f.confirm)}</div>`) : "",
    mount(root) {
      const screen = root.querySelector("#screen");
      root.addEventListener("input", event => {
        if (!updateBundleQuantityEdit(event, edits)) return;
        saveDraft();
        root.querySelector("[data-review-totals]").innerHTML = totals();
        const editor = event.target.closest("[data-bundle-quantity]");
        const line = editor && screen.querySelector(`[data-packed-line="${editor.dataset.bundleQuantity}"]`);
        const bundle = editor && list.find(row => row.id === editor.dataset.bundleQuantity);
        if (line && bundle) {
          const changed = packedPieces(bundle) !== bundle.piecesCount;
          line.textContent = packedLine(bundle);
          line.className = `text-sm ${changed ? "font-semibold text-amber-800" : "text-neutral-60"}`;
        }
      });
      root.addEventListener("click", async e => {
        if (e.target.closest("[data-goback]")) return ctx.back(f.back);
        const rm = e.target.closest("[data-remove]");
        if (rm && await dialog("Remove Bundle", "Are you sure you want to remove this bundle from the list?", [{ label: "Cancel", value: false }, { label: "Remove", value: true, destructive: true }])) {
          const removed = list.find(bundle => bundle.bundleCode === rm.dataset.remove);
          list = list.filter(bundle => bundle !== removed);
          if (removed) delete edits[removed.id];
          saveDraft();
          screen.innerHTML = body();
          if (!list.length) root.querySelector("#bottom")?.remove();
        }
        if (e.target.closest("[data-confirm] button")) {
          if (!validatePackedPieces(screen, edits)) return;
          const slot = root.querySelector("[data-confirm]"); slot.innerHTML = button("Processing...", { loading: true });
          try {
            const results = await submitStock(ctx.flow, list.map(b => b.bundleCode), edits);
            ctx.drafts.clear(ctx.flow);
            receipt(ctx.flow, results, () => { ctx.leave(f.back); emit("stock:receipt-closed", { flow: ctx.flow, success: results.some(row => row.status === "SUCCESS") }); });
          } catch { slot.innerHTML = button(f.confirm); dialog("Submission Failed", f.fail); }
        }
      });
    },
  };
}
