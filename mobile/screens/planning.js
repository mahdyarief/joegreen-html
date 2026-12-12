// app/(tabs)/qr-generator.tsx: Production Planning list (search, Stock In chips, date / yard / shift filters, plan cards).
import { html, icon, sectionHeader, searchBar, loadingScreen, emptyState, label, progressRow, chips, sheet, fmt, dateDmy } from "../ui.js";
import { listBatches, planningFilterOptions } from "../data.js";

const FILTERS = [["", "All"], ["NOT_STARTED", "Not Started"], ["PARTIAL", "Partial"], ["FULL", "Full"], ["NOT_APPLICABLE", "N/A"]];
// BC status help modal copy (BcStatusHelpModal).
export const bcHelp = () => sheet("What does this status mean?", html`<dl class="space-y-3 text-sm">
  ${[["Pending", "Your production order is waiting to be created in Business Central"], ["Syncing", "Your production order is being created in Business Central"], ["Synced", "Your production order has been created in Business Central"], ["Failed", "Your production order could not be created in Business Central. Open the batch details and check BC Error for more information."]].map(([t, d]) => html`<div><dt class="font-bold">${t}</dt><dd class="text-neutral-70">${d}</dd></div>`)}
  </dl><div class="mt-4 space-y-2 border-t border-neutral-20 pt-4 text-sm text-neutral-70"><p>This status is only for the production order in Business Central. If it fails, your production plan still exists. Do not create the same production plan again.</p><p>You can download or print the QR codes once the PDF is ready, even if this status is Failed</p><p>A dash (-) means no status is available. If you see a status not listed here, ask your admin for help.</p></div>`);

const batchCard = (b, canPrint) => {
  const lanes = [...new Set(b.bundles.map(row => row.laneCode).filter(Boolean))].sort();
  const [product, ...others] = b.productLabels;
  return html`<article class="panel p-4">
    <a href="#/planning/${b.id}" data-tour="mobile-plan-${b.id}" class="block space-y-2.5">
      <div class="flex h-5.5 items-center justify-between gap-2"><b class="truncate text-base">${b.batchCode}</b><span class="pill bg-blue-50 text-blue-800">${icon("cube-outline","text-sm")}${fmt(b.bundleCount)} Bundle</span></div>
      ${b.yardCode ? html`<p class="text-[13px] text-neutral-60">${b.yardCode} · ${b.shift === "NIGHT" ? "Night" : "Day"}${b.bcDueDate ? ` · ${b.bcDueDate}` : ""}${lanes.length ? ` · Lanes ${lanes[0]}${lanes.length > 1 ? " to " + lanes.at(-1) : ""}` : ""}</p>` : ""}
      ${product ? html`<div class="space-y-0.5 text-xs text-neutral-60">
        <p class="text-sm font-bold text-neutral-100">${product.name || product.description}</p>
        ${product.name && product.description ? html`<p>${product.description}</p>` : ""}
        ${others.length ? html`<p>+${others.length} more product${others.length === 1 ? "" : "s"}</p>` : ""}</div>` : ""}
      <div class="flex items-center justify-between gap-2"><div class="min-w-0">${label("Item Code")}<p class="wrap-anywhere text-[13px] font-semibold">${b.itemCode}</p></div>
        <span class="flex items-center gap-1 text-xs text-neutral-60">${icon("person","text-sm")}${b.createdBy}</span></div>
      ${progressRow("Stock In", b.stockIn)}
    </a>
    ${canPrint ? html`<div class="mt-2.5 border-t border-neutral-20 pt-2.5"><a href="#/planning/${b.id}" class="flex h-11 items-center justify-center gap-2 rounded-xl border border-green-500 text-sm font-bold text-green-600">${icon("qr-code","text-lg")}Print QR labels</a></div>` : ""}
  </article>`;
};

const filterSelect = (key, title, value, options) => html`<label class="filter-field">
  <span class="caption">${title}</span>
  <select data-filter="${key}"><option value="">All</option>${options.map(([v, t]) => html`<option value="${v}" ${v === value ? "selected" : ""}>${t}</option>`)}</select>
  ${icon(key === "dueDate" ? "calendar" : "chevron-down","text-base text-neutral-60")}
</label>`;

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
    body: html`<div class="space-y-3 px-5 pb-5">
      ${searchBar("Search batch, item, or product", search, "q")}
      <div class="grid grid-cols-3 gap-2">
        ${filterSelect("dueDate", "Date", dueDate, options.dates.map(d => [d, dateDmy(`${d}T00:00:00`)]))}
        ${filterSelect("yard", "Yard", yard, options.yards.map(y => [y, y]))}
        ${filterSelect("shift", "Shift", shift, options.shifts.map(s => [s, s === "NIGHT" ? "Night" : "Day"]))}
      </div>
      ${chips(FILTERS, status, "status", "Stock In Status")}
      <p data-count class="text-[13px] text-neutral-60"></p>
      <div class="space-y-3" data-list>${loadingScreen()}</div></div>`,
    mount(root) {
      let alive = true, timer;
      listBatches({ search, stockIn: status, dueDate, yard, shift }).then(list => {
        if (!alive) return;
        root.querySelector("[data-count]").textContent = `${fmt(list.length)} plan · ${fmt(list.reduce((sum, b) => sum + b.bundleCount, 0))} bundles`;
        root.querySelector("[data-list]").innerHTML = list.length ? html`${list.map(b => batchCard(b, ctx.can("inventory.qr_batch.print")))}`
          : emptyState("cube-outline", `No production plans found.\n${dueDate && yard && shift ? "Nothing matches " + [dateDmy(dueDate + "T00:00:00"), yard, shift === "NIGHT" ? "Night" : "Day"].join(" · ") + ". Change the date, yard or shift." : "Try adjusting your search or filter."}`,
            html`<button type="button" class="rounded-lg border border-neutral-30 bg-white px-4 py-2 text-sm font-semibold" data-clear-filters>Clear filters</button>`);
      });
      const input = root.querySelector("[data-search]");
      input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => setQuery({ q: input.value }), 600); });
      if (search) { input.focus(); input.setSelectionRange(search.length, search.length); }
      root.addEventListener("click", e => {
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
