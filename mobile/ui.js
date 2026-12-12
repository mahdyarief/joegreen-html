// Shared building blocks, mirroring inventory-scanner src/components (Button, BundleItemCard, BundleQrCard, badges,
// Alert dialogs, toasts, bottom sheets). Overlays render inside the phone frame.
import { html, raw } from "../js/lib/dom.js";
import { emit } from "../js/tour/events.js";
import { bundleQrSvg } from "../js/lib/bundle-qr-sheet.js";

import { icon } from "./icons.js";
export { html, raw, icon };
// Mock only: fixed clock in the Penpot phone preview, independent of transaction times.
export const systemBar = html`<div class="system-bar" aria-hidden="true">9:41</div>`;
export const frame = () => document.getElementById("frame");
export const fmt = n => Number(n ?? 0).toLocaleString("en-US");
export const dateShort = iso => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
export const dateDmy = iso => new Date(iso).toLocaleDateString("en-GB");
export const dateTime = iso => `${dateDmy(iso)} ${new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;

// Penpot Mobile Scanner v2: 56px primary controls, compact 44px secondary actions.
export const button = (label, { variant = "primary", size, iconName, attrs = "", disabled = false, loading = false } = {}) => html`<button ${raw(attrs.includes("type=") ? "" : 'type="button"')} class="action action-${variant} ${size === "sm" ? "compact" : ""}" ${raw(attrs)} ${disabled || loading ? "disabled" : ""}>${loading ? spinner("text-white") : html`${iconName ? icon(iconName, "text-xl") : ""}${label}`}</button>`;
export const spinner = (cls = "text-green-600", size = "size-5") => html`<span class="inline-block ${size} animate-spin rounded-full border-2 border-current border-t-transparent ${cls}" role="status" aria-label="Loading"></span>`;
export const bottomBar = body => html`<div class="action-bar">${body}</div>`;
export const loadingScreen = () => html`<div class="flex h-full items-center justify-center py-24">${spinner("text-green-600", "size-9")}</div>`;
export function emptyState(iconName, text, action = "") {
  const [title, ...rest] = text.split("\n");
  return html`<div class="empty-state">${icon(iconName, "text-5xl text-neutral-30")}<strong>${title}</strong>${rest.length ? html`<p>${rest.join(" ")}</p>` : ""}${action}</div>`;
}
export const label = text => html`<p class="caption">${text}</p>`;
export const sectionHeader = (title, description) => html`<header class="tab-title">
  <h1>${title}</h1>${description ? html`<p>${description}</p>` : ""}
</header>`;
export const sectionTitle = (text, iconName) => html`<div class="mb-3 flex items-center gap-2 border-b border-neutral-20 pb-2 font-bold">${iconName ? icon(iconName, "text-lg") : ""}${text}</div>`;

// status.ts: bundle status labels and colours.
const BUNDLE = {
  QR_GENERATED: ["QR Generated", "#00699e", "#e8f0f5"], IN_STOCK: ["In Stock", "#14804A", "#eff6f3"], STOCK_OUT: ["Stock Out", "#7d9400", "#f0f2e8"],
  CANCELLED: ["Cancelled", "#F2575A", "#f2eaec"], INVALID: ["Invalid", "#27273E", "#F4F4F4"],
};
export const statusLabel = s => (BUNDLE[s] ?? ["Unknown"])[0];
export const bundleStatus = s => { const [t, c, bg] = BUNDLE[s] ?? ["Unknown", "#27273E", "#F4F4F4"]; return html`<span class="inline-flex rounded-full px-2 py-0.5 text-xs font-semibold" style="color:${c};background:${bg}">${t}</span>`; };
// QrBatchProgress: Not Started / Partial / Full / N/A.
const PROGRESS = { NOT_STARTED: "Not Started", PARTIAL: "Partial", FULL: "Full", NOT_APPLICABLE: "N/A" };
export const progressRow = (title, p) => html`<div class="flex items-center gap-2 text-[13px]">
  <span class="flex-1 font-semibold">${title}</span>${p.count}
  <span class="pill dot" data-progress="${p.status}">${PROGRESS[p.status]}</span></div>`;

export const chips = (choices, selected, key, title) => html`<div class="chips" role="group" aria-label="${title}">
  ${choices.map(([value, text]) => html`<button type="button" ${raw("data-" + key)}="${value}" aria-pressed="${value === selected}">${text}</button>`)}
