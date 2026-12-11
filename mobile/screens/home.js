// app/(tabs)/index.tsx: greeting + full-width Stock In / Stock Out tiles (each gated by its permission) and the
// SYNC-08.6 Recent activity list.
import { html, icon, loadingScreen, fmt, dateTime } from "../ui.js";
import { environments, listStockHistory } from "../data.js";
import { HISTORY_EMPTY } from "./stock-history.js";

const card = (href, title, sub, iconName, cls, circle, subCls) => html`<a href="#${href}" data-tour="mobile${href.replaceAll("/", "-")}" class="flex w-full flex-col items-center gap-3 rounded-2xl p-6 text-center ${cls} active:opacity-90">
  <span class="rounded-full p-4 ${circle}">${icon(iconName, "text-[40px] text-white")}</span><span class="text-lg font-bold text-white">${title}</span><span class="text-xs ${subCls}">${sub}</span></a>`;

const activity = row => html`<article data-activity-entry class="flex items-center gap-3 rounded-xl border border-neutral-20 bg-white p-3">
  <span class="rounded-full p-2 ${row.type === "Stock In" ? "bg-green-50 text-green-600" : "bg-neutral-10 text-neutral-70"}">${icon(row.type === "Stock In" ? "arrow-down-circle-outline" : "arrow-up-circle-outline", "text-[26px]")}</span>
  <div class="min-w-0 flex-1">
    <p class="font-semibold">${row.type}${row.lengthMm != null ? html` · ${fmt(row.lengthMm)} mm` : ""}</p>
    <p class="line-clamp-2 text-sm text-neutral-60">${row.panelDescription}</p>
    <p class="text-xs text-neutral-50">${dateTime(row.createdAt)}</p>
  </div>
  <span class="shrink-0 text-sm font-bold tabular-nums">${fmt(row.qty)} pcs</span>
</article>`;

export default function Home({ user, can }) {
  const env = environments.find(e => e.id === user.env) ?? environments[0];
  const stockIn = can("inventory.stock_movement.stock_in"), stockOut = can("inventory.stock_movement.stock_out");
  const hasStock = stockIn || stockOut;
  return {
    tab: true,
    body: html`<div class="px-6 pt-8">
      <h1 class="text-3xl font-bold">Hi, ${user.fullName || "Operator"} 👋</h1>
      <p class="mb-8 mt-1 text-base">${env.type === "STAGING" ? html`<span class="font-bold text-orange-500">[STAGING] </span>` : env.type === "DEV" ? html`<span class="font-bold text-red-500">[DEV] </span>` : ""}<span class="text-neutral-50">Overview for </span><span class="font-bold text-neutral-80">${env.name}</span><span class="text-neutral-50"> warehouse.</span></p>
      ${hasStock ? html`<div class="flex flex-col gap-4">
        ${stockIn ? card("/stock-in", "Stock In", "Receive items into warehouse", "arrow-down-circle-outline", "bg-green-600", "bg-white/20", "text-white/80") : ""}
        ${stockOut ? card("/stock-out", "Stock Out", "Release items from warehouse", "arrow-up-circle-outline", "bg-neutral-90", "bg-white/10", "text-neutral-40") : ""}
            </div>` : html`<div class="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-neutral-20 bg-neutral-10 p-8 text-center">${icon("lock-closed-outline", "text-[32px] text-neutral-40")}<p class="font-medium text-neutral-60">No active scanner permissions assigned.</p></div>`}
      ${hasStock ? html`<section class="mt-8">
        <div class="mb-3 flex items-center justify-between gap-2"><h2 class="text-lg font-bold">Recent activity</h2><a href="#/stock-history" data-tour="mobile-stock-history" class="text-sm font-semibold text-green-600 underline">Stock History</a></div>
        <div class="space-y-2" data-recent-activity>${loadingScreen()}</div></section>` : ""}
    </div>`,
    mount(root) {
      if (!hasStock) return;
      let alive = true;
      listStockHistory(user).then(rows => {
        if (!alive) return;
        root.querySelector("[data-recent-activity]").innerHTML = rows.length
          ? html`${rows.slice(0, 3).map(activity)}`
          : html`<div class="rounded-xl border border-dashed border-neutral-20 bg-neutral-10 px-4 py-6 text-center"><p class="whitespace-pre-line text-sm text-neutral-60">${HISTORY_EMPTY}</p></div>`;
      });
      return () => { alive = false; };
    },
  };
}
