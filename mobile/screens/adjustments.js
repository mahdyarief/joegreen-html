// app/(tabs)/adjustment.tsx: Adjustment list (two searches + AdjustmentCard).
import { html, icon, button, bottomBar, sectionHeader, searchBar, loadingScreen, emptyState, label, dateDmy } from "../ui.js";
import { listAdjustments } from "../data.js";
import { adjustmentTypes } from "../../js/lib/adjustment-types.js";

const card = a => html`<a href="#/adjustment/${a.id}" data-tour="mobile-adjustment-${a.id}" class="block space-y-2 rounded-xl border border-neutral-20 bg-white p-4 active:bg-neutral-10">
  <div class="flex items-center justify-between gap-2"><p class="font-bold">${a.code}</p><p class="text-sm font-semibold text-blue-600">${dateDmy(a.createdAt)}</p></div>
  <p class="text-sm font-medium">${adjustmentTypes(a).join(" · ")}</p>
  <p class="flex items-center justify-end gap-1 text-xs text-neutral-70">${icon("person-outline", "text-xs")}<span class="max-w-[50%] truncate">${a.CreatedByAccount?.fullName ?? "-"}</span></p>
  ${[["Source Item Code", a.sourceItemCodes], ["New Batch ID", a.newBatchCodes], ["New Item Code", a.newItemCodes]].map(([l, v]) => html`<div>${label(l)}<p class="truncate text-sm text-neutral-80">${v.length ? v.join(", ") : "-"}</p></div>`)}
</a>`;

export default function Adjustments(ctx) {
  const newItem = ctx.query.get("newItem") ?? "", sourceItem = ctx.query.get("sourceItem") ?? "";
  return {
    tab: true,
    sectionHeader: sectionHeader("Adjustment", "Repacking, recutting and crushing"),
    body: html`<div class="space-y-4 px-6 pb-6 pt-4">
      <div class="space-y-2">${searchBar("Search by new item code", newItem, "newItem")}${searchBar("Search by source item code", sourceItem, "sourceItem")}</div>
      <div class="space-y-3" data-list>${loadingScreen()}</div></div>`,
    bottom: ctx.can("inventory.repacking.create") ? bottomBar(html`<a href="#/adjustment/scan" class="block" data-tour="mobile-adjustment-add">${button("+ Add Adjustment", { attrs: 'tabindex="-1"' })}</a>`) : "",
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
