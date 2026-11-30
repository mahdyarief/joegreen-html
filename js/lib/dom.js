// Escape untrusted values before putting them into innerHTML.
export const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Trusted markup wrapper. html`` returns one, so nested templates are not double-escaped.
class Safe {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}
export const raw = (s) => new Safe(String(s));
const part = (v) =>
  v instanceof Safe ? v.s : Array.isArray(v) ? v.map(part).join("") : v === false || v == null ? "" : esc(v);
export const html = (strings, ...vals) => raw(strings.reduce((out, s, i) => out + part(vals[i - 1]) + s));

export const $ = (sel, root = document) => root.querySelector(sel);

export function toast(category, title, description) {
  document.getElementById("toaster")?.toast?.({ category, title, description });
}

export const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : "");
