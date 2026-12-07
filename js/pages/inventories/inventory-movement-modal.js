import { html, toast } from "../../lib/dom.js";
import { api } from "../../api.js";
import { emit } from "../../tour/events.js";
import { bundleQuantityEditor, revisedQuantities, updateBundleQuantityEdit } from "../../components/bundle-quantity-editor.js";
import { openModal } from "../../components/modal.js";
import { statusBadge } from "../../components/status-badge.js";
import { table, beforeUnload } from "./inventory-ui.js";
import { scanInput } from "./scan-input.js";
import { normalizeCode, summarize, resultModal } from "./stock-logic.js";
export function movementModal(direction, onDone) {
  const label = direction === "IN" ? "Stock In" : "Stock Out"; let selected = [], step = "scan", busy = false, scanner, scanAttempt = 0, latest = 0, itemPage = 1, disposed = false, pending = false;
  const modal = openModal({ title: label.toUpperCase(), size: "xl", dismissible: false, body: "", footer: html`<button class="btn" data-variant="outline" data-back>Cancel</button><button class="btn" data-next data-tour="stock-web-next">Summary</button>` });
  const edits = {};
  const close = () => { if (!busy) { scanner?.destroy(); modal.close(); } };
  modal.el.addEventListener("cancel", e => { e.preventDefault(); close(); }); modal.el.addEventListener("click", e => { if (e.target === modal.el) close(); }); modal.closed.then(() => { disposed = true; scanner?.destroy(); window.removeEventListener("beforeunload", beforeUnload); });
  function render() {
    if (disposed) return;
    scanner?.destroy();
    modal.body.innerHTML = html`<p class="mb-4">Total Bundles: ${selected.length} / 100 · Total PCS: <span data-total-pcs>${revisedQuantities(selected, edits).reduce((n,b) => n+b.piecesCount,0)}</span></p>${step === "unknown" ? html`<div class="alert" data-variant="destructive">Submission is unconfirmed. Review current stock, bundle status and movement history before starting another action. Current state alone cannot identify this request.</div>` : step === "scan" ? html`<div id="scan" data-tour="stock-web-scan"></div>` : html`<h3 class="font-semibold mb-3">Summary of ${label} Items</h3><div data-movement-summary>${table({ rows: summarize(revisedQuantities(selected, edits)), columns: [{ title: "#", render: r => r._index+1 }, { title: "PLANNING", render: r => r.ProductionPlanning?.code ?? r.Batch?.batchCode ?? "—" }, { title: "ITEM CODE", render: r => r.Item.itemCode }, { title: "ITEM NAME", render: r => r.ProductMaster.name }, { title: "TOTAL BUNDLES", render: r => r.totalBundles }, { title: "TOTAL PCS", render: r => r.totalPcs }] })}</div>`}<h3 class="my-4 font-semibold">Item List</h3><div id="selected"></div><p id="submit-error" role="status" class="text-destructive mt-3"></p>`;
    const columns = [{ title: "#", render: r => (itemPage-1)*10+r._index+1 }, { title: "BUNDLE CODE", render: r => r.bundleCode }, { title: "ITEM CODE", render: r => r.Item.itemCode }, { title: "ITEM NAME", render: r => r.ProductMaster.name }, { title: "PLANNING", render: r => r.ProductionPlanning?.code ?? r.Batch?.batchCode ?? "—" }, { title: "BC PRODUCTION ORDER NO.", render: r => r.bcProdOrderNo || "—" }, { title: "LANE", render: r => r.Lane?.laneCode ?? "-" }, { title: "PCS / BUNDLE", render: r => html`${r.piecesCount}${direction === "IN" && r.packingInstruction ? html`<p class="text-xs text-muted-foreground">${r.packingInstruction}</p>` : ""}${step === "summary" && direction === "IN" ? bundleQuantityEditor(r, edits[r.id]) : ""}` }];
    if (step === "scan") columns.push({ title: "ACTION", render: r => html`<button class="btn" data-variant="destructive" data-size="sm" data-remove="${r.id}" aria-label="Remove bundle ${r.bundleCode}">Remove</button>` });
    if (step === "unknown") columns.push({ title: "CURRENT BUNDLE STATUS", render: r => statusBadge(r.status) });
    modal.body.querySelector("#selected").innerHTML = table({ rows: selected.slice((itemPage-1)*10,itemPage*10), meta: {page:itemPage,pageSize:10,total:selected.length}, columns, empty: "Please scan the QR code on the bundle" });
    if (step === "scan") scanner = scanInput(modal.body.querySelector("#scan"), { placeholder: "Scan, type or paste a bundle code", onScan: async raw => { const attempt = ++scanAttempt; latest = attempt; pending = true;modal.footer.querySelector("[data-next]").disabled=true;try { const code = normalizeCode(raw); if (selected.length >= 100) throw new Error("A maximum of 100 bundles can be selected."); const bundle = await api.stock.lookupBundle(code);if(disposed)return;if (selected.some(b => b.id === bundle.id)) throw new Error("This bundle has already been scanned"); if (!(direction === "IN" ? ["QR_GENERATED", "STOCK_OUT"].includes(bundle.status) : bundle.status === "IN_STOCK")) throw new Error(`Bundle ${bundle.bundleCode} is not eligible for ${label}.`); selected.push(bundle); render(); emit("stock:web-scan-added"); } catch (e) { if (attempt === latest) throw e; } finally {pending=false;if(!disposed)modal.footer.querySelector("[data-next]").disabled=!selected.length;} } });
    modal.body.querySelector("#selected").onclick=e=>{const button=e.target.closest("[data-page]");if(button){itemPage=Number(button.dataset.page);render();}};
    modal.body.querySelectorAll("[data-remove]").forEach(b => b.onclick = () => { selected = selected.filter(r => r.id !== b.dataset.remove);itemPage=Math.min(itemPage,Math.max(1,Math.ceil(selected.length/10)));render(); });
    modal.footer.querySelector("[data-back]").textContent = step === "scan" ? "Cancel" : step === "unknown" ? "Close" : "Back";
    modal.footer.querySelector("[data-next]").textContent = step === "scan" ? "Summary" : step === "unknown" ? "Refresh Bundle Status" : `Confirm ${label}`;
    modal.footer.querySelector("[data-next]").disabled = selected.length === 0 || busy || pending;
  }
  modal.body.oninput = event => {
    if (!updateBundleQuantityEdit(event, edits)) return;
    const revised = revisedQuantities(selected, edits);
    modal.body.querySelector("[data-total-pcs]").textContent = revised.reduce((sum, bundle) => sum + bundle.piecesCount, 0);
    const summary = modal.body.querySelector("[data-movement-summary] table tbody");
    if (summary) summarize(revised).forEach((row, index) => { summary.rows[index].lastElementChild.textContent = row.totalPcs; });
  };
  modal.footer.querySelector("[data-back]").onclick = () => { if (busy) return; if (step === "summary") { step = "scan"; render(); } else close(); };
  modal.footer.querySelector("[data-next]").onclick = async () => {
    if (busy || pending) return; if (step === "scan") { step = "summary"; render(); emit("stock:web-summary"); return; }
    busy = true; window.addEventListener("beforeunload", beforeUnload); modal.footer.querySelectorAll("button").forEach(b => b.disabled = true);
    try {
      if (step === "unknown") { let failed = 0; for (let i=0;i<selected.length;i+=5) await Promise.all(selected.slice(i,i+5).map(async (b,j) => { try { selected[i+j] = await api.stock.lookupBundle(b.bundleCode); } catch { failed++; } })); if (failed) toast("error", `${failed} bundle status reads failed. Unrefreshed rows retain their earlier preview; retry review.`); }
      else { const result = await api.stock.submitMovement(direction, selected.map(b=>b.id), undefined, edits), mapped = result.results.map(r=>({ ...r, bundleCode: selected.find(b=>b.id===r.bundleId)?.bundleCode })); busy = false; close(); resultModal({ type: direction === "IN" ? "stock-in" : "stock-out", state: !result.failedCount ? "success" : !result.successCount ? "failed" : "partial", successItems: mapped.filter(r=>r.status==="SUCCESS"), failedItems: mapped.filter(r=>r.status==="FAILED") }); emit("stock:web-receipt", { success: !result.failedCount }); await onDone(); return; }
    } catch (err) { if (err.unknown) { step = "unknown"; render(); } else modal.body.querySelector("#submit-error").textContent = err.message || `Failed to ${label.toLowerCase()}`; }
    finally { busy = false; window.removeEventListener("beforeunload", beforeUnload); modal.footer.querySelectorAll("button").forEach(b => b.disabled = false); if (step === "unknown") render(); }
  };
  render(); return { close() { disposed = true;scanner?.destroy(); window.removeEventListener("beforeunload", beforeUnload); modal.close(); } };
}
