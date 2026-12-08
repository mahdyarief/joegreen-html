import { api } from "../../api.js";
import { html } from "../../lib/dom.js";
import { emit } from "../../tour/events.js";
import { findWireType } from "../../lib/wire-types.js";

// Staging tb_bc_items/tb_bc_sync_logs and BC Production actJGPItems: representative mapping checks.
const examples = [
  "PC20000006002500T45",
  "PC10040022000100F30",
  "XS10040054504300W30",
  "PG10064076003000N00",
  "PC10040046000100N0B",
  "PC15000006000100W30",
];

export function mountBcMappingPreview(root, getRules) {
  root.innerHTML = html`<section class="card min-w-0" data-tour="bc-mapping-preview">
    <header><h2>Check BC Item</h2><p>Test a BC Item No against the mapping on this screen, including unsaved edits.</p></header>
    <section>
      <form class="flex flex-wrap items-end gap-3">
        <label class="field w-full sm:w-72" for="bc-mapping-item-no">BC Item No
          <select id="bc-mapping-item-no" name="itemNo" class="select h-9 w-full" required disabled data-tour="bc-mapping-preview-item">
            <option value="">Loading BC items…</option>
          </select>
        </label>
        <button type="submit" class="btn" data-variant="outline" data-tour="bc-mapping-preview-check" disabled>Check item</button>
      </form>
      <div class="mt-3 text-sm" role="status" data-mapping-preview-result hidden></div>
    </section>
  </section>`;
  const form = root.querySelector("form");
  const button = form.querySelector("button");
  const output = root.querySelector("[data-mapping-preview-result]");
  const select = form.elements.itemNo;
  api.bcMapping.itemNumbers().then(numbers => {
    if (!form.isConnected) return;
    const items = [...examples.filter(no => numbers.includes(no)), ...numbers.filter(no => !examples.includes(no))];
    select.innerHTML = html`<option value="">Select BC Item No</option>${items.map(no => html`<option value="${no}">${no}</option>`)}`;
    select.disabled = false;
  }).catch(error => {
    if (!form.isConnected) return;
    select.options[0].textContent = "BC items unavailable";
    output.hidden = false;
    output.textContent = error.message;
  });
  select.onchange = () => {
    button.disabled = !select.value;
    output.hidden = true;
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (button.disabled || !select.value) return;
    button.disabled = true;
    select.disabled = true;
    output.hidden = false;
    output.textContent = "Checking item…";
    try {
      const result = await api.bcMapping.preview(select.value, getRules());
      if (!root.isConnected) return;
      const wire = findWireType(result.wireType)?.label ?? result.wireType;
      output.innerHTML = html`<p><strong>${result.status === "SKIPPED" ? "Skipped by these rules" : "Mapping passed"}</strong>
        <span class="ml-2 break-all font-mono">${result.itemNo}</span></p>
        <p class="text-muted-foreground">${result.description}${result.bcPanelCode ? html` · BC panel ${result.bcPanelCode}` : ""}${result.bcWireLabel ? html` · ${result.bcWireLabel}` : ""}</p>
        ${result.reason ? html`<p class="mt-1">${result.reason}</p>` : result.category === "PANEL"
          ? html`<p class="mt-1">${result.panelType} · ${wire}${result.wiredCode !== "00" ? html` (${result.wiredCode})` : ""} · <span class="break-all font-mono">${result.normalizedItemCode}</span></p>`
          : html`<p class="mt-1">Accessory</p>`}
        ${result.linkedProductCode ? html`<p class="mt-1 text-xs text-muted-foreground">Linked Product Master · <code class="break-all">${result.linkedProductCode}</code></p>`
          : result.normalizedProductCode ? html`<p class="mt-1 text-xs text-muted-foreground">Product ID · <code class="break-all">${result.normalizedProductCode}</code></p>` : ""}`;
      emit("mapping:item-checked", { itemNo: result.itemNo, status: result.status, rule: result.rule });
    } catch (error) {
      if (root.isConnected) output.textContent = error.message;
    } finally {
      if (form.isConnected) {
        select.disabled = false;
        button.disabled = false;
      }
    }
  };
}
