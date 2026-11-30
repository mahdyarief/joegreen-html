import { html } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
export const loading = () => html`<div aria-busy="true" class="flex flex-col gap-3">${[1, 2, 3].map(() => html`<div class="skeleton h-16 w-full"></div>`)}</div>`;
// The router reuses its outlet. A page owns this child so late requests and
// delegated listeners can never target the next route's contents.
export function pageRoot(outlet) {
  const root = document.createElement("div");
  root.className = "min-w-0";
  outlet.replaceChildren(root);
  return root;
}
export function useQuery(ctx) {
  const query = new URLSearchParams(ctx.query), number = (key, fallback) => { const v = Number(query.get(key)); return Number.isInteger(v) && v > 0 && v <= (key === "pageSize" ? 100 : Number.MAX_SAFE_INTEGER) ? v : fallback; };
  const page = number("page", 1), pageSize = number("pageSize", 10);
  return { page, pageSize, query, set(patch, { filter = false, replace = false } = {}) { const q = new URLSearchParams(query); if (filter) q.set("page", "1"); Object.entries(patch).forEach(([k, v]) => v ? q.set(k, String(v)) : q.delete(k)); ctx.navigate(`${ctx.path}?${q}`, { replace }); } };
}
export function date(value) {
  if (!value) return "-";
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return String(value);
  const d = new Date(value);
  return Number.isNaN(+d) ? "-" : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function orderDate(value) {
  if (!value) return "-";
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? `${value}T12:00:00` : value);
  if (Number.isNaN(+d)) return "-";
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
}
export function orderDateTime(value) {
  if (!value || orderDate(value) === "-") return "-";
  const d = new Date(value);
  return `${orderDate(value)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
export const typeLabel = order => order.fulfillmentMethod === "SELF_COLLECTION" ? "Self Collection" : "Delivery";
export const deliveryPeriod = r => r.deliveryStartDate && r.deliveryEndDate ? html`<div class="whitespace-nowrap"><p><span class="text-muted-foreground">Start:</span> ${date(r.deliveryStartDate)}</p><p><span class="text-muted-foreground">End:</span> ${date(r.deliveryEndDate)}</p></div>` : "-";
export const formField = (label, name, input) => html`<div class="field"><label for="${name}">${label}</label>${input}</div>`;
export const sortHeader = (label, key) => html`<button class="inline-flex items-center gap-1" type="button" data-sort="${key}">${label} ↕</button>`;
export function mountFilters(el, state) {
  let timer, disposed = false;
  const cleanup = [];
  el.querySelectorAll("[data-filter]").forEach(input => {
    const update = () => { if (!disposed) state.set(Object.fromEntries([...el.querySelectorAll("[data-filter]")].map(i => [i.dataset.filter, i.value.trim()])), { filter: true, replace: input.tagName === "INPUT" }); };
    const event = input.tagName === "INPUT" ? "input" : "change";
    const listener = () => { clearTimeout(timer); if (input.tagName === "INPUT") timer = setTimeout(update, 500); else update(); };
    input.addEventListener(event, listener);
    cleanup.push(() => input.removeEventListener(event, listener));
  });
  const click = e => {
    if (disposed) return;
    const pg = e.target.closest("[data-page]"); if (pg) state.set({ page: pg.dataset.page });
    const sort = e.target.closest("[data-sort]"); if (sort) { const key = sort.dataset.sort, same = state.query.get("orderBy") === key; state.set(same && state.query.get("order") === "DESC" ? { orderBy: "createdAt", order: "ASC" } : { orderBy: key, order: same ? "DESC" : "ASC" }); }
  };
  el.addEventListener("click", click);
  return () => { disposed = true; clearTimeout(timer); el.removeEventListener("click", click); cleanup.forEach(fn => fn()); };
}
export const textFilter = (state, key, placeholder) => html`<div class="relative min-w-0">${icon("search", 'class="pointer-events-none absolute left-4 top-1/2 size-6 -translate-y-1/2 text-muted-foreground"')}<input class="input h-14 w-full min-w-0 rounded-lg bg-muted/30 pl-12" type="search" data-filter="${key}" aria-label="${placeholder}" placeholder="${placeholder}" value="${state.query.get(key) ?? ""}"></div>`;
export const selectFilter = (state, key, placeholder, options) => html`<select class="select h-14 min-w-0 w-full rounded-lg bg-muted/30" data-filter="${key}" aria-label="${placeholder}"><option value="">${placeholder}</option>${options.map(([v, label]) => html`<option value="${v}" ${state.query.get(key) === v ? "selected" : ""}>${label}</option>`)}</select>`;
