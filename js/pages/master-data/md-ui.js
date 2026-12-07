import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { breadcrumb } from "../../components/breadcrumb.js";
export const masterBreadcrumb = (section,title,href) => breadcrumb([{label:"Master Data"},{label:section,href},{label:title}]);
export const categoryBadge = value => html`<span class="badge status-badge" style="--tone: var(--${value === "PANEL" ? "chart-2" : "chart-4"})">${value === "PANEL" ? "Panel" : "Accessory"}</span>`;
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
// Preserve identity/read-only locks when the foundation busy helper restores controls.
export async function lockedBusy(form, task) {
  const controls = [...form.querySelectorAll("input,button,select,textarea")], disabled = controls.map(e => e.disabled);
  controls.forEach(e => e.disabled = true);
  try { return await task(); } finally { controls.forEach((e,i) => e.disabled = disabled[i]); }
}
export function syncButton(button, { status, enqueue, reload, title, description, errorTitle }) {
  let timer, disposed = false, cooldownUntil = 0;
  let wasRunning = false;
  async function poll() {
    try {
      const current = await status();
      if (disposed) return;
      const running = current.isQueuedOrRunning;
      if (!running && wasRunning) await reload();
      if (disposed) return;
      wasRunning = running;
      const pending = running || Date.now() < cooldownUntil;
      button.disabled = pending;
      if (pending) timer = setTimeout(poll, running ? 350 : Math.max(100, cooldownUntil - Date.now()));
    } catch { if (!disposed) button.disabled = true; }
  }
  button.disabled = true; poll();
  button.onclick = async () => { button.disabled = true; try { await enqueue(); wasRunning = true; cooldownUntil = Date.now()+30000; toast("success",title,description); await poll(); } catch (err) { toast("error",errorTitle,err.message); await poll(); } };
  return () => { disposed = true; clearTimeout(timer); };
}
export const linkButton = (href, label, symbol, title = label) => html`<a class="btn" data-variant="outline" data-size="icon-sm" href="#${href}" title="${title}" aria-label="${label}">${icon(symbol)}</a>`;
export function queryTools({ query, navigate, path }) {
  const page = Number.isInteger(Number(query.get("page"))) && Number(query.get("page")) > 0 ? Number(query.get("page")) : 1;
  const n = Number(query.get("pageSize")), pageSize = Number.isInteger(n) && n >= 1 && n <= 100 ? n : 10;
  return { page, pageSize, set(patch, replace = false) { const q = new URLSearchParams(query); for (const [k,v] of Object.entries(patch)) !v || v === "ALL" ? q.delete(k) : q.set(k, String(v)); navigate(`${path}${q.size ? `?${q}` : ""}`, { replace }); } };
}
