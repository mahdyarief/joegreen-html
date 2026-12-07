// app/(tabs)/index.tsx: greeting + Stock In / Stock Out cards (each gated by its permission).
import { html, icon } from "../ui.js";
import { environments } from "../data.js";

const card = (href, title, sub, iconName, cls, circle, subCls) => html`<a href="#${href}" data-tour="mobile${href.replaceAll("/", "-")}" class="flex flex-1 flex-col items-center gap-3 rounded-2xl p-6 text-center ${cls} active:opacity-90">
  <span class="rounded-full p-4 ${circle}">${icon(iconName, "text-[40px] text-white")}</span><span class="text-lg font-bold text-white">${title}</span><span class="text-xs ${subCls}">${sub}</span></a>`;

export default function Home({ user, can }) {
  const env = environments.find(e => e.id === user.env) ?? environments[0];
  const stockIn = can("inventory.stock_movement.stock_in"), stockOut = can("inventory.stock_movement.stock_out");
  return {
    tab: true,
    body: html`<div class="px-6 pt-8">
      <h1 class="text-3xl font-bold">Hi, ${user.fullName || "Operator"} 👋</h1>
      <p class="mb-8 mt-1 text-base">${env.type === "STAGING" ? html`<span class="font-bold text-orange-500">[STAGING] </span>` : env.type === "DEV" ? html`<span class="font-bold text-red-500">[DEV] </span>` : ""}<span class="text-neutral-50">Overview for </span><span class="font-bold text-neutral-80">${env.name}</span><span class="text-neutral-50"> warehouse.</span></p>
      ${stockIn || stockOut ? html`<div class="flex gap-4">
        ${stockIn ? card("/stock-in", "Stock In", "Receive items into warehouse", "arrow-down-circle-outline", "bg-green-600", "bg-white/20", "text-white/80") : ""}
        ${stockOut ? card("/stock-out", "Stock Out", "Release items from warehouse", "arrow-up-circle-outline", "bg-neutral-90", "bg-white/10", "text-neutral-40") : ""}
      </div>` : html`<div class="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-neutral-20 bg-neutral-10 p-8 text-center">${icon("lock-closed-outline", "text-[32px] text-neutral-40")}<p class="font-medium text-neutral-60">No active scanner permissions assigned.</p></div>`}
    </div>`,
  };
}
