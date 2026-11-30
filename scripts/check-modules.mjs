// Checks local ESM dependencies and every registered route without starting a browser.
import assert from "node:assert/strict";
import { readdir, readFile, access } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { routes } from "../js/routes.js";
import { allMenuPaths } from "../js/menu.js";
import { api } from "../js/api.js";
import { permissions } from "../js/mock/permissions.js";
import { icon } from "../js/lib/icons.js";

const root = fileURLToPath(new URL("../js/", import.meta.url));
async function files(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return (await Promise.all(entries.map(e => e.isDirectory() ? files(resolve(dir, e.name)) : e.name.endsWith(".js") ? [resolve(dir, e.name)] : []))).flat();
}
const modules = await files(root);
for (const file of modules) {
  const source = await readFile(file, "utf8");
  for (const match of source.matchAll(/\bicon\(["']([^"']+)["']/g)) assert(String(icon(match[1])).replace(/<svg\b[^>]*>/, "").replace(/<\/svg>$/, "").trim(), `Unknown icon ${match[1]} in ${file}`);
  for (const match of source.matchAll(/(?:from\s*|import\s*\(\s*)["'](\.[^"']+)["']/g)) {
    const target = resolve(dirname(file), match[1]);
    await access(target).catch(() => { throw new Error(`Missing import ${match[1]} in ${file}`); });
  }
  if (!file.endsWith("main.js") && !file.endsWith(".test.js")) await import(pathToFileURL(file));
}
assert.equal(new Set(routes.map(r => r.path)).size, routes.length, "Duplicate route paths");
for (const route of routes) {
  assert.equal(typeof (await route.page()).default, "function", route.path);
  for (const code of [].concat(route.permission ?? [])) assert(permissions.some(p => p.code === code), `Unknown route permission ${code}`);
  if (!route.path.includes(":")) {
    const parts = route.path.split("/");
    const first = routes.find(r => { const expected = r.path.split("/"); return expected.length === parts.length && expected.every((part, i) => part.startsWith(":") || part === parts[i]); });
    assert.equal(first.path, route.path, `Static route shadowed: ${route.path}`);
  }
}
const placeholders = allMenuPaths.filter(path => routes.find(r => r.path === path)?.page.toString().includes("placeholder"));
console.log(JSON.stringify({ modules: modules.length, routes: routes.length, apiDomains: Object.keys(api), placeholders }, null, 2));
if (process.argv.includes("--complete")) assert.deepEqual(placeholders, [], "Sidebar routes still use placeholders");
console.log("PASS: local imports, module exports, route loading and duplicate-route check");
