// app/qr-detail/[id].tsx: plan summary, lane table, bundle QR codes with range select, PDF/print actions.
import { html, icon, button, bottomBar, emptyState, sectionTitle, progressRow, bcPill, qrCard, qrPreview, sheet, toast, dialog, fmt, dateShort, dateTime } from "../ui.js";
import { getBatch } from "../data.js";
import { bundleQrSheet, downloadBundleQrSheet, printBundleQrSheet } from "../../js/lib/bundle-qr-sheet.js";
import { bcHelp } from "./planning.js";

const row = (labelText, value, extra = "") => html`<div class="border-b border-neutral-20 py-2.5 last:border-0"><p class="flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-neutral-50">${labelText}${extra}</p><div class="font-semibold">${value ?? "-"}</div></div>`;
const stockedIn = bundle => ["IN_STOCK", "STOCK_OUT"].includes(bundle.status) || bundle.stockedIn;

export default async function Batch(ctx) {
  const b = await getBatch(ctx.params.id);
  if (!b) return { title: "Batch Detail", back: "/planning", body: emptyState("alert-circle-outline", "Failed to load batch details", html`<div class="w-40">${button("Retry", { variant: "secondary", size: "sm", attrs: "data-retry" })}</div>`), mount: root => { root.querySelector("[data-retry]").onclick = () => ctx.refresh(); } };
  const canPrint = ctx.can("inventory.qr_batch.print"), canDownload = ctx.can("inventory.qr_batch.download");
  let selecting = false, selected = new Set();
  const lanes = new Map();
  for (const bundle of b.bundles) {
    if (!lanes.has(bundle.laneCode)) lanes.set(bundle.laneCode, []);
    lanes.get(bundle.laneCode).push(bundle);
  }
  const laneList = [...lanes].sort(([a], [bb]) => String(a ?? "").localeCompare(String(bb ?? "")));
  const laneIn = list => list.filter(stockedIn).length;

  const summary = () => html`<section class="rounded-xl border border-neutral-20 p-4">
    ${sectionTitle("PLAN SUMMARY", "cube-outline")}
    <div class="grid grid-cols-3 gap-2 text-center">
      ${[[fmt(laneList.length), "Lanes"], [fmt(b.bundleCount), "Bundles"], [fmt(b.totalPcs), "Pieces"]].map(([value, name]) => html`<div class="rounded-lg bg-neutral-10 py-2"><p class="text-xl font-bold tabular-nums">${value}</p><p class="text-xs text-neutral-50">${name}</p></div>`)}
    </div>
    <div class="mt-3 space-y-2 border-t border-neutral-20 pt-3">${progressRow("Stock In", b.stockIn)}${progressRow("Stock Out", b.stockOut)}</div>
    ${b.yardCode ? html`<p class="mt-3 text-sm text-neutral-60">${b.yardCode} · ${b.shift === "NIGHT" ? "Night" : "Day"}${b.bcDueDate ? ` · ${dateShort(`${b.bcDueDate}T00:00:00`)}` : ""}</p>` : ""}
  </section>`;

  // SYNC-01.2 / SYNC-01.5: one lane per row; tapping a lane opens that lane's QR cards.
  const laneTable = () => html`<section class="overflow-hidden rounded-xl border border-neutral-20">
    <p class="flex items-center gap-2 border-b border-neutral-20 bg-neutral-10 px-4 py-2 text-sm font-bold">${icon("list-outline", "text-lg")}LANES</p>
    <table class="w-full text-sm" data-lane-table>
      <thead><tr class="text-left text-[10px] font-semibold uppercase tracking-wide text-neutral-50"><th class="px-3 py-2">Lane</th><th class="px-2 py-2">Product</th><th class="px-2 py-2 text-right">Bundles</th><th class="px-3 py-2 text-right">In</th></tr></thead>
      <tbody>${laneList.map(([code, list]) => html`<tr data-lane="${code ?? ""}" tabindex="0" class="cursor-pointer border-t border-neutral-20 active:bg-neutral-10">
        <td class="whitespace-nowrap px-3 py-2.5 align-top font-bold tabular-nums">${code || "-"}</td>
        <td class="px-2 py-2.5"><span class="block font-semibold wrap-anywhere">${list[0].productName ?? "Unknown Product"}</span>
          <span class="block text-xs text-neutral-60">${fmt(list[0].lengthMm)} mm${list[0].packingInstruction ? ` · Packing: ${list[0].packingInstruction}` : ""}</span></td>
        <td class="px-2 py-2.5 text-right align-top tabular-nums">${fmt(list.length)}</td>
        <td class="px-3 py-2.5 text-right align-top tabular-nums">${fmt(laneIn(list))}</td></tr>`)}</tbody>
    </table></section>`;

  const list = () => html`<div class="mb-3 flex items-center justify-between"><p class="flex items-center gap-2 font-bold">${icon("qr-code-outline", "text-lg")}BUNDLE QR CODES</p>
      ${canPrint && b.bundles.length ? html`<button type="button" class="flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold ${selecting ? "bg-neutral-20 text-neutral-80" : "bg-green-600 text-white"}" data-toggle-select>${selecting ? "Cancel" : html`${icon("checkbox-outline", "text-base")}Select`}</button>` : ""}</div>
    ${selecting ? html`<div class="mb-3 space-y-3 rounded-lg border border-neutral-20 p-3"><div class="flex justify-between text-sm"><span class="font-bold">RANGE</span><span class="text-neutral-60">${selected.size} of ${b.bundles.length} selected</span></div>
      <p class="text-xs text-neutral-50">Type a range like 1-${b.bundles.length} and tap Apply to select without scrolling.</p>
      <div class="grid grid-cols-2 gap-2"><input class="rounded-lg border border-neutral-30 px-3 py-2" inputmode="numeric" placeholder="1" aria-label="From" data-from><input class="rounded-lg border border-neutral-30 px-3 py-2" inputmode="numeric" placeholder="${b.bundles.length}" aria-label="To" data-to></div>
      <button type="button" class="w-full rounded-lg bg-neutral-90 py-2.5 font-bold text-white" data-apply>Apply range</button>
      <div class="grid grid-cols-2 gap-2"><button type="button" class="rounded-lg bg-green-50 py-2 font-semibold text-green-700" data-all>Select all</button><button type="button" class="rounded-lg border border-neutral-30 py-2 font-semibold" data-none>Clear</button></div></div>` : ""}
    <div class="space-y-3">${lanes.size ? laneList.map(([code, bundles]) => html`<section class="space-y-2" data-lane-group="${code ?? ""}">
      ${code ? html`<h3 class="text-sm font-bold">${code}</h3>` : ""}
      ${bundles.map(bundle => qrCard(bundle, { selectable: selecting, selected: selected.has(bundle.bundleCode) }))}
    </section>`) : emptyState("qr-code-outline", "No bundles found for this batch.")}</div>`;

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

  const labels = () => selecting && selected.size ? selected.size : b.bundles.length;
  const actions = () => html`${b.pdfReady ? "" : html`<div class="flex items-center gap-2 border-b border-orange-200 bg-orange-50 px-4 py-2 text-sm text-orange-800">${icon("warning-outline", "text-lg text-orange-600")}PDF is being generated. Please pull to refresh in a few moments.</div>`}
    ${bottomBar(html`<div class="space-y-2">
      ${canPrint ? button(`Print to NIIMBOT · ${fmt(labels())} ${labels() === 1 ? "label" : "labels"}`, { iconName: "bluetooth-outline", attrs: "data-niimbot", disabled: !b.pdfReady }) : ""}
      <div class="grid ${canPrint && canDownload ? "grid-cols-3" : "grid-cols-2"} gap-2">
        ${canPrint ? button("Print", { variant: "outline", size: "sm", iconName: "print-outline", attrs: "data-print", disabled: selecting || !b.pdfReady }) : ""}
        ${canDownload ? button("Download", { variant: "outline", size: "sm", iconName: "download-outline", attrs: "data-download", disabled: selecting || !b.pdfReady }) : ""}
        ${canDownload ? button("Share", { variant: "outline", size: "sm", iconName: "share-social-outline", attrs: "data-share", disabled: selecting || !b.pdfReady }) : ""}
      </div></div>`)}`;

  return {
    title: b.batchCode, back: "/planning",
    body: html`<div class="space-y-4 p-4">
      ${summary()}
      ${laneList.length ? laneTable() : ""}
      <section data-qr-list>${list()}</section>
      ${details()}</div>`,
    bottom: canPrint || canDownload ? html`<div data-actions>${actions()}</div>` : "",
    mount(root) {
      const paint = () => {
        root.querySelector("[data-qr-list]").innerHTML = list();
        const a = root.querySelector("[data-actions]");
        if (a) a.innerHTML = actions();
      };
      const openLane = code => {
        const group = root.querySelector(`[data-lane-group="${CSS.escape(code)}"]`);
        if (!group) return;
        group.scrollIntoView({ block: "start", behavior: "smooth" });
        group.querySelector("h3")?.classList.add("text-green-700");
        setTimeout(() => group.querySelector("h3")?.classList.remove("text-green-700"), 1500);
      };
      const sheetHtml = () => bundleQrSheet(b.batchCode, selecting && selected.size ? b.bundles.filter(x => selected.has(x.bundleCode)) : b.bundles);
      root.addEventListener("click", async e => {
        const t = e.target;
        if (t.closest("[data-bc-help]")) return bcHelp();
        const lane = t.closest("[data-lane]");
        if (lane) return openLane(lane.dataset.lane);
        if (t.closest("[data-qr]") && !selecting) return qrPreview(t.closest("[data-qr]").dataset.qr);
        if (t.closest("[data-select]")) { const c = t.closest("[data-select]").dataset.select; selected.has(c) ? selected.delete(c) : selected.add(c); return paint(); }
        if (t.closest("[data-toggle-select]")) { selecting = !selecting; selected.clear(); return paint(); }
        if (t.closest("[data-all]")) { b.bundles.forEach(x => selected.add(x.bundleCode)); return paint(); }
        if (t.closest("[data-none]")) { selected.clear(); return paint(); }
        if (t.closest("[data-apply]")) {
          const from = Number(root.querySelector("[data-from]").value), to = Number(root.querySelector("[data-to]").value), n = b.bundles.length;
          if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > n || from > to) return toast("error", "Error", `Enter a valid range from 1 to ${n}.`);
          selected = new Set(b.bundles.slice(from - 1, to).map(x => x.bundleCode)); return paint();
        }
        if (t.closest("[data-download]")) { downloadBundleQrSheet(`${b.batchCode}.html`, sheetHtml()); return toast("success", "PDF downloaded successfully"); }
        if (t.closest("[data-share]")) return toast("error", "Sharing is not available on this device");
        if (t.closest("[data-print]")) return printBundleQrSheet(sheetHtml());
        if (t.closest("[data-niimbot]")) {
          const n = labels();
          // Mock only: no Bluetooth in the browser; the sheet shows the printer states the app walks through.
          const s = sheet("NIIMBOT Direct Print", html`<div class="space-y-4"><div class="rounded-xl border border-neutral-20 p-4"><p class="text-sm text-neutral-50">Printer status</p><p class="font-bold" data-state>Ready to scan for NIIMBOT printers</p><p class="text-sm text-neutral-60">${n} labels ready for 40mm x 20mm printing</p></div>
            ${button("Scan Printer", { variant: "outline", size: "sm", iconName: "search-outline", attrs: "data-scan" })}<div data-devices></div>${button(selecting && selected.size ? "Print Selected Labels" : "Print All Labels", { size: "sm", iconName: "albums-outline", attrs: "data-print-all", disabled: true })}</div>`);
          s.body.addEventListener("click", async ev => {
            const state = s.body.querySelector("[data-state]");
            if (ev.target.closest("[data-scan]")) { state.textContent = "Scanning for nearby printers"; setTimeout(() => { state.textContent = "Ready to scan for NIIMBOT printers"; s.body.querySelector("[data-devices]").innerHTML = html`<button type="button" class="flex w-full items-center justify-between rounded-xl border border-green-500 bg-green-50 p-3 text-left" data-device><span><span class="block font-semibold">B1-H223104912</span><span class="text-xs text-neutral-50">Signal -58 dBm</span></span>${icon("checkmark", "text-xl text-green-600")}</button>`; s.body.querySelector("[data-print-all]").disabled = false; }, 900); }
            if (ev.target.closest("[data-print-all]") && await dialog("Start printing?", `Print all ${n} QR labels to the selected NIIMBOT printer?`, [{ label: "Cancel", value: false }, { label: "Print", value: true }])) {
              for (let i = 1; i <= n; i++) { state.textContent = `Printing ${i} of ${n}`; await new Promise(r => setTimeout(r, 120)); }
              state.textContent = `Printed ${n} of ${n}`;
            }
          });
        }
      });
    },
  };
}
