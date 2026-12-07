// app/(tabs)/qr-generator.tsx: Production Planning list (search + Stock In status filter + batch cards).
import { html, icon, button, bottomBar, sectionHeader, searchBar, loadingScreen, emptyState, label, progressRow, bcPill, sheet, fmt } from "../ui.js";
import { listBatches } from "../data.js";

const FILTERS = [["", "All"], ["NOT_STARTED", "Not Started"], ["PARTIAL", "Partial"], ["FULL", "Full"], ["NOT_APPLICABLE", "N/A"]];
// BC status help modal copy (BcStatusHelpModal).
export const bcHelp = () => sheet("What does this status mean?", html`<dl class="space-y-3 text-sm">
  ${[["Pending", "Your production order is waiting to be created in Business Central"], ["Syncing", "Your production order is being created in Business Central"], ["Synced", "Your production order has been created in Business Central"], ["Failed", "Your production order could not be created in Business Central. Open the batch details and check BC Error for more information."]].map(([t, d]) => html`<div><dt class="font-bold">${t}</dt><dd class="text-neutral-70">${d}</dd></div>`)}
  </dl><div class="mt-4 space-y-2 border-t border-neutral-20 pt-4 text-sm text-neutral-70"><p>This status is only for the production order in Business Central. If it fails, your production plan still exists. Do not create the same production plan again.</p><p>You can download or print the QR codes once the PDF is ready, even if this status is Failed</p><p>A dash (-) means no status is available. If you see a status not listed here, ask your admin for help.</p></div>`);

const batchCard = b => html`<a href="#/planning/${b.id}" data-tour="mobile-plan-${b.id}" class="block space-y-3 rounded-xl border border-neutral-20 bg-white p-4 active:bg-neutral-10">
  <div class="flex items-center justify-between gap-2"><p class="truncate font-bold">${b.batchCode}</p><span class="inline-flex shrink-0 items-center gap-1 rounded-full border border-blue-600/25 bg-blue-50 px-2 py-0.5 text-sm font-semibold text-blue-600">${icon("cube-outline", "text-sm")}${fmt(b.bundleCount)} Bundle</span></div>
  ${b.yardCode ? html`<p class="text-sm text-neutral-70">${b.yardCode} · ${b.shift === "NIGHT" ? "Night" : "Day"} · ${b.bcDueDate}</p>` : ""}
  <div class="flex items-end justify-between gap-2"><div class="min-w-0">${label("Item Code")}<p class="truncate text-sm text-neutral-80">${b.itemCode}</p></div><p class="flex min-w-0 items-center gap-1 text-sm text-neutral-70">${icon("person-outline", "text-base")}<span class="truncate">${b.createdBy}</span></p></div>
  ${progressRow("Stock In", b.stockIn)}
  <div class="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-neutral-20 pt-3"><div class="col-span-2">${label("BC Production Order")}<p class="text-sm font-semibold">${b.bcPo ?? "-"}</p></div>
    <div>${label("BC Prod. Line")}<p class="text-sm font-semibold">${b.bcLine ?? "-"}</p></div>
    <div class="text-right"><p class="flex items-center justify-end gap-1 text-xs font-medium uppercase tracking-wide text-neutral-50">BC Status<button type="button" class="text-neutral-50" aria-label="What does this status mean?" data-bc-help>${icon("information-circle-outline", "text-base")}</button></p>${bcPill(b.bcStatus, b.bcLabel)}</div></div>
</a>`;

export default function Planning(ctx) {
  const search = ctx.query.get("q") ?? "", status = ctx.query.get("status") ?? "";
  const setQuery = patch => { const q = new URLSearchParams({ q: search, status, ...patch }); [...q].forEach(([k, v]) => !v && q.delete(k)); ctx.go(`/planning${q.size ? `?${q}` : ""}`, { replace: true }); };
  return {
    tab: true,
    sectionHeader: sectionHeader("Production Planning", "View production plans and track Stock In progress."),
    body: html`<div class="space-y-4 px-6 pb-6 pt-4">
      ${searchBar("Search batch, item, or product", search, "q")}
      <div><p class="mb-1.5 text-sm font-semibold text-neutral-80">Stock In Status</p><button type="button" class="flex w-full items-center justify-between rounded-xl border border-neutral-20 px-4 py-3.5" data-filter><span>${FILTERS.find(f => f[0] === status)[1]}</span>${icon("chevron-down", "text-lg text-neutral-50")}</button></div>
      <div class="space-y-3" data-list>${loadingScreen()}</div></div>`,
    bottom: ctx.can("inventory.qr_batch.create") ? bottomBar(html`<a href="#/planning/new" class="block">${button("+ Create Production Plan", { attrs: 'tabindex="-1"' })}</a>`) : "",
    mount(root) {
      let alive = true, timer;
      listBatches({ search, stockIn: status }).then(list => { if (alive) root.querySelector("[data-list]").innerHTML = list.length ? html`${list.map(batchCard)}` : emptyState("cube-outline", "No production plans found.\nTry adjusting your search or filter."); });
      const input = root.querySelector("[data-search]");
      input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => setQuery({ q: input.value }), 600); });
      if (search) { input.focus(); input.setSelectionRange(search.length, search.length); }
      root.addEventListener("click", e => {
        if (e.target.closest("[data-bc-help]")) { e.preventDefault(); bcHelp(); }
        if (e.target.closest("[data-filter]")) {
          const s = sheet("Stock In Status", html`<div role="radiogroup" class="flex flex-col">${FILTERS.map(([v, t]) => html`<button type="button" role="radio" aria-checked="${v === status}" data-v="${v}" class="flex items-center gap-3 rounded-xl px-3 py-3.5 text-left ${v === status ? "bg-green-50 font-semibold text-green-800" : ""}">${icon(v === status ? "radio-button-on" : "radio-button-off", `text-xl ${v === status ? "text-green-600" : "text-neutral-40"}`)}${t}</button>`)}</div>`);
          s.body.onclick = ev => { const b = ev.target.closest("[data-v]"); if (b) { s.close(); setQuery({ status: b.dataset.v }); } };
        }
      });
      return () => { alive = false; clearTimeout(timer); };
    },
  };
}
