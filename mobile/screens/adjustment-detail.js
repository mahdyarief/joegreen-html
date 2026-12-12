// app/adjustment-detail/[id].tsx: date, totals, creator, item groups (before → after), generated bundle QR codes.
import { niimbotButton, openNiimbot, printLabels } from "../qr-print.js";
import { html, icon, button, bottomBar, emptyState, qrCard, qrPreview, fmt, dateTime } from "../ui.js";
import { getAdjustment } from "../data.js";
import { groupAdjustmentTypes, resultAdjustmentType } from "../../js/lib/adjustment-types.js";

const stat = (labelText, value) => html`<div class="flex items-center justify-between gap-3"><span class="caption">${labelText}</span><span class="text-[13px] font-semibold">${value}</span></div>`;
const bar = text => html`<p class="caption">${text}</p>`;

function group(g, open) {
  const s = g.summary;
  return html`<div class="panel text-sm">
    <button type="button" class="flex w-full items-center gap-2 p-3.5 text-left" data-group="${g.groupNo}" aria-expanded="${open}">
      <span class="min-w-0 flex-1"><span class="block font-bold">${g.sourceItem.itemCode}</span><span class="mt-1 block text-[13px]" title="${g.sourceItem.displaySpecification ?? ""}">${g.sourceItem.name}</span>
        <span class="mt-1 block text-[13px] font-semibold">${groupAdjustmentTypes(g).join(" · ")} · Before ${fmt(s.sourceTotalPieces)} pcs → After ${fmt(s.resultTotalPieces)} pcs</span></span>${icon(open ? "chevron-up" : "chevron-down", "text-xl text-neutral-50")}</button>
    ${open ? html`<div class="space-y-3 border-t border-neutral-20 p-3.5">
      ${g.reason ? html`<p class="text-sm"><b>Reason</b> ${g.reason}</p>` : ""}
      ${g.returnedPcs ? html`<p class="text-sm font-medium">${fmt(g.returnedPcs)} pcs returned to Sales Order planning</p>` : ""}
      ${bar("Source Bundle (QR Code)")}
      ${g.sourceBundles.map(b => html`<div class="space-y-0.5"><div class="flex justify-between"><b>${b.bundleCode}</b><span>${fmt(b.piecesCount)} pcs</span></div><p class="text-xs text-neutral-50">Length ${fmt(g.sourceItem.lengthMm)} mm · ${fmt(b.totalLengthMm)} mm${b.status === "INVALID" ? " · Invalid" : ""}</p></div>`)}
      <div class="flex justify-center">${icon("arrow-down-circle", "text-[22px] text-green-500")}</div>${bar("New Bundle Configuration")}
      ${g.resultConfigs.length ? g.resultConfigs.map(c => html`<div class="space-y-1.5 rounded-xl border border-neutral-20 bg-neutral-10 p-3"><div class="flex justify-between gap-2"><b>${c.itemCode}</b><span class="text-sm font-medium text-neutral-60">${c.qty}x${c.piecesCount}=${fmt(c.totalPieces)} pcs</span></div>
        <p class="text-xs text-neutral-50">${resultAdjustmentType(c, g.sourceItem.lengthMm)} · Length ${fmt(c.lengthMm)} mm · ${fmt(c.totalLengthMm)} mm</p>
        <div class="flex flex-wrap gap-1">${(c.bundles ?? []).map(b => html`<span class="rounded-sm border border-neutral-30 bg-white px-1.5 py-0.5 text-xs font-bold text-green-600">${b.bundleCode}</span>`)}</div></div>`)
        : html`<p class="rounded-lg border border-dashed border-neutral-30 p-4 text-center text-sm text-neutral-50">No new items — crushing only.</p>`}</div>` : ""}</div>`;
}

export default async function AdjustmentDetail(ctx) {
  const a = await getAdjustment(ctx.params.id);
  if (!a) return { title: "Adjustment Detail", back: "/adjustment", body: emptyState("alert-circle-outline", "Failed to load adjustment details.", html`<div class="w-40">${button("Retry", { variant: "outline", size: "sm", attrs: "data-retry" })}</div>`), mount: r => { r.querySelector("[data-retry]").onclick = () => ctx.refresh(); } };
  const open = new Set([a.groups[0]?.groupNo]); let qrOpen = false;
  const generated = a.generatedBundles ?? [];
  const labels = generated.filter(b => !["INVALID", "CANCELLED"].includes(b.status))
    .map(b => ({ bundleCode: b.bundleCode, piecesCount: b.piecesCount, itemCode: b.Item?.itemCode, laneCode: b.Lane?.laneCode }));
  const canPrint = labels.length > 0 && ctx.can("inventory.qr_batch.print");
  const groups = () => html`${a.groups.map(g => group(g, open.has(g.groupNo)))}`;
  const qr = () => html`<button type="button" class="flex w-full items-center gap-2 panel p-3.5 text-sm font-bold" data-qr-toggle data-tour="mobile-adjustment-qr" aria-expanded="${qrOpen}">${icon("qr-code-outline", "text-lg")}<span class="flex-1 text-left">Bundle QR Codes</span><span class="rounded-full border border-neutral-30 bg-neutral-10 px-2 py-0.5 text-xs">${generated.length}</span>${icon(qrOpen ? "chevron-up" : "chevron-down", "text-lg")}</button>
    ${qrOpen ? html`<div class="mt-3 space-y-3" data-tour="mobile-adjustment-qr-results">${generated.length ? generated.map(b => qrCard(b)) : html`<div class="flex flex-col items-center gap-2 rounded-xl border border-dashed border-neutral-30 p-6 text-neutral-50">${icon("qr-code-outline", "text-3xl")}No generated bundles.</div>`}</div>` : ""}`;
  return {
    title: a.code, back: "/adjustment",
    body: html`<div class="space-y-3 px-4 pt-1 pb-4"><div class="panel space-y-2.5 p-3.5">${stat("Adjustment Date", dateTime(a.createdAt))}
      ${stat("Total Bundle", html`${a.summary.sourceBundleCount} ${icon("arrow-forward", "align-middle text-base")} ${a.summary.resultBundleCount} Bundle`)}
      ${stat("Created By", a.CreatedByAccount?.fullName ?? "-")}
      </div><div class="space-y-3" data-groups>${groups()}</div>
      <section data-qr-section>${qr()}</section></div>`,
    bottom: canPrint ? bottomBar(html`<div class="space-y-2">
      ${niimbotButton(labels.length)}
      ${button("Print QR labels", { iconName: "print", variant: "outline", size: "sm", attrs: "data-print" })}
    </div>`) : "",
    mount(root) {
      root.addEventListener("click", e => {
        if (canPrint && e.target.closest("[data-print]")) return printLabels(a.code, labels);
        if (canPrint && e.target.closest("[data-niimbot]")) return openNiimbot(a.code, labels.length);
        const g = e.target.closest("[data-group]");
        if (g) { const n = Number(g.dataset.group); open.has(n) ? open.delete(n) : open.add(n); root.querySelector("[data-groups]").innerHTML = groups(); }
        if (e.target.closest("[data-qr-toggle]")) { qrOpen = !qrOpen; root.querySelector("[data-qr-section]").innerHTML = qr(); }
        if (e.target.closest("button[data-qr]")) qrPreview(e.target.closest("button[data-qr]").dataset.qr);
      });
    },
  };
}
