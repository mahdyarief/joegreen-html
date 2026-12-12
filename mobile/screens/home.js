// app/(tabs)/index.tsx: greeting + full-width Stock In / Stock Out tiles (each gated by its permission) and the
// SYNC-08.6 Recent activity list.
import { html, icon, loadingScreen, emptyState, fmt, dateTime } from "../ui.js";
import { environments, listStockHistory } from "../data.js";
import { HISTORY_EMPTY } from "./stock-history.js";

const card = (href, title, sub, iconName, cls = "") => html`<a href="#${href}" data-tour="mobile${href.replaceAll("/", "-")}" class="stock-action ${cls}">
  ${icon(iconName, "text-[32px]")}<span class="flex-1"><b>${title}</b><small>${sub}</small></span>${icon("chevron-right")}</a>`;

const activity = row => html`<article data-activity-entry>
  ${icon(row.type === "Stock In" ? "arrow-down-circle" : "arrow-up-circle-outline", `rounded-full p-2.5 ${row.type === "Stock In" ? "bg-green-50 text-green-600" : "bg-neutral-10 text-neutral-70"}`)}
  <div class="min-w-0 flex-1">
    <p class="font-bold">${row.type}${row.lengthMm != null ? html` · ${fmt(row.lengthMm)} mm` : ""}</p>
    <p class="my-0.5 text-xs text-neutral-60">${row.panelDescription}</p>
    <p class="text-xs text-neutral-60">${dateTime(row.createdAt)}</p>
  </div><b class="text-base">${fmt(row.qty)} pcs</b></article>`;

export default function Home({ user, can }) {
  const env = environments.find(e => e.id === user.env) ?? environments[0];
  const stockIn = can("inventory.stock_movement.stock_in"), stockOut = can("inventory.stock_movement.stock_out");
  const hasStock = stockIn || stockOut;
  return {
    tab: true,
    body: html`<div class="flex flex-col gap-4 p-5">
      <header><h1 class="text-[28px] font-bold leading-[37px]">Hi, ${user.fullName || "Operator"}</h1>
      <p class="mt-1.5 flex items-center gap-2 text-sm text-neutral-60">${["STAGING", "DEV"].includes(env.type) ? html`<span class="pill environment">${env.type}</span>` : ""}${env.name} warehouse</p></header>
      ${stockIn ? card("/stock-in", "Stock In", "Receive items into warehouse", "arrow-down-circle") : ""}
      ${stockOut ? card("/stock-out", "Stock Out", "Release items from warehouse", "arrow-up-circle-outline", "out") : ""}
      ${hasStock ? html`<section>
        <div class="mb-1.5 flex h-[51px] items-center justify-between"><h2 class="text-base font-bold">Recent activity</h2><a href="#/stock-history" data-tour="mobile-stock-history" class="flex min-h-11 items-center gap-1 text-sm font-bold text-green-600">Stock History${icon("chevron-right","text-base")}</a></div>
        <div class="panel recent" data-recent-activity>${loadingScreen()}</div>
        <p class="mt-2 text-xs text-neutral-60">Your last 3 Stock In and Stock Out transactions</p></section>`
        : html`<div class="flex flex-col items-center gap-2 rounded-2xl border border-neutral-30 bg-neutral-10 p-8 text-center">${icon("lock-closed-outline", "text-[28px] text-neutral-60")}<p class="text-sm">No active scanner permissions assigned.</p></div>`}
    </div>`,
    mount(root) {
      if (!hasStock) return;
      let alive = true;
      listStockHistory(user).then(rows => {
        if (!alive) return;
        root.querySelector("[data-recent-activity]").innerHTML = rows.length
          ? html`${rows.slice(0, 3).map(activity)}`
          : emptyState("time-outline", HISTORY_EMPTY);
      });
      return () => { alive = false; };
    },
  };
}
