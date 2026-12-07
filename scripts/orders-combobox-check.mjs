// Real orders combobox events + asynchronous state transitions using a minimal
// HTML/EventTarget adapter. Browser rendering/layout remains a separate check.
import assert from "node:assert/strict";
import { html } from "../js/lib/dom.js";
import { mountSearchSelect, searchSelectMarkup } from "../js/components/async-search-select.js";
const decode = value => value.replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
class Element extends EventTarget {
  constructor(tag = "div", document) { super(); this.tagName = tag.toUpperCase(); this.ownerDocument = document; this.children = []; this.attributes = new Map(); this.parentElement = null; this._value = ""; this._text = ""; this.listeners = new Map(); }
  addEventListener(type, fn, options) { super.addEventListener(type, fn, options); if (!this.listeners.has(type)) this.listeners.set(type, new Set()); this.listeners.get(type).add(fn); }
  removeEventListener(type, fn, options) { super.removeEventListener(type, fn, options); this.listeners.get(type)?.delete(fn); }
  dispatchEvent(event) { if (!Object.hasOwn(event, "target")) Object.defineProperty(event, "target", { value: this, configurable: true }); const result = super.dispatchEvent(event); if (event.bubbles && !event.cancelBubble) this.parentElement?.dispatchEvent(event); return result; }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  removeAttribute(name) { this.attributes.delete(name); }
  get dataset() { return new Proxy({}, { get: (_, key) => this.getAttribute(`data-${String(key).replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`) }); }
  get disabled() { return this.attributes.has("disabled"); } set disabled(value) { value ? this.setAttribute("disabled", "") : this.removeAttribute("disabled"); }
  get hidden() { return this.attributes.has("hidden"); } set hidden(value) { value ? this.setAttribute("hidden", "") : this.removeAttribute("hidden"); }
  get required() { return this.attributes.has("required"); } set required(value) { value ? this.setAttribute("required", "") : this.removeAttribute("required"); }
  get value() { return this._value; } set value(value) { this._value = String(value); }
  setCustomValidity(value) { this.validationMessage = value; }
  get innerHTML() { return this._html ?? ""; }
  set innerHTML(value) {
    this._html = String(value); this.children = []; this._text = ""; const stack = [this], tags = /<\/?([A-Za-z][\w-]*)\b[^>]*>/g; let token, end = 0;
    while ((token = tags.exec(this._html))) {
      stack.at(-1)._text += decode(this._html.slice(end, token.index)); end = tags.lastIndex;
      if (token[0].startsWith("</")) { if (stack.length > 1) stack.pop(); continue; }
      const element = new Element(token[1], this.ownerDocument), attributes = token[0].slice(token[1].length + 1, -1);
      for (const attr of attributes.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) element.setAttribute(attr[1], decode(attr[2] ?? ""));
      element._value = element.getAttribute("value") ?? ""; stack.at(-1).append(element);
      if (!/^(INPUT|IMG|PATH|CIRCLE|RECT|HR|BR)$/.test(element.tagName) && !token[0].endsWith("/>")) stack.push(element);
    }
    stack.at(-1)._text += decode(this._html.slice(end));
  }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(""); } set textContent(value) { this.children = []; this._text = String(value); }
  append(child) { child.parentElement = this; this.children.push(child); }
  matches(selector) {
    if (selector.includes(":not(:disabled)") && this.disabled) return false; selector = selector.replace(":not(:disabled)", "");
    if (selector.startsWith("#")) return this.getAttribute("id") === selector.slice(1);
    const tag = selector.match(/^[A-Za-z][\w-]*/)?.[0]; if (tag && this.tagName !== tag.toUpperCase()) return false;
    for (const attr of selector.matchAll(/\[([\w-]+)(?:=["']?([^\]"']+)["']?)?\]/g)) if (!this.attributes.has(attr[1]) || attr[2] != null && this.getAttribute(attr[1]) !== attr[2]) return false;
    return Boolean(tag || selector.startsWith("["));
  }
  querySelectorAll(selector) { return this.children.flatMap(child => [...(child.matches(selector) ? [child] : []), ...child.querySelectorAll(selector)]); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  closest(selector) { return this.matches(selector) ? this : this.parentElement?.closest(selector) ?? null; }
  contains(target) { return target === this || this.children.some(child => child.contains(target)); }
  focus() { this.ownerDocument.activeElement = this; }
  click() { if (!this.disabled) this.dispatchEvent(new Event("click", { bubbles: true, cancelable: true })); }
}
const document = new Element("document"); document.ownerDocument = document; document.activeElement = null; globalThis.document = document;
const host = new Element("div", document); document.append(host);
const tick = ms => new Promise(resolve => setTimeout(resolve, ms ?? 0));
const input = (node, value) => { node.value = value; node.dispatchEvent(new Event("input", { bubbles: true })); };
const key = (node, value) => { const event = new Event("keydown", { bubbles: true, cancelable: true }); Object.defineProperty(event, "key", { value }); node.dispatchEvent(event); };
const options = { id: "order", name: "OrderId", label: "Order", placeholder: "Select Order", required: true, requiredMessage: "Please select order", debounce: 10 };
const markup = searchSelectMarkup(options).toString(); assert.equal((markup.match(/role="combobox"/g) ?? []).length, 1); assert(!markup.includes("<select")); assert(markup.includes('name="OrderId"') && markup.includes('data-required="Please select order"'));
let changes = [], calls = [];
const rows = [{ id: "1", orderCode: "SO-1", po: "PO-1" }, { id: "2", orderCode: "SO-2", disabled: true }];
let combo = mountSearchSelect(host, { ...options, getText: row => row.orderCode, renderOption: row => html`${row.orderCode}${row.po ? html`<span class="badge">${row.po}</span>` : ""}`, isDisabled: row => row.disabled, load: async ({ search }) => { calls.push(search); return rows.filter(row => !search || row.orderCode.includes(search)); }, onChange: row => changes.push(row?.id ?? null) });
await combo.ready; assert.equal(combo.valueInput.required, true); combo.trigger.click(); await tick(); assert.equal(combo.trigger.getAttribute("aria-expanded"), "true");
assert.equal(document.activeElement, combo.search); input(combo.search, "SO-"); assert.equal(calls.at(-1), ""); await tick(20); assert.equal(calls.at(-1), "SO-");
combo.root.querySelector('[data-option="2"]').click(); assert.equal(combo.valueInput.value, ""); key(combo.search, "ArrowDown"); assert.equal(document.activeElement.dataset.option, "1");
combo.root.querySelector('[data-option="1"]').click(); assert.equal(combo.valueInput.value, "1"); assert.equal(combo.trigger.getAttribute("aria-expanded"), "false"); assert.deepEqual(changes, ["1"]); assert(combo.trigger.textContent.includes("PO-1"));
combo.root.querySelector("[data-clear]").click(); assert.equal(combo.valueInput.value, ""); assert.deepEqual(changes, ["1", null]);
combo.open(); await tick(); key(combo.search, "Escape"); assert.equal(combo.trigger.getAttribute("aria-expanded"), "false");
combo.setDisabled(true); combo.trigger.click(); assert.equal(combo.trigger.getAttribute("aria-expanded"), "false"); assert(combo.valueInput.disabled); combo.setDisabled(false);
combo.open(); await tick(); document.dispatchEvent(new Event("pointerdown")); assert.equal(combo.trigger.getAttribute("aria-expanded"), "false");
const panel = combo.root.querySelector("[data-popover]"); let nativeOpens = 0, nativeCloses = 0;
panel.setAttribute("popover", "manual"); panel.showPopover = () => nativeOpens++; panel.hidePopover = () => nativeCloses++;
combo.open(); combo.close(); assert.equal(nativeOpens, 1); assert.equal(nativeCloses, 1);
input(combo.search, "pending"); const before = calls.length; combo.destroy(); await tick(20); assert.equal(calls.length, before); assert.equal(document.listeners.get("pointerdown").size, 0); assert.equal(combo.root.listeners.get("keydown").size, 0);
console.log("PASS: actual orders combobox open/search/select/disabled/clear/keyboard/Escape/outside/cleanup; rich PO badge and required value");
const pending = new Map();
combo = mountSearchSelect(host, { ...options, resetSearchOnClose: true, getText: row => row.label, load: ({ search }) => search ? new Promise(resolve => pending.set(search, resolve)) : Promise.resolve([]) });
await combo.ready; combo.open(); await tick(); input(combo.search, "old"); await tick(15); input(combo.search, "new"); await tick(15);
pending.get("new")([{ id: "new", label: "New result" }]); await tick(); pending.get("old")([{ id: "old", label: "Stale result" }]); await tick(); assert(combo.root.querySelector('[data-option="new"]')); assert.equal(combo.root.querySelector('[data-option="old"]'), null);
combo.select({ id: "saved", label: "Saved selection" }); combo.open(); await tick(); assert.equal(combo.valueInput.value, "saved"); assert(combo.root.querySelector('[data-option="saved"]')); combo.close(); assert.equal(combo.search.value, ""); combo.destroy();
let failed = true;
combo = mountSearchSelect(host, { ...options, getText: row => row.label, load: async ({ page }) => { if (failed) throw new Error("Service unavailable"); return { data: [{ id: page, label: `Page ${page}` }], meta: { page, pageSize: 1, total: 2 } }; } });
await combo.ready; assert(combo.root.textContent.includes("Service unavailable")); failed = false; combo.root.querySelector("[data-retry]").click(); await tick(); combo.root.querySelector('[data-select-page="2"]').click(); await tick(); assert(combo.root.querySelector('[data-option="2"]')); combo.destroy();
console.log("PASS: actual async stale-response exclusion, retained selection, search reset, retry, pagination and listener disposal");
