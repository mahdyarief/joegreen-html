// @deprecated Since 2026-12-11 (SYNC-01.4, workflow/requirement.md §SYNC-01): Production Plan creation is
// web-only. Mobile Planning lists and prints web plans; it does not create them. This screen is not routed
// (mobile/app.js redirects #/planning/new) and must not be wired up or extended. Kept only as a reference to
// the former app Planning flow (app/create-qr/index.tsx: product, length, BC due date + resource, bundle rows).
import { html, icon, button, bottomBar, sectionTitle, sheet, toast, dialog, fmt } from "../ui.js";
import { planProducts, resources, previewItemCode, createBatch } from "../data.js";

const MAX_ROWS = 1000;
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return d.toISOString().slice(0, 10); };
const fieldLabel = t => html`<p class="mb-1.5 text-sm font-semibold text-neutral-80">${t}</p>`;
const readOnly = (v, placeholder) => html`<div class="rounded-xl bg-neutral-10 px-4 py-3.5 ${v ? "text-neutral-90" : "text-neutral-40"}">${v || placeholder}</div>`;
const picker = (v, placeholder, attr, disabled = false) => html`<button type="button" class="flex w-full items-center justify-between rounded-xl border border-neutral-20 px-4 py-3.5 text-left disabled:bg-neutral-10" ${attr} ${disabled ? "disabled" : ""}><span class="${v ? "" : "text-neutral-40"}">${v || placeholder}</span>${icon("chevron-down", "text-lg text-neutral-50")}</button>`;

