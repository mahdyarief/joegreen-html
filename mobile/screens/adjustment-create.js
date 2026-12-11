// app/adjustment/create.tsx: source groups (BEFORE) → new bundle configuration (AFTER), with length/off-cut checks.
import { html, raw, icon, button, bottomBar, emptyState, dialog, toast, fmt } from "../ui.js";
import { planProducts, previewItemCode, createAdjustment } from "../data.js";
import { emit } from "../../js/tour/events.js";

// Groups by product + item + length, like the app.
function groupSources(list) {
  const map = new Map();
  for (const b of list) {
    const key = `${b.productName}|${b.itemCode}|${b.lengthMm}`;
    const g = map.get(key) ?? { itemCode: b.itemCode, productName: b.productName, spec: b.spec, lengthMm: b.lengthMm, sources: [], results: [], product: planProducts.find(p => p.name === b.productName) };
    g.sources.push(b); map.set(key, g);
  }
  return [...map.values()];
}
// First-fit decreasing: can the result pieces be cut from the source panels?
function fits(g) {
  const panels = g.sources.flatMap(b => Array(b.piecesCount).fill(g.lengthMm));
  const cuts = g.results.flatMap(r => Array(r.qty * r.pcs).fill(r.lengthMm)).filter(Boolean).sort((a, b) => b - a);
  for (const c of cuts) { const i = panels.findIndex(p => p >= c); if (i < 0) return false; panels[i] -= c; }
  return true;
}
const sourceLength = g => g.sources.reduce((s, b) => s + b.piecesCount, 0) * g.lengthMm;
const usedLength = g => g.results.reduce((s, r) => s + r.qty * r.pcs * (r.lengthMm || 0), 0);
function rowWarnings(g, r, i) {
  const out = [];
  if (r.lengthMm > g.lengthMm) out.push(["red", `Result length cannot exceed source length (${fmt(g.lengthMm)} mm)`]);
  else if (r.lengthMm && g.product && (r.lengthMm < g.product.minLengthMm || r.lengthMm % g.product.lengthStepMm)) out.push(["amber", `Invalid length for this product — ${fmt(g.product.minLengthMm)} - ${fmt(g.product.maxLengthMm)} mm, multiples of ${g.product.lengthStepMm}`]);
  if (g.results.some((o, j) => j !== i && o.lengthMm === r.lengthMm && o.pcs === r.pcs && r.lengthMm)) out.push(["red", "Same length & pcs — merge into one row"]);
  return out;
}
const invalid = groups => groups.some(g => usedLength(g) > sourceLength(g) || g.results.some((r, i) => !r.lengthMm || r.qty < 1 || r.pcs < 1 || rowWarnings(g, r, i).some(w => w[0] === "red")));
const num = (labelText, value, attr) => html`<label class="block"><span class="text-[10px] font-semibold uppercase text-neutral-50">${labelText}</span><input class="mt-0.5 w-full rounded-lg border border-neutral-30 px-2 py-2 text-center tabular-nums" inputmode="numeric" placeholder="0" value="${value || ""}" ${raw(attr)}></label>`;
const bar = text => html`<p class="bg-green-600 px-3 py-1.5 text-sm font-bold text-white">${text}</p>`;
// D3: same rule as the classification in js/api/adjustments.js (same length = repacking, other length = recutting).
const resultType = (g, r) => r.lengthMm === g.lengthMm ? "Repacking" : "Recutting";

