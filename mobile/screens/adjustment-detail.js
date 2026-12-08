// app/adjustment-detail/[id].tsx: date, totals, creator, item groups (before → after), generated bundle QR codes.
import { html, icon, button, emptyState, qrCard, qrPreview, fmt, dateTime } from "../ui.js";
import { getAdjustment } from "../data.js";
import { groupAdjustmentTypes, resultAdjustmentType } from "../../js/lib/adjustment-types.js";

const stat = (iconName, labelText, value) => html`<div class="flex items-center gap-3 rounded-xl border border-neutral-20 p-4">${icon(iconName, "text-2xl text-neutral-60")}<div><p class="text-sm uppercase text-neutral-70">${labelText}</p><p class="font-bold">${value}</p></div></div>`;
const bar = text => html`<p class="rounded-md bg-green-500 px-3 py-1.5 text-xs font-bold uppercase text-white">${text}</p>`;

function group(g, open) {
  const s = g.summary;
  return html`<div class="rounded-xl border border-neutral-20">
    <button type="button" class="flex w-full items-center gap-3 p-3 text-left" data-group="${g.groupNo}" aria-expanded="${open}">${icon("cube-outline", "text-[26px] text-neutral-60")}
      <span class="min-w-0 flex-1"><span class="block font-bold">${g.sourceItem.itemCode}</span><span class="block text-sm text-neutral-50">${g.sourceItem.name}</span><span class="block text-xs text-neutral-40">${g.sourceItem.displaySpecification ?? ""}</span>
        <span class="mt-1 block text-sm font-medium">${groupAdjustmentTypes(g).join(" · ")}</span><span class="block text-sm">BEFORE <b>${fmt(s.sourceTotalPieces)} pcs</b> → AFTER <b>${fmt(s.resultTotalPieces)} pcs</b></span></span>${icon(open ? "chevron-up" : "chevron-down", "text-xl text-neutral-50")}</button>
    ${open ? html`<div class="space-y-3 border-t border-neutral-20 p-3">
      ${g.reason ? html`<p class="text-sm"><b>Reason</b> ${g.reason}</p>` : ""}
      ${g.returnedPcs ? html`<p class="text-sm font-medium">${fmt(g.returnedPcs)} pcs returned to Sales Order planning</p>` : ""}
      ${bar("Source Bundle (QR Code)")}
      ${g.sourceBundles.map(b => html`<div class="border-b border-neutral-20 pb-2 last:border-0"><div class="flex justify-between"><b>${b.bundleCode}</b><span>${fmt(b.piecesCount)} pcs</span></div><p class="text-sm text-neutral-50">Length ${fmt(g.sourceItem.lengthMm)} mm  •  ${fmt(b.totalLengthMm)} mm${b.status === "INVALID" ? " · Invalid" : ""}</p></div>`)}
      <div class="flex justify-center">${icon("arrow-down-circle", "text-[28px] text-green-600")}</div>${bar("New Bundle Configuration")}
      ${g.resultConfigs.length ? g.resultConfigs.map(c => html`<div class="space-y-1.5 rounded-lg border border-neutral-20 p-3"><div class="flex justify-between gap-2"><b>${c.itemCode}</b><span class="text-sm font-medium text-neutral-60">${c.qty}x${c.piecesCount}=${fmt(c.totalPieces)} pcs</span></div>
        <span class="inline-block rounded bg-neutral-10 px-2 py-0.5 text-xs font-semibold">${resultAdjustmentType(c, g.sourceItem.lengthMm)}</span>
        <p class="text-sm text-neutral-50">Length ${fmt(c.lengthMm)} mm  •  ${fmt(c.totalLengthMm)} mm</p>
        <div class="flex flex-wrap gap-1">${(c.bundles ?? []).map(b => html`<span class="rounded-sm border border-neutral-30 px-1.5 py-0.5 text-xs font-bold text-green-500">${b.bundleCode}</span>`)}</div></div>`)
        : html`<p class="rounded-lg border border-dashed border-neutral-30 p-4 text-center text-sm text-neutral-50">No new items — crushing only.</p>`}</div>` : ""}</div>`;
}

export default async function AdjustmentDetail(ctx) {
  const a = await getAdjustment(ctx.params.id);
  if (!a) return { title: "Adjustment Detail", back: "/adjustment", body: emptyState("alert-circle-outline", "Failed to load adjustment details.", html`<div class="w-40">${button("Retry", { variant: "outline", size: "sm", attrs: "data-retry" })}</div>`), mount: r => { r.querySelector("[data-retry]").onclick = () => ctx.refresh(); } };
  const open = new Set([a.groups[0]?.groupNo]); let qrOpen = false;
  const generated = a.generatedBundles ?? [];
  const groups = () => html`${a.groups.map(g => group(g, open.has(g.groupNo)))}`;
  const qr = () => html`<button type="button" class="flex w-full items-center gap-2 rounded-xl bg-neutral-10 p-3 font-bold" data-qr-toggle data-tour="mobile-adjustment-qr" aria-expanded="${qrOpen}">${icon("qr-code-outline", "text-lg")}<span class="flex-1 text-left">BUNDLE QR CODES</span><span class="rounded-full bg-neutral-30 px-2 text-sm text-white">${generated.length}</span>${icon(qrOpen ? "chevron-up" : "chevron-down", "text-lg")}</button>
    ${qrOpen ? html`<div class="mt-3 space-y-3" data-tour="mobile-adjustment-qr-results">${generated.length ? generated.map(b => qrCard(b)) : html`<div class="flex flex-col items-center gap-2 rounded-xl border border-dashed border-neutral-30 p-6 text-neutral-50">${icon("qr-code-outline", "text-3xl")}No generated bundles.</div>`}</div>` : ""}`;
  return {
    title: a.code, back: "/adjustment",
    body: html`<div class="space-y-3 p-4">${stat("calendar-outline", "Adjustment Date", dateTime(a.createdAt))}
      ${stat("cube-outline", "Total Bundle", html`${a.summary.sourceBundleCount} ${icon("arrow-forward", "align-middle text-base")} ${a.summary.resultBundleCount} Bundle`)}
      ${stat("person-outline", "Created By", a.CreatedByAccount?.fullName ?? "-")}
      <section class="space-y-3 rounded-xl border border-neutral-20 p-4"><p class="border-b border-neutral-20 pb-2 font-bold"># ITEM GROUP</p><div class="space-y-3" data-groups>${groups()}</div></section>
      <section data-qr-section>${qr()}</section></div>`,
    mount(root) {
      root.addEventListener("click", e => {
        const g = e.target.closest("[data-group]");
        if (g) { const n = Number(g.dataset.group); open.has(n) ? open.delete(n) : open.add(n); root.querySelector("[data-groups]").innerHTML = groups(); }
        if (e.target.closest("[data-qr-toggle]")) { qrOpen = !qrOpen; root.querySelector("[data-qr-section]").innerHTML = qr(); }
        if (e.target.closest("button[data-qr]")) qrPreview(e.target.closest("button[data-qr]").dataset.qr);
      });
    },
  };
}
