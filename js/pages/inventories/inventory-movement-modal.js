import { html, toast } from "../../lib/dom.js";
import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { emit } from "../../tour/events.js";
import { bundleQuantityEditor, revisedQuantities, updateBundleQuantityEdit } from "../../components/bundle-quantity-editor.js";
import { openModal } from "../../components/modal.js";
import { confirm } from "../../components/confirm.js";
import { statusBadge } from "../../components/status-badge.js";
import { table, beforeUnload } from "./inventory-ui.js";
import { scanInput } from "./scan-input.js";
import { normalizeCode, summarize, resultModal } from "./stock-logic.js";
import { scanDraft } from "../../lib/scan-draft.js";
export function movementModal(direction, onDone) {
  const chain = { closed: false, current: null, child: null };
  const handoff = direction === "IN" ? scanDraft.get("adjustment-stock-in") : [];
  if (handoff.length) handoffToAdjustment(chain, direction, onDone, handoff[0], scanDraft.get("stock-in").length);
  else chain.current = openMovement(direction, onDone, chain, null);
  return { close() { chain.closed = true; chain.child?.close?.(); chain.current?.close?.(); } };
}
// S4: the Stock In bundle opened in Create Adjustment; on close return to Stock In with the rest.
async function handoffToAdjustment(chain, direction, onDone, bundle, remaining) {
  const { adjustmentModal } = await import("./adjustment-add-modal.js");
  if (chain.closed) return;
  chain.child = adjustmentModal(() => {}, { sources: [bundle], fromStockIn: true, remaining, onClosed: ({ saved, id } = {}) => {
    chain.child = null;
    if (chain.closed) return;
    chain.current = openMovement(direction, onDone, chain, saved && id ? { id } : null);
  } });
}
function openMovement(direction, onDone, chain, savedAdjustment = null) {
  const label = direction === "IN" ? "Stock In" : "Stock Out", flow = direction === "IN" ? "stock-in" : null;
  let selected = [], step = "scan", busy = false, scanner, scanAttempt = 0, latest = 0, itemPage = 1, disposed = false, pending = false, adjusting = false;
  const restored = flow ? scanDraft.get(flow) : [];
  selected = restored.slice(0, 100);
  const modal = openModal({ title: label.toUpperCase(), size: "xl", dismissible: false, body: "", footer: html`<button class="btn" data-variant="outline" data-back>Cancel</button><button class="btn" data-next data-tour="stock-web-next">Summary</button>` });
  const storedEdits = flow ? scanDraft.get(`${flow}-edits`) : [];
  const edits = Object.fromEntries((Array.isArray(storedEdits) ? storedEdits : []).filter(([id]) => selected.some(b => b.id === id)));
  const saveEdits = () => { if (flow) scanDraft.set(`${flow}-edits`, Object.entries(edits)); };
  const saveDraft = () => { if (flow) { scanDraft.set(flow, selected); saveEdits(); } };
  // S3: closing keeps the draft; it is removed only after a confirmed submit or explicit Clear All.
  const close = () => { if (!busy && !adjusting) { scanner?.destroy(); modal.close(); } };
  modal.el.addEventListener("cancel", e => { e.preventDefault(); close(); });
  modal.el.addEventListener("click", e => { if (e.target === modal.el) close(); });
  modal.closed.then(() => { disposed = true; scanner?.destroy(); window.removeEventListener("beforeunload", beforeUnload); });
  // S4: adjust a single scanned bundle, then reopen Stock In with the remaining list.
  const adjust = async bundle => {
    if (adjusting || !auth.has("inventory.repacking.create")) return;
    const others = selected.length - 1;
    if (!(await confirm({ title: "Adjust this bundle?", description: `${bundle.bundleCode} will be removed from this Stock In list and opened in Create Adjustment as the source bundle. The other ${others} ${others === 1 ? "bundle stays" : "bundles stay"} in the list.`, action: "Adjust", cancel: "Cancel", destructive: false }))) return;
    adjusting = true;
    selected = selected.filter(row => row.id !== bundle.id);
    delete edits[bundle.id];
    saveDraft();
    scanDraft.set("adjustment-stock-in", [{ ...bundle }]);
    scanner?.destroy(); modal.close();
    chain.current = null;
    handoffToAdjustment(chain, direction, onDone, bundle, selected.length);
  };
  // S5: Stock In summary groups per item + BC order + line and shows planned vs packed with the packing instruction.
  const summaryTable = revised => table({ rows: summarize(revised, direction), columns: direction === "IN"
    ? [{ title: "#", render: r => r._index+1 }, { title: "ITEM CODE", render: r => r.Item.itemCode }, { title: "ITEM NAME", render: r => r.ProductMaster.name }, { title: "BC ORDER / LINE", render: r => `${r.bcProdOrderNo || "—"}${r.bcProdOrderLineNo ? ` · ${r.bcProdOrderLineNo}` : ""}` }, { title: "BUNDLES", render: r => r.totalBundles }, { title: "PLANNED PCS", render: r => selected.filter(b => b.Item.id === r.Item.id && (b.bcProdOrderNo ?? "") === (r.bcProdOrderNo ?? "") && (b.bcProdOrderLineNo ?? "") === (r.bcProdOrderLineNo ?? "")).reduce((n, b) => n + b.piecesCount, 0) }, { title: "PACKED PCS", render: r => r.totalPcs }, { title: "PACKING INSTRUCTION", render: r => r.packingInstruction || "—" }]
    : [{ title: "#", render: r => r._index+1 }, { title: "PLANNING", render: r => r.ProductionPlanning?.code ?? r.Batch?.batchCode ?? "—" }, { title: "ITEM CODE", render: r => r.Item.itemCode }, { title: "ITEM NAME", render: r => r.ProductMaster.name }, { title: "TOTAL BUNDLES", render: r => r.totalBundles }, { title: "TOTAL PCS", render: r => r.totalPcs }] });
  function render() {
    if (disposed) return;
    scanner?.destroy();
    const revised = revisedQuantities(selected, edits);
    const planned = selected.reduce((n, b) => n + b.piecesCount, 0), packed = revised.reduce((n, b) => n + b.piecesCount, 0);
    const stats = direction === "IN"
      ? [["Total Bundles", selected.length], ["Total Planned", `${planned} pcs`], ["Total Packed", `${packed} pcs`]]
      : [["Total Bundles", selected.length], ["Total PCS", `${packed} pcs`]];
    const statsHtml = html`<div class="mb-4 flex flex-wrap items-center justify-between gap-3"><dl class="flex flex-wrap gap-x-6 gap-y-1">${stats.map(([term, value]) => html`<div><dt class="text-xs text-muted-foreground">${term}</dt><dd class="font-semibold" ${/Packed|PCS/.test(term) ? html`data-packed` : ""}>${value}</dd></div>`)}</dl>${direction === "IN" && selected.length && step === "scan" ? html`<button class="btn" data-variant="outline" data-size="sm" data-clear ${busy || adjusting ? "disabled" : ""}>Clear All</button>` : ""}</div>`;
    modal.body.innerHTML = html`${savedAdjustment && step === "scan" ? html`<div class="alert mb-3 flex flex-wrap items-center justify-between gap-2" data-variant="default"><span>Adjustment saved.</span><a class="btn" data-variant="outline" data-size="sm" href="#/inventories/adjustment/${savedAdjustment.id}" data-view-adjustment>View adjustment</a></div>` : ""}${statsHtml}${step === "unknown" ? html`<div class="alert" data-variant="destructive">Submission is unconfirmed. Review current stock, bundle status and movement history before starting another action. Current state alone cannot identify this request.</div>` : step === "scan" ? html`<div id="scan" data-tour="stock-web-scan"></div>` : html`<h3 class="font-semibold mb-3">Summary of ${label} Items</h3><div data-movement-summary>${summaryTable(revised)}</div>`}<h3 class="my-4 font-semibold">Item List</h3><div id="selected"></div><p id="submit-error" role="status" data-tour="stock-in-reason-error" class="text-destructive mt-3"></p>`;
    const columns = [{ title: "#", render: r => (itemPage-1)*10+r._index+1 }, { title: "BUNDLE CODE", render: r => r.bundleCode }, { title: "ITEM CODE", render: r => r.Item.itemCode }, { title: "ITEM NAME", render: r => r.ProductMaster.name }, { title: "PLANNING", render: r => r.ProductionPlanning?.code ?? r.Batch?.batchCode ?? "—" }, { title: "BC PRODUCTION ORDER NO.", render: r => r.bcProdOrderNo || "—" }, { title: "LANE", render: r => r.Lane?.laneCode ?? "-" }, { title: "PCS / BUNDLE", render: r => html`${r.piecesCount}${direction === "IN" && r.packingInstruction ? html`<p class="text-xs text-muted-foreground">${r.packingInstruction}</p>` : ""}${step === "summary" && direction === "IN" ? bundleQuantityEditor(r, edits[r.id], { max: Number.isFinite(r.maxPackedPieces) ? r.maxPackedPieces : null }) : ""}` }];
    if (step === "scan") {
      const canAdjust = direction === "IN" && auth.has("inventory.repacking.create");
      columns.push({ title: "ACTION", render: r => html`${canAdjust && ["QR_GENERATED", "IN_STOCK"].includes(r.status) ? html`<button class="btn mr-2" data-variant="outline" data-size="sm" data-adjust="${r.id}">Adjust</button>` : ""}<button class="btn" data-variant="destructive" data-size="sm" data-remove="${r.id}" aria-label="Remove bundle ${r.bundleCode}">Remove</button>` });
    }
    if (step === "unknown") columns.push({ title: "CURRENT BUNDLE STATUS", render: r => statusBadge(r.status) });
    modal.body.querySelector("#selected").innerHTML = table({ rows: selected.slice((itemPage-1)*10,itemPage*10), meta: {page:itemPage,pageSize:10,total:selected.length}, columns, empty: "Please scan the QR code on the bundle" });
    if (step === "scan") scanner = scanInput(modal.body.querySelector("#scan"), { placeholder: "Scan, type or paste a bundle code", onScan: async raw => { const attempt = ++scanAttempt; latest = attempt; pending = true;modal.footer.querySelector("[data-next]").disabled=true;try { const code = normalizeCode(raw); if (selected.length >= 100) throw new Error("A maximum of 100 bundles can be selected."); const bundle = await api.stock.lookupBundle(code);if(disposed)return;if (selected.some(b => b.id === bundle.id)) throw new Error("This bundle has already been scanned"); const accept = direction === "IN" ? ["QR_GENERATED", "STOCK_OUT"] : ["IN_STOCK"]; if (!accept.includes(bundle.status) || (direction === "IN" && bundle.validationLocked)) throw new Error(`Bundle ${bundle.bundleCode} cannot be stocked ${direction.toLowerCase()} from its current status (${bundle.status}). Eligible: ${accept.join(", ")}.`); selected.unshift(bundle); saveDraft(); render(); emit("stock:web-scan-added"); } catch (e) { if (attempt === latest) throw e; } finally {pending=false;if(!disposed)modal.footer.querySelector("[data-next]").disabled=!selected.length;} } });
    modal.body.querySelector("#selected").onclick=async e=>{const button=e.target.closest("[data-page]");if(button){itemPage=Number(button.dataset.page);return render();} const adjustId=e.target.closest("[data-adjust]")?.dataset.adjust; if(adjustId) return adjust(selected.find(r => r.id === adjustId)); const removeId=e.target.closest("[data-remove]")?.dataset.remove; if(removeId && await confirm({ title: "Remove Bundle", description: "Are you sure you want to remove this bundle from the list?", action: "Remove", cancel: "Cancel" })) { selected = selected.filter(r => r.id !== removeId); delete edits[removeId]; saveDraft(); itemPage=Math.min(itemPage,Math.max(1,Math.ceil(selected.length/10))); render(); } };
    modal.body.querySelector("[data-clear]")?.addEventListener("click", async () => { if (busy || pending) return; if (!(await confirm({ title: "Clear All", description: "Remove every scanned bundle from the list?", action: "Clear All", cancel: "Cancel" }))) return; selected = []; Object.keys(edits).forEach(id => delete edits[id]); itemPage = 1; saveDraft(); render(); });
    modal.footer.querySelector("[data-back]").textContent = step === "scan" ? "Cancel" : step === "unknown" ? "Close" : "Back";
    modal.footer.querySelector("[data-next]").textContent = step === "scan" ? "Summary" : step === "unknown" ? "Refresh Bundle Status" : `Confirm ${label}`;
    modal.footer.querySelector("[data-next]").disabled = selected.length === 0 || busy || pending;
    refreshValidity();
  }
  // S6: every edited bundle (any page) needs a whole count within the product maximum and a reason.
  const validity = () => {
    for (const bundle of selected) {
      const edit = edits[bundle.id];
      if (!edit) continue;
      const max = Number.isFinite(bundle.maxPackedPieces) ? bundle.maxPackedPieces : Infinity;
      const { piecesCount } = edit;
      if (!Number.isInteger(piecesCount) || piecesCount < 1) return "Enter a whole number of packed pieces for every adjusted bundle.";
      if (piecesCount > max) return "Packed pieces must be within the product maximum. Lower the packed count.";
      if (!edit.reason?.trim()) return "Enter a reason for changing the bundle quantity.";
    }
    return "";
  };
  const refreshValidity = () => { const error = validity(); const next = modal.footer.querySelector("[data-next]"); if (next && !busy && !pending && step === "summary") next.disabled = Boolean(error); modal.body.querySelector("#submit-error").textContent = error; };
  modal.body.oninput = event => {
    if (!updateBundleQuantityEdit(event, edits)) return;
    saveEdits();
    const revised = revisedQuantities(selected, edits);
    const packed = revised.reduce((sum, bundle) => sum + bundle.piecesCount, 0);
    modal.body.querySelector("dd[data-packed]").textContent = `${packed} pcs`;
    const editor = event.target.closest("[data-bundle-quantity]");
    if (editor) editor.querySelector("[data-packed-pcs]").textContent = revised.find(b => b.id === editor.dataset.bundleQuantity).piecesCount;
    const summaryHost = modal.body.querySelector("[data-movement-summary]");
    if (summaryHost) summaryHost.innerHTML = summaryTable(revised);
    refreshValidity();
  };
  modal.footer.querySelector("[data-back]").onclick = () => { if (busy) return; if (step === "summary") { step = "scan"; render(); } else close(); };
  modal.footer.querySelector("[data-next]").onclick = async () => {
    if (busy || pending) return; if (step === "scan") { step = "summary"; render(); emit("stock:web-summary"); return; }
    busy = true; window.addEventListener("beforeunload", beforeUnload); modal.footer.querySelectorAll("button").forEach(b => b.disabled = true); modal.body.querySelector("[data-clear]")?.setAttribute("disabled", "");
    try {
      if (step === "unknown") { let failed = 0; for (let i=0;i<selected.length;i+=5) await Promise.all(selected.slice(i,i+5).map(async (b,j) => { try { selected[i+j] = await api.stock.lookupBundle(b.bundleCode); } catch { failed++; } })); if (failed) toast("error", `${failed} bundle status reads failed. Unrefreshed rows retain their earlier preview; retry review.`); }
      else { const quantities = new Map(revisedQuantities(selected, edits).map(b => [b.id, b.piecesCount])), result = await api.stock.submitMovement(direction, selected.map(b=>b.id), undefined, edits), mapped = result.results.map(r=>({ ...r, bundleCode: selected.find(b=>b.id===r.bundleId)?.bundleCode, piecesCount: quantities.get(r.bundleId) })); busy = false; if (flow) { scanDraft.clear(flow); scanDraft.clear(`${flow}-edits`); } close(); resultModal({ type: direction === "IN" ? "stock-in" : "stock-out", state: !result.failedCount ? "success" : !result.successCount ? "failed" : "partial", successItems: mapped.filter(r=>r.status==="SUCCESS"), failedItems: mapped.filter(r=>r.status==="FAILED") }); emit("stock:web-receipt", { success: !result.failedCount }); await onDone(); return; }
    } catch (err) { if (err.unknown) { step = "unknown"; render(); } else modal.body.querySelector("#submit-error").textContent = err.message || `Failed to ${label.toLowerCase()}`; }
    finally { busy = false; window.removeEventListener("beforeunload", beforeUnload); modal.footer.querySelectorAll("button").forEach(b => b.disabled = false); if (step === "unknown") render(); }
  };
  render(); return { close() { disposed = true;scanner?.destroy(); window.removeEventListener("beforeunload", beforeUnload); modal.close(); } };
}
