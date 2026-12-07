import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { validate, values } from "../../lib/form.js";
import { auth } from "../../auth.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { getReplacementClaimReasonOptions } from "../orders/replacement-claim-reasons.js";
import { pageRoot } from "../orders/order-ui.js";
import { mountSearchSelect } from "../../components/async-search-select.js";
const blank = () => ({ key: crypto.randomUUID(), OrderItemId: "", claimQty: 1, reasonCode: "", files: [], search: "", options: null });
export default async function CreateReplacement(el, ctx) {
  el = pageRoot(el);
  const project = (await api.projects.listMine(auth.user)).find(p => Number(p.id) === Number(auth.activeProjectId));
  if (project?.bsoStatus !== "IN_PROGRESS") { document.title = "Submit Replacement Claim Unavailable"; el.innerHTML = html`<div class="empty p-10"><h1>Submit Replacement Claim Unavailable</h1><p>This project is completed and can no longer be used to submit a replacement claim.</p><a class="btn" href="#/projects/order-replacement">Back to Order Replacement</a></div>`; return; }
  document.title = "Submit Replacement Claim | JOE Green";
  const prefill = ctx.query.get("order")?.split("__"), prefilled = Boolean(prefill?.[0]);
  let orderId = prefill?.[0] ?? "", items = [], draft = [blank()], type = "", disposed = false, saving = false, itemRequest = 0;
  const itemSelects = new Map();
  el.innerHTML = html`${pageTitle({ title: "Submit Replacement Claim", backUrl: "/projects/order-replacement" })}<form id="replacement-form" class="p-4 lg:px-6 flex flex-col gap-4 min-w-0" novalidate><div class="grid grid-cols-1 lg:grid-cols-2 gap-6"><div class="card"><header><h2 class="flex items-center gap-2">${icon("box")}Choose Order</h2></header><section><div class="field"><label for="replacement-order">Order</label><div id="order-select"></div></div></section></div><div class="card"><header><h2 class="flex items-center gap-2">${icon("box")}Replacement Type</h2></header><section><div class="field"><div id="type-select"></div></div></section></div></div><div class="card min-w-0"><header><h2 class="flex items-center gap-2">${icon("hash")}List Items</h2></header><section class="min-w-0"><div id="replacement-items"></div><button type="button" class="btn mt-5 w-full" id="add-item">+ ADD NEW ITEM</button></section></div><div class="flex justify-end gap-3"><button class="btn" type="button" data-variant="outline" id="cancel-claim">CANCEL</button><button class="btn" type="submit" id="submit-claim">SUBMIT</button></div></form>`;
  const form = el.querySelector("form"), target = form.querySelector("#replacement-items");
  const orderSelect = mountSearchSelect(form.querySelector("#order-select"), {
    id: "replacement-order", name: "OrderId", label: "Order", placeholder: "Search Order ID or PO Number", searchPlaceholder: "Search Order ID or PO Number", required: true, requiredMessage: "Please select order", disabled: prefilled,
    selected: prefilled ? { id: prefill[0], orderCode: prefill[1] ?? prefill[0] } : null,
    getText: row => row.orderCode,
    renderOption: row => html`<span class="flex flex-wrap items-center gap-2"><span>${row.orderCode}</span>${row.customerPoNumber ? html`<span class="badge border-chart-3/30 bg-chart-3/10 text-chart-3" data-variant="outline">${row.customerPoNumber}</span>` : ""}</span>`,
    load: ({ search, pageSize }) => api.orders.dropdown({ search, projectId: auth.activeProjectId, status: "order_confirmed", pageSize }),
    loadingText: "Loading orders...", emptyText: "No orders found", onChange: async row => { orderId = row ? String(row.id) : ""; draft = [blank()]; await loadItems(); },
  });
  const typeOptions = [{ id: "PHYSICAL_REPLACEMENT", label: "Physical Replacement" }, { id: "CREDIT", label: "Credit" }];
  const typeSelect = mountSearchSelect(form.querySelector("#type-select"), { id: "replacement-type", name: "type", label: "Replacement Type", placeholder: "Select Replacement Type", required: true, requiredMessage: "Please select replacement type", debounce: 0, getText: row => row.label, load: ({ search }) => typeOptions.filter(row => row.label.toLowerCase().includes(search.toLowerCase())), onChange: row => { type = row?.id ?? ""; } });
  async function loadItems() {
    const request = ++itemRequest, selectedOrder = orderId;
    try { const result = orderId ? await api.orders.dropdownItems({ orderId, pageSize: 100 }) : []; if (disposed || request !== itemRequest || selectedOrder !== orderId) return; items = result; renderItems(); }
    catch (err) { if (disposed || request !== itemRequest) return; toast("error", "Failed to load order items", err.message); items = []; renderItems(); }
  }
  function saveDraft() {
    for (const d of draft) { const input = target.querySelector(`[data-claim-qty="${d.key}"]`), reason = target.querySelector(`[data-reason="${d.key}"]`); if (input) d.claimQty = input.value === "" ? "" : Number(input.value); if (reason) d.reasonCode = reason.value; }
  }
  function renderItems() {
    itemSelects.forEach(picker => picker.destroy()); itemSelects.clear();
    if (disposed) return;
    target.innerHTML = !orderId ? html`<div class="alert" data-variant="destructive">Please select order to continue.</div>` : !draft.length ? html`<p>No replacement items added yet</p>` : html`${draft.map((d, index) => {
      const selected = items.find(i => i.id === d.OrderItemId);
      return html`<div class="border-b pb-6 mb-6"><div class="flex justify-between gap-3 items-center mb-5"><h3 class="font-semibold">Order Replacement Item #${index + 1}</h3><button class="btn" type="button" data-variant="destructive" data-size="icon-sm" data-remove="${d.key}" aria-label="Remove replacement item">${icon("trash")}</button></div><div class="grid grid-cols-1 lg:grid-cols-2 gap-4"><div class="field"><label for="item-${d.key}">Item</label><div data-item-picker="${d.key}"></div></div><div class="field"><label for="qty-${d.key}">Claim Quantity</label><input id="qty-${d.key}" name="qty-${d.key}" data-claim-qty="${d.key}" type="number" min="1" max="${selected?.quantity ?? 1}" step="1" required data-required="Please enter claim quantity" placeholder="Enter claim quantity" value="${d.claimQty}" ${selected ? "" : "disabled"}></div><div class="field"><label for="reason-${d.key}">Reason</label><select class="select w-full" id="reason-${d.key}" name="reason-${d.key}" data-reason="${d.key}" required data-required="Please select a reason" ${selected ? "" : "disabled"}><option value="">Select Reason</option>${getReplacementClaimReasonOptions(selected?.category).map(r => html`<option value="${r.value}" ${d.reasonCode === r.value ? "selected" : ""}>${r.label}</option>`)}</select></div><div class="field"><label for="ordered-${d.key}">Ordered Quantity</label><input id="ordered-${d.key}" value="${selected?.quantity ?? ""}" disabled></div><div class="field lg:col-span-2"><label for="proof-${d.key}">Upload DO / Photos as Proof</label><input id="proof-${d.key}" type="file" accept="image/png,image/jpeg,application/pdf" multiple data-files="${d.key}" aria-label="Select Files"><p class="text-xs text-muted-foreground">${d.files.map(f => f.name).join(", ") || "Select Files"}</p><p role="alert" data-file-error="${d.key}" hidden></p></div></div></div>`;
    })}`;
    if (!orderId) return;
    draft.forEach((row, index) => {
      const selected = items.find(item => item.id === row.OrderItemId);
      const picker = mountSearchSelect(target.querySelector(`[data-item-picker="${row.key}"]`), {
        id: `item-${row.key}`, name: `item-${row.key}`, label: `Item ${index + 1}`, placeholder: "Select Item", searchPlaceholder: "Search items by name or code", required: true, requiredMessage: "Please select item", selected,
        debounce: 400, resetSearchOnClose: true,
        getText: item => `${item.snapProductName} - ${item.itemCode ?? item.snapProductCode} (${item.category})`,
        renderOption: item => html`<span>${item.snapProductName}<span class="block text-xs text-muted-foreground">${item.itemCode ?? item.snapProductCode} (${item.category})</span></span>`,
        isDisabled: item => draft.some(other => other.key !== row.key && other.OrderItemId === item.id),
        load: ({ search, pageSize }) => api.orders.dropdownItems({ orderId, search, pageSize }),
        loadingText: "Loading items...", emptyText: "No items found",
        onChange: item => { saveDraft(); row.OrderItemId = item?.id ?? ""; row.claimQty = 1; row.reasonCode = ""; row.files = []; renderItems(); },
      });
      itemSelects.set(row.key, picker);
    });
  }
  form.querySelector("#add-item").onclick = () => { if (!orderId) return; saveDraft(); draft.push(blank()); renderItems(); };
  target.addEventListener("click", e => { const b = e.target.closest("[data-remove]"); if (!b) return; saveDraft(); draft = draft.filter(r => r.key !== b.dataset.remove); renderItems(); });
  target.addEventListener("change", e => {
    const t = e.target;
    if (t.dataset.files) {
      const d = draft.find(r => r.key === t.dataset.files), files = [...t.files];
      if (files.length > 5) { toast("error", "File Limit Exceeded", "You can upload a maximum of 5 files."); t.value = ""; return; }
      if (files.some(f => !["image/png", "image/jpeg", "application/pdf"].includes(f.type))) { toast("error", "Unsupported File", "Only PNG, JPEG, and PDF files are allowed."); t.value = ""; return; }
      d.files = files; t.closest(".field").querySelector("p").textContent = files.map(f => f.name).join(", ");
    }
  });
  form.querySelector("#cancel-claim").onclick = () => ctx.navigate("/projects/order-replacement");
  form.onsubmit = async e => {
    e.preventDefault(); if (saving) return; saveDraft();
    for (const d of draft) { const input = target.querySelector(`[data-claim-qty="${d.key}"]`), selected = items.find(i => i.id === d.OrderItemId); if (input) input.setCustomValidity(d.claimQty === "" ? "" : d.claimQty < 1 ? "Claim quantity must be at least 1" : d.claimQty > selected?.quantity ? `Claim quantity cannot exceed ordered quantity (${selected.quantity})` : ""); }
    let valid = validate(form);
    if (!orderId) { valid = false; toast("error", "Please select order to continue."); }
    if (!draft.length) { valid = false; toast("error", "At least one replacement item is required"); }
    for (const d of draft) { const alert = target.querySelector(`[data-file-error="${d.key}"]`); if (alert) { alert.hidden = Boolean(d.files.length); alert.textContent = d.files.length ? "" : "Please DO / Photos as Proof"; } valid &&= Boolean(d.files.length); }
    if (!valid) return;
    const body = { OrderId: Number(orderId), type, items: draft.map((d, i) => ({ OrderItemId: d.OrderItemId, claimQty: Number(d.claimQty), reasonCode: d.reasonCode, displayOrder: i + 1, photoUploadIds: d.files.map((f, index) => `replacement-${d.OrderItemId}-file-${index}`), Photos: d.files.map((f, index) => ({ id: `replacement-${d.OrderItemId}-file-${index}`, originalName: f.name, url: URL.createObjectURL(f) })) })) };
    saving = true; const controls = [...form.querySelectorAll("input,select,button")], disabled = new Map(controls.map(control => [control, control.disabled])), combos = [orderSelect, typeSelect, ...itemSelects.values()], comboDisabled = new Map(combos.map(combo => [combo, combo.disabled])); combos.forEach(combo => combo.setDisabled(true)); controls.forEach(i => i.disabled = true);
    try { await api.replacementClaims.create(body); if (disposed || !el.isConnected) return; toast("success", "Order Replacement Created", "Your order replacement has been created successfully"); ctx.navigate("/projects/order-replacement", { replace: true }); }
    catch (err) { toast("error", "Failed to create order replacement", err.message); }
    finally { saving = false; combos.forEach(combo => combo.setDisabled(comboDisabled.get(combo))); controls.forEach(i => i.disabled = disabled.get(i)); }
  };
  await Promise.all([orderSelect.ready, typeSelect.ready, loadItems()]);
  return () => { disposed = true; orderSelect.destroy(); typeSelect.destroy(); itemSelects.forEach(picker => picker.destroy()); };
}
