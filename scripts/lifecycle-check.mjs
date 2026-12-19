// Runs the real router with stub layouts/pages and DOM event targets. No browser
// or production data is required. node --experimental-vm-modules scripts/lifecycle-check.mjs
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { bindFilters } from "../js/pages/reports/report-ui.js";

let fakeDocument;
class Element extends EventTarget {
  constructor() { super(); this.dataset = {}; this.children = []; this.innerHTML = ""; }
  replaceChildren(...children) { this.children.forEach(child => child.parent = null); this.children = children; children.forEach(child => child.parent = this); this.innerHTML = ""; }
  querySelectorAll() { return this.children.filter(child => ["INPUT", "BUTTON"].includes(child.tagName)); }
  querySelector() { return null; }
  closest() { return this.button ?? null; }
  contains(node) { return node === this || this.children.some(child => child.contains(node)); }
  get isConnected() { return this.connected || this.parent?.isConnected || false; }
  getAttribute(name) { return this[name] ?? null; }
  focus() { fakeDocument.activeElement = this; }
  setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; }
}
const target = new Element(), calls = [];
target.button = { dataset: { page: "2" } };
const removeOld = bindFilters(target, { set: () => calls.push("old") });
removeOld();
const removeCurrent = bindFilters(target, { set: () => calls.push("current") });
target.dispatchEvent(new Event("click"));
assert.deepEqual(calls, ["current"]);
removeCurrent(); target.dispatchEvent(new Event("click"));
assert.deepEqual(calls, ["current"]);

const outlet = new Element(), app = new Element(), mounts = [];
outlet.connected = true;
let resolveSlow, cleanupCount = 0;
const slow = new Promise(resolve => { resolveSlow = resolve; });
const routes = [
  { path: "/first", layout: "dashboard", page: async () => ({ default: async host => { mounts.push(host); host.innerHTML = "first"; host.addEventListener("click", () => calls.push("first page")); return () => { cleanupCount++; }; } }) },
  { path: "/second", layout: "dashboard", page: async () => ({ default: async host => { mounts.push(host); host.innerHTML = "second"; return () => { cleanupCount++; }; } }) },
  { path: "/slow", layout: "dashboard", page: async () => ({ default: async host => { mounts.push(host); await slow; host.innerHTML = "late response"; return () => { cleanupCount++; }; } }) },
  { path: "/filter", layout: "dashboard", page: async () => ({ default: async (host, ctx) => { const input = new Element(); input.tagName = ctx.query.get("control") === "combo" ? "BUTTON" : "INPUT"; input.role = input.tagName === "BUTTON" ? "combobox" : null; input.id = "search"; input.value = ctx.query.get("search"); if (input.tagName === "INPUT") { input.selectionStart = 0; input.selectionEnd = 0; } host.replaceChildren(input); } }) },
];
const location = { hash: "#/first", replace(value) { this.hash = value; } };
fakeDocument = { body: new Element(), activeElement: null, getElementById: () => app, createElement: () => new Element() };
const context = vm.createContext({ console, URLSearchParams, location, setTimeout, clearTimeout, MutationObserver: class { observe() {} disconnect() {} }, document: fakeDocument, addEventListener() {}, routeFixtures: routes, layoutFixture: { outlet, update() {} }, authFixture: { user: {}, has: () => true } });
const cache = new Map();
async function stub(name, source) {
  if (!cache.has(name)) {
    const module = new vm.SourceTextModule(source, { context, identifier: name });
    cache.set(name, module); await module.link(() => { throw new Error("Unexpected fixture import"); }); await module.evaluate();
  }
  return cache.get(name);
}
const module = new vm.SourceTextModule(await readFile(new URL("../js/router.js", import.meta.url), "utf8"), {
  context, identifier: "router",
  importModuleDynamically: () => stub("layout", "export default async function(){ return globalThis.layoutFixture; }"),
});
const fixtureModules = {
  "./routes.js": "export const routes = globalThis.routeFixtures;",
  "./auth.js": "let sampleViewer = null; export function setSampleViewer(user) { sampleViewer = user; } export const auth = { get user() { return sampleViewer ?? globalThis.authFixture?.user ?? null; }, get activeProjectId() { return globalThis.authFixture?.activeProjectId ?? null; }, save() {}, setProject() {}, signout() {}, has() { return true; } };",
  "./menu.js": "export const homePath = () => '/home';",
  "./components/page-loading.js": "export const pageLoading = () => 'Loading';",
  "./lib/dom.js": "export const html = (parts, ...values) => parts.reduce((s,p,i) => s + p + (values[i] ?? ''), '');",
  "./lib/hash-navigation.js": "export function createHashNavigation(render) { return { navigate(path, {replace=false}={}) { const hash='#'+path; if(location.hash===hash) return; if(replace) location.replace(hash); else location.hash=hash; }, replaceCurrentUrl() {}, beforeLeave() { return () => {}; }, start() { render(); } }; }",
};
await module.link(name => {
  assert.ok(fixtureModules[name], `Unexpected import: ${name}`);
  return stub(name, fixtureModules[name]);
});
await module.evaluate();
await module.namespace.refresh();
const firstHost = outlet.children[0];
location.hash = "#/second"; await module.namespace.refresh();
assert.notEqual(outlet.children[0], firstHost);
assert.equal(outlet.children[0].innerHTML, "second");
outlet.children[0].dispatchEvent(new Event("click"));
assert(!calls.includes("first page"));
location.hash = "#/slow";
const pending = module.namespace.refresh();
await new Promise(resolve => setImmediate(resolve));
const oldHost = outlet.children[0];
location.hash = "#/second"; await module.namespace.refresh();
resolveSlow(); await pending;
assert.equal(oldHost.innerHTML, "late response");
assert.equal(outlet.children[0].innerHTML, "second");
assert(cleanupCount >= 3);
location.hash = "#/filter?search=a"; await module.namespace.refresh();
const oldInput = outlet.children[0].children[0]; fakeDocument.activeElement = oldInput;
oldInput.setSelectionRange(3, 3);
location.hash = "#/filter?search=abc"; await module.namespace.refresh();
const newInput = outlet.children[0].children[0];
assert.notEqual(oldInput, newInput); assert.equal(fakeDocument.activeElement, newInput); assert.equal(newInput.selectionStart, 3);
location.hash = "#/filter?control=combo&search=a"; await module.namespace.refresh();
fakeDocument.activeElement = outlet.children[0].children[0];
location.hash = "#/filter?control=combo&search=b"; await module.namespace.refresh();
assert.equal(fakeDocument.activeElement, outlet.children[0].children[0]); assert.equal(fakeDocument.activeElement.tagName, "BUTTON");
console.log("PASS: report handlers removed; real router isolates route hosts/stale requests/old click listeners and preserves filter/combobox focus and caret");
