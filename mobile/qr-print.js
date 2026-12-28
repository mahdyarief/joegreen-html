import { html, icon, button, sheet, dialog, fmt, toast } from "./ui.js";
import { bundleQrSheet, printBundleQrSheet } from "../js/lib/bundle-qr-sheet.js";

const labelCount = n => `${fmt(n)} ${n === 1 ? "label" : "labels"}`;

export const niimbotButton = (n, { selected = false, disabled = false } = {}) =>
  button(selected ? `Print ${labelCount(n)} to NIIMBOT` : `Print to NIIMBOT · ${labelCount(n)}`,
    { iconName: "qr-code", attrs: "data-niimbot", disabled });

export async function printLabels(code, bundles) {
  try {
    await printBundleQrSheet(bundleQrSheet(code, bundles));
    return true;
  } catch {
    toast("error", "Unable to open the QR print sheet.");
  }
}

export function openNiimbot(code, n, selected = false, onPrinted) {
  // Mock only: no Bluetooth in the browser; the sheet shows the printer states the app walks through.
  const s = sheet("NIIMBOT Direct Print", html`<div class="space-y-3.5">
    <section class="rounded-2xl border border-neutral-20 bg-neutral-10 p-3.5">
      <p class="caption mb-2">Printer status</p><div class="flex items-center justify-between gap-2">
      <div class="text-sm font-bold" data-state>Ready to scan for NIIMBOT printers</div>
      <div class="shrink-0">${button("Scan Printer", { variant: "outline", size: "sm", attrs: "data-scan" })}</div></div></section>
    ${button(selected ? "Print Selected Labels" : "Print All Labels", { iconName: "qr-code", attrs: "data-print-all", disabled: true })}
    <p class="text-center text-xs text-neutral-60">${labelCount(n)} · ${code}</p></div>`);
  s.body.addEventListener("click", async ev => {
    const state = s.body.querySelector("[data-state]");
    if (ev.target.closest("[data-scan]")) {
      state.textContent = "Scanning for nearby printers";
      s.body.querySelector("[data-print-all]").disabled = true;
      setTimeout(() => {
        state.innerHTML = html`<div class="flex items-center gap-2" data-device>${icon("checkmark-circle","text-xl text-green-600")}
          <div>B1-H223104912<p class="text-xs font-normal text-neutral-60">Signal -58 dBm</p></div></div>`;
        s.body.querySelector("[data-print-all]").disabled = false;
      }, 900);
    }
    if (ev.target.closest("[data-print-all]") && await dialog("Start printing?", `Print ${labelCount(n)} to the selected NIIMBOT printer?`, [{ label: "Cancel", value: false }, { label: "Print", value: true }])) {
      for (let i = 1; i <= n; i++) { state.textContent = `Printing ${i} of ${n}`; await new Promise(r => setTimeout(r, 120)); }
      state.textContent = `Printed ${n} of ${n}`;
      await onPrinted?.();
    }
  });
}