function groupHtml(g, gi) {
  const src = sourceLength(g), used = usedLength(g), over = used > src;
  return html`<section class="overflow-hidden rounded-xl border border-neutral-30">${bar("BEFORE - SOURCE BUNDLE (QR CODE)")}
    <div class="space-y-3 p-3"><div class="flex items-center gap-2"><b>#${String(gi + 1).padStart(2, "0")}</b><span class="rounded-full border border-green-800 bg-green-50 px-2 text-sm font-semibold text-green-800">${g.sources.length} Bundle</span></div>
      <div><p class="text-[10px] font-semibold uppercase text-neutral-50">Item Code</p><p class="font-bold">${g.itemCode}</p><p class="text-sm text-neutral-60">${g.productName}</p><p class="text-xs text-neutral-40">${g.spec ?? ""}</p></div>
      <div class="grid grid-cols-2"><div><p class="text-[10px] font-semibold uppercase text-neutral-50">Length</p><p class="font-semibold">${fmt(g.lengthMm)} mm</p></div><div><p class="text-[10px] font-semibold uppercase text-neutral-50">Total Quantity</p><p class="font-semibold">${fmt(g.sources.reduce((s, b) => s + b.piecesCount, 0))} pcs</p></div></div>
      <p class="border-t border-neutral-20 pt-2 text-[10px] font-semibold uppercase text-neutral-50">Source Bundle</p>
      ${g.sources.map(b => html`<div class="flex items-center gap-2 rounded-lg border border-neutral-30 px-3 py-2">${icon("cube-outline", "text-base text-neutral-60")}<span class="flex-1 font-medium">${b.bundleCode}</span><span class="text-sm">${fmt(b.piecesCount)} pcs</span></div>`)}</div>
    <div class="flex justify-center py-1">${icon("arrow-down-circle", "text-[32px] text-green-500")}</div>
    ${bar("AFTER - NEW BUNDLE CONFIGURATION")}
    <div class="space-y-2 p-3">
      ${g.results.length ? g.results.map((r, i) => { const code = previewItemCode({ code: g.itemCode }, r.lengthMm) || ""; return html`<div class="space-y-2 rounded-lg border border-neutral-30 p-2.5">
        <div class="flex items-start gap-2"><div class="min-w-0 flex-1"><p class="text-[10px] font-semibold uppercase text-neutral-50">#${i + 1} Item Code</p><p class="truncate text-sm font-bold">${code || "—"}</p></div>
          <span class="shrink-0 rounded bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-600" data-result-type>${resultType(g, r)}</span>
          <button type="button" class="text-red-500" aria-label="Remove row ${i + 1}" data-del="${gi}:${i}">${icon("trash-outline", "text-lg")}</button></div>
        <p class="text-sm text-neutral-60">Total: ${fmt(r.qty * r.pcs)} pcs</p>
        <div class="grid grid-cols-3 gap-2">${num("Length(mm)", r.lengthMm, `data-f="${gi}:${i}:lengthMm" data-tour="mobile-adjustment-field-${gi}-${i}-lengthMm"`)}${num("# Bundles", r.qty, `data-f="${gi}:${i}:qty" data-tour="mobile-adjustment-field-${gi}-${i}-qty"`)}${num("Pcs/Bundle", r.pcs, `data-f="${gi}:${i}:pcs" data-tour="mobile-adjustment-field-${gi}-${i}-pcs"`)}</div>
        ${rowWarnings(g, r, i).map(([tone, msg]) => html`<p class="text-xs ${tone === "red" ? "text-red-500" : "text-amber-800"}">${msg}</p>`)}</div>`; })
        : html`<div class="flex flex-col items-center gap-1 rounded-lg border border-dashed border-neutral-30 p-4 text-neutral-50">${icon("cube-outline", "text-2xl")}Crushing only</div>`}
      <button type="button" class="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-green-500 py-2.5 font-semibold text-green-600" data-add="${gi}" data-tour="mobile-adjustment-add-row-${gi}">${icon("add", "text-lg")}Add New Bundle</button>
      <div class="flex items-center gap-2 rounded-lg border p-3 ${over ? "border-red-200 bg-red-50 text-red-600" : "border-green-300 bg-green-50 text-green-800"}">${icon(over ? "warning" : "checkmark-circle", "text-xl")}
        <div class="text-sm"><p class="font-bold">${over ? `−${fmt(used - src)} mm (over!)` : `${fmt(src - used)} mm waste/off-cut`}</p><p>TOTAL LENGTH: ${fmt(used)} mm / ${fmt(src)} mm</p></div></div>
      ${!over && !fits(g) ? html`<p class="rounded-lg bg-amber-50 p-2 text-xs text-amber-800">Some pieces may not fit in available panels (each ${fmt(g.lengthMm)} mm)</p>` : ""}
    </div></section>`;
}

