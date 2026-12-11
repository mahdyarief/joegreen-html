// SYNC-08.4 / SYNC-08.5: the signed-in worker's own Stock In / Stock Out transactions, filtered by date.
import { html, icon, loadingScreen, emptyState, fmt, dateTime } from "../ui.js";
import { listStockHistory, session } from "../data.js";

export const HISTORY_EMPTY = "No transactions yet.\nCompleted Stock In and Stock Out scans will appear here.";
const RANGES = [["today", "Today"], ["yesterday", "Yesterday"], ["week", "Last 7 days"], ["all", "All"]];
const keyOf = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const todayKey = () => keyOf(new Date());
const addDays = (key, days) => { const [year, month, day] = key.split("-").map(Number); return keyOf(new Date(year, month - 1, day + days)); };
const bounds = (range, from, to) => {
  const today = todayKey();
  if (range === "all") return {};
  if (range === "yesterday") return { from: addDays(today, -1), to: addDays(today, -1) };
  if (range === "week") return { from: addDays(today, -6), to: today };
  if (range === "custom") return { from: from || today, to: to || today };
  return { from: today, to: today };
};

const entry = row => html`<article data-history-entry class="rounded-xl border border-neutral-20 bg-white p-4">
  <div class="flex items-center justify-between gap-2">
    <p class="flex items-center gap-2 font-bold">${icon(row.type === "Stock In" ? "arrow-down-circle-outline" : "arrow-up-circle-outline", `text-xl ${row.type === "Stock In" ? "text-green-600" : "text-neutral-70"}`)}${row.type}</p>
    <span class="text-lg font-bold tabular-nums">${fmt(row.qty)} pcs</span>
  </div>
  <p class="mt-1 font-semibold wrap-anywhere">${row.panelDescription}</p>
  <p class="mt-1 text-sm text-neutral-70">${row.lengthMm != null ? `${fmt(row.lengthMm)} mm` : "-"} · ${dateTime(row.createdAt)}</p>
  ${row.bundleCode ? html`<p class="mt-1 text-xs text-neutral-50">${row.bundleCode}</p>` : ""}
</article>`;

export default function StockHistory(ctx) {
  const fromParam = ctx.query.get("from") ?? "", toParam = ctx.query.get("to") ?? "";
  const range = ctx.query.get("range") ?? (fromParam || toParam ? "custom" : "today");
  const limits = bounds(range, fromParam, toParam);
  // The date inputs show the range actually applied, including the chip ranges.
  const from = limits.from ?? "", to = limits.to ?? "";
  const go = patch => {
    const next = { range, from, to, ...patch };
    const q = new URLSearchParams();
    if (next.range !== "today") q.set("range", next.range);
    if (next.range === "custom") { q.set("from", next.from); q.set("to", next.to); }
    ctx.go(`/stock-history${q.size ? `?${q}` : ""}`, { replace: true });
  };
  return {
    title: "Stock History", back: "/home",
    body: html`<div class="space-y-3 p-4">
      <div class="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Date range">
        ${RANGES.map(([value, text]) => html`<button type="button" data-range="${value}" aria-pressed="${value === range}" class="shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold ${value === range ? "border-green-600 bg-green-50 text-green-800" : "border-neutral-20 bg-white text-neutral-60"}">${text}</button>`)}
      </div>
      <div class="grid grid-cols-2 gap-2">
        <label class="block"><span class="block text-[10px] font-semibold uppercase tracking-wide text-neutral-50">From</span>
          <input type="date" data-date-from value="${from}" class="mt-0.5 w-full rounded-lg border border-neutral-20 px-2 py-2 text-sm"></label>
        <label class="block"><span class="block text-[10px] font-semibold uppercase tracking-wide text-neutral-50">To</span>
          <input type="date" data-date-to value="${to}" class="mt-0.5 w-full rounded-lg border border-neutral-20 px-2 py-2 text-sm"></label>
      </div>
      <p data-history-summary class="text-sm font-semibold tabular-nums text-neutral-70"></p>
      <div class="space-y-3" data-history>${loadingScreen()}</div></div>`,
    mount(root) {
      let alive = true;
      const list = root.querySelector("[data-history]");
      listStockHistory(session.user, limits).then(rows => {
        if (!alive) return;
        const inPcs = rows.filter(r => r.type === "Stock In").reduce((sum, r) => sum + r.qty, 0);
        const outPcs = rows.filter(r => r.type === "Stock Out").reduce((sum, r) => sum + r.qty, 0);
        root.querySelector("[data-history-summary]").textContent = `${fmt(rows.length)} transaction${rows.length === 1 ? "" : "s"} · Stock In ${fmt(inPcs)} pcs · Stock Out ${fmt(outPcs)} pcs`;
        list.innerHTML = rows.length ? html`${rows.map(entry)}` : emptyState("time-outline", HISTORY_EMPTY);
      });
      root.addEventListener("click", event => {
        const chip = event.target.closest("[data-range]");
        if (chip) go({ range: chip.dataset.range });
      });
      root.addEventListener("change", event => {
        if (event.target.matches("[data-date-from]")) go({ range: "custom", from: event.target.value, to });
        if (event.target.matches("[data-date-to]")) go({ range: "custom", from, to: event.target.value });
      });
      return () => { alive = false; };
    },
  };
}
