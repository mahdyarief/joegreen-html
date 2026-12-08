// dataTable({ columns: [{ title, render(row), className? }], rows, meta?: { page, pageSize, total } })
// Pagination buttons carry data-page; the page handles the click.
import { html } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

export function paginationControls(meta, { variant = "full", pageSizeOptions = [], pageSizeId, showQuickJumper = false, showTotal = true } = {}) {
  const pages = Math.max(1, Math.ceil(meta.total / meta.pageSize));
  const visiblePages = [...new Set([1, ...Array.from({ length: Math.min(5, pages) }, (_, i) => Math.max(1, Math.min(meta.page - 2, pages - 4)) + i), pages])].filter(page => page <= pages).sort((a,b) => a-b);
  const sizes = [...new Set([...pageSizeOptions, meta.pageSize])].sort((a,b) => a-b);
  return html`<footer class="flex w-full flex-wrap items-center ${showTotal ? "justify-between border-t" : "justify-end"} gap-2 px-4 py-3 text-xs text-muted-foreground">
    ${showTotal ? html`<span>${meta.total ? `${(meta.page - 1) * meta.pageSize + 1}-${Math.min(meta.page * meta.pageSize, meta.total)} of ${meta.total}` : "0 of 0"}</span>` : ""}
    <div class="flex flex-wrap items-center gap-2">
      <button type="button" class="btn order-3 size-7 min-w-7 p-0" data-variant="outline" data-size="sm" aria-label="Prev" data-page="${meta.page - 1}" ${meta.page <= 1 ? "disabled" : ""}>${icon("chevronDown", 'class="size-4 rotate-90"')}</button>
      ${variant === "simple" ? html`<span class="order-3">${meta.page} / ${pages}</span>` : visiblePages.map((page, index) => html`${index > 0 && page > visiblePages[index - 1] + 1 ? html`<span aria-hidden="true">…</span>` : ""}<button type="button" class="btn size-6 min-w-6 p-0 ${page === meta.page ? "border-primary text-primary" : "border-transparent"}" data-variant="outline" data-size="sm" data-page="${page}" aria-label="Page ${page}" ${page === meta.page ? html`aria-current="page"` : ""}>${page}</button>`) }
      <button type="button" class="btn order-3 size-7 min-w-7 p-0" data-variant="outline" data-size="sm" aria-label="Next" data-page="${meta.page + 1}" ${meta.page >= pages ? "disabled" : ""}>${icon("chevronDown", 'class="size-4 -rotate-90"')}</button>
      ${pageSizeOptions.length ? html`<label class="order-2 flex items-center gap-1 whitespace-nowrap">Rows per page:<select class="select h-6 w-28 px-2 text-xs" aria-label="Rows per page" data-table-page-size ${pageSizeId ? html`id="${pageSizeId}"` : ""}>${sizes.map(size => html`<option value="${size}" ${size === meta.pageSize ? "selected" : ""}>${size} / page</option>`)}</select></label>` : ""}
      ${showQuickJumper ? html`<label class="order-2 flex items-center gap-2 whitespace-nowrap">Go to<input type="number" class="input h-6 w-12 px-2 text-xs" min="1" max="${pages}" aria-label="Go to page" data-table-go-page></label>` : ""}
    </div>
  </footer>`;
}
export function dataTable({ columns, rows, meta, empty = "No data", headerVariant = "primary", striped = true, pagination = "full", pageSizeOptions = [], pageSizeId, showQuickJumper = false, wrapperClass = "card p-0" }) {
  return html`
    <div class="${wrapperClass}">
      <div class="table-container scrollbar scrollbar-thin overflow-x-auto">
        <table class="table text-sm leading-5">
          <thead><tr>${columns.map((c) => html`<th class="px-3 py-2 ${headerVariant === "primary" ? "bg-table-header text-table-header-foreground border-b text-xs font-semibold tracking-wide" : "bg-transparent text-foreground"} ${c.headerClassName ?? c.className ?? ""}">${c.title}</th>`)}</tr></thead>
          <tbody>
            ${rows.length
              ? rows.map((r) => html`<tr class="${striped ? "odd:bg-table-stripe" : ""}">${columns.map((c) => html`<td class="px-3 py-2 align-middle ${c.className ?? ""}">${c.render(r)}</td>`)}</tr>`)
              : html`<tr><td colspan="${columns.length}" class="py-10 text-center text-muted-foreground">${empty}</td></tr>`}
          </tbody>
        </table>
      </div>
      ${meta ? paginationControls(meta, { variant: pagination, pageSizeOptions, pageSizeId, showQuickJumper }) : ""}
    </div>`;
}