</div>`;
// BC Production Order create status (1 Pending, 2 Syncing, 3 Synced, 4 Failed).
const BC = { 1: "bg-amber-50 border-amber-500 text-amber-800", 2: "bg-blue-50 border-blue-600 text-blue-800", 3: "bg-green-50 border-green-600 text-green-800", 4: "bg-white border-red-600 text-red-600" };
export const bcPill = (code, text) => text ? html`<span class="inline-flex items-center gap-1.5 dot rounded-full border px-2 py-0.5 text-xs font-semibold ${BC[code] ?? "bg-neutral-10 border-neutral-30 text-neutral-70"}">${text}</span>` : "-";
export const pcsBadge = n => html`<span class="inline-flex items-center gap-1 rounded-full border border-blue-600/20 bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-800">${icon("cube-outline", "text-sm")}${fmt(n)} pcs</span>`;

// Compact scanned-bundle row (Penpot boards 06, 08, 12, 13): scan number, code, packing instruction for Stock In,
// item code, pieces and remove; the details slot holds Review extras such as the quantity editor.
export const bundleRow = (b, n, { adjust = false, packing = false, details = "" } = {}) => html`<article data-bundle-row="${b.bundleCode}" class="bundle">
  <div class="flex items-center gap-2">
    <span class="row-number">${n}</span>
    <div class="min-w-0 flex-1 space-y-px">
      <p class="text-sm font-bold wrap-anywhere">${b.bundleCode}</p>
      ${packing && b.packingInstruction ? html`<p class="font-semibold">Packing: ${b.packingInstruction}</p>` : ""}
      ${details ? "" : html`<p class="text-neutral-60 wrap-anywhere">${b.itemCode ?? "No Code"}</p>`}
    </div>
    ${details ? "" : html`<b class="text-sm">${fmt(b.piecesCount)} pcs</b>`}
    <div class="flex">
      ${adjust ? html`<button type="button" class="round-control adjust" aria-label="Adjust ${b.bundleCode}" data-adjust="${b.bundleCode}">${icon("cut", "text-base")}</button>` : ""}
      <button type="button" class="round-control" aria-label="Remove ${b.bundleCode}" data-remove="${b.bundleCode}">${icon("trash-outline", "text-base")}</button>
    </div>
  </div>${details}
</article>`;

// BundleItemCard.tsx
export const bundleItemCard = (b, { bc = false, removable = true, quantityEditor = "" } = {}) => html`<article class="mb-2 rounded-xl border border-neutral-20 bg-white p-4">
  <div class="flex gap-3">
    <div class="min-w-0 flex-1">
      <p class="font-bold">${b.bundleCode}</p>
      <span class="mt-1 inline-block rounded bg-neutral-10 px-1.5 py-0.5 text-sm font-medium uppercase text-neutral-50">${b.itemCode ?? "No Code"}</span>
      <p class="mt-1 text-sm text-neutral-70">${b.productName ?? "Unknown Product"}</p>
      ${b.spec ? html`<p class="text-xs text-neutral-50">${b.spec}</p>` : ""}
      ${bc && b.packingInstruction ? html`<p class="mt-1 text-sm font-medium">${b.packingInstruction}</p>` : ""}
    </div>
    <div class="flex flex-col items-end gap-2">${quantityEditor ? "" : pcsBadge(b.piecesCount)}${removable ? html`<button type="button" class="flex size-9 items-center justify-center rounded-full bg-red-50 text-red-600" aria-label="Remove ${b.bundleCode}" data-remove="${b.bundleCode}">${icon("trash-outline", "text-lg")}</button>` : ""}</div>
  </div>
  ${quantityEditor}
  ${bc ? html`<div class="mt-3 grid grid-cols-2 gap-3 border-t border-neutral-20 pt-3">${label("BC Production Order")}${label("BC Prod. Line")}<p class="-mt-2 text-sm font-semibold">${b.bcPo ?? "-"}</p><p class="-mt-2 text-sm font-semibold">${b.bcLine ?? "-"}</p></div>` : ""}
</article>`;

// BundleQrCard.tsx (QR 100x100, code, status, date, pcs; optional checkbox in selection mode).
export const qrCard = (b, { selectable = false, selected = false } = {}) => html`<article class="qr-card flex items-center gap-3 rounded-xl border p-3 ${selected ? "border-green-500 bg-green-50" : "border-neutral-20 bg-white"}" ${selectable ? raw(`data-select="${b.bundleCode}" role="checkbox" aria-checked="${selected}" tabindex="0"`) : ""}>
  ${selectable ? html`<span class="flex size-[22px] shrink-0 items-center justify-center rounded-md border-2 ${selected ? "border-green-600 bg-green-600 text-white" : "border-neutral-30"}">${selected ? icon("checkmark", "text-base") : ""}</span>` : ""}
  <button type="button" class="size-[100px] shrink-0 rounded-lg border border-neutral-20 bg-white p-1" data-qr="${b.bundleCode}" aria-label="Preview QR ${b.bundleCode}">${bundleQrSvg(b.bundleCode)}</button>
  <div class="min-w-0 flex-1 space-y-1">
    <p class="line-clamp-2 text-sm font-semibold">${b.bundleCode}</p>
    ${bundleStatus(b.status)}
    <p class="text-xs text-neutral-50">${dateShort(b.createdAt)}</p>
    <p class="text-sm font-bold text-neutral-70">${fmt(b.piecesCount)} PCS</p>
  </div>
