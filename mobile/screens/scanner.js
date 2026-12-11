// ScannerLayout (stock-in / stock-out / adjustment scanner). Camera, manual entry, scanned list, sticky review button.
import { html, icon, button, bottomBar, bundleRow, emptyState, dialog, fmt, statusLabel } from "../ui.js";
import { ACCEPT, findBundle, demoCodes } from "../data.js";
import { emit } from "../../js/tour/events.js";

const FLOW = {
  "stock-in": { title: "Stock In", next: "Review Stock In", to: "/stock-in/review", bc: true, packing: true, notFound: "Bundle not found. Please check the QR code and try again." },
  "stock-out": { title: "Stock Out", next: "Review Stock Out", to: "/stock-out/review", bc: false, packing: false, notFound: "Bundle not found. Please check the QR code and try again." },
  adjustment: { title: "Add Adjustment", next: "Save", to: "/adjustment/create", bc: false, packing: false, notFound: "Bundle not found. Please check the code and try again." },
};
const LIMIT = 100, COOLDOWN = 1500;
const payload = code => `JG-QR:v1?type=bundle&code=${code}`;

export default function Scanner(ctx) {
  const f = FLOW[ctx.flow];
  let list = ctx.drafts.get(ctx.flow), camera = "paused", busy = false;
  const save = () => ctx.drafts.set(ctx.flow, list);
  const totalPcs = () => list.reduce((sum, b) => sum + b.piecesCount, 0);
  // SYNC-04.5: only Stock In can send a scanned bundle to Adjustment, and only with the repacking permission.
  const canAdjust = ctx.flow === "stock-in" && ctx.can("inventory.repacking.create");

  const cameraBox = () => camera === "paused"
    ? html`<div class="flex h-72 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-neutral-20 bg-neutral-90 p-6 text-center">${icon("qr-code-outline", "text-6xl text-neutral-60")}<p class="text-neutral-30">Scanner is paused to save battery.</p>
        <button type="button" class="flex items-center gap-2 rounded-xl bg-green-600 px-8 py-3 text-lg font-bold text-white" data-activate>${icon("scan-outline", "text-xl")}Activate Scanner</button></div>`
    : html`<div class="relative h-72 overflow-hidden rounded-2xl border-2 border-neutral-20 bg-[radial-gradient(circle_at_50%_40%,#3a3a4f,#0c0c26)]">
        <div class="absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-bold text-white ${camera === "ready" ? "bg-green-600/90" : camera === "processing" ? "bg-amber-500" : "bg-neutral-50"}" data-camera-state>
          ${icon(camera === "ready" ? "scan-outline" : camera === "processing" ? "hourglass-outline" : "shield-checkmark-outline", "text-base")}${camera === "ready" ? "Ready to Scan" : camera === "processing" ? "Scanned! Processing..." : "Please Wait..."}</div>
        <div class="absolute inset-x-16 top-16 bottom-16 rounded-2xl border-2 border-white/70"></div>
        <!-- Mock only: no camera in the browser; these chips act as a QR in front of the lens. -->
        <div class="absolute inset-x-3 bottom-14 flex flex-wrap justify-center gap-1.5" aria-label="Demo scans">
          <button type="button" class="rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-neutral-90 disabled:opacity-50" data-demo="next" ${camera !== "ready" ? "disabled" : ""}>Demo: scan bundle</button>
          <button type="button" class="rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-neutral-90 disabled:opacity-50" data-demo="wrong" ${camera !== "ready" ? "disabled" : ""}>Demo: wrong status</button>
          <button type="button" class="rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-neutral-90 disabled:opacity-50" data-demo="invalid" ${camera !== "ready" ? "disabled" : ""}>Demo: other QR</button>
        </div>
        <button type="button" class="absolute bottom-3 left-3 flex size-11 items-center justify-center rounded-full bg-black/50 text-white" aria-label="Torch" data-torch>${icon("flash-outline", "text-xl")}</button>
        <button type="button" class="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-red-500/80 px-4 py-2 text-sm font-bold text-white" data-stop>${icon("stop-circle", "text-lg")}Stop Scanner</button></div>`;

  const listHtml = () => html`<div class="mb-3 mt-6 flex items-center justify-between border-b border-neutral-20 pb-2"><h2 class="text-lg font-bold">Scanned Items (${list.length})</h2>
      ${list.length ? html`<button type="button" class="flex items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 text-sm font-bold text-red-600" data-clear>${icon("trash-outline", "text-base")}Clear All</button>` : ""}</div>
    ${list.length ? html`<div class="overflow-hidden rounded-xl border border-neutral-20 bg-white">${list.map((b, i) => bundleRow(b, list.length - i, { adjust: canAdjust, packing: f.packing }))}</div>`
      : emptyState("scan-circle-outline", "Please scan the QR code on the bundle or add it manually.")}`;

  const bottomHtml = () => html`<p class="mb-2 text-sm font-semibold tabular-nums text-neutral-70" data-scan-total>${fmt(list.length)} ${list.length === 1 ? "bundle" : "bundles"} · ${fmt(totalPcs())} pcs</p>
    <div data-next data-tour="mobile-scan-review">${button(f.next, { disabled: !list.length })}</div>`;

  return {
    title: f.title, back: ctx.flow === "adjustment" ? "/adjustment" : "/home",
    pill: `${fmt(list.length)} / ${LIMIT} scanned`,
    body: html`<div class="p-4 pb-24"><div data-camera>${cameraBox()}</div>
      <label for="manual" class="mt-5 block text-sm text-neutral-70">Or enter bundle ID manually</label>
      <input id="manual" data-tour="mobile-scan-code" class="mt-1.5 w-full rounded-xl border border-neutral-30 bg-neutral-10 px-4 py-4 uppercase outline-none placeholder:normal-case focus:border-green-500" placeholder="${demoCodes(ctx.flow).ok?.bundleCode ?? "Enter bundle code"}" autocapitalize="characters" autocomplete="off">
      <div class="mt-3" data-manual data-tour="mobile-scan-add">${button("Add Manually", { variant: "success", iconName: "add", disabled: true })}</div>
      <section data-list>${listHtml()}</section></div>`,
    bottom: bottomBar(html`<div data-bottom-body>${bottomHtml()}</div>`),
    mount(root) {
      const $ = s => root.querySelector(s);
      let timer;
      const paint = () => {
        $("[data-list]").innerHTML = listHtml();
        $("[data-bottom-body]").innerHTML = bottomHtml();
        const pill = root.querySelector("[data-header-pill]");
        if (pill) pill.textContent = `${fmt(list.length)} / ${LIMIT} scanned`;
      };
      const paintCamera = () => { $("[data-camera]").innerHTML = cameraBox(); };
      const setManual = loading => { $("[data-manual]").innerHTML = button("Add Manually", { variant: "success", iconName: "add", disabled: !$("#manual").value.trim(), loading }); };

      // Validation order and copy follow the scanner's scan-alert table (Duplicate, Invalid QR, Wrong Type, Invalid Status...).
      async function scan(raw, fromCamera) {
        if (busy) return; busy = true;
        if (fromCamera) { camera = "processing"; paintCamera(); }
        let code = raw.trim().toUpperCase(), alert;
        if (fromCamera) {
          const m = /^JG-QR:v1\?type=([a-z]+)&code=(.+)$/i.exec(raw);
          if (!m) alert = ["Invalid QR Format", "Invalid QR format. Please scan a valid JOEGREEN barcode.", "error"];
          else if (m[1].toLowerCase() !== "bundle") alert = ["Wrong Type", `Expected a BUNDLE code but received ${m[1].toUpperCase()}`, "error"];
          else code = m[2].toUpperCase();
        }
        if (!alert && list.some(b => b.bundleCode.toUpperCase() === code)) alert = ["Duplicate Scan", "This bundle is already in your scanned list.", "warning"];
        if (!alert && list.length >= LIMIT) alert = ["Scan Limit Reached", `Maximum ${LIMIT} bundles reached for this transaction.`, "warning"];
        if (!alert) {
          const b = await findBundle(code);
          if (!b) alert = ["Error", f.notFound, "error"];
          else if (!ACCEPT[ctx.flow].includes(b.status) || ctx.flow === "stock-in" && b.validationLocked) alert = ["Invalid Status", `This bundle cannot be processed because its status is ${statusLabel(b.status).toUpperCase()}.\n\nExpected status: ${ACCEPT[ctx.flow].map(s => statusLabel(s).toUpperCase()).join(" or ")}`, "error"];
          else { list = [{ ...b }, ...list]; save(); paint(); emit("scan:ok", { flow: ctx.flow, bundleCode: b.bundleCode }); alert = ["Success", `Bundle ${b.bundleCode} added successfully.`, "success"]; if (!fromCamera) $("#manual").value = ""; }
        }
        await dialog(alert[0], alert[1], undefined, { tone: alert[2] });
        busy = false;
        if (fromCamera && camera !== "paused") { camera = "cooldown"; paintCamera(); timer = setTimeout(() => { if (camera === "cooldown") { camera = "ready"; paintCamera(); } }, COOLDOWN); }
      }

      root.addEventListener("click", async e => {
        if (e.target.closest("[data-activate]")) { camera = "ready"; paintCamera(); }
        else if (e.target.closest("[data-stop]")) { camera = "paused"; clearTimeout(timer); paintCamera(); }
        else if (e.target.closest("[data-torch]")) { const b = e.target.closest("[data-torch]"); const on = b.classList.toggle("bg-yellow-400"); b.classList.toggle("bg-black/50", !on); b.innerHTML = icon(on ? "flash" : "flash-outline", "text-xl"); }
        else if (e.target.closest("[data-demo]")) {
          const kind = e.target.closest("[data-demo]").dataset.demo, demo = demoCodes(ctx.flow);
          const pick = kind === "next" ? demo.pick(new Set(list.map(b => b.bundleCode))) ?? list[0] : demo.wrong;
          scan(kind === "invalid" ? "JG-QR:v1?type=batch&code=INVALID" : payload(pick?.bundleCode ?? "UNKNOWN"), true);
        }
        else if (e.target.closest("[data-manual] button")) { setManual(true); await scan($("#manual").value, false); setManual(false); }
        else if (e.target.closest("[data-adjust]")) {
          const code = e.target.closest("[data-adjust]").dataset.adjust;
          if (!ctx.can("inventory.repacking.create")) return;
          if (await dialog("Adjust this bundle?", "The bundle leaves the Stock In list and opens Create Adjustment. The other bundles stay in this draft.", [{ label: "Cancel", value: false }, { label: "Adjust", value: true }])) {
            const bundle = list.find(b => b.bundleCode === code);
            if (!bundle) return;
            list = list.filter(b => b !== bundle); save(); paint();
            // D4: Adjust started from Stock In keeps its own draft, so the Adjustment tab draft is untouched.
            ctx.drafts.set("adjustment-stock-in", [{ ...bundle }]);
            ctx.go("/adjustment/create?from=stock-in");
          }
        }
        else if (e.target.closest("[data-remove]")) {
          const code = e.target.closest("[data-remove]").dataset.remove;
          if (await dialog("Remove Bundle", "Are you sure you want to remove this bundle from the list?", [{ label: "Cancel", value: false }, { label: "Remove", value: true, destructive: true }])) { list = list.filter(b => b.bundleCode !== code); save(); paint(); }
        }
        else if (e.target.closest("[data-clear]")) {
          if (await dialog("Clear All Scanned Items", "Are you sure you want to remove ALL bundles from the list? This cannot be undone.", [{ label: "Cancel", value: false }, { label: "Clear All", value: true, destructive: true }])) { list = []; save(); paint(); }
        }
        else if (e.target.closest("[data-next] button") && list.length) ctx.go(f.to);
      });
      $("#manual").addEventListener("input", () => setManual(false));
      $("#manual").addEventListener("keydown", e => { if (e.key === "Enter" && $("#manual").value.trim()) $("[data-manual] button").click(); });
      return () => clearTimeout(timer);
    },
  };
}
