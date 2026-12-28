import { html, toast } from "../../lib/dom.js";
import { api } from "../../api.js";
import { openModal } from "../../components/modal.js";
import { confirm } from "../../components/confirm.js";
import { table, beforeUnload } from "./inventory-ui.js";
import { scanInput } from "./scan-input.js";
import { normalizeCode } from "./stock-logic.js";
import { generateItemCode } from "./item-code-logic.js";
import { bundleRange } from "../../lib/bundle-rules.js";
import { resultAdjustmentType } from "../../lib/adjustment-types.js";
import { scanDraft } from "../../lib/scan-draft.js";
import {
  getScannedBundleGroups, calculateAdjustmentGroupPreview, adjustmentGroupErrors, adjustmentRowWarnings, normalizeResultRows,
} from "./adjustment-logic.js";
import { emit } from "../../tour/events.js";

const LIMIT = 100; // mobile scanner.js: same maximum per transaction.

// S4: the Stock In flow hands one bundle in; the temporary list lives in its own draft.
// shortcut: handoff rows are plain bundle objects, no length/step drafts; upgrade if Stock In sends more fields.
export function adjustmentModal(onDone, { sources = [], fromStockIn = false, remaining = 0, onClosed } = {}) {
  const draftFlow = fromStockIn ? "adjustment-stock-in" : "adjustment";
  let selected = sources.length ? [...sources] : scanDraft.get(draftFlow),
    groups = [], step = sources.length ? "configure" : "scan", scanner, busy = false, disposed = false, closing = false, saved = false, savedId = null;
  const saveDraft = () => scanDraft.set(draftFlow, selected);
  const totalPcs = () => selected.reduce((sum, b) => sum + (b.piecesCount ?? 0), 0);
  const modal = openModal({
    title: "ADD ADJUSTMENT",
    size: "xl",
    dismissible: false,
    body: "",
    footer: html`<button class="btn" data-variant="outline" data-back>CANCEL</button><button class="btn" data-next data-tour="adjustment-next">CONFIRM</button>`,
  });
  emit("web-adjustment:opened");

  // A6/15: Discard only when configure data would actually be lost; the scan list lives in the draft.
  const discardChanges = async () => {
    if (groups.every(group => !group.results.length && !group.reason?.trim())) return true;
    return confirm({ title: "Discard Changes?", description: "Are you sure you want to go back? Your current data will be lost.", action: "Discard", cancel: "Don't leave" });
  };
  const close = () => {
    if (!busy) { scanner?.destroy(); modal.close(); }
  };
  const requestClose = async () => {
    if (busy || closing) return;
    closing = true;
    try { if (await discardChanges()) close(); } finally { closing = false; }
  };
  // A6: handle Escape on document keydown; Chrome ignores cancel preventDefault on repeated Escape and when
  // focus sits inside the nested confirm dialog. Escape closes only the confirm, never the form.
  const onEscape = e => {
    if (e.key !== "Escape") return;
    const top = [...document.querySelectorAll("dialog[open]")].at(-1);
    if (top !== modal.el && !top?.matches(".alert-dialog")) return;
    e.preventDefault();
    e.stopPropagation();
    const confirmDialog = document.querySelector("dialog.alert-dialog[open]");
    if (confirmDialog) confirmDialog.querySelector('button[value="no"]')?.click();
    else requestClose();
  };
  document.addEventListener("keydown", onEscape, true);
  modal.el.addEventListener("cancel", e => { e.preventDefault(); requestClose(); });
  modal.closed.then(() => {
    disposed = true;
    document.removeEventListener("keydown", onEscape, true);
    scanner?.destroy();
    window.removeEventListener("beforeunload", beforeUnload);
    if (fromStockIn && !saved) scanDraft.clear(draftFlow);
    onClosed?.({ saved, id: savedId });
  });

  function renderScan() {
    modal.body.innerHTML = html`<div id="scan"></div>
      <div class="my-4 flex flex-wrap items-baseline justify-between gap-2">
        <h3 class="font-semibold">Item List <span class="text-muted-foreground font-normal">${selected.length} / ${LIMIT} scanned</span></h3>
        <p class="text-sm"><strong>${selected.length} ${selected.length === 1 ? "bundle" : "bundles"}</strong> · ${totalPcs()} pcs</p>
      </div>
      ${table({
        rows: selected,
        empty: "Please scan the QR code on the source bundle",
        columns: [
          { title: "#", render: r => r._index + 1 },
          { title: "BUNDLE ID", render: r => r.bundleCode },
          { title: "ITEM CODE", render: r => r.Item.itemCode },
          { title: "ITEM NAME", render: r => html`<strong>${r.ProductMaster.name}</strong><p class="text-muted-foreground text-xs">${r.ProductMaster.displaySpecification}</p>` },
          { title: "PIECES / BUNDLE", render: r => r.piecesCount },
          { title: "ACTION", render: r => html`<button class="btn" data-variant="destructive" data-remove="${r.id}">Remove</button>` },
        ],
      })}
      <button class="btn mt-3" data-variant="outline" data-clear-all ${selected.length ? "" : "hidden"}>Clear All</button>`;
    scanner = scanInput(modal.body.querySelector("#scan"), {
      placeholder: "Scan or enter the source bundle ID",
      onScan: async raw => {
        try {
          if (!raw.trim()) throw new Error("Please enter a bundle ID");
          if (selected.length >= LIMIT) throw new Error(`Maximum ${LIMIT} bundles reached for this transaction.`);
          const code = normalizeCode(raw);
          if (selected.some(b => [b.id, b.bundleCode, b.Batch?.batchCode].includes(code))) throw new Error("This bundle is already in your scanned list.");
          const bundle = await api.stock.qrBundle(code);
          if (disposed) return;
          if (bundle?.id && selected.some(b => b.id === bundle.id)) throw new Error("This bundle is already in your scanned list.");
          if (!["QR_GENERATED", "IN_STOCK"].includes(bundle.status)) throw new Error("This bundle cannot be processed. Expected status: QR GENERATED or IN STOCK");
          if (!bundle.id || !bundle.bundleCode) throw new Error("Scanned bundle data is incomplete");
          if (!bundle.ProductMaster?.id || !bundle.Item?.id) throw new Error("Scanned bundle is missing source item data");
          if (!bundle.Item.lengthMm) throw new Error("Scanned bundle is missing source item length");
          selected = [bundle, ...selected]; // mobile scanner.js prepends the newest scan.
          saveDraft();
          toast("success", "Bundle scanned successfully");
          render();
          emit("web-adjustment:scanned", { bundleCode: bundle.bundleCode });
        } catch (err) {
          toast("error", err.message || "Failed to scan bundle");
          throw err;
        }
      },
    });
    modal.body.querySelectorAll("[data-remove]").forEach(button => button.onclick = async () => {
      if (!(await confirm({ title: "Remove Bundle", description: "Are you sure you want to remove this bundle from the list?", action: "Remove", cancel: "Cancel" }))) return;
      selected = selected.filter(row => row.id !== button.dataset.remove);
      saveDraft();
      render();
    });
    modal.body.querySelector("[data-clear-all]").onclick = async () => {
      if (!(await confirm({ title: "Clear All Scanned Items", description: "Are you sure you want to remove ALL bundles from the list? This cannot be undone.", action: "Clear All", cancel: "Cancel" }))) return;
      selected = [];
      saveDraft();
      render();
    };
  }

  function groupSection(group, i) {
    return html`<section class="border rounded-lg p-4 flex flex-col gap-4">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <h3 class="font-semibold text-primary">BEFORE - SOURCE BUNDLE (QR CODE)</h3>
          <p>#${String(i + 1).padStart(2, "0")} · ${group.sourceBundles.length} Bundle</p>
          <strong>${group.sourceItemCode}</strong>
          <p class="text-sm text-muted-foreground">${group.displaySpecification}</p>
          <p>LENGTH ${group.sourceLengthMm} mm · TOTAL QUANTITY ${group.sourceBundles.reduce((n, b) => n + b.piecesCount, 0)} pcs</p>
          ${group.sourceBundles.map(b => html`<p class="text-sm">${b.bundleCode} · ${b.piecesCount} pcs</p>`)}
        </div>
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h3 class="font-semibold text-primary">AFTER - NEW BUNDLE CONFIGURATION</h3>
            ${group.results.length ? "" : html`<span class="badge" data-variant="destructive" data-group-type="${i}">Crushing</span>`}
          </div>
          <div class="flex flex-col gap-3 mt-3">
            ${group.results.length ? "" : html`<div class="border border-dashed rounded-lg p-6 text-center"><img src="assets/empty.svg" alt="" class="size-20 mx-auto mb-3"><p>No new bundles configured. This source group will be crushing-only.</p></div>`}
            ${group.results.map((result, j) => html`<div class="border rounded-lg p-3" data-result="${i}:${j}">
              <div class="flex flex-wrap items-center gap-2">
                <p class="text-xs text-muted-foreground">ITEM CODE</p>
                <strong class="text-sm break-all" data-result-code="${i}:${j}">${generateItemCode(group.sourceItemCode, result.lengthMm)}</strong>
                <span class="badge" data-variant="secondary" data-result-type="${i}:${j}" ${result.lengthMm ? "" : "hidden"}>${resultAdjustmentType({ lengthMm: result.lengthMm }, group.sourceLengthMm)}</span>
              </div>
              <p class="text-xs mb-2">Total : <strong data-result-total="${i}:${j}">${result.bundles.reduce((n, b) => n + (b.qty ?? 0) * (b.piecesCount ?? 0), 0)}</strong></p>
              <div class="grid grid-cols-3 gap-2">
                ${[["lengthMm", "Length(mm)"], ["qty", "# Bundles"], ["piecesCount", "Pcs/Bundle"]].map(([key, label]) => html`<div class="field"><label>${label}
                  <input class="input w-full" type="number" min="1" step="1" data-g="${i}" data-r="${j}" data-key="${key}" data-tour="adjustment-field-${i}-${j}-${key}"
                    value="${key === "lengthMm" ? result.lengthMm ?? "" : result.bundles[0][key] ?? ""}" required></label></div>`)}
              </div>
              <p class="mt-2 text-xs text-destructive" data-row-error="${i}:${j}" hidden></p>
              <p class="mt-1 text-xs text-amber-700" data-row-warning="${i}:${j}" hidden></p>
              <button type="button" class="btn mt-2" data-variant="destructive" data-delete-result="${i}:${j}" title="Delete New Bundle" aria-label="Delete New Bundle">Delete</button>
            </div>`)}
          </div>
          <button class="btn mt-3" data-variant="outline" data-add-result="${i}" data-tour="adjustment-add-row-${i}">+ Add New Bundle</button>
          <p class="mt-3 text-sm" data-preview="${i}"></p>
          <label class="field mt-3"><span>Reason</span><input class="input" data-reason="${i}" data-tour="adjustment-reason-${i}"
            value="${group.reason ?? ""}" placeholder="Required for a short repack, recut or crushing"></label>
          <p role="alert" class="text-destructive" data-error="${i}"></p>
        </div>
      </div>
    </section>`;
  }

  function renderConfigure() {
    modal.body.innerHTML = html`<div class="flex flex-col gap-6">
      <p class="alert" data-variant="destructive" role="alert" data-save-error hidden></p>
      ${fromStockIn ? html`<p class="rounded-lg bg-muted p-3 text-sm" data-from-stock-in>Adjusting a bundle from Stock In. ${remaining} ${remaining === 1 ? "bundle" : "bundles"} stay in the scanner list.</p>` : ""}
      ${groups.map((group, i) => groupSection(group, i))}
    </div>`;
    modal.body.querySelectorAll("[data-add-result]").forEach(button => button.onclick = () => {
      const index = Number(button.dataset.addResult), group = groups[index];
      const maxPcs = bundleRange(group.ProductMaster?.thicknessMm).maxPcsPerBundle ?? group.ProductMaster?.packagePcs ?? 1;
      group.results.push({ lengthMm: group.sourceLengthMm, bundles: [{ qty: 1, piecesCount: maxPcs }] });
      render();
      emit("web-adjustment:row-added", { group: index });
    });
    modal.body.querySelectorAll("[data-delete-result]").forEach(button => button.onclick = () => {
      const [i, j] = button.dataset.deleteResult.split(":").map(Number);
      groups[i].results.splice(j, 1);
      render();
    });
    modal.body.querySelectorAll("input[data-g]").forEach(input => input.oninput = () => {
      const group = groups[Number(input.dataset.g)], result = group.results[Number(input.dataset.r)];
      if (input.dataset.key === "lengthMm") result.lengthMm = Number(input.value) || 0;
      else result.bundles[0][input.dataset.key] = Number(input.value) || 0;
      preview(Number(input.dataset.g));
      showSaveError("");
      syncSave();
    });
    modal.body.querySelectorAll("[data-reason]").forEach(input => input.oninput = () => {
      groups[Number(input.dataset.reason)].reason = input.value;
      showSaveError("");
    });
    groups.forEach((_, i) => preview(i));
  }

  function render() {
    if (disposed) return;
    scanner?.destroy();
    modal.el.querySelector("h2").textContent = step === "scan" ? "ADD ADJUSTMENT" : "ADJUSTMENT";
    if (step === "scan") renderScan(); else renderConfigure();
    modal.footer.querySelector("[data-next]").textContent = step === "scan" ? "CONFIRM" : "SAVE";
    syncSave();
  }

  // 14: Save stays disabled while any group has a red error.
  function syncSave() {
    const next = modal.footer.querySelector("[data-next]");
    if (!next) return;
    next.disabled = busy || (step === "scan" ? !selected.length : groups.some((_, i) => preview(i) !== ""));
  }

  // A2/A3/A4: product-length rows show their operation, warnings stay amber, errors block Save.
  function preview(i) {
    const group = groups[i];
    group.results.forEach((result, j) => {
      const code = modal.body.querySelector(`[data-result-code="${i}:${j}"]`),
        pill = modal.body.querySelector(`[data-result-type="${i}:${j}"]`),
        total = modal.body.querySelector(`[data-result-total="${i}:${j}"]`),
        rowError = modal.body.querySelector(`[data-row-error="${i}:${j}"]`),
        rowWarning = modal.body.querySelector(`[data-row-warning="${i}:${j}"]`);
      if (code) code.textContent = generateItemCode(group.sourceItemCode, result.lengthMm);
      if (pill) { pill.hidden = !result.lengthMm; pill.textContent = resultAdjustmentType({ lengthMm: result.lengthMm }, group.sourceLengthMm); }
      if (total) total.textContent = result.bundles.reduce((n, b) => n + (b.qty ?? 0) * (b.piecesCount ?? 0), 0);
      const warnings = result.lengthMm ? adjustmentRowWarnings(group, result, j) : [];
      const errors = warnings.filter(w => w.tone === "error").map(w => w.text),
        notes = warnings.filter(w => w.tone === "warning").map(w => w.text);
      if (rowError) { rowError.hidden = !errors.length; rowError.textContent = errors.join(" · "); }
      if (rowWarning) { rowWarning.hidden = !notes.length; rowWarning.textContent = notes.join(" · "); }
    });
    const summary = calculateAdjustmentGroupPreview(group.sourceLengthMm, group.sourceBundles, group.results);
    const previewEl = modal.body.querySelector(`[data-preview="${i}"]`);
    if (previewEl) previewEl.textContent = `Total Length ${summary.resultUsedLengthMm} mm / ${summary.sourceTotalLengthMm} mm · ${summary.offcutLengthMm} mm waste/off-cut`;
    const errors = adjustmentGroupErrors(group);
    const errorEl = modal.body.querySelector(`[data-error="${i}"]`);
    if (errorEl) errorEl.textContent = errors[0] ?? "";
    return errors[0] ?? "";
  }

  // 5A: API errors land inside the form, visible above the modal footer.
  function showSaveError(message) {
    const el = modal.body.querySelector("[data-save-error]");
    if (!el) return;
    el.hidden = !message;
    el.textContent = message || "";
    if (message) el.scrollIntoView({ block: "nearest" });
  }

  async function save() {
    busy = true;
    showSaveError("");
    window.addEventListener("beforeunload", beforeUnload);
    modal.footer.querySelectorAll("button").forEach(button => button.disabled = true);
    try {
      const created = await api.adjustments.create({
        groups: groups.map(group => ({
          ProductMasterId: group.ProductMasterId,
          sourceLengthMm: group.sourceLengthMm,
          sourceBundleIds: group.sourceBundles.map(b => b.id),
          results: normalizeResultRows(group.results),
          reason: group.reason,
        })),
      });
      saved = true;
      savedId = created?.id ?? null;
      scanDraft.clear(draftFlow);
      // fromStockIn: hand back a link to the detail so the new labels can be printed.
      if (fromStockIn && savedId) document.getElementById("toaster")?.toast?.({ category: "success", title: "Adjustment Created Successfully", description: "Saved. Print the new QR labels from the detail page.", action: { label: "View adjustment", href: `#/inventories/adjustment/${savedId}` } });
      else toast("success", "Adjustment Created Successfully");
      busy = false;
      close();
      await onDone();
      emit("web-adjustment:saved");
    } catch (err) {
      showSaveError(err.message || "Failed to create adjustment");
    } finally {
      busy = false;
      window.removeEventListener("beforeunload", beforeUnload);
      modal.footer.querySelectorAll("button").forEach(button => button.disabled = false);
      syncSave();
    }
  }

  // A5: one confirm dialog on every save, replacing the WARNING modal; the tour event stays.
  function confirmSave() {
    const allCrushing = groups.every(group => !group.results.length);
    const someCrushing = groups.some(group => !group.results.length);
    const lines = groups.map((group, i) => `Group #${i + 1}: ${group.sourceBundles.length} bundle → ${group.results.length ? `${group.results.length} result(s)` : "Crushing"}`).join("\n");
    const tail = allCrushing ? "All source bundles will be destroyed with no new bundles created." : someCrushing ? "Some groups have no results. Source bundles will be destroyed." : "This action cannot be undone.";
    const leftover = groups.some(group => calculateAdjustmentGroupPreview(group.sourceLengthMm, group.sourceBundles, group.results).offcutLengthMm > 0);
    const dialog = openModal({
      title: "Confirm Adjustment",
      size: "sm",
      body: html`<p class="whitespace-pre-line">${lines}</p><p class="mt-3">${tail}</p>${leftover ? html`<p class="mt-3">Some remaining material is not allocated and will be recorded as crushing.</p>` : ""}`,
      footer: html`<button class="btn" data-variant="outline" data-cancel>Cancel</button><button class="btn" data-variant="${someCrushing ? "destructive" : "default"}" data-proceed data-tour="adjustment-proceed">${someCrushing ? "Continue" : "Submit"}</button>`,
    });
    dialog.footer.querySelector("[data-cancel]").onclick = () => dialog.close("cancel");
    dialog.footer.querySelector("[data-proceed]").onclick = () => dialog.close("proceed");
    emit("web-adjustment:warning-opened");
    return dialog;
  }

  modal.footer.querySelector("[data-next]").onclick = async () => {
    if (busy) return;
    if (step === "scan") {
      if (!selected.length) return;
      const previous = new Map(groups.map(group => [group.key, group]));
      groups = getScannedBundleGroups(selected);
      groups.forEach(group => {
        group.results = previous.get(group.key)?.results ?? [];
        group.reason = previous.get(group.key)?.reason ?? "";
      });
      step = "configure";
      render();
      emit("web-adjustment:configured");
      return;
    }
    if (groups.some((_, i) => preview(i))) return;
    const dialog = confirmSave();
    const answer = await dialog.closed;
    if (answer !== "proceed") return;
    await save();
  };
  modal.footer.querySelector("[data-back]").onclick = () => {
    if (busy) return;
    if (step === "configure" && !fromStockIn) { step = "scan"; render(); }
    else requestClose();
  };

  if (step === "configure") {
    groups = getScannedBundleGroups(selected);
  }
  render();
  return {
    close() {
      disposed = true;
      document.removeEventListener("keydown", onEscape, true);
      scanner?.destroy();
      window.removeEventListener("beforeunload", beforeUnload);
      modal.close();
    },
  };
}
