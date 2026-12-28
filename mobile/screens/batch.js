// app/qr-detail/[id].tsx: plan summary, lane table, bundle QR codes with range select, PDF/print actions.
import { html, icon, button, bottomBar, emptyState, progressRow, bcPill, qrCard, qrPreview, toast, fmt, dateTime } from "../ui.js";
import { productionPlanReports } from "../../js/api/production-plan-reports.js";
import { getBatch, rebuildMobileData } from "../data.js";
import { niimbotButton, openNiimbot, printLabels } from "../qr-print.js";
import { bundleQrSheet, downloadBundleQrSheet } from "../../js/lib/bundle-qr-sheet.js";
import { bcHelp } from "./planning.js";

const row = (labelText, value, extra = "") => html`<div class="border-b border-neutral-20 py-2.5 last:border-0"><p class="flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-neutral-50">${labelText}${extra}</p><div class="font-semibold">${value ?? "-"}</div></div>`;
const stockedIn = bundle => ["IN_STOCK", "STOCK_OUT"].includes(bundle.status) || bundle.stockedIn;

export default async function Batch(ctx) {
  const b = await getBatch(ctx.params.id);
  if (!b) return { title: "Batch Detail", back: "/planning", body: emptyState("alert-circle-outline", "Failed to load batch details", html`<div class="w-40">${button("Retry", { variant: "secondary", size: "sm", attrs: "data-retry" })}</div>`), mount: root => { root.querySelector("[data-retry]").onclick = () => ctx.refresh(); } };
  const canPrint = ctx.can("inventory.qr_batch.print"), canDownload = ctx.can("inventory.qr_batch.download");
  let selecting = false, selected = new Set();
  let rangeStart = "", rangeEnd = "";
  const lanes = new Map();
  for (const bundle of b.bundles) {
    if (!lanes.has(bundle.laneCode)) lanes.set(bundle.laneCode, []);
    lanes.get(bundle.laneCode).push(bundle);
  }
  const laneList = [...lanes].sort(([a], [bb]) => String(a ?? "").localeCompare(String(bb ?? "")));
  const laneIn = list => list.filter(stockedIn).length;

  const expanded = new Set(laneList.slice(0, 1).map(([code]) => code));
  const summary = () => html`<section class="panel space-y-2.5 p-3.5">
    ${b.yardCode ? html`<p class="text-[13px] text-neutral-60">${b.yardCode} · ${b.shift === "NIGHT" ? "Night" : "Day"}${b.bcDueDate ? ` · ${b.bcDueDate}` : ""}</p>` : ""}
    <div class="grid grid-cols-3 gap-2">
      ${[[fmt(laneList.length), "Lanes"], [fmt(b.bundleCount), "Bundles"], [fmt(b.totalPcs), "Pieces"]].map(([value, name]) => html`<div><p class="caption">${name}</p><b class="text-[17px]">${value}</b></div>`)}
    </div>
    <div class="space-y-1 border-t border-neutral-20 pt-2">${progressRow("Stock In", b.stockIn)}</div>
  </section>`;

  const range = () => html`<div class="panel space-y-2 p-3">
    <div class="flex justify-between text-[13px]"><b>RANGE</b><span class="text-neutral-60">${selected.size} of ${b.bundles.length} selected</span></div>
    <div class="grid grid-cols-3 gap-2">
      <input class="min-w-0 rounded-xl border border-neutral-30 px-2" inputmode="numeric" placeholder="From 1" value="${rangeStart}" aria-label="From" data-from>
      <input class="min-w-0 rounded-xl border border-neutral-30 px-2" inputmode="numeric" placeholder="To ${b.bundles.length}" value="${rangeEnd}" aria-label="To" data-to>
      <button type="button" class="h-11 rounded-xl bg-neutral-90 text-[13px] font-bold text-white" data-apply>Apply range</button>
    </div>
    <div class="grid grid-cols-2 gap-2 text-[13px] font-bold">
      <button type="button" class="h-10 rounded-xl bg-green-50 text-green-600" data-all>Select all</button>
      <button type="button" class="rounded-xl border border-neutral-30" data-none>Clear</button>
    </div></div>`;

  // Board 07. Keep selection on individual QR cards (handoff D1, step 8).
  const laneTable = () => html`<div class="panel overflow-hidden" data-lane-table>
    <div class="lane caption bg-neutral-10"><span>Lane</span><span>Product · Length</span><span>Bundles</span><span>In</span></div>
    ${laneList.map(([code, bundles], i) => {
      const first = bundles[0], open = expanded.has(code);
      const count = selecting ? bundles.filter(bundle => selected.has(bundle.bundleCode)).length : 0;
      return html`<section class="border-t border-neutral-20">
        <button type="button" data-lane="${code ?? ""}" data-index="${i}" aria-expanded="${open}" class="lane ${count ? "chosen" : ""}">
          <b>${code || "-"}${count ? html`<small class="block text-green-600">${count}/${bundles.length} ✓</small>` : ""}</b>
          <span class="min-w-0 wrap-anywhere"><b>${first.productName ?? "Unknown Product"}</b>
            <span class="block text-xs text-neutral-60">${fmt(first.lengthMm)} mm${first.packingInstruction ? ` · ${first.packingInstruction}` : ""}</span></span>
          <b>${fmt(bundles.length)}</b><span>${fmt(laneIn(bundles))}/${fmt(bundles.length)}</span>
          ${icon(open ? "chevron-down" : "chevron-right","text-base text-neutral-60")}
        </button>
        <div data-lane-group="${code ?? ""}" ${open ? "" : "hidden"}>
          ${bundles.map(bundle => qrCard(bundle, { selectable: selecting, selected: selected.has(bundle.bundleCode) }))}
        </div>
      </section>`;
    })}</div>`;

  const list = () => html`<div class="space-y-3">
    <div class="flex h-9 items-center justify-between"><h2 class="text-base font-bold">Lanes and bundle QR</h2>
      ${canPrint && b.bundles.length ? html`<button type="button" class="h-9 rounded-full border border-neutral-30 bg-white px-3 text-[13px] font-bold" data-toggle-select>${selecting ? "Cancel" : "Select"}</button>` : ""}</div>
    ${selecting ? range() : ""}
    ${laneList.length ? laneTable() : emptyState("qr-code-outline", "No bundles found for this batch.")}</div>`;

  const details = () => html`<details class="rounded-xl border border-neutral-20 bg-white">
    <summary class="cursor-pointer px-4 py-3 text-sm font-bold">More details</summary>
    <div class="border-t border-neutral-20 px-4 py-2"><div class="font-semibold">
      ${row("Plan code", b.batchCode)}
      ${b.yardCode ? row("Yard and shift", `${b.yardCode} · ${b.shift === "NIGHT" ? "Night" : "Day"}`) : ""}
      ${row("Item", `${b.itemCode} - ${b.productName}`)}${row("Length (mm)", b.lengthMm ? fmt(b.lengthMm) : "-")}${row("Dimensions", b.spec)}
      ${row("Valid bundles", fmt(b.validCount))}${row("Invalid bundles", fmt(b.invalidCount))}
      ${row("Created by", b.createdBy)}${row("Created at", dateTime(b.createdAt))}
      ${row("BC create status", bcPill(b.bcStatus, b.bcLabel), html`<button type="button" aria-label="What does this status mean?" data-bc-help>${icon("information-circle-outline", "text-base")}</button>`)}
      ${row("BC due date", b.bcDueDate)}${row("BC production order", b.bcPo)}${row("BC prod. line", b.bcLine)}${row("BC item no.", b.itemCode)}${row("BC description", b.productName)}
      ${row("BC actual resource code", html`${b.bcResource?.code ?? "-"}<span class="block text-sm font-normal text-neutral-60">${b.bcResource?.name ?? ""}</span>`)}
    </div></div></details>`;

  const printable = () => b.bundles.filter(x => !["INVALID", "CANCELLED", "PENDING_QR"].includes(x.status)
    && (!selecting || !selected.size || selected.has(x.bundleCode)));
  const labels = () => printable().length;
  const actions = () => html`${b.pdfReady ? "" : html`<div class="flex items-center gap-2 border-b border-orange-200 bg-orange-50 px-4 py-2 text-sm text-orange-800">${icon("warning-outline", "text-lg text-orange-600")}PDF is being generated. Please pull to refresh in a few moments.</div>`}
    ${bottomBar(html`<div class="space-y-2">
      ${canPrint ? niimbotButton(labels(), { selected: selecting && selected.size > 0, disabled: !b.pdfReady }) : ""}
      <div class="grid ${canPrint && canDownload ? "grid-cols-3" : "grid-cols-2"} gap-2">
        ${canPrint ? button("Print", { variant: "outline", size: "sm", attrs: "data-print", disabled: selecting || !b.pdfReady }) : ""}
        ${canDownload ? button("Download", { variant: "outline", size: "sm", attrs: "data-download", disabled: selecting || !b.pdfReady }) : ""}
        ${canDownload ? button("Share", { variant: "outline", size: "sm", attrs: "data-share", disabled: selecting || !b.pdfReady }) : ""}
      </div></div>`)}`;

  return {
    title: b.batchCode, back: "/planning", badge: bcPill(b.bcStatus, b.bcLabel),
    body: html`<div class="space-y-3 px-4 pt-1 pb-4">
      ${summary()}
      <section data-qr-list>${list()}</section>
      ${details()}</div>`,
    bottom: canPrint || canDownload ? html`<div data-actions>${actions()}</div>` : "",
    mount(root) {
      const paint = () => {
        root.querySelector("[data-qr-list]").innerHTML = list();
        const a = root.querySelector("[data-actions]");
        if (a) a.innerHTML = actions();
      };
      async function markPrinted(rows) {
        if (!b.planCode) return;
        try {
          const { printedAt } = await productionPlanReports.markQrPrinted(b.id, rows.map(row => row.id));
          for (const row of rows) row.qrPrintedAt = printedAt;
          rebuildMobileData();
          paint();
        } catch (err) { toast("error", "Print status could not be saved", err.message); }
      }
      root.addEventListener("keydown", event => {
        if (event.target.matches("[data-select]") && [" ", "Enter"].includes(event.key)) {
          event.preventDefault();
          event.target.click();
        }
      });
      root.addEventListener("click", async e => {
        const t = e.target;
        if (t.closest("[data-bc-help]")) return bcHelp();
        const lane = t.closest("[data-lane]");
        if (lane) {
          const [code] = laneList[Number(lane.dataset.index)];
          if (expanded.has(code)) expanded.delete(code); else expanded.add(code);
          lane.setAttribute("aria-expanded", String(expanded.has(code)));
          lane.nextElementSibling.hidden = !expanded.has(code);
          lane.lastElementChild.outerHTML = icon(expanded.has(code) ? "chevron-down" : "chevron-right", "text-base text-neutral-60");
          return;
        }
        if (t.closest("[data-qr]") && !selecting) return qrPreview(t.closest("[data-qr]").dataset.qr);
        if (t.closest("[data-select], [data-all], [data-none], [data-toggle-select]")) rangeStart = rangeEnd = "";
        if (t.closest("[data-select]")) { const c = t.closest("[data-select]").dataset.select; selected.has(c) ? selected.delete(c) : selected.add(c); return paint(); }
        if (t.closest("[data-toggle-select]")) {
          selecting = !selecting;
          selected.clear();
          if (selecting) expanded.clear();
          return paint();
        }
        if (t.closest("[data-all]")) { b.bundles.forEach(x => selected.add(x.bundleCode)); return paint(); }
        if (t.closest("[data-none]")) { selected.clear(); return paint(); }
        if (t.closest("[data-apply]")) {
          const from = Number(root.querySelector("[data-from]").value), to = Number(root.querySelector("[data-to]").value), n = b.bundles.length;
          if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > n || from > to) return toast("error", "Error", `Enter a valid range from 1 to ${n}.`);
          rangeStart = from; rangeEnd = to;
          selected = new Set(b.bundles.slice(from - 1, to).map(x => x.bundleCode)); return paint();
        }
        const rows = printable();
        if (!rows.length && t.closest("[data-download],[data-print],[data-niimbot]")) return toast("error", "No printable labels");
        if (canDownload && t.closest("[data-download]")) {
          downloadBundleQrSheet(`${b.batchCode}.html`, bundleQrSheet(b.batchCode, rows));
          await markPrinted(rows);
          return toast("success", "Labels downloaded");
        }
        if (t.closest("[data-share]")) return toast("error", "Sharing is not available on this device");
        if (canPrint && t.closest("[data-print]") && await printLabels(b.batchCode, rows)) return markPrinted(rows);
        if (canPrint && t.closest("[data-niimbot]")) openNiimbot(b.batchCode, rows.length, selecting && selected.size > 0, () => markPrinted(rows));
      });
    },
  };
}
