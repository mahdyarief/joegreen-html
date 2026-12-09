// Filter bar used by list pages. Renders a status button-group, debounced search input and selects.
// filterBar({ statuses, status, search, searchPlaceholder, selects }) -> markup
// mountFilterBar(el, onChange) wires it; onChange(patch) receives URL-query patches.
import { html, capitalize } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

// One compact control size for list filters, matching Master Data form fields (DESIGN.md: 36 px control, text-sm).
const FILTER_CONTROL = "h-9 text-sm";

export function filterBar({
  statuses, // ["ALL","ACTIVE","INACTIVE"]
  status = "ALL",
  search = "",
  searchPlaceholder = "Search",
  selects = [], // [{ id, label, value, options: [{ value, label }], placeholder, width }]
  extra = "",
} = {}) {
  return html`
    <div class="flex flex-col gap-4 border-b px-4 py-4 lg:flex-row lg:items-center lg:gap-3 lg:px-6" data-filter-bar>
      ${statuses?.length
        ? html`<div class="button-group w-fit shrink-0" role="group" aria-label="Status filter">
            ${statuses.map(
              (s) => html`<button type="button" class="btn ${FILTER_CONTROL}"
                data-variant="${s === status ? "primary" : "outline"}" aria-pressed="${s === status}" data-status="${s}">${capitalize(s.split("_").join(" "))}</button>`,
            )}
          </div>`
        : ""}
      ${searchPlaceholder
        ? html`<div class="relative min-w-0 flex-1 lg:max-w-xs">
            <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground [&_svg]:size-4">${icon("search")}</span>
            <input type="search" class="input ${FILTER_CONTROL} pl-9" data-search value="${search}" placeholder="${searchPlaceholder}" aria-label="${searchPlaceholder}" autocomplete="off">
          </div>`
        : ""}
      ${selects.map(
        (s) => html`<select class="select ${FILTER_CONTROL} w-full ${s.width ?? "lg:w-52"}" data-select="${s.id}" aria-label="${s.label ?? s.id}">
          <option value="">${s.placeholder ?? `All ${s.label ?? s.id}`}</option>
          ${s.options.map((o) => html`<option value="${o.value}" ${String(o.value) === String(s.value ?? "") ? "selected" : ""}>${o.label}</option>`)}
        </select>`,
      )}
      ${extra}
    </div>`;
}

// onChange(patch) — search calls it debounced (300ms), the rest immediately.
export function mountFilterBar(root, onChange, { debounce = 300 } = {}) {
  const bar = root.querySelector("[data-filter-bar]");
  if (!bar) return;

  bar.addEventListener("click", (e) => {
    const b = e.target.closest("[data-status]");
    if (!b) return;
    const v = b.dataset.status;
    onChange({ status: v === "ALL" ? "" : v, page: "" });
  });

  let timer;
  bar.addEventListener("input", (e) => {
    const s = e.target.closest("[data-search]");
    if (!s) return;
    clearTimeout(timer);
    timer = setTimeout(() => onChange({ search: s.value.trim() || "", page: "" }), debounce);
  });

  bar.addEventListener("change", (e) => {
    const s = e.target.closest("[data-select]");
    if (s) onChange({ [s.dataset.select]: s.value, page: "" });
  });

  // Clear the pending search when the page unmounts.
  return () => clearTimeout(timer);
}
