import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { dataTable } from "../../components/data-table.js";
export const loading = () => html`<div class="flex flex-col gap-2" aria-busy="true">${[1,2,3].map(() => html`<div class="skeleton h-12 w-full"></div>`)}</div>`;
export function controls(el, ctx, { pagination = true } = {}) {
  let timer; const listeners = [];
  const listen = (node, type, handler) => { node.addEventListener(type, handler); listeners.push(() => node.removeEventListener(type, handler)); };
  const page = Number(ctx.query.get("page") ?? 1), pageSize = Number(ctx.query.get("pageSize") ?? 10);
  const set = (patch, replace = false) => { clearTimeout(timer); const q = new URLSearchParams(ctx.query); Object.entries(patch).forEach(([k,v]) => v === "" || v == null || v === false ? q.delete(k) : q.set(k,String(v))); ctx.navigate(`${ctx.path}${q.size ? `?${q}` : ""}`, { replace }); };
  el.querySelectorAll("[data-query]").forEach(input => {
    const update = () => set({ [input.dataset.query]: input.type === "checkbox" ? input.checked ? "true" : "" : input.value, page: 1 }, input.tagName === "INPUT" && !["date","checkbox"].includes(input.type));
    listen(input, input.tagName === "INPUT" && !["date", "checkbox"].includes(input.type) ? "input" : "change", () => { clearTimeout(timer); if (input.tagName === "INPUT" && !["date", "checkbox"].includes(input.type)) timer = setTimeout(update, 500); else update(); });
  });
  if (pagination) listen(el, "click", e => { const b = e.target.closest("[data-page]"); if (b) set({ page: b.dataset.page }); const reset = e.target.closest("[data-reset]"); if (reset) ctx.navigate(ctx.path); });
  return { page, pageSize, set, cleanup: () => { clearTimeout(timer); listeners.forEach(remove => remove()); } };
}
export const input = (query, key, placeholder, type = "text") => html`<input class="input w-full min-w-0 sm:w-60" data-query="${key}" type="${type}" aria-label="${placeholder}" placeholder="${placeholder}" value="${query.get(key) ?? ""}">`;
export const select = (query, key, label, options) => html`<select class="select w-full sm:w-56" data-query="${key}" aria-label="${label}"><option value="">${label}</option>${options.map(([value,text]) => html`<option value="${value}" ${query.get(key) === value ? "selected" : ""}>${text}</option>`)}</select>`;
export const filters = body => html`<div class="flex flex-wrap gap-4 border-b p-4 lg:px-12">${body}</div>`;
export const viewLink = path => html`<a class="btn" data-variant="outline" data-size="icon-sm" title="View detail" aria-label="View detail" href="#${path}">${icon("eye")}</a>`;
export const errorBlock = message => html`<div class="alert" data-variant="destructive"><p role="status">${message}</p><button class="btn mt-3" data-variant="outline" data-reset>Reset filters</button></div>`;
export async function tableLoad(target, fn, render, { errorMessage, errorTitle = "Unable to load data", reset = false } = {}) { target.innerHTML = loading(); try { const data = await fn(); if (target.isConnected) render(data); return data; } catch (e) { if (target.isConnected) target.innerHTML = html`<div class="alert" data-variant="destructive"><p>${errorMessage ?? e.message}</p><div class="flex gap-2 mt-3">${reset ? html`<button class="btn" data-variant="outline" data-reset>Reset filters</button>` : ""}<button class="btn" data-retry>Retry</button></div></div>`; toast("error", errorTitle, e.message); } }
export function table({ columns, rows, ...options }) { return dataTable({ columns, rows: rows.map((r,i) => ({ ...r, _index: i })), ...options }); }
export const dl = pairs => html`<dl class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">${pairs.map(([label,value]) => html`<div class="min-w-0"><dt class="text-xs text-muted-foreground">${label}</dt><dd class="break-words whitespace-pre-wrap font-medium">${value ?? "-"}</dd></div>`)}</dl>`;
export const card = (title, body) => html`<div class="card min-w-0"><header><h2>${title}</h2></header><section class="min-w-0">${body}</section></div>`;
export function saveSearch(key, query) { try { sessionStorage.setItem(key, query.toString()); } catch {} }
export function backSearch(key, path) { try { const q = sessionStorage.getItem(key); return `${path}${q ? `?${q}` : ""}`; } catch { return path; } }
export const beforeUnload = event => { event.preventDefault(); event.returnValue = ""; };