export default function AdjustmentCreate(ctx) {
  // D4: Adjust started from the Stock In scanner keeps its own draft; the Adjustment tab draft is untouched.
  const fromStockIn = ctx.query.get("from") === "stock-in";
  const draftKey = fromStockIn ? "adjustment-stock-in" : "adjustment";
  const groups = groupSources(ctx.drafts.get(draftKey));
  const back = fromStockIn ? "/stock-in" : "/adjustment/scan";
  let touched = false, busy = false;
  if (!groups.length) return { title: "Create Adjustment", back, body: emptyState("alert-circle-outline", "No source bundles found. Please go back and scan bundles first.") };
  const remaining = ctx.drafts.get("stock-in").length;
  const body = () => html`<div class="space-y-6 p-4">${fromStockIn ? html`<p class="rounded-lg border border-blue-600/20 bg-blue-50 p-3 text-sm text-blue-800" data-from-stock-in>From Stock In. Save returns you to the scanner with the other ${remaining} ${remaining === 1 ? "bundle" : "bundles"}.</p>` : ""}${groups.map((group, index) => html`
    ${groupHtml(group, index)}
    <label class="block"><span class="text-sm font-semibold">Reason</span>
      <input class="w-full rounded border px-3 py-2" data-reason="${index}" data-tour="mobile-adjustment-reason-${index}"
        placeholder="Required for a short repack or crushing" value="${group.reason ?? ""}">
    </label>`)}</div>`;
  return {
    title: "Create Adjustment", back,
    body: html`<div data-groups>${body()}</div>`,
    bottom: bottomBar(html`<div data-save data-tour="mobile-adjustment-save">${button("Save", { disabled: invalid(groups) })}</div>`),
    guard: () => !touched || busy ? true : dialog("Discard Changes?", "Are you sure you want to go back? Your current data will be lost.", [{ label: "Don't leave", value: false }, { label: "Discard", value: true, destructive: true }]),
    mount(root) {
      const paint = () => { const y = root.querySelector("#screen").scrollTop; root.querySelector("[data-groups]").innerHTML = body(); root.querySelector("#screen").scrollTop = y; paintSave(); };
      const paintSave = () => { root.querySelector("[data-save]").innerHTML = button("Save", { disabled: invalid(groups), loading: busy }); };
      root.addEventListener("click", async e => {
        const add = e.target.closest("[data-add]"), del = e.target.closest("[data-del]");
        if (add) { const g = groups[add.dataset.add]; g.results.push({ lengthMm: g.lengthMm, qty: 1, pcs: g.product?.maxPcsPerBundle ?? 1 }); touched = true; paint(); emit("adjustment:row-added", { group: Number(add.dataset.add) }); }
        if (del) { const [gi, i] = del.dataset.del.split(":").map(Number); groups[gi].results.splice(i, 1); touched = true; paint(); }
        if (e.target.closest("[data-save] button") && !invalid(groups)) {
          const crushing = groups.some(g => !g.results.length), all = groups.every(g => !g.results.length), warn = groups.some(g => !fits(g));
          const lines = groups.map((g, i) => `• Group #${i + 1}: ${g.sources.length} bundle → ${g.results.length ? `${g.results.length} result(s)` : "Crushing"}`).join("\n");
          const tail = all ? "All source bundles will be destroyed with no new bundles created." : crushing ? "Some groups have no results. Source bundles will be destroyed." : "This action cannot be undone.";
          if (!(await dialog("Confirm Adjustment", `${lines}\n\n${tail}${warn ? "\n\n⚠️ Some pieces may not fit in available panels." : ""}`, [{ label: "Cancel", value: false }, crushing ? { label: "Continue", value: true, destructive: true } : { label: "Submit", value: true }]))) return;
          busy = true; paintSave();
          try {
            const id = await createAdjustment(groups, ctx.user);
            ctx.drafts.clear(draftKey);
            emit("adjustment:saved");
            if (fromStockIn) {
              toast("success", "Adjustment created successfully", "", { label: "Print new QR", href: `#/adjustment/${id}` });
              ctx.leave("/stock-in");
            } else {
              toast("success", "Adjustment created successfully");
              ctx.leave("/adjustment");
            }
          }
          catch (error) { busy = false; paintSave(); toast("error", error.message || "Failed to create adjustment"); }
        }
      });
      root.addEventListener("input", e => {
        const reasonIndex = e.target.dataset.reason;
        if (reasonIndex != null) {
          groups[Number(reasonIndex)].reason = e.target.value;
          touched = true;
          return;
        }
        const f = e.target.dataset.f; if (!f) return; const [gi, i, key] = f.split(":"); groups[gi].results[i][key] = Number(e.target.value) || 0; touched = true; paintSave(); });
      root.addEventListener("change", e => { if (e.target.dataset.f) paint(); });
    },
  };
}
