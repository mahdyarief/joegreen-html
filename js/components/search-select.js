// Searchable Basecoat popover retaining the native select for FormData/validation.
import { html } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { observePopoverViewport } from "./popover-viewport.js";
let sequence = 0;
export function searchSelect(select, { placeholder, label, containerClass = "w-full", triggerClass = "h-14", searchPlaceholder = "Search", debounce = 500, empty = "No data" } = {}) {
  const fieldLabel = label || select.getAttribute("aria-label") || select.closest(".field")?.querySelector("label")?.textContent || "Select";
  const prompt = placeholder || select.options[0]?.label || "Select";
  const id = `search-select-${++sequence}`;
  const originalTabIndex = select.tabIndex;
  const originalHidden = select.hidden;
  const root = document.createElement("div"); root.className = `popover relative min-w-0 ${containerClass}`;
  root.innerHTML = html`
    <button type="button" role="combobox" class="btn w-full min-w-0 justify-between text-left font-medium ${triggerClass}" data-variant="outline" aria-label="${fieldLabel}" aria-haspopup="listbox" aria-controls="${id}" aria-expanded="false"><span class="min-w-0 flex-1 truncate" data-value></span><span class="shrink-0 [&_svg]:size-4">${icon("chevronDown")}</span></button>
    <div data-popover aria-hidden="true" class="w-full min-w-52 p-2"><div class="field"><input class="input mb-2" type="search" placeholder="${searchPlaceholder}" aria-label="Search ${fieldLabel}" autocomplete="off"></div><div id="${id}" role="listbox" class="max-h-64 overflow-y-auto"></div></div>
    <button type="button" class="btn absolute right-8 top-1/2 -translate-y-1/2" data-size="icon-sm" data-variant="ghost" data-clear aria-label="Clear ${fieldLabel}" hidden>×</button>`;
  select.after(root); select.hidden = true; select.tabIndex = -1;
  const trigger = root.querySelector('[role="combobox"]'), search = root.querySelector("input"), list = root.querySelector('[role="listbox"]'), clear = root.querySelector("[data-clear]");
  let timer, disposed = false, active = -1;
  function close(focus = true) {
    const disabled = trigger.disabled;
    if (trigger.getAttribute("aria-expanded") === "true") {
      trigger.disabled = false; trigger.click(); trigger.disabled = disabled;
    }
    if (focus && !disabled) trigger.focus();
  }
  function render() {
    if (disposed) return;
    trigger.disabled = select.disabled;
    search.disabled = select.disabled;
    if (select.disabled) close(false);
    const selected = [...select.selectedOptions].filter(option => option.value);
    root.querySelector("[data-value]").textContent = selected.length ? selected.map(option => option.label).join(", ") : prompt;
    clear.hidden = !selected.length; clear.disabled = select.disabled;
    const term = search.value.trim().toLowerCase();
    const options = [...select.options].filter(option => option.value && option.label.toLowerCase().includes(term));
    list.innerHTML = options.length ? html`${options.map((option, i) => html`<button type="button" role="option" class="btn h-auto min-h-9 w-full justify-start whitespace-normal text-left" data-variant="ghost" id="${id}-${i}" data-value="${option.value}" aria-selected="${option.selected}" ${option.disabled || select.disabled ? "disabled" : ""}>${option.label}${option.selected ? icon("check") : ""}</button>`)}` : html`<p class="p-3 text-center text-sm text-muted-foreground">${empty}</p>`;
    active = -1; search.removeAttribute("aria-activedescendant");
  }
  const onSearch = () => {
    clearTimeout(timer);
    if (debounce > 0) timer = setTimeout(render, debounce);
    else render();
  };
  const onPick = e => {
    const option = e.target.closest("[role=option]"); if (!option || option.disabled || select.disabled) return;
    select.value = option.dataset.value; select.dispatchEvent(new Event("change", { bubbles: true }));
    search.value = ""; render(); close();
  };
  const onClear = () => { if (select.disabled) return; select.value = ""; search.value = ""; select.dispatchEvent(new Event("change", { bubbles: true })); render(); };
  const onKey = e => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
    const options = [...list.querySelectorAll('[role="option"]:not(:disabled)')];
    if (e.key === "Enter" && options.length) { e.preventDefault(); options[Math.max(0, active)]?.click(); }
    if (!["ArrowDown", "ArrowUp"].includes(e.key) || !options.length) return;
    e.preventDefault(); active = active < 0 ? e.key === "ArrowDown" ? 0 : options.length - 1 : (active + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
    options.forEach((option, i) => option.classList.toggle("bg-accent", i === active));
    search.setAttribute("aria-activedescendant", options[active].id); options[active].scrollIntoView?.({ block: "nearest" });
  };
  const onTriggerKey = e => {
    if (select.disabled || !["ArrowDown", "ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    if (trigger.getAttribute("aria-expanded") !== "true") trigger.click();
    search.focus(); onKey(e);
  };
  search.addEventListener("input", onSearch); search.addEventListener("keydown", onKey); trigger.addEventListener("keydown", onTriggerKey); list.addEventListener("click", onPick); clear.addEventListener("click", onClear); select.addEventListener("change", render);
  const observer = new MutationObserver(render); observer.observe(select, { attributes: true, childList: true, subtree: true });
  const stopPositioning = observePopoverViewport(trigger, root.querySelector("[data-popover]"), () => search.focus());
  render();
  return () => { disposed = true; clearTimeout(timer); observer.disconnect(); stopPositioning(); search.removeEventListener("input", onSearch); search.removeEventListener("keydown", onKey); trigger.removeEventListener("keydown", onTriggerKey); list.removeEventListener("click", onPick); clear.removeEventListener("click", onClear); select.removeEventListener("change", render); root.remove(); select.hidden = originalHidden; select.tabIndex = originalTabIndex; };
}
