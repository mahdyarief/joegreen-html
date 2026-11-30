// dataTable({ columns: [{ title, render(row), className? }], rows, meta?: { page, pageSize, total } })
// Pagination buttons carry data-page; the page handles the click.
import { html } from "../lib/dom.js";

export function dataTable({ columns, rows, meta, empty = "No data" }) {
  const pages = meta ? Math.max(1, Math.ceil(meta.total / meta.pageSize)) : 1;
  return html`
    <div class="card p-0">
      <div class="table-container scrollbar scrollbar-thin overflow-x-auto">
        <table class="table">
          <thead><tr>${columns.map((c) => html`<th class="${c.className ?? ""}">${c.title}</th>`)}</tr></thead>
          <tbody>
            ${rows.length
              ? rows.map((r) => html`<tr>${columns.map((c) => html`<td class="${c.className ?? ""}">${c.render(r)}</td>`)}</tr>`)
              : html`<tr><td colspan="${columns.length}" class="py-10 text-center text-muted-foreground">${empty}</td></tr>`}
          </tbody>
        </table>
      </div>
      ${meta
        ? html`<footer class="flex items-center justify-between gap-2 border-t px-4 py-3 text-sm text-muted-foreground">
            <span>${meta.total ? `${(meta.page - 1) * meta.pageSize + 1}-${Math.min(meta.page * meta.pageSize, meta.total)} of ${meta.total}` : "0 of 0"}</span>
            <div class="flex items-center gap-2">
              <button type="button" class="btn" data-variant="outline" data-size="sm" data-page="${meta.page - 1}" ${meta.page <= 1 ? "disabled" : ""}>Prev</button>
              <span>${meta.page} / ${pages}</span>
              <button type="button" class="btn" data-variant="outline" data-size="sm" data-page="${meta.page + 1}" ${meta.page >= pages ? "disabled" : ""}>Next</button>
            </div>
          </footer>`
        : ""}
    </div>`;
}
