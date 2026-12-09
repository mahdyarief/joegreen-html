// Source-compatible searchable select using Basecoat's popover markup. The
// controller owns its events so component auto-init cannot double-toggle it.
import { html } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { selectTrigger } from "./select-trigger.js";
import { trackPopoverViewport } from "./popover-viewport.js";

export function searchSelectMarkup({ id, name, label, placeholder, searchPlaceholder = placeholder, required = false, requiredMessage = "Please select an option", disabled = false }) {
  return html`<div class="select popover relative min-w-0 w-full" data-search-select="${id}" data-select-initialized="true" data-app-select>
    ${selectTrigger({ id, label, controls: `${id}-options`, placeholder, disabled })}
    <div data-popover aria-hidden="true" hidden class="absolute inset-x-0 top-full z-50 mt-1 min-w-0 w-full rounded-lg border bg-popover p-1 text-popover-foreground shadow-md">
      <div class="relative p-1">${icon("search", 'class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"')}<input type="search" class="input h-9 w-full min-w-0 pl-8 text-sm" data-search placeholder="${searchPlaceholder}" aria-label="Search ${label.toLowerCase()}" autocomplete="off" ${disabled ? "disabled" : ""}></div>
      <div id="${id}-options" role="listbox" aria-label="${label} options" class="max-h-64 overflow-y-auto p-1" data-options></div><div data-pager class="flex justify-between gap-2"></div>
    </div>
    <button type="button" class="btn absolute right-8 top-1/2 -translate-y-1/2" data-variant="ghost" data-size="icon-sm" data-clear aria-label="Clear ${label.toLowerCase()}" hidden>×</button>
    <input class="sr-only pointer-events-none absolute" tabindex="-1" type="text" name="${name}" data-value aria-label="${label} value" ${required ? html`required data-required="${requiredMessage}"` : ""} ${disabled ? "disabled" : ""}>
  </div>`;
}

