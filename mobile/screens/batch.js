// app/qr-detail/[id].tsx: bundle details, Business Central card, bundle QR codes with range select, PDF/print actions.
import { html, icon, button, bottomBar, loadingScreen, emptyState, sectionTitle, progressRow, bcPill, qrCard, qrPreview, sheet, toast, dialog, fmt, dateTime } from "../ui.js";
import { getBatch } from "../data.js";
import { bundleQrSheet, downloadBundleQrSheet, printBundleQrSheet } from "../../js/lib/bundle-qr-sheet.js";
import { bcHelp } from "./planning.js";

const row = (labelText, value, extra = "") => html`<div class="border-b border-neutral-20 py-2.5 last:border-0"><p class="flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-neutral-50">${labelText}${extra}</p><div class="font-semibold">${value ?? "-"}</div></div>`;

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

  const list = () => html`<div class="mb-3 flex items-center justify-between"><p class="flex items-center gap-2 font-bold">${icon("qr-code-outline", "text-lg")}BUNDLE QR CODES</p>
      ${canPrint && b.bundles.length ? html`<button type="button" class="flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold ${selecting ? "bg-neutral-20 text-neutral-80" : "bg-green-600 text-white"}" data-toggle-select>${selecting ? "Cancel" : html`${icon("checkbox-outline", "text-base")}Select`}</button>` : ""}</div>
    ${selecting ? html`<div class="mb-3 space-y-3 rounded-lg border border-neutral-20 p-3"><div class="flex justify-between text-sm"><span class="font-bold">RANGE</span><span class="text-neutral-60">${selected.size} of ${b.bundles.length} selected</span></div>
      <p class="text-xs text-neutral-50">Type a range like 1-${b.bundles.length} and tap Apply to select without scrolling.</p>
      <div class="grid grid-cols-2 gap-2"><input class="rounded-lg border border-neutral-30 px-3 py-2" inputmode="numeric" placeholder="1" aria-label="From" data-from><input class="rounded-lg border border-neutral-30 px-3 py-2" inputmode="numeric" placeholder="${b.bundles.length}" aria-label="To" data-to></div>
      <button type="button" class="w-full rounded-lg bg-neutral-90 py-2.5 font-bold text-white" data-apply>Apply range</button>
      <div class="grid grid-cols-2 gap-2"><button type="button" class="rounded-lg bg-green-50 py-2 font-semibold text-green-700" data-all>Select all</button><button type="button" class="rounded-lg border border-neutral-30 py-2 font-semibold" data-none>Clear</button></div></div>` : ""}
    <div class="space-y-3">${lanes.size ? [...lanes].map(([code, bundles]) => html`<section class="space-y-2">
      ${code ? html`<h3 class="text-sm font-bold">${code}</h3>` : ""}
      ${bundles.map(bundle => qrCard(bundle, { selectable: selecting, selected: selected.has(bundle.bundleCode) }))}
    </section>`) : emptyState("qr-code-outline", "No bundles found for this batch.")}</div>`;
  const actions = () => html`${b.pdfReady ? "" : html`<div class="flex items-center gap-2 border-b border-orange-200 bg-orange-50 px-4 py-2 text-sm text-orange-800">${icon("warning-outline", "text-lg text-orange-600")}PDF is being generated. Please pull to refresh in a few moments.</div>`}
    ${bottomBar(html`<div class="space-y-2">${canDownload ? html`<div class="grid grid-cols-2 gap-2">${button("Download", { variant: "outline", size: "sm", iconName: "download-outline", attrs: "data-download", disabled: selecting || !b.pdfReady })}${button("Share", { variant: "outline", size: "sm", iconName: "share-social-outline", attrs: "data-share", disabled: selecting || !b.pdfReady })}</div>` : ""}
      ${canPrint ? html`${button("Print", { iconName: "print-outline", attrs: "data-print", disabled: selecting || !b.pdfReady })}${button(selecting && selected.size ? `Print ${selected.size} Label${selected.size > 1 ? "s" : ""} to NIIMBOT` : "Print to NIIMBOT", { variant: "secondary", size: "sm", iconName: "bluetooth-outline", attrs: "data-niimbot", disabled: !b.pdfReady })}` : ""}</div>`)}`;

  return {
    title: b.batchCode, back: "/planning",
    body: html`<div class="space-y-4 p-4">
      <section class="rounded-xl border border-neutral-20 p-4">${sectionTitle("BUNDLE DETAILS", "cube-outline")}
        ${row(b.yardCode ? "Plan code" : "Batch ID", b.batchCode)}
        ${b.yardCode ? row("Yard and shift", `${b.yardCode} · ${b.shift === "NIGHT" ? "Night" : "Day"}`) : ""}
        ${row("Item", `${b.itemCode} - ${b.productName}`)}${row("Length (mm)", b.lengthMm ? fmt(b.lengthMm) : "-")}${row("Dimensions", b.spec)}
        ${row("Total Bundles", fmt(b.bundleCount))}${row("Total Pieces", fmt(b.totalPcs))}${row("Valid Bundles", fmt(b.validCount))}${row("Invalid Bundles", fmt(b.invalidCount))}
        <div class="space-y-2 border-b border-neutral-20 py-2.5">${progressRow("Stock In", b.stockIn)}${progressRow("Stock Out", b.stockOut)}</div>
        ${row("Created By", b.createdBy)}${row("Created At", dateTime(b.createdAt))}</section>
      <section class="rounded-xl border border-neutral-20 p-4">${sectionTitle("BUSINESS CENTRAL", "business-outline")}
        ${row("BC Create Status", bcPill(b.bcStatus, b.bcLabel), html`<button type="button" aria-label="What does this status mean?" data-bc-help>${icon("information-circle-outline", "text-base")}</button>`)}
        ${row("BC Due Date", b.bcDueDate)}${row("BC Production Order", b.bcPo)}${row("BC Prod. Line", b.bcLine)}${row("BC Item No.", b.itemCode)}${row("BC Description", b.productName)}
        ${row("BC Actual Resource Code", html`${b.bcResource?.code ?? "-"}<span class="block text-sm font-normal text-neutral-60">${b.bcResource?.name ?? ""}</span>`)}</section>
      <section data-qr-list>${list()}</section></div>`,
    bottom: canPrint || canDownload ? html`<div data-actions>${actions()}</div>` : "",
    mount(root) {
      const paint = () => { root.querySelector("[data-qr-list]").innerHTML = list(); const a = root.querySelector("[data-actions]"); if (a) a.innerHTML = actions(); };
      const sheetHtml = () => bundleQrSheet(b.batchCode, selecting && selected.size ? b.bundles.filter(x => selected.has(x.bundleCode)) : b.bundles);
      root.addEventListener("click", async e => {
        const t = e.target;
        if (t.closest("[data-bc-help]")) return bcHelp();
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
          const n = selecting && selected.size ? selected.size : b.bundles.length;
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