/** @deprecated Superseded by SYNC-01.4 (2026-12-11); create production plans on the web. Do not use. */
export default function CreatePlan(ctx) {
  const s = { product: null, length: "", dueDate: yesterday(), resource: null, rows: [], touched: false, busy: false };
  const maxPcs = () => s.product?.maxPcsPerBundle ?? null;
  const lengthError = () => {
    if (!s.product || s.length === "") return "";
    const n = Number(s.length), p = s.product;
    if (!Number.isInteger(n)) return "Invalid number";
    if (n < p.minLengthMm || n > p.maxLengthMm) return `Length must be between ${p.minLengthMm} - ${p.maxLengthMm} mm`;
    return n % p.lengthStepMm ? `Length must be in multiples of ${p.lengthStepMm} mm` : "";
  };
  const rowError = v => !Number.isInteger(v) || v < 1 || v > maxPcs() ? `Enter PCS from 1 to ${fmt(maxPcs())}` : "";
  const valid = () => s.product && s.length !== "" && !lengthError() && s.dueDate && s.resource && s.rows.length && s.rows.every(v => !rowError(v));
  const item = () => !s.product ? "" : s.length === "" || lengthError() ? "" : previewItemCode(s.product, Number(s.length));

  const form = () => html`<section class="rounded-xl border border-neutral-20 p-4">${sectionTitle("BUNDLE DETAILS", "cube-outline")}<div class="space-y-4">
      <div>${fieldLabel("Product")}${picker(s.product?.name, "Select product", "data-pick-product")}</div>
      <div>${fieldLabel("Product Code")}${readOnly(s.product?.code, "Select product first")}</div>
      <div>${fieldLabel("Length (mm)")}<input class="w-full rounded-xl border px-4 py-3.5 outline-none focus:border-green-500 disabled:bg-neutral-10 ${lengthError() ? "border-red-500" : "border-neutral-20"}" inputmode="numeric" placeholder="Input length" value="${s.length}" data-length ${s.product ? "" : "disabled"}>
        ${s.product ? html`<p class="mt-1 text-xs ${lengthError() ? "text-red-500" : "text-neutral-40"}" data-length-hint>${lengthError() || `${s.product.minLengthMm} - ${s.product.maxLengthMm} mm, multiples of ${s.product.lengthStepMm}`}</p>` : ""}</div>
      <div>${fieldLabel("Item Code")}<div data-item>${readOnly(item(), s.product ? "Enter valid length to generate item code" : "Select product first")}</div></div>
      <div>${fieldLabel("Product Dimension")}${readOnly(s.product?.displaySpecification, "Select product first")}</div>
      <div>${fieldLabel("BC Production Due Date")}<input type="date" class="w-full rounded-xl border border-neutral-20 px-4 py-3" value="${s.dueDate}" data-due aria-label="BC Production Due Date"></div>
      <div>${fieldLabel("BC Actual Resource Code")}${picker(s.resource ? `${s.resource.code} · ${s.resource.name}` : "", "Select resource", "data-pick-resource")}</div></div></section>
    <section class="rounded-xl border border-neutral-20 p-4">${sectionTitle("BUNDLE CONFIGURATION", "settings-outline")}<div class="space-y-2">
      ${s.rows.map((v, i) => html`<div class="rounded-xl border border-neutral-20 p-3"><div class="flex items-center gap-2"><div class="min-w-0 flex-1"><p class="font-semibold">Bundle ${i + 1} (Pcs)</p><p class="text-xs text-neutral-40">Max: ${maxPcs() ? fmt(maxPcs()) : "unavailable"}</p></div>
        <input class="w-16 rounded-lg border px-2 py-2 text-center tabular-nums ${rowError(v) ? "border-red-500" : "border-neutral-30"}" inputmode="numeric" value="${Number.isNaN(v) ? "" : v}" data-row="${i}" aria-label="Bundle ${i + 1} pcs">
        <button type="button" class="flex size-10 items-center justify-center rounded-lg border border-neutral-30" aria-label="Duplicate bundle ${i + 1}" data-dup="${i}">${icon("copy-outline", "text-lg")}</button>
        <button type="button" class="flex size-10 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-500" aria-label="Delete bundle ${i + 1}" data-del="${i}">${icon("trash-outline", "text-lg")}</button></div>
        ${rowError(v) ? html`<p class="mt-1 text-xs text-red-500">${rowError(v)}</p>` : ""}</div>`)}
      ${button("+ Add Bundle", { variant: "success", size: "sm", attrs: "data-add", disabled: !s.product })}</div></section>`;

  return {
    title: "Create Production Plan", back: "/planning",
    body: html`<div class="space-y-4 p-4" data-form>${form()}</div>`,
    bottom: bottomBar(html`<div data-submit>${button("Create Production Plan", { disabled: true })}</div>`),
    guard: () => !s.touched ? true : dialog("Discard Changes?", "Are you sure you want to go back? Your current data will be lost.", [{ label: "Don't leave", value: false }, { label: "Discard", value: true, destructive: true }]),
    mount(root) {
      const $ = q => root.querySelector(q);
      const paint = () => { $("[data-form]").innerHTML = form(); paintSubmit(); };
      const paintSubmit = () => { $("[data-submit]").innerHTML = button("Create Production Plan", { disabled: !valid(), loading: s.busy }); };
      const pick = (title, searchPh, items, render, onPick, empty) => {
        const sh = sheet(title, html`<label class="sticky top-0 mb-3 flex items-center gap-2 rounded-xl border border-neutral-20 bg-white px-4 py-2.5">${icon("search-outline", "text-xl text-neutral-40")}<input class="min-w-0 flex-1 outline-none" placeholder="${searchPh}" data-q aria-label="${searchPh}"></label><div data-items></div>`, { full: true });
        const draw = q => { const list = items.filter(x => JSON.stringify(x).toLowerCase().includes(q.toLowerCase())); sh.body.querySelector("[data-items]").innerHTML = list.length ? html`${list.map((x, i) => html`<button type="button" class="block w-full border-b border-neutral-20 px-2 py-3 text-left" data-i="${items.indexOf(x)}">${render(x)}</button>`)}` : html`<p class="py-8 text-center text-neutral-50">${empty}</p>`; };
        draw(""); sh.body.querySelector("[data-q]").addEventListener("input", e => draw(e.target.value));
        sh.body.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (b) { onPick(items[b.dataset.i]); sh.close(); } });
      };
      root.addEventListener("click", async e => {
        const t = e.target;
        if (t.closest("[data-pick-product]")) pick("Select Product", "Search product...", planProducts, p => html`<span class="block font-semibold">${p.name || p.code}</span><span class="block text-sm text-neutral-70">${p.displaySpecification || p.description}</span><span class="block text-xs text-neutral-50">${p.code}</span>`, p => { s.product = p; s.touched = true; s.rows = s.rows.map(v => Math.min(v, p.maxPcsPerBundle)); paint(); }, "No products found");
        if (t.closest("[data-pick-resource]")) pick("Select BC Resource", "Search resource code or name", resources, r => html`<span class="block font-medium">${r.code}</span><span class="block text-sm text-neutral-50">${r.name}</span>`, r => { s.resource = r; s.touched = true; paint(); }, "No resources found");
        if (t.closest("[data-dup]")) { const i = Number(t.closest("[data-dup]").dataset.dup); if (rowError(s.rows[i])) return toast("error", "Invalid bundle PCS", "Correct the PCS in this bundle before duplicating it"); if (s.rows.length >= MAX_ROWS) return toast("error", "Can only add 0 more bundles", "Maximum is 1000 bundles"); s.rows.splice(i + 1, 0, s.rows[i]); paint(); }
        if (t.closest("[data-del]")) { s.rows.splice(Number(t.closest("[data-del]").dataset.del), 1); paint(); }
        if (t.closest("[data-add]")) {
          const remaining = MAX_ROWS - s.rows.length;
          const sh = sheet("ADD NEW BUNDLE ROW", html`<div class="space-y-4"><label class="block">${fieldLabel(`Bundle Quantity (Remaining: ${remaining})`)}<input class="w-full rounded-xl border border-neutral-20 px-4 py-3" inputmode="numeric" value="1" data-qty></label>
            <label class="block">${fieldLabel(`Pcs per Bundle (Max: ${fmt(maxPcs())})`)}<input class="w-full rounded-xl border border-neutral-20 px-4 py-3" inputmode="numeric" value="${maxPcs()}" data-pcs></label><p class="hidden text-sm text-red-500" data-err></p>${button("Add", { attrs: "data-ok" })}</div>`);
          sh.body.querySelector("[data-ok]").onclick = () => {
            const qty = Number(sh.body.querySelector("[data-qty]").value), pcs = Number(sh.body.querySelector("[data-pcs]").value), err = sh.body.querySelector("[data-err]");
            const msg = !Number.isInteger(qty) || qty < 1 || qty > remaining ? `Enter 1 to ${remaining} bundles` : rowError(pcs);
            if (msg) { err.textContent = msg; err.classList.remove("hidden"); return; }
            s.rows.push(...Array(qty).fill(pcs)); s.touched = true; sh.close(); paint();
          };
        }
        if (t.closest("[data-submit] button") && valid()) {
          s.busy = true; paintSubmit();
          const id = await createBatch({ product: s.product, lengthMm: Number(s.length), dueDate: s.dueDate, resource: s.resource, pcs: s.rows }, ctx.user);
          toast("success", "Production plan created successfully"); ctx.leave("/planning"); void id;
        }
      });
      root.addEventListener("input", e => {
        if (e.target.matches("[data-length]")) {
          s.length = e.target.value.trim(); s.touched = true;
          const hint = $("[data-length-hint]"), err = lengthError();
          e.target.classList.toggle("border-red-500", Boolean(err)); e.target.classList.toggle("border-neutral-20", !err);
          if (hint) { hint.textContent = err || `${s.product.minLengthMm} - ${s.product.maxLengthMm} mm, multiples of ${s.product.lengthStepMm}`; hint.className = `mt-1 text-xs ${err ? "text-red-500" : "text-neutral-40"}`; }
          $("[data-item]").innerHTML = readOnly(item(), "Enter valid length to generate item code"); paintSubmit();
        }
        if (e.target.matches("[data-due]")) { s.dueDate = e.target.value; paintSubmit(); }
        if (e.target.matches("[data-row]")) { s.rows[Number(e.target.dataset.row)] = e.target.value === "" ? NaN : Number(e.target.value); paintSubmit(); }
      });
      root.addEventListener("change", e => { if (e.target.matches("[data-row]")) paint(); });
    },
  };
}