export function mountSearchSelect(host, options) {
  host.innerHTML = searchSelectMarkup(options);
  const root = host.querySelector("[data-search-select]"), trigger = root.querySelector("[role=combobox]"), panel = root.querySelector("[data-popover]"), search = root.querySelector("[data-search]"), value = root.querySelector("input[data-value]"), clear = root.querySelector("[data-clear]"), result = root.querySelector("[data-options]"), pager = root.querySelector("[data-pager]");
  const viewport = trackPopoverViewport(trigger, panel);
  let selected = options.selected ?? null, rows = [], meta, opened = false, loading = false, error = "", disabled = Boolean(options.disabled), disposed = false, request = 0, page = 1, timer;
  const text = row => options.getText?.(row) ?? row?.label ?? row?.name ?? String(row?.id ?? "");
  const content = row => options.renderOption?.(row) ?? text(row);

  function renderSelection() {
    value.value = selected ? String(selected.id) : "";
    trigger.querySelector("[data-selection]").innerHTML = selected ? html`${content(selected)}` : html`<span class="text-muted-foreground">${options.placeholder}</span>`;
    trigger.disabled = disabled; value.disabled = disabled; search.disabled = disabled;
    trigger.setAttribute("aria-busy", String(loading)); clear.hidden = !selected || disabled || options.clearable === false; clear.disabled = disabled;
  }
  function renderResults() {
    if (disposed) return;
    result.setAttribute("aria-busy", String(loading));
    if (loading) result.innerHTML = html`<p role="status" class="p-3 text-sm text-muted-foreground">${options.loadingText ?? "Loading..."}</p>`;
    else if (error) result.innerHTML = html`<div class="p-3 text-sm"><p class="text-destructive">${error}</p><button type="button" class="btn mt-2" data-variant="outline" data-retry>Retry</button></div>`;
    else {
      const visible = selected && !rows.some(row => String(row.id) === String(selected.id)) ? [selected, ...rows] : rows;
      result.innerHTML = visible.length ? html`${visible.map(row => html`<button type="button" class="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-accent focus:bg-accent disabled:opacity-50" role="option" aria-selected="${String(row.id) === String(selected?.id)}" data-option="${row.id}" data-value="${row.id}" ${options.isDisabled?.(row) ? "disabled" : ""}><span class="min-w-0 flex-1">${content(row)}</span></button>`)}` : html`<p role="status" class="p-3 text-sm text-muted-foreground">${options.emptyText ?? "No results found"}</p>`;
    }
    pager.innerHTML = meta && meta.total > meta.pageSize ? html`<button type="button" class="btn" data-variant="ghost" data-size="sm" data-select-page="${meta.page - 1}" ${meta.page <= 1 ? "disabled" : ""}>Prev</button><span class="text-xs">${meta.page} / ${Math.ceil(meta.total / meta.pageSize)}</span><button type="button" class="btn" data-variant="ghost" data-size="sm" data-select-page="${meta.page + 1}" ${meta.page * meta.pageSize >= meta.total ? "disabled" : ""}>Next</button>` : "";
    renderSelection();
  }
  async function load(term = search.value, nextPage = page) {
    const current = ++request; page = nextPage;
    if (disabled || disposed) return;
    loading = true; error = ""; renderResults();
    try {
      const response = await options.load({ search: term, page, pageSize: options.pageSize ?? 100 });
      if (disposed || current !== request) return;
      rows = Array.isArray(response) ? response : response.data; meta = response.meta;
      if (selected) selected = rows.find(row => String(row.id) === String(selected.id)) ?? selected;
    } catch (err) { if (!disposed && current === request) error = err.message || "Unable to load options"; }
    finally { if (!disposed && current === request) { loading = false; renderResults(); } }
  }
  function close({ focus = false } = {}) {
    // Basecoat may upgrade the panel to a native popover after auto-init.
    // Keep its top-layer lifecycle in sync with the controlled fallback.
    if (opened && panel.isConnected !== false && panel.getAttribute("popover") !== null) panel.hidePopover?.();
    viewport.stop();
    opened = false; panel.hidden = true; panel.setAttribute("aria-hidden", "true"); trigger.setAttribute("aria-expanded", "false");
    if (timer != null) {
      clearTimeout(timer);
      timer = undefined;
      loading = false;
      renderResults();
    }
    if (options.resetSearchOnClose) search.value = "";
    if (focus) trigger.focus();
  }
  function open() {
    if (disabled || disposed || opened) return;
    opened = true; panel.hidden = false; panel.setAttribute("aria-hidden", "false"); trigger.setAttribute("aria-expanded", "true");
    if (typeof panel.showPopover === "function") {
      panel.setAttribute("popover", "manual");
      viewport.start();
      panel.showPopover();
    } else viewport.start();
    search.focus(); load(search.value, 1);
  }
  const triggerClick = event => { event.preventDefault(); event.stopImmediatePropagation(); opened ? close() : open(); };
  const input = () => {
    clearTimeout(timer);
    const debounce = options.debounce ?? 500;
    if (!debounce) return void load(search.value, 1);
    ++request;
    loading = true;
    error = "";
    renderResults();
    timer = setTimeout(() => { timer = undefined; void load(search.value, 1); }, debounce);
  };
  function select(row, notify = true) {
    selected = row; value.setCustomValidity(""); renderSelection(); renderResults(); close();
    if (notify) options.onChange?.(row);
  }
  const click = event => {
    const option = event.target.closest("[data-option]");
    if (option && !option.disabled) { const row = rows.find(r => String(r.id) === option.dataset.option) ?? selected; if (row) select(row); return; }
    if (event.target.closest("[data-clear]")) { event.preventDefault(); event.stopPropagation(); select(null); trigger.focus(); }
    if (event.target.closest("[data-retry]")) load();
    const pg = event.target.closest("[data-select-page]"); if (pg && !pg.disabled) load(search.value, Number(pg.dataset.selectPage));
  };
  const outside = event => { if (opened && !root.contains(event.target)) close(); };
  const keydown = event => {
    if (event.key === "Escape" && opened) { event.preventDefault(); event.stopImmediatePropagation(); close({ focus: true }); }
    if (["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      if (!opened) return open();
      const buttons = [...result.querySelectorAll('[role="option"]:not(:disabled)')];
      const index = buttons.indexOf(document.activeElement), next = event.key === "ArrowDown" ? Math.min(index + 1, buttons.length - 1) : Math.max(index - 1, 0); buttons[next]?.focus();
    }
    if (event.key === "Enter" && event.target === search) { event.preventDefault(); result.querySelector('[role="option"]:not(:disabled)')?.click(); }
  };
  trigger.addEventListener("click", triggerClick, true); search.addEventListener("input", input); root.addEventListener("click", click); root.addEventListener("keydown", keydown, true); document.addEventListener("pointerdown", outside, true);
  renderSelection();
  const ready = disabled ? Promise.resolve() : load("", 1);
  return {
    root, trigger, search, valueInput: value, ready, open, close,
    get selected() { return selected; },
    get disabled() { return disabled; },
    select(row, notify = false) { select(row, notify); },
    setDisabled(next) { disabled = next; if (next) { ++request; loading = false; close(); } renderSelection(); },
    setRequired(next) { value.required = next; },
    setPlaceholder(next) { options.placeholder = next; search.placeholder = options.searchPlaceholder ?? next; renderSelection(); },
    reload() { search.value = ""; return load("", 1); },
    destroy() { disposed = true; ++request; clearTimeout(timer); close(); trigger.removeEventListener("click", triggerClick, true); search.removeEventListener("input", input); root.removeEventListener("click", click); root.removeEventListener("keydown", keydown, true); document.removeEventListener("pointerdown", outside, true); },
  };
}
