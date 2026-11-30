// Settings-only helpers. Shared foundation components remain unchanged.
import { html } from "../../lib/dom.js";
import { openModal } from "../../components/modal.js";

export const loading = () => html`<div class="flex flex-col gap-3" aria-busy="true">${[1, 2, 3].map(() => html`<div class="skeleton h-12 w-full"></div>`)}</div>`;
export function queryState({ query, path, navigate }) {
  const canonical = new URLSearchParams(query);
  for (const [key, fallback, max] of [["page", 1, Number.MAX_SAFE_INTEGER], ["pageSize", 10, 100]]) {
    if (canonical.has(key) && (!Number.isInteger(Number(canonical.get(key))) || Number(canonical.get(key)) < 1 || Number(canonical.get(key)) > max)) canonical.set(key, String(fallback));
  }
  return {
    canonical,
    page: Number(canonical.get("page") || 1), pageSize: Number(canonical.get("pageSize") || 10),
    set(patch, { replace = false, reset = false } = {}) {
      const q = new URLSearchParams(canonical);
      if (reset) q.set("page", "1");
      Object.entries(patch).forEach(([key, value]) => !value || value === "ALL" ? q.delete(key) : q.set(key, String(value)));
      navigate(`${path}${q.size ? `?${q}` : ""}`, { replace });
    },
    normalize() { if (canonical.toString() !== query.toString()) { navigate(`${path}?${canonical}`, { replace: true }); return true; } return false; },
  };
}
export function ask({ title, description, action, cancel = "Cancel" }) {
  return new Promise(resolve => {
    const modal = openModal({ title, description, body: "", footer: html`<button class="btn" data-variant="outline" data-answer="no">${cancel}</button><button class="btn" data-variant="destructive" data-answer="yes">${action}</button>` });
    modal.el.querySelector("h2").id = "settings-confirm-title";
    modal.el.setAttribute("aria-labelledby", "settings-confirm-title");
    modal.el.addEventListener("click", e => { const b = e.target.closest("[data-answer]"); if (b) { resolve(b.dataset.answer === "yes"); modal.close(); } });
    modal.closed.then(() => resolve(false));
  });
}
