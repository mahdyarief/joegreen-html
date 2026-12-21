// Searchable Basecoat popover retaining the native select for FormData/validation.
import { html } from "../lib/dom.js";
import { trackPopoverViewport } from "./popover-viewport.js";
import { selectTrigger } from "./select-trigger.js";
let sequence = 0;
export function searchSelect(select, { id: triggerId, placeholder, label, containerClass = "w-full", triggerClass = "", searchPlaceholder = "Search",
  searchLabel, debounce = 500, empty = "No results found", onSearch } = {}) {
  const fieldLabel = label || select.getAttribute("aria-label") || select.closest(".field")?.querySelector("label")?.textContent || "Select";
  const prompt = placeholder || select.options[0]?.label || "Select";
  const id = `search-select-${++sequence}`;
  const originalTabIndex = select.tabIndex;
  const originalHidden = select.hidden;
  const root = document.createElement("div"); root.className = `select popover relative min-w-0 ${containerClass}`;
  root.dataset.selectInitialized = "true";
  root.dataset.appSelect = "";
  root.innerHTML = html`
    ${selectTrigger({ id: triggerId, label: fieldLabel, controls: id, className: triggerClass })}
    <div data-popover aria-hidden="true" hidden class="absolute inset-x-0 top-full z-50 mt-1 min-w-0 w-full rounded-lg border bg-popover p-1 text-popover-foreground shadow-md">
      <div class="field p-1"><input class="input h-9 text-sm" type="search" placeholder="${searchPlaceholder}" aria-label="${searchLabel ?? `Search ${fieldLabel}`}" autocomplete="off"></div>
      <div id="${id}" role="listbox" aria-label="${fieldLabel} options" ${select.multiple ? html`aria-multiselectable="true"` : ""} class="max-h-64 overflow-y-auto"></div>
    </div>
    <button type="button" class="btn absolute right-8 top-1/2 -translate-y-1/2" data-variant="ghost" data-clear aria-label="Clear ${fieldLabel}" hidden>×</button>`;
  select.after(root); select.hidden = true; select.tabIndex = -1;
  const trigger = root.querySelector('[role="combobox"]'), panel = root.querySelector('[data-popover]'), search = root.querySelector("input"), list = root.querySelector('[role="listbox"]'), clear = root.querySelector("[data-clear]");
  const viewport = trackPopoverViewport(trigger, panel);
  let timer, disposed = false, active = -1, opened = false;
  function close({ focus = true } = {}) {
    if (opened && panel.isConnected !== false && panel.getAttribute("popover") !== null) panel.hidePopover?.();
    viewport.stop();
    opened = false;
    panel.hidden = true; panel.setAttribute("aria-hidden", "true"); trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-activedescendant", "");
    active = -1; search.removeAttribute("aria-activedescendant");
    if (focus && !trigger.disabled) trigger.focus();
  }
  function open() {
    if (disposed || opened || select.disabled || trigger.disabled) return;
    opened = true; panel.hidden = false; panel.setAttribute("aria-hidden", "false"); trigger.setAttribute("aria-expanded", "true");
    if (typeof panel.showPopover === "function") {
      panel.setAttribute("popover", "manual");
      viewport.start();
      panel.showPopover();
    } else viewport.start();
    search.focus();
  }
  function render() {
    if (disposed) return;
    trigger.disabled = select.disabled;
    search.disabled = select.disabled;
    trigger.setAttribute("aria-invalid", select.getAttribute("aria-invalid") ?? "false");
    if (select.disabled) close({ focus: false });
    const selected = [...select.selectedOptions].filter(option => option.value);
    const selection = root.querySelector("[data-selection]");
    selection.textContent = selected.length ? selected.map(option => option.label).join(", ") : prompt;
    selection.classList.toggle("text-muted-foreground", !selected.length);
    clear.hidden = !selected.length; clear.disabled = select.disabled;
    const term = search.value.trim().toLowerCase();
    const options = [...select.options].filter(option => option.value && option.label.toLowerCase().includes(term));
    list.innerHTML = options.length ? html`${options.map((option, i) => html`<button type="button" role="option" class="min-h-9 text-left hover:bg-accent" id="${id}-${i}" data-value="${option.value}" aria-selected="${option.selected}" ${option.disabled || select.disabled ? "disabled" : ""}>${option.label}</button>`)}` : html`<p class="p-3 text-center text-sm text-muted-foreground">${empty}</p>`;
    active = -1; search.removeAttribute("aria-activedescendant");
  }
  const onInput = () => {
    clearTimeout(timer);
    if (debounce > 0) timer = setTimeout(render, debounce);
    else render();
    onSearch?.(search.value);
  };
  const onPick = e => {
    const option = e.target.closest("[role=option]"); if (!option || option.disabled || select.disabled) return;
    // Rendering replaces the clicked option. Keep Basecoat's outside-click handler from treating it as detached.
    e.stopPropagation();
    if (select.multiple) {
      const selected = [...select.options].find(row => row.value === option.dataset.value);
      if (selected) selected.selected = !selected.selected;
    } else {
      select.value = option.dataset.value;
      search.value = "";
    }
    select.dispatchEvent(new Event("change", { bubbles: true }));
    render();
    if (select.multiple) search.focus();
    else close();
  };
  const onClear = () => {
    if (select.disabled) return;
    if (select.multiple) for (const option of select.options) option.selected = false;
    else select.value = "";
    search.value = "";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    render();
  };
  const onKey = e => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
    const options = [...list.querySelectorAll('[role="option"]:not(:disabled)')];
    if (e.key === "Enter") { e.preventDefault(); options[Math.max(0, active)]?.click(); }
    if (!["ArrowDown", "ArrowUp"].includes(e.key) || !options.length) return;
    e.preventDefault(); active = active < 0 ? e.key === "ArrowDown" ? 0 : options.length - 1 : (active + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
    options.forEach((option, i) => option.classList.toggle("bg-accent", i === active));
    search.setAttribute("aria-activedescendant", options[active].id); options[active].scrollIntoView?.({ block: "nearest" });
  };
  const onTriggerKey = e => {
    if (select.disabled || !["ArrowDown", "ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    if (!opened) open();
    search.focus(); onKey(e);
  };
  const onTriggerClick = e => { e.preventDefault(); e.stopImmediatePropagation(); opened ? close() : open(); };
  const onOutside = event => { if (opened && !root.contains(event.target)) close({ focus: false }); };
  search.addEventListener("input", onInput); search.addEventListener("keydown", onKey); trigger.addEventListener("keydown", onTriggerKey); trigger.addEventListener("click", onTriggerClick, true); list.addEventListener("click", onPick); clear.addEventListener("click", onClear); select.addEventListener("change", render); if (typeof document?.addEventListener === "function") document.addEventListener("pointerdown", onOutside, true);
  const observer = new MutationObserver(render); observer.observe(select, { attributes: true, childList: true, subtree: true });
  render();
  return () => { disposed = true; clearTimeout(timer); observer.disconnect(); close({ focus: false }); search.removeEventListener("input", onInput); search.removeEventListener("keydown", onKey); trigger.removeEventListener("keydown", onTriggerKey); trigger.removeEventListener("click", onTriggerClick, true); list.removeEventListener("click", onPick); clear.removeEventListener("click", onClear); select.removeEventListener("change", render); if (typeof document?.removeEventListener === "function") document.removeEventListener("pointerdown", onOutside, true); root.remove(); select.hidden = originalHidden; select.tabIndex = originalTabIndex; };
}
