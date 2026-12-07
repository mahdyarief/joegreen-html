// Master Data → Product Settings → BC Mapping (MD-01): the rules that turn a BC Item No into a product. Admin edits them here
// instead of in code; the import preview and sync read them (api/bc-mapping.js). ?group=&key= opens the value
// linked from an import preview or sync log.
import { html, toast } from "../../lib/dom.js";
import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { PRODUCT_SETTINGS_PATH, PRODUCT_SETTINGS_PERMISSION } from "../../menu.js";
import { pageTitle } from "../../components/page-title.js";
import { breadcrumb } from "../../components/breadcrumb.js";
import { wireOptions } from "./product-logic.js";
import { skeleton } from "./md-ui.js";
import { emit } from "../../tour/events.js";
import { mountBcMappingPreview } from "./bc-mapping-preview.js";

const BASE = "/master-data/product";
const PATTERN_WIRES = wireOptions.slice(0, 4), FIXED_WIRES = wireOptions.slice(4);
// Map groups: [group, rule, title, key label, value label, value options, key pattern, key hint]
const MAPS = [
  ["prefixes", "R1", "Panel prefix → panel type", "PREFIX", "PANEL TYPE", null, "[A-Za-z]{2}", "2 letters, the start of the BC Item No"],
  ["wireLetters", "R2", "Wire letter → wire type", "LETTER", "WIRE TYPE", PATTERN_WIRES, "[A-Za-z]", "Letter before the 2-digit wire code at the end, e.g. W in W30"],
  ["wireTails", "R2", "Fixed tail → wire type (non-wire)", "TAIL", "WIRE TYPE", FIXED_WIRES, "[A-Za-z0-9]{2,3}", "End of the BC Item No, e.g. N00"],
];
const LISTS = [
  ["thicknessCodes", "R3", "Wire thickness codes", "2-digit codes after the wire letter, comma-separated (e.g. 30, 45)"],
  ["standardLengths", "R6", "Standard lengths (mm)", "Comma-separated whole millimetres. Listed lengths use the standard item prefix. Other lengths use the custom prefix."],
];

