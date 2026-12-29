// stock-in/review.tsx and stock-out/review.tsx: scan summary, compact bundle rows, confirm, then the receipt sheet.
import { html, systemBar, icon, button, bottomBar, bundleRow, emptyState, dialog, fmt, frame } from "../ui.js";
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

// PM-INV-01: Stock In groups by item + planning, or item + BC order + line without a planning; Stock Out by item only.
function groups(list, bc) {
  const map = new Map();
  for (const b of list) {
    const key = !bc ? b.itemCode : b.planId ? `${b.itemCode}|${b.planId}` : `${b.itemCode}|${b.bcPo}|${b.bcLine}`;
    const g = map.get(key) ?? { ...b, pcs: 0, count: 0, bcs: new Set(), packings: new Set() };
    g.pcs += b.piecesCount; g.count += 1; map.set(key, g);
    g.bcs.add(`${b.bcPo ?? "-"}${b.bcLine ? " · " + b.bcLine : ""}`);
    if (b.packingInstruction) g.packings.add(b.packingInstruction);
  }
  return [...map.values()];
}

function receipt(flow, results, onDone) {
  const f = FLOW[flow], ok = results.filter(r => r.status === "SUCCESS").length, failed = results.length - ok;
  const tone = failed === 0 ? ["bg-green-50 border-green-200", "checkmark-circle", "text-green-600"] : ok === 0 && flow === "stock-in" ? ["bg-red-50 border-red-200", "close-circle", "text-red-600"] : ["bg-amber-50 border-amber-500/40", "warning", "text-amber-500"];
  const title = flow === "stock-in" ? (failed === 0 ? "Stock in Done" : ok === 0 ? "Stock in Not Completed" : "Stock in Partially Completed") : "Stock out Done";
  const sub = ok === 0 && flow === "stock-in" ? "No bundles were stocked in. Review the reasons below." : `Your ${flow === "stock-in" ? "stock in" : "stock out"} process is done. ${failed ? "Successfully processed and rejected items are listed below." : "Successfully processed items are listed below."}`;
  const el = document.createElement("div");
  el.className = "receipt absolute inset-0 z-40 flex flex-col bg-neutral-10";
  el.dataset.flow = flow;
  el.innerHTML = html`${systemBar}<header class="stack-title justify-between pl-4"><h2 class="text-lg font-bold uppercase">${f.receipt}</h2><button type="button" class="flex size-10 items-center justify-center" aria-label="Close" data-done>${icon("close", "text-2xl")}</button></header>
    <div class="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pt-1 pb-4">
      <div class="flex gap-3 rounded-xl border p-3.5 ${tone[0]}">${icon(tone[1], `text-2xl ${tone[2]}`)}<div><p class="text-[17px] font-bold">${title}</p><p class="text-[13px] text-neutral-90">${sub}</p></div></div>
      <div class="grid grid-cols-3 gap-2">${[["Total", results.length], ["Completed", ok], ["Failed", failed]].map(([l, n]) => html`<div class="rounded-lg border border-neutral-20 bg-white p-3 text-center"><p class="text-xs text-neutral-50">${l}</p><p class="text-xl font-bold tabular-nums ${l === "Failed" && n ? "text-red-600" : ""}">${n}</p></div>`)}</div>
      <h3 class="caption">Stock list (${results.length})</h3>
      <div class="panel">${results.map((r, i) => html`<div class="border-b border-neutral-20 px-3 py-3 last:border-0">
        <div class="flex items-center gap-2"><span class="row-number">${results.length - i}</span>
          <div class="min-w-0 flex-1 text-sm"><b class="wrap-anywhere">${r.bundleCode}</b><p class="text-xs text-neutral-60">${fmt(r.piecesCount)} pcs${r.quantityChange ? ` · Returned to SO ${r.quantityChange.returnedPcs} PCS` : ""}</p></div>
          <span class="pill dot ${r.status === "SUCCESS" ? "" : "failed"}">${r.status === "SUCCESS" ? "Completed" : "Failed"}</span></div>
        ${r.status === "SUCCESS" ? "" : html`<p class="caption ml-9 mt-2">Reason</p><p class="ml-9 text-[13px]">${r.reasonMessage ?? REASON[r.reason] ?? "We couldn't process this bundle. Please contact the admin."}</p>`}</div>`)}</div>
    </div>
    <div class="action-bar" data-done data-tour="mobile-receipt-done">${button("Done")}</div>`;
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
    return html`<div class="grid ${f.bc ? "grid-cols-3" : "grid-cols-2"} gap-2 rounded-2xl bg-neutral-90 p-3.5 text-white">
      ${stats.map(([l, v]) => html`<div><p class="text-[11px] uppercase tracking-wide text-neutral-30">${l}</p><p class="mt-0.5 text-lg font-bold">${v}</p></div>`)}</div>
      <div class="panel mt-3 p-3.5"><p class="caption">Summary Breakdown</p>
        ${groups(revised, f.bc).map(g => html`<div class="mt-2 flex gap-2 text-xs">
          <div class="min-w-0 flex-1 space-y-0.5"><b class="text-sm wrap-anywhere">${g.itemCode ?? "No Code"}</b>
            <p class="text-neutral-60">${g.productName ?? "Unknown Product"}</p>
            ${f.bc && g.planCode ? html`<p class="font-semibold">Planning: ${g.planCode}</p>` : ""}
            <p class="text-neutral-60 wrap-anywhere">${f.bc ? `BC: ${[...g.bcs].join(", ")}` : g.spec ?? ""}</p>
            ${f.bc && g.packings.size ? html`<b>Packing: ${[...g.packings].join(", ")}</b>` : ""}</div>
          <div class="h-fit rounded-lg border border-neutral-20 bg-neutral-10 px-3 py-1.5 text-right"><b class="text-sm">${fmt(g.pcs)} pcs</b><p class="text-neutral-60">${g.count} ${g.count === 1 ? "bundle" : "bundles"}</p></div>
        </div>`)}</div>`;
  };
  // SYNC-05: the packed count is edited per bundle; the existing editor opens behind "Change quantity".
  const rowDetails = bundle => {
    if (!f.bc || !bundle.canChangeQuantity) return "";
    const changed = packedPieces(bundle) !== bundle.piecesCount;
    return html`<div class="packed-details ml-9">
      <p data-packed-line="${bundle.id}" class="text-xs ${changed ? "font-semibold text-amber-800" : "text-neutral-60"}">${packedLine(bundle)}</p>
      <details class="mt-1" ${edits[bundle.id] ? "open" : ""}>
        <summary class="cursor-pointer list-none text-[13px] font-semibold text-green-600" data-tour="stock-change-quantity">Adjust quantity</summary>
        <div class="mt-2">${bundleQuantityEditor(bundle, edits[bundle.id], { mobile: true })}
          <p class="mt-1 text-xs text-red-600" role="alert" data-reason-error hidden>Enter a reason for changing the bundle quantity.</p></div>
      </details></div>`;
  };
  const body = () => list.length ? html`<div class="space-y-3 px-4 pt-1 pb-4"><div data-review-totals>${totals()}</div><p class="caption">Bundle Details</p>
    <div class="overflow-hidden rounded-xl border border-neutral-20 bg-white">${list.map((bundle, i) => bundleRow(bundle, list.length - i, { packing: f.bc, details: rowDetails(bundle) }))}</div></div>`
    : emptyState("document-text-outline", "No bundles to review.", html`<div class="w-40" data-goback>${button("Go Back", { size: "sm" })}</div>`);
  return {
    title: f.title, back: f.back,
    body: body(),
    bottom: list.length ? bottomBar(html`<div data-confirm data-tour="mobile-stock-confirm">${button(f.confirm)}</div>`) : "",
    mount(root) {
      const screen = root.querySelector("#screen");
      const updateValidity = () => {
        let invalid = false;
        for (const editor of screen.querySelectorAll("[data-bundle-quantity]")) {
          const change = edits[editor.dataset.bundleQuantity];
          const missing = change && !change.reason?.trim();
          editor.closest("details").querySelector("[data-reason-error]").hidden = !missing;
          editor.querySelector("[data-quantity-reason]").setAttribute("aria-invalid", String(Boolean(missing)));
          if (missing || !editor.querySelector("[data-actual-pcs]").validity.valid) invalid = true;
        }
        const confirm = root.querySelector("[data-confirm] button");
        if (confirm) confirm.disabled = invalid;
      };
      updateValidity();
      root.addEventListener("input", event => {
        if (!updateBundleQuantityEdit(event, edits)) return;
        saveDraft();
        updateValidity();
        root.querySelector("[data-review-totals]").innerHTML = totals();
        const editor = event.target.closest("[data-bundle-quantity]");
        const line = editor && screen.querySelector(`[data-packed-line="${editor.dataset.bundleQuantity}"]`);
        const bundle = editor && list.find(row => row.id === editor.dataset.bundleQuantity);
        if (line && bundle) {
          const changed = packedPieces(bundle) !== bundle.piecesCount;
          line.textContent = packedLine(bundle);
          line.className = `text-xs ${changed ? "font-semibold text-amber-800" : "text-neutral-60"}`;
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
          updateValidity();
          if (!list.length) root.querySelector("#bottom")?.remove();
        }
        if (e.target.closest("[data-confirm] button")) {
          if (!validatePackedPieces(screen, edits)) return;
          const slot = root.querySelector("[data-confirm]"); slot.innerHTML = button("Processing...", { loading: true });
          try {
            const results = await submitStock(ctx.flow, list.map(b => b.bundleCode), edits);
            ctx.drafts.clear(ctx.flow);
            const quantities = new Map(list.map(b => [b.bundleCode, packedPieces(b)]));
            receipt(ctx.flow, results.map(r => ({ ...r, piecesCount: quantities.get(r.bundleCode) })), () => { ctx.leave(f.back); emit("stock:receipt-closed", { flow: ctx.flow, success: results.some(row => row.status === "SUCCESS") }); });
          } catch { slot.innerHTML = button(f.confirm); dialog("Submission Failed", f.fail); }
        }
      });
    },
  };
}