</article>`;

// InlineErrorBanner / SearchBar
export const searchBar = (placeholder, value, key) => html`<label class="search-field">${icon("search-outline", "text-xl text-neutral-60")}<input class="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-neutral-60" type="search" placeholder="${placeholder}" value="${value ?? ""}" data-search="${key}" data-tour="mobile-plan-search" aria-label="${placeholder}"></label>`;

// Native Alert.alert → centred dialog. Resolves with the pressed button’s value.
export function dialog(title, message, buttons = [{ label: "OK", value: true }]) {
  return new Promise(resolve => {
    const el = document.createElement("div");
    el.className = "absolute inset-0 z-50 flex items-center justify-center bg-black/40 p-7";
    el.innerHTML = html`<div role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" class="w-full max-w-[334px] rounded-3xl bg-white p-5">
      <h2 id="dlg-t" class="text-lg font-bold">${title}</h2>${message ? html`<p class="mt-3 whitespace-pre-line text-sm text-neutral-90">${message}</p>` : ""}
      <div class="mt-5 flex gap-2">${buttons.map((b, i) => html`<button type="button" class="action ${b.destructive ? "action-danger" : buttons.length > 1 && i === 0 ? "action-outline" : ""}" data-i="${i}" data-tour="mobile-alert-${i}">${b.label}</button>`)}</div></div>`;
    el.onclick = e => { const b = e.target.closest("[data-i]"); if (b) { el.remove(); resolve(buttons[b.dataset.i].value); emit("mobile:alert-closed", { title }); } };
    frame().append(el); el.querySelector(`[data-i="${buttons.length - 1}"]`).focus();
  });
}

// Mobile Scanner v2 board 06d: compact result banner within the phone.
export function toast(type, title, message, action) {
  const el = document.createElement("div");
  el.setAttribute("role", "status");
  el.className = `absolute inset-x-4 top-14 z-[60] flex items-center gap-2 rounded-xl border-2 bg-white px-3 py-2 ${type === "success" ? "border-green-600" : type === "error" ? "border-red-500" : "border-neutral-60"}`;
  el.innerHTML = html`${icon(type === "success" ? "checkmark-circle" : "information-circle-outline",type === "success" ? "text-xl text-green-600" : "text-xl")}<div class="flex-1 text-sm"><b>${title}</b>${message ? html`<p class="text-xs text-neutral-60">${message}</p>` : ""}</div>${action ? html`<a class="rounded-lg bg-green-50 p-2 text-xs font-bold text-green-600" href="${action.href}">${action.label}</a>` : ""}`;
  frame().append(el); setTimeout(() => el.remove(), 3200);
}

// Bottom sheet; returns { el, close }.
export function sheet(title, body, { full = false } = {}) {
  const el = document.createElement("div");
  el.className = "absolute inset-0 z-40 flex flex-col justify-end bg-black/40";
  el.innerHTML = html`<section role="dialog" aria-modal="true" aria-label="${title}" class="flex ${full ? "h-[92%]" : "max-h-[85%]"} flex-col rounded-t-3xl bg-white">
    <div class="mx-auto mt-2 h-1.5 w-12 rounded-full bg-neutral-20"></div>
    <header class="flex items-center justify-between px-5 pb-4 pt-4"><h2 class="text-xl font-bold">${title}</h2><button type="button" class="flex size-9 items-center justify-center rounded-full text-neutral-60" data-close aria-label="Close">${icon("close", "text-2xl")}</button></header>
    <div class="min-h-0 flex-1 overflow-y-auto px-5 pb-6" data-body>${body}</div></section>`;
  const close = () => el.remove();
  el.addEventListener("click", e => { if (e.target === el || e.target.closest("[data-close]")) close(); });
  frame().append(el);
  return { el, body: el.querySelector("[data-body]"), close };
}

export function qrPreview(code) {
  const el = document.createElement("div");
  el.className = "absolute inset-0 z-50 flex items-center justify-center bg-black/70 p-6";
  el.innerHTML = html`<div class="relative w-full rounded-2xl bg-white p-6 text-center"><button type="button" class="absolute right-3 top-3 flex size-9 items-center justify-center text-neutral-60" aria-label="Close" data-close>${icon("close", "text-2xl")}</button><div class="mx-auto w-4/5">${bundleQrSvg(code)}</div><p class="mt-3 font-semibold">${code}</p></div>`;
  el.onclick = e => { if (e.target === el || e.target.closest("[data-close]")) el.remove(); };
  frame().append(el);
}
