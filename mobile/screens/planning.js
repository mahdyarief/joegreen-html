// app/(tabs)/qr-generator.tsx: Production Planning list (search, Stock In chips, date / yard / shift filters, plan cards).
import { html, icon, sectionHeader, searchBar, loadingScreen, emptyState, label, progressRow, bcPill, sheet, fmt, dateShort, dateDmy } from "../ui.js";
import { listBatches, planningFilterOptions } from "../data.js";

const FILTERS = [["", "All"], ["NOT_STARTED", "Not Started"], ["PARTIAL", "Partial"], ["FULL", "Full"], ["NOT_APPLICABLE", "N/A"]];
// BC status help modal copy (BcStatusHelpModal).
export const bcHelp = () => sheet("What does this status mean?", html`<dl class="space-y-3 text-sm">
  ${[["Pending", "Your production order is waiting to be created in Business Central"], ["Syncing", "Your production order is being created in Business Central"], ["Synced", "Your production order has been created in Business Central"], ["Failed", "Your production order could not be created in Business Central. Open the batch details and check BC Error for more information."]].map(([t, d]) => html`<div><dt class="font-bold">${t}</dt><dd class="text-neutral-70">${d}</dd></div>`)}
  </dl><div class="mt-4 space-y-2 border-t border-neutral-20 pt-4 text-sm text-neutral-70"><p>This status is only for the production order in Business Central. If it fails, your production plan still exists. Do not create the same production plan again.</p><p>You can download or print the QR codes once the PDF is ready, even if this status is Failed</p><p>A dash (-) means no status is available. If you see a status not listed here, ask your admin for help.</p></div>`);

const batchCard = b => html`<article class="overflow-hidden rounded-xl border border-neutral-20 bg-white">
  <a href="#/planning/${b.id}" data-tour="mobile-plan-${b.id}" class="block space-y-3 p-4 active:bg-neutral-10">
    <div class="flex items-center justify-between gap-2"><p class="truncate font-bold">${b.batchCode}</p><span class="inline-flex shrink-0 items-center gap-1 rounded-full border border-blue-600/25 bg-blue-50 px-2 py-0.5 text-sm font-semibold text-blue-600">${icon("cube-outline", "text-sm")}${fmt(b.bundleCount)} Bundle</span></div>
    ${b.yardCode ? html`<p class="text-sm text-neutral-70">${b.yardCode} · ${b.shift === "NIGHT" ? "Night" : "Day"}${b.bcDueDate ? ` · ${dateShort(`${b.bcDueDate}T00:00:00`)}` : ""}${b.laneCount ? ` · ${b.laneCount} lanes` : ""}</p>` : ""}
    ${b.productLabels.length ? html`<div class="space-y-1.5 text-sm">${b.productLabels.slice(0, 2).map(product => html`<div>
      <p class="font-semibold wrap-anywhere">${product.name || product.description}</p>
      ${product.name && product.description ? html`<p class="text-xs text-neutral-70 wrap-anywhere">${product.description}</p>` : ""}
    </div>`)}${b.productLabels.length > 2 ? html`<p class="text-xs text-neutral-70">+${b.productLabels.length - 2} more products</p>` : ""}</div>` : ""}
    <div class="flex items-end justify-between gap-2"><div class="min-w-0">${label("Item Code")}<p class="truncate text-sm text-neutral-80">${b.itemCode}</p></div><p class="flex min-w-0 items-center gap-1 text-sm text-neutral-70">${icon("person-outline", "text-base")}<span class="truncate">${b.createdBy}</span></p></div>
    ${progressRow("Stock In", b.stockIn)}
    <div class="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-neutral-20 pt-3"><div class="col-span-2">${label("BC Production Order")}<p class="text-sm font-semibold">${b.bcPo ?? "-"}</p></div>
      <div>${label("BC Prod. Line")}<p class="text-sm font-semibold">${b.bcLine ?? "-"}</p></div>
      <div class="text-right"><p class="flex items-center justify-end gap-1 text-xs font-medium uppercase tracking-wide text-neutral-50">BC Status<button type="button" class="text-neutral-50" aria-label="What does this status mean?" data-bc-help>${icon("information-circle-outline", "text-base")}</button></p>${bcPill(b.bcStatus, b.bcLabel)}</div></div>
  </a>
  <div class="flex justify-end border-t border-neutral-20 px-4 py-2"><a href="#/planning/${b.id}" class="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-green-600">${icon("print-outline", "text-base")}Print QR labels</a></div>
</article>`;

