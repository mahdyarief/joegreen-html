// app/(tabs)/adjustment.tsx: Adjustment list (two searches + AdjustmentCard).
import { html, icon, bottomBar, sectionHeader, searchBar, loadingScreen, emptyState, label, dateDmy } from "../ui.js";
import { listAdjustments } from "../data.js";
import { adjustmentTypes } from "../../js/lib/adjustment-types.js";

const card = a => html`<a href="#/adjustment/${a.id}" data-tour="mobile-adjustment-${a.id}" class="panel block space-y-2.5 p-4">
  <div class="flex items-center justify-between gap-2"><b class="text-base">${a.code}</b><span class="text-[13px] text-neutral-60">${dateDmy(a.createdAt)}</span></div>
  <div class="flex items-center justify-between gap-2 text-xs">
    <b class="rounded-full border border-neutral-30 bg-neutral-10 px-2 py-1">${adjustmentTypes(a).join(" · ")}</b>
    <span class="flex items-center gap-1 text-neutral-60">${icon("person","text-sm")}${a.CreatedByAccount?.fullName ?? "-"}</span>
  </div>
  <div class="space-y-2.5 border-t border-neutral-20 pt-2.5">
    ${[["Source Item Code", a.sourceItemCodes], ["New Batch ID", a.newBatchCodes], ["New Item Code", a.newItemCodes]].map(([l, v]) => html`<div class="flex items-center justify-between gap-2">${label(l)}<span class="min-w-0 flex-1 text-right text-[13px] font-semibold wrap-anywhere">${v.length ? v.join(", ") : "-"}</span></div>`)}
  </div></a>`;

export default function Adjustments(ctx) {
  const newItem = ctx.query.get("newItem") ?? "", sourceItem = ctx.query.get("sourceItem") ?? "";
  return {
    tab: true,
    sectionHeader: sectionHeader("Adjustment", "Repacking, recutting and crushing"),
    body: html`<div class="space-y-3 px-5 pb-5">
      <div class="space-y-2">${searchBar("Search by new item code", newItem, "newItem")}${searchBar("Search by source item code", sourceItem, "sourceItem")}</div>
      <div class="space-y-3" data-list>${loadingScreen()}</div></div>`,
    bottom: ctx.can("inventory.repacking.create") ? bottomBar(html`<a href="#/adjustment/scan" class="action" data-tour="mobile-adjustment-add">${icon("add")}Add Adjustment</a>`) : "",
    mount(root) {
      let alive = true, timer;
      listAdjustments({ newItem, sourceItem }).then(list => { if (alive) root.querySelector("[data-list]").innerHTML = list.length ? html`${list.map(card)}` : emptyState("cube-outline", "No adjustments found.\nTry adjusting your search."); });
      root.querySelectorAll("[data-search]").forEach(input => input.addEventListener("input", () => {
        clearTimeout(timer);
        timer = setTimeout(() => { const q = new URLSearchParams(); root.querySelectorAll("[data-search]").forEach(i => i.value.trim() && q.set(i.dataset.search, i.value.trim())); ctx.go(`/adjustment${q.size ? `?${q}` : ""}`, { replace: true }); }, 600);
      }));
      const focus = newItem ? "newItem" : sourceItem ? "sourceItem" : null;
      if (focus) { const i = root.querySelector(`[data-search="${focus}"]`); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
      return () => { alive = false; clearTimeout(timer); };
    },
  };
}
