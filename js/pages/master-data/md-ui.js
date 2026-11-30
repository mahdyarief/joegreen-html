import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { observePopoverViewport } from "../../components/popover-viewport.js";
import { breadcrumb } from "../../components/breadcrumb.js";
export const masterBreadcrumb = (section,title,href) => breadcrumb([{label:"Master Data"},{label:section,href},{label:title}]);
export const categoryBadge = value => html`<span class="badge rounded-full ${value === "PANEL" ? "border-chart-2/40 bg-chart-2/10 text-chart-2" : "border-chart-4/40 bg-chart-4/10 text-chart-4"}" data-variant="outline"><span class="size-1.5 rounded-full ${value === "PANEL" ? "bg-chart-2" : "bg-chart-4"}" aria-hidden="true"></span>${value === "PANEL" ? "Panel" : "Accessory"}</span>`;
export const skeleton = () => html`<div class="p-5 flex flex-col gap-3" aria-busy="true">${[1,2,3].map(() => html`<div class="skeleton h-12 w-full"></div>`)}</div>`;
export const SOURCE_FORM_LABEL = "pointer-events-none absolute left-[18px] top-3 z-10 max-w-[calc(100%_-_36px)] text-lg font-bold leading-[22px]";
export function sourceControlClass({ size = "large", floating = true, type = "text" } = {}) {
  const height = size === "small" ? "h-8" : size === "compact" ? "h-11" : size === "default" ? "h-14" : "h-[79px]";
  return `w-full min-w-0 ${type === "textarea" ? "min-h-[151px] resize-y" : height} px-[18px] ${floating ? "pt-[43px] pb-3" : "py-3"} text-base font-medium`;
}
export function field({ label, name, value = "", type = "text", required = false, message, placeholder = "", disabled = false, options, multiple = false, hint = "", hintTone = "muted", min, max, step = "any", maxLength, size = "large", floating = true }) {
  const controlClass = sourceControlClass({ size, floating, type });
  return html`<div class="field relative min-w-0 gap-0" data-md-field data-md-size="${size}">
    <label class="${floating ? SOURCE_FORM_LABEL : "mb-1 text-sm font-medium"}" for="md-${name}">${label}</label>
    ${options ? html`<select class="select ${controlClass}" id="md-${name}" name="${name}" data-md-floating="${floating}" data-md-size="${size}" ${required ? "required" : ""} ${disabled ? "disabled" : ""} ${multiple ? "multiple" : ""} data-required="${message ?? `Please enter ${label}`}">
      ${!multiple ? html`<option value="">${placeholder || `Select ${label}`}</option>` : ""}
      ${options.map(o => html`<option value="${o.value}" ${[].concat(value ?? []).map(String).includes(String(o.value)) ? "selected" : ""}>${o.label}</option>`)}
    </select>` : type === "textarea" ? html`<textarea class="textarea ${controlClass}" id="md-${name}" name="${name}" rows="4" placeholder="${placeholder}" ${required ? "required" : ""} ${disabled ? "disabled" : ""} maxlength="${maxLength ?? 5000}" data-required="${message ?? `Please enter ${label}`}">${value ?? ""}</textarea>` : html`<input class="input ${controlClass}" id="md-${name}" name="${name}" type="${type}" value="${value ?? ""}" placeholder="${placeholder}" ${required ? "required" : ""} ${disabled ? "disabled" : ""} ${min != null ? html`min="${min}"` : ""} ${max != null ? html`max="${max}"` : ""} ${type === "number" ? html`step="${step}"` : ""} maxlength="${maxLength ?? 5000}" data-required="${message ?? `Please enter ${label}`}" data-invalid="${type === "email" ? "Please enter valid email" : ""}" autocomplete="${type === "password" ? "new-password" : "off"}">`}
    ${hint ? html`<p class="mt-2 text-xs ${hintTone === "warning" ? "text-chart-3" : "text-muted-foreground"}">${hint}</p>` : ""}
  </div>`;
}
export const statusOptions = [{ value: "ACTIVE", label: "Active" }, { value: "INACTIVE", label: "Inactive" }];
export function createRequestGuard() {
  let generation = 0;
  return { begin() { const mine = ++generation; return () => mine === generation; }, invalidate() { generation++; } };
}
// Basecoat popover combobox retaining the original select for validation/FormData.
export function searchableSelect(select, { placeholder = "Select", searchLabel = "Search", onSearch, empty = "No results found" } = {}) {
  const wrapper = document.createElement("div");
  wrapper.className = "popover relative min-w-0 w-full";
  const fieldLabel = select.closest(".field")?.querySelector("label")?.textContent || select.getAttribute("aria-label") || placeholder;
  const triggerClass = select.dataset.mdFloating === "true" ? sourceControlClass({ size:select.dataset.mdSize, floating:true }) : "h-14 w-full min-w-0";
  wrapper.innerHTML = html`<button type="button" class="btn justify-between text-left ${triggerClass}" data-variant="outline" aria-label="${fieldLabel}" aria-haspopup="listbox" aria-expanded="false"><span class="truncate" data-combo-value></span>${icon("chevronDown")}</button><div data-popover aria-hidden="true" class="w-full min-w-52 p-2"><div class="field"><input class="input mb-2" type="search" aria-label="${searchLabel}" placeholder="${searchLabel}" autocomplete="off"></div><div role="listbox" class="max-h-60 overflow-y-auto" ${select.multiple ? html`aria-multiselectable="true"` : ""}></div><button type="button" class="btn mt-2 w-full" data-variant="ghost" data-clear>Clear</button></div>`;
  select.after(wrapper); select.hidden = true; select.tabIndex = -1;
  const trigger = wrapper.querySelector("button"), search = wrapper.querySelector("input"), list = wrapper.querySelector("[role=listbox]"), clear = wrapper.querySelector("[data-clear]");
  const stopPositioning = observePopoverViewport(trigger, wrapper.querySelector("[data-popover]"));
  function render() {
    trigger.disabled = select.disabled;
    const selected = [...select.selectedOptions].filter(o => o.value);
    wrapper.querySelector("[data-combo-value]").textContent = selected.length ? selected.map(o=>o.label).join(", ") : placeholder;
    const rows = [...select.options].filter(o=>o.value && o.label.toLowerCase().includes(search.value.toLowerCase()));
    list.innerHTML = rows.length ? html`${rows.map(o=>html`<button class="btn w-full justify-start text-left whitespace-normal h-auto min-h-9" data-variant="ghost" type="button" role="option" data-option="${o.value}" aria-selected="${o.selected}" ${select.disabled || o.disabled ? "disabled" : ""}>${select.multiple ? html`<span aria-hidden="true">${o.selected ? "☑" : "☐"}</span>` : ""}${o.label}</button>`)}` : html`<p class="p-3 text-sm text-muted-foreground">${empty}</p>`;
    clear.disabled = select.disabled || !selected.length;
  }
  search.oninput = () => { render(); onSearch?.(search.value); };
  list.onclick = e => {
    const button = e.target.closest("[data-option]"); if (!button || select.disabled) return;
    const option = [...select.options].find(o=>o.value===button.dataset.option); if (!option || option.disabled) return;
    if (select.multiple) option.selected = !option.selected; else select.value = option.value;
    select.dispatchEvent(new Event("change", { bubbles:true })); render();
    if (!select.multiple) {
      // Let Basecoat close its popover so its native/popover state stays in sync.
      if (trigger.getAttribute("aria-expanded") === "true") trigger.click();
      else wrapper.querySelector("[data-popover]").setAttribute("aria-hidden","true");
      trigger.focus();
    }
  };
  clear.onclick = () => { if (select.disabled) return; [...select.options].forEach(o=>o.selected=false); if (!select.multiple) select.value=""; select.dispatchEvent(new Event("change", { bubbles:true })); render(); };
  select.addEventListener("change",render);
  const observer = new MutationObserver(render); observer.observe(select,{attributes:true,childList:true,subtree:true});
  render();
  return () => { observer.disconnect(); stopPositioning(); select.removeEventListener("change",render); wrapper.remove(); select.hidden=false; };
}
// Preserve identity/read-only locks when the foundation busy helper restores controls.
export async function lockedBusy(form, task) {
  const controls = [...form.querySelectorAll("input,button,select,textarea")], disabled = controls.map(e => e.disabled);
  controls.forEach(e => e.disabled = true);
  try { return await task(); } finally { controls.forEach((e,i) => e.disabled = disabled[i]); }
}
export function syncButton(button, { status, enqueue, reload, title, description, errorTitle }) {
  let timer, disposed = false, cooldownUntil = 0;
  async function poll() {
    try { const current = await status(); if (disposed) return; const pending = current.isQueuedOrRunning || Date.now() < cooldownUntil; button.disabled = pending; if (pending) timer = setTimeout(poll, Math.max(100, Math.min(5000, cooldownUntil > Date.now() ? cooldownUntil-Date.now() : 5000))); }
    catch { if (!disposed) button.disabled = true; }
  }
  button.disabled = true; poll();
  button.onclick = async () => { button.disabled = true; try { await enqueue(); cooldownUntil = Date.now()+30000; toast("success",title,description); await reload(); await poll(); } catch (err) { toast("error",errorTitle,err.message); await poll(); } };
  return () => { disposed = true; clearTimeout(timer); };
}
export const linkButton = (href, label, symbol, title = label) => html`<a class="btn" data-variant="outline" data-size="icon-sm" href="#${href}" title="${title}" aria-label="${label}">${icon(symbol)}</a>`;
export function queryTools({ query, navigate, path }) {
  const page = Number.isInteger(Number(query.get("page"))) && Number(query.get("page")) > 0 ? Number(query.get("page")) : 1;
  const n = Number(query.get("pageSize")), pageSize = Number.isInteger(n) && n >= 1 && n <= 100 ? n : 10;
  return { page, pageSize, set(patch, replace = false) { const q = new URLSearchParams(query); for (const [k,v] of Object.entries(patch)) !v || v === "ALL" ? q.delete(k) : q.set(k, String(v)); navigate(`${path}${q.size ? `?${q}` : ""}`, { replace }); } };
}