export default async function BcMapping(el, ctx) {
  document.title = "BC Mapping | JOE Green";
  el.innerHTML = skeleton();
  let m, panelTypeOptions;
  try {
    m = await api.bcMapping.get();
    panelTypeOptions = await api.panelTypes.options({ include: Object.values(m.prefixes) });
  } catch (err) { el.innerHTML = html`<p class="p-6 text-destructive">${err.message}</p>`; return; }
  if (!el.isConnected) return;
  const editable = auth.has("settings.system_setting.manage"), group = ctx.query.get("group"), key = (ctx.query.get("key") ?? "").toUpperCase();
  const added = group && key ? { group, key } : null;
  const itemNo = added && ctx.query.get("itemNo");
  const evidence = itemNo ? await api.bcMapping.preview(itemNo).catch(() => null) : null;
  if (!el.isConnected) return;
  const settingsCrumb = auth.has(PRODUCT_SETTINGS_PERMISSION)
    ? { label: "Product Settings", href: PRODUCT_SETTINGS_PATH } : { label: "Product", href: BASE };
  const returnPath = added ? BASE : settingsCrumb.href;
  if (added && MAPS.some(([g]) => g === group) && !(key in m[group])) m[group] = { [key]: "", ...m[group] };
  if (added?.group === "thicknessCodes" && !m.thicknessCodes.includes(key)) m.thicknessCodes = [...m.thicknessCodes, key];
  const dis = editable ? "" : "disabled";

  const mapCard = ([g, rule, title, keyLabel, valueLabel, options, pattern, hint]) => html`<section class="card min-w-0">
    <header><h2>${title} <span class="text-xs font-normal text-muted-foreground">${rule}</span></h2><p>${hint}</p></header>
    <section class="min-w-0"><table class="table w-full"><thead><tr><th class="w-28">${keyLabel}</th><th>${valueLabel}</th>${editable ? html`<th class="w-12"><span class="sr-only">Remove</span></th>` : ""}</tr></thead><tbody>
      ${Object.entries(m[g]).map(([k, v]) => html`<tr class="${added?.group === g && added.key === k ? "bg-primary/5" : ""}">
        <td><input class="input w-24 font-mono uppercase" value="${k}" data-tour="${k === "" ? `bc-mapping-new-${g}` : ""}" data-key="${g}" data-old="${k}" pattern="${pattern}" required aria-label="${keyLabel} ${k}" ${dis}></td>
        <td><div class="max-w-72"><select class="select h-9 w-full" data-tour="bc-mapping-value-${g}-${k}" data-value="${g}" data-old="${k}" required aria-label="${valueLabel} for ${k}" ${dis}><option value="">Select ${valueLabel.toLowerCase()}</option>${(options ?? panelTypeOptions.filter(o => o.active || o.value === v)).map(o => html`<option value="${o.value}" ${o.value === v ? "selected" : ""}>${o.label}</option>`)}</select></div></td>
        ${editable ? html`<td><button type="button" class="btn" data-variant="ghost" data-size="icon" data-remove="${g}" data-old="${k}" aria-label="Remove ${k}">✕</button></td>` : ""}</tr>`)}
    </tbody></table>${editable ? html`<button type="button" class="btn mt-3" data-variant="outline" data-add="${g}" data-tour="bc-mapping-add-${g}">Add row</button>` : ""}</section></section>`;
  const listCard = ([g, rule, title, hint]) => html`<section class="card min-w-0"><header><h2>${title} <span class="text-xs font-normal text-muted-foreground">${rule}</span></h2></header>
    <section class="field"><input class="input max-w-xl" data-list="${g}" value="${m[g].join(", ")}" aria-label="${title}" ${dis}><p class="text-xs text-muted-foreground">${hint}</p></section></section>`;

  el.innerHTML = html`${pageTitle({ title: "BC Mapping", description: "Rules that turn a BC Item No into a product. Import and sync report the rule behind each skip.", backUrl: returnPath })}
    <div class="flex min-w-0 flex-col gap-4 p-4 lg:px-6">
      ${breadcrumb([{ label: "Master Data" }, settingsCrumb, { label: "BC Mapping" }])}
      <div data-mapping-form></div>
    </div>`;
  const mappingHost = el.querySelector("[data-mapping-form]");
  const previewHost = document.createElement("div");
  if (!added) mappingHost.before(previewHost);

  function render() {
    mappingHost.innerHTML = html`<form novalidate class="flex min-w-0 flex-col gap-4" data-tour="bc-mapping-rules">
      ${added ? html`<div class="alert" role="note" data-tour="bc-mapping-evidence"><h2>Mapping for ${added.key}</h2><section>
        ${evidence ? html`<p><code>${evidence.itemNo}</code> · ${evidence.description}${evidence.bcPanelCode ? html` · BC panel ${evidence.bcPanelCode}` : ""}</p>` : ""}
        <p>Confirm this value in Business Central before saving. Then search again or run Sync From BC to check the result.</p>
      </section></div>` : ""}
      ${!editable ? html`<div class="alert"><h2>Read only</h2><section>Only users with System Setting Manage can change the BC mapping.</section></div>` : ""}
      ${editable ? html`<details class="max-w-3xl rounded-lg border bg-card px-4 py-2 text-sm">
        <summary class="cursor-pointer font-semibold">How to configure BC Mapping</summary>
        <ol class="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
          <li>Open <strong>Import From BC</strong> on Product or check <strong>BC Integration Logs</strong>. Use <strong>Add mapping</strong> beside a skipped item to prefill its missing value.</li>
          <li>Confirm the value in Business Central. Map a panel prefix to its active panel type. For wire codes, choose a wire letter or the fixed ending for a non-wire item. Use the comma-separated list to add an approved two-digit wire thickness code.</li>
          <li>Select <strong>Save mapping</strong>, then search and import the item again or run <strong>Sync From BC</strong>. Check the latest log for any remaining skips.</li>
        </ol>
        <p class="mt-2"><a class="text-primary underline" href="?scenario=bc-mapping-recovery">Try this workflow in Journey 0.10</a></p>
      </details>` : ""}
      <div class="grid gap-4 xl:grid-cols-2">${MAPS.map(mapCard)}<div class="flex flex-col gap-4">${LISTS.map(listCard)}
        <section class="card min-w-0"><header><h2>Accessory Item No pattern <span class="text-xs font-normal text-muted-foreground">R4</span></h2></header><section class="field"><input class="input max-w-xl font-mono" data-pattern value="${m.accessoryPattern}" aria-label="Accessory Item No pattern" required ${dis}><p class="text-xs text-muted-foreground">Matching item numbers are treated as accessories. Enter a regular expression for the full item number, using ^ at the start and $ at the end.</p></section></section>
        <section class="card min-w-0"><header><h2>Fixed rules</h2></header><section class="text-sm"><p><strong>R5</strong> Panel dimensions (thickness, diameter, hollow, width, length) must be whole mm in BC: fix bad data in BC (MD-02).</p><p class="mt-2"><strong>R7</strong> A product deleted in E-Ordering is not imported again: restore it instead.</p></section></section></div></div>
      ${editable ? html`<div class="flex justify-end gap-2"><a class="btn" data-variant="outline" href="#${returnPath}" data-tour="bc-mapping-cancel">Cancel</a><button class="btn" type="submit" data-tour="bc-mapping-save">Save mapping</button></div>` : ""}
    </form>`;
    const form = mappingHost.querySelector("form");
    // Keep edits in `m` on every change so add / remove re-renders never lose typed values.
    form.oninput = form.onchange = e => {
      const t = e.target;
      if (t.dataset.list) m[t.dataset.list] = t.value.split(",").map(v => v.trim()).filter(Boolean).map(v => t.dataset.list === "standardLengths" ? Number(v) : v);
      else if (t.dataset.pattern !== undefined) m.accessoryPattern = t.value.trim();
      else if (t.dataset.value) { m[t.dataset.value][t.dataset.old] = t.value; if (e.type === "change" && t.value) emit("mapping:value-set", { group: t.dataset.value, key: t.dataset.old }); }
      else if (t.dataset.key) {
        if (e.type === "input") { t.setCustomValidity(""); return; }
        const { key: group, old } = t.dataset;
        const next = t.value.trim().toUpperCase();
        if (next === old) return;
        if (Object.hasOwn(m[group], next)) {
          t.setCustomValidity(`A mapping for ${next} already exists.`);
          t.reportValidity();
          return;
        }
        m[group] = Object.fromEntries(Object.entries(m[group]).map(([k, v]) => [k === old ? next : k, v]));
        const row = t.closest("tr");
        row.querySelectorAll("[data-old]").forEach(control => { control.dataset.old = next; });
        row.querySelector("[data-value]").dataset.tour = `bc-mapping-value-${group}-${next}`;
        t.value = next;
        if (next) emit("mapping:key-set", { group, key: next });
      }
    };
    form.onclick = e => {
      const add = e.target.closest("[data-add]"), remove = e.target.closest("[data-remove]");
      if (add) { m[add.dataset.add] = { "": "", ...m[add.dataset.add] }; render(); el.querySelector(`[data-key="${add.dataset.add}"]`)?.focus(); emit("mapping:row-added", { group: add.dataset.add }); }
      if (remove) { delete m[remove.dataset.remove][remove.dataset.old]; render(); }
    };
    form.onsubmit = async e => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const button = form.querySelector('[type="submit"]'); button.disabled = true;
      try { m = await api.bcMapping.save(m); toast("success", "BC mapping saved", "Search or sync BC items again to import the items it unblocks."); ctx.navigate(returnPath); }
      catch (err) { toast("error", "Unable to save BC mapping", err.message); button.disabled = false; }
    };
  }
  if (!added) mountBcMappingPreview(previewHost, () => m);
  render();
}