const filterSelect = (key, title, value, options) => html`<label class="block"><span class="block truncate text-[10px] font-semibold uppercase tracking-wide text-neutral-50">${title}</span>
  <select data-filter="${key}" class="mt-0.5 w-full rounded-lg border border-neutral-20 bg-white px-1.5 py-2 text-xs">
    <option value="">All</option>${options.map(([v, t]) => html`<option value="${v}" ${v === value ? "selected" : ""}>${t}</option>`)}
  </select></label>`;

export default function Planning(ctx) {
  const search = ctx.query.get("q") ?? "", status = ctx.query.get("status") ?? "";
  const dueDate = ctx.query.get("dueDate") ?? "", yard = ctx.query.get("yard") ?? "", shift = ctx.query.get("shift") ?? "";
  const setQuery = patch => {
    const q = new URLSearchParams({ q: search, status, dueDate, yard, shift, ...patch });
    [...q].forEach(([k, v]) => !v && q.delete(k));
    ctx.go(`/planning${q.size ? `?${q}` : ""}`, { replace: true });
  };
  const options = planningFilterOptions();
  return {
    tab: true,
    sectionHeader: sectionHeader("Production Planning", "View production plans and track Stock In progress."),
    body: html`<div class="space-y-4 px-6 pb-6 pt-4">
      ${searchBar("Search batch, item, or product", search, "q")}
      <div class="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Stock In Status">
        ${FILTERS.map(([value, text]) => html`<button type="button" data-status="${value}" aria-pressed="${value === status}" class="shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold ${value === status ? "border-green-600 bg-green-50 text-green-800" : "border-neutral-20 bg-white text-neutral-60"}">${text}</button>`)}
      </div>
      <div class="grid grid-cols-3 gap-2">
        ${filterSelect("dueDate", "Date", dueDate, options.dates.map(d => [d, dateDmy(`${d}T00:00:00`)]))}
        ${filterSelect("yard", "Yard", yard, options.yards.map(y => [y, y]))}
        ${filterSelect("shift", "Shift", shift, options.shifts.map(s => [s, s === "NIGHT" ? "Night" : "Day"]))}
      </div>
      <p data-count class="text-sm font-semibold tabular-nums text-neutral-70"></p>
      <div class="space-y-3" data-list>${loadingScreen()}</div></div>`,
    mount(root) {
      let alive = true, timer;
      listBatches({ search, stockIn: status, dueDate, yard, shift }).then(list => {
        if (!alive) return;
        root.querySelector("[data-count]").textContent = `${fmt(list.length)} plan · ${fmt(list.reduce((sum, b) => sum + b.bundleCount, 0))} bundles`;
        root.querySelector("[data-list]").innerHTML = list.length ? html`${list.map(batchCard)}`
          : emptyState("cube-outline", "No production plans found.\nTry adjusting your search or filter.",
            html`<button type="button" class="rounded-lg border border-neutral-30 bg-white px-4 py-2 text-sm font-semibold" data-clear-filters>Clear filters</button>`);
      });
      const input = root.querySelector("[data-search]");
      input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => setQuery({ q: input.value }), 600); });
      if (search) { input.focus(); input.setSelectionRange(search.length, search.length); }
      root.addEventListener("click", e => {
        if (e.target.closest("[data-bc-help]")) { e.preventDefault(); bcHelp(); }
        const chip = e.target.closest("[data-status]");
        if (chip) setQuery({ status: chip.dataset.status });
        if (e.target.closest("[data-clear-filters]")) ctx.go("/planning", { replace: true });
      });
      root.addEventListener("change", e => {
        const select = e.target.closest("[data-filter]");
        if (select) setQuery({ [select.dataset.filter]: select.value });
      });
      return () => { alive = false; clearTimeout(timer); };
    },
  };
}
