import { emit } from "../../../tour/events.js";
import { html, toast } from "../../../lib/dom.js";
import { icon } from "../../../lib/icons.js";
import { focusInvalid, refreshFieldError, validate, values } from "../../../lib/form.js";
import { formatNumber, formatDate } from "../../../lib/format.js";
import { api } from "../../../api.js";
import { orderSteps } from "./order-steps.js";
import { dataTable } from "../../../components/data-table.js";
import { imageZoom, initImageZooms } from "../../../components/image-zoom.js";
import { openModal } from "../../../components/modal.js";
import { labelize } from "../../../components/status-badge.js";
import { roundWeightKg, getPanelLengthError, getPanelLengthRules, getAdjacentPanelLength, generateItemCode, getOrderDeliveryEndDate, getTruckWeightValidation, getEffectiveTruckCount, getOrderReviewProjection, normalizeCreateOrderInformation, resetOrderFulfillmentInformation, getInformationDateErrors, getOrderFormSteps, getOrderPoPreview, firstAvailableCollectionDate } from "../order-logic.js";

const card = (title, body, action = "") => html`<div class="card min-w-0"><header class="flex flex-wrap items-center justify-between gap-3"><h2>${title}</h2>${action}</header><section class="min-w-0">${body}</section></div>`;
const field = (label, name, markup) => html`<div class="field"><label for="${name}">${label}</label>${markup}</div>`;
// ORD-04: a multi-load order gets a callout so the customer is aware how many loads / orders they create.
function loadsNotice(info) {
  const n = info.numberOfTrucks, text = { COMBINE: `The items you enter are shared across all ${n} loads, in one order.`,
    REPEAT: `Every load carries the same items and quantities: ${n} × what you enter, in one order.`,
    SPLIT: `This creates ${n} separate orders, each with the same items and quantities.` }[info.orderCreationMode];
  return html`<div class="alert bg-destructive/10 text-destructive" role="note">${icon("info")}<h2>You are ordering <strong class="text-lg font-bold">${n} loads</strong></h2><section>${text}</section></div>`;
}
function highlightLoadCount(value, multipleLoads = true) {
  return multipleLoads
    ? html`<span class="inline-block rounded bg-destructive/10 px-2 py-0.5 font-bold text-destructive" data-load-highlight>${value}</span>`
    : value;
}
function renderSchedulingNotes(lead, earliest, blackouts, { expanded = true, earliestLabel = "Earliest date by lead time" } = {}) {
  return html`<aside class="mt-4 overflow-hidden rounded-lg border bg-muted/40 text-sm" aria-label="Scheduling information">
    <dl class="flex flex-wrap gap-x-8 gap-y-2 px-4 py-3">
      <div><dt class="text-xs text-muted-foreground">Minimum lead time</dt><dd class="font-semibold">${lead == null ? "—" : `${lead} ${lead === 1 ? "day" : "days"}`}</dd></div>
      <div><dt class="text-xs text-muted-foreground">${earliestLabel}</dt><dd class="font-semibold">${formatDate(earliest)}</dd></div>
    </dl>
    ${blackouts.length ? html`<details class="border-t" ${expanded ? "open" : ""}>
      <summary class="cursor-pointer px-4 py-2.5 font-medium">Unavailable dates <span class="ml-1 text-xs font-normal text-muted-foreground">(${blackouts.length})</span></summary>
      <ul class="max-h-52 divide-y overflow-y-auto px-4">
        ${blackouts.map(blackout => {
          const holiday = blackout.type === "HOLIDAY";
          const start = formatDate(blackout.startDate);
          const range = blackout.endDate === blackout.startDate ? start : `${start} – ${formatDate(blackout.endDate)}`;
          return html`<li class="grid grid-cols-[6.5rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1 py-2.5 sm:grid-cols-[6.5rem_minmax(0,1.2fr)_minmax(0,1fr)]">
            <span class="badge w-fit ${holiday ? "border-chart-5/40 text-chart-5" : "border-chart-3/40 text-chart-3"}" data-variant="outline">${holiday ? "Holiday" : "Operational"}</span>
            <span>${range}</span>
            ${blackout.reason ? html`<span class="col-start-2 text-muted-foreground sm:col-start-3">${blackout.reason}</span>` : ""}
          </li>`;
        })}
      </ul>
    </details>` : ""}
  </aside>`;
}

export async function mountOrderForm(el, opts) {
  const cleanImages = initImageZooms(el);
  const initial = opts.initialValues, edit = Boolean(initial?.information), bcReadOnly = edit && opts.canEditBcRelevantFields !== true, truckReadOnly = edit && opts.canEditTruckFields === false, preserveWeights = bcReadOnly && truckReadOnly;
  let info = { numberOfTrucks: 1, orderCreationMode: "COMBINE", deliveryPeriod: "DAY", customerPO: "", selfCollection: false, TruckId: "", ...(initial?.information ?? {}), ...(opts.informationContext ?? {}) };
  let panels = structuredClone(initial?.product?.items ?? []), accessories = structuredClone(initial?.accessories?.items ?? []), shipping = { ...(opts.shippingDefaults ?? {}), ...(initial?.shippingAddress ?? {}) };
  const savedLengths = new Map();
  panels.forEach(r => { if (!savedLengths.has(r.id)) savedLengths.set(r.id, new Set()); savedLengths.get(r.id).add(r.length); });
  let current = 0, config, configError, trucks = [], catalog = [], disposed = false, modal, timer, submitting = false, acknowledged = false, browse = false, catalogLoading = false, catalogError = "", catalogRequest = 0, renderVersion = 0;
  const searches = { PANEL: "", ACCESSORY: "" };
  const mode = () => opts.selfCollectionMode ?? "NONE";
  // ORD-03: max loads per order comes from the project; 20 is today's fixed limit when a project has no cap.
  const maxLoads = () => opts.maxLoads ?? 20;
  // ORD-07: panels collect from the Delivery lead time + blackouts; accessories from today, no blackout.
  const accessoryOnly = () => info.selfCollection && mode() === "ACCESSORY_ONLY";
  const accessoryDate = () => info.selfCollection && mode() === "BOTH";
  const useCollectionDates = () => !edit && info.selfCollection;
  const collectionField = category => category === "ACCESSORY" && accessoryDate() ? "accessoryCollectionDate" : "deliveryStartDate";
  function canSelectCategory(category) {
    if (!useCollectionDates()) return true;
    if (!config) return false;
    const errors = getInformationDateErrors(info, config, {
      mode: mode(), requirePanel: category === "PANEL", requireAccessory: category === "ACCESSORY",
    });
    return collectionField(category) === "accessoryCollectionDate" ? !errors.accessory : !errors.start && !errors.end;
  }
  const stepList = () => getOrderFormSteps(info.selfCollection, mode());
  const group = rows => ({ items: rows, totalWeight: roundWeightKg(rows.reduce((sum, r) => sum + Number(r.totalWeight ?? 0), 0)) });
  const totalRows = () => panels.length + accessories.length;
  const totalWeight = () => roundWeightKg(group(panels).totalWeight + group(accessories).totalWeight);
  const bounds = (total = totalWeight(), aggregate = false) => getTruckWeightValidation({ maxLoadTon: info.truckMaxLoadTon, belowToleranceTon: info.truckBelowToleranceTon, aboveToleranceTon: info.truckAboveToleranceTon, truckCount: aggregate ? info.numberOfTrucks : getEffectiveTruckCount(info.numberOfTrucks, info.orderCreationMode, edit), totalWeightKg: total });
  const weight = row => preserveWeights ? row.totalWeight : roundWeightKg((row.category === "PANEL" ? Number(row.dryWeightPerM2) * Number(row.widthMm) / 1000 * Number(row.length || 0) / 1000 : Number(row.unitWeightKg)) * row.quantity);
  function updateWeights() { panels.forEach(r => { r.totalWeight = weight(r); r.code = !getPanelLengthError(r.length, r, savedLengths.get(r.id)) ? generateItemCode(r.itemCodeRef ?? r.code, r.length) : r.itemCodeRef ?? r.code; }); accessories.forEach(r => r.totalWeight = weight(r)); acknowledged = false; }
  if (!preserveWeights) updateWeights();
  const buttons = (next = "NEXT") => html`<div class="flex justify-end gap-3 mt-6">${current ? html`<button class="btn" data-variant="outline" type="button" data-back>BACK</button>` : ""}<button class="btn" data-tour="order-information-next" type="submit" ${submitting || current === 0 && (opts.informationNextDisabled || opts.fulfillmentReadOnly || !config) ? "disabled" : ""}>${submitting ? "Saving..." : next}</button></div>`;
  const loadHint = () => { const b = bounds(); return !info.selfCollection ? html`<div class="text-right text-sm"><p>Allowed range: ${formatNumber(b.lowerBoundKg)} KG - ${formatNumber(b.upperBoundKg)} KG</p><p class="${b.isOverUpperBound ? "text-destructive" : b.isUnderLowerBound && b.totalWeightKg > 0 ? "text-chart-3" : "text-muted-foreground"}">Current load: ${formatNumber(b.totalWeightKg)} KG ${b.isOverUpperBound ? `(over by ${formatNumber(b.overUpperBoundKg)} KG)` : b.isUnderLowerBound && b.totalWeightKg > 0 ? `(under lower bound by ${formatNumber(b.missingToLowerBoundKg)} KG)` : `(${formatNumber(b.remainingToUpperBoundKg)} KG remaining)`}</p></div>` : ""; };
  async function loadConfig() { configError = null; try { const result = await api.orders.config(); if (!result.earliestDeliveryDate || !result.earliestCollectionDate || !Array.isArray(result.BlackoutDates)) throw new Error("Delivery configuration is unavailable. Please retry."); config = result; } catch (err) { config = null; configError = err; toast("error", "Delivery configuration is unavailable", err.message); } }
  el.innerHTML = html`<div class="p-6 animate-pulse">Loading order form...</div>`;
  try { const [, res] = await Promise.all([loadConfig(), api.trucks.list({ status: "ACTIVE", pageSize: 100 })]); trucks = res.data; }
  catch (err) { toast("error", "Unable to load trucks", err.message); }

  function saveInformation() {
    const form = el.querySelector("form"), v = form ? values(form) : {};
    const selected = form?.querySelector('[name="TruckId"]:checked'), truck = trucks.find(r => r.id === selected?.value);
    const count = truckReadOnly ? info.numberOfTrucks : Number(v.numberOfTrucks ?? info.numberOfTrucks);
    info = { ...info, ...(truck ? { TruckId: truck.id, truckSize: truck.size, truckMaxLoadTon: truck.maxLoadTon, truckBelowToleranceTon: truck.belowToleranceTon, truckAboveToleranceTon: truck.aboveToleranceTon } : {}), numberOfTrucks: count,
      deliveryPeriod: v.deliveryPeriod ?? info.deliveryPeriod, deliveryStartDate: v.deliveryStartDate ?? info.deliveryStartDate, deliveryEndDate: v.deliveryEndDate ?? info.deliveryEndDate, accessoryCollectionDate: v.accessoryCollectionDate ?? info.accessoryCollectionDate,
      customerPO: v.customerPO ?? info.customerPO, isLorryCrane: form?.elements.isLorryCrane?.checked ?? info.isLorryCrane, orderCreationMode: count < 2 ? "COMBINE" : v.orderCreationMode ?? info.orderCreationMode };
    if (!edit) info = normalizeCreateOrderInformation(info);
  }
  function renderSelfCollection() {
    return card(html`<span class="inline-flex items-center gap-4"><span class="font-bold">Self Collection</span><input type="checkbox" role="switch" data-tour="order-self-collection" name="selfCollection" aria-label="Self Collection" ${info.selfCollection ? "checked" : ""} ${bcReadOnly || opts.fulfillmentReadOnly ? "disabled" : ""}></span>`, html`<p class="text-muted-foreground">${mode() === "NONE" ? "Self collection is currently unavailable for the active project." : html`Pick up your order yourself. This project supports self collection for <strong>${mode() === "ACCESSORY_ONLY" ? "accessories only" : mode() === "PANEL_ONLY" ? "panels only" : "panels and accessories"}</strong>.`}</p>`);
  }
  function renderCustomerPo() {
    const legacy = edit && !initial?.customerPoSuffix;
    return card("Customer PO Number", legacy ? field("Customer PO Number", "legacy-po", html`<input id="legacy-po" value="${initial?.customerPoNumber ?? info.customerPO ?? ""}" readonly placeholder="-">`) : html`<div class="field">${edit ? html`<label for="customerPO">PO Base</label>` : ""}<div class="flex items-stretch"><input class="min-w-0 flex-1" id="customerPO" data-tour="order-customer-po" name="customerPO" aria-label="${edit ? "PO Base" : "Customer PO Number"}" maxlength="25" placeholder="COMPANY-PROJECT-XXX" value="${info.customerPO ?? ""}" ${bcReadOnly ? "readonly" : ""} ${!edit ? html`required data-required="Customer PO Number is required"` : ""}>${edit && initial?.customerPoSuffix ? html`<span class="flex items-center rounded-r-lg border border-l-0 bg-muted px-3">-${initial.customerPoSuffix}</span>` : ""}</div><p class="text-xs text-muted-foreground">${edit ? "Enter your purchase order reference number" : "Required - Enter your purchase order reference number"}</p>${edit && initial?.customerPoSuffix ? html`<p class="mt-4 break-all text-sm text-muted-foreground" aria-live="polite" data-po-preview>Final PO: <strong>${getOrderPoPreview(info.customerPO, initial.customerPoSuffix, initial.customerPoNumber) ?? "-"}</strong></p>` : ""}</div>`);
  }
  function renderCollectionPeriods() {
    const onlyAccessories = accessoryOnly();
    const splitDates = accessoryDate();
    const earliest = firstAvailableCollectionDate(config, onlyAccessories);
    const periodTitle = onlyAccessories ? "Collection Period for Accessories" : "Collection Period for Panel";
    const itemType = onlyAccessories ? "accessories" : "panels";
    const period = card(periodTitle, html`
      <p class="mb-3 text-sm text-muted-foreground">Enter a start and end date to select ${itemType}.${splitDates ? " Leave both blank for an accessories-only order." : ""}</p>
      <div class="grid gap-3 sm:grid-cols-2">
        ${field("Start Date", "deliveryStartDate", html`<input id="deliveryStartDate" name="deliveryStartDate" data-tour="order-collection-start" type="date" value="${info.deliveryStartDate ?? ""}" min="${earliest ?? ""}">`)}
        ${field("End Date", "deliveryEndDate", html`<input id="deliveryEndDate" name="deliveryEndDate" data-tour="order-collection-end" type="date" value="${info.deliveryEndDate ?? ""}" min="${info.deliveryStartDate || earliest || ""}">`)}
      </div>
      ${renderSchedulingNotes(onlyAccessories ? 0 : config?.deliveryLeadTimeDays, earliest, onlyAccessories ? [] : config?.BlackoutDates ?? [], { expanded: false, earliestLabel: "Earliest collection date" })}`);
    return html`<div class="grid items-start gap-4 ${splitDates ? "lg:grid-cols-2" : ""}">
      ${period}
      ${splitDates ? card("Collection Period for Accessories", html`
        <p class="mb-3 text-sm text-muted-foreground">Enter a collection date to select accessories. Leave it blank for a panels-only order.</p>
        ${field("Accessory Collection Date", "accessoryCollectionDate", html`<input id="accessoryCollectionDate" name="accessoryCollectionDate" data-tour="order-accessory-date" type="date" value="${info.accessoryCollectionDate ?? ""}" min="${config?.currentDateBusiness ?? ""}">`)}
        <p class="mt-2 text-sm text-muted-foreground">Accessories can be collected from today.</p>`) : ""}
    </div>
    <p class="text-sm text-destructive" role="alert" data-collection-required hidden>Enter a collection period for panels or accessories before continuing.</p>`;
  }
  function renderInformation() {
    const earliest = info.selfCollection ? firstAvailableCollectionDate(config, accessoryOnly()) : config?.earliestDeliveryDate;
    const lead = accessoryOnly() ? 0 : config?.deliveryLeadTimeDays;
    const end = !edit && !info.selfCollection ? getOrderDeliveryEndDate(info.deliveryStartDate, info.deliveryPeriod) : info.deliveryEndDate;
    const scheduling = useCollectionDates() ? renderCollectionPeriods() : card(edit && !info.selfCollection ? "Choose Delivery Period" : info.selfCollection ? (accessoryOnly() ? "Collection Period for Accessories" : "Collection Period for Panel") : "Delivery Details", html`<div class="grid grid-cols-1 sm:grid-cols-2 gap-5">${!info.selfCollection ? field(edit ? "Number of Trucks" : "Number of Loads", "numberOfTrucks", html`<input data-tour="order-load-count" id="numberOfTrucks" name="numberOfTrucks" type="number" min="1" max="${maxLoads()}" step="1" value="${info.numberOfTrucks}" required data-required="${edit ? "Please enter number of trucks" : "Please enter number of loads"}" data-invalid="Maximum ${maxLoads()} loads for this project. Enter 1 to ${maxLoads()}." ${truckReadOnly ? "disabled" : ""}><p class="text-xs text-muted-foreground">${edit ? "Enter the number of trucks needed." : `Enter the total number of loads for the selected period (project maximum ${maxLoads()}).`}</p>`) : ""}${!edit && !info.selfCollection ? field("Delivery Period", "deliveryPeriod", html`<fieldset id="deliveryPeriod" class="flex flex-wrap gap-4">${["DAY", "WEEK", "MONTH"].map(p => html`<label class="flex items-center gap-2"><input type="radio" name="deliveryPeriod" data-tour="order-period-${p}" value="${p}" ${info.deliveryPeriod === p ? "checked" : ""}>${labelize(p)}</label>`)}</fieldset>`) : ""}${field(!edit && !info.selfCollection && info.deliveryPeriod === "DAY" ? "Delivery Date" : "Start Date", "deliveryStartDate", html`<input id="deliveryStartDate" name="deliveryStartDate" data-tour="${info.selfCollection ? "order-collection-start" : "order-delivery-date"}" type="date" value="${info.deliveryStartDate ?? ""}" min="${edit && initial?.information?.deliveryStartDate < earliest ? initial.information.deliveryStartDate : earliest ?? ""}" required data-required="${!edit && !info.selfCollection ? "Please select a valid delivery date." : "Please enter delivery start date"}">`)}${edit || info.selfCollection || info.deliveryPeriod !== "DAY" ? field(!edit && !info.selfCollection ? "End Date (Read-only)" : "End Date", "deliveryEndDate", html`<input id="deliveryEndDate" name="deliveryEndDate" data-tour="order-collection-end" type="date" value="${end ?? ""}" min="${info.deliveryStartDate || earliest || ""}" ${!edit && !info.selfCollection ? "disabled" : html`required data-required="Please enter delivery end date"`}>`) : ""}${accessoryDate() ? field("Accessory Collection Date", "accessoryCollectionDate", html`<input id="accessoryCollectionDate" name="accessoryCollectionDate" data-tour="order-accessory-date" type="date" value="${info.accessoryCollectionDate ?? config?.currentDateBusiness ?? ""}" min="${config?.currentDateBusiness ?? ""}" required data-required="Please select accessory collection date"><p class="text-xs text-muted-foreground">Accessories can be collected from today.</p>`) : ""}</div>${renderSchedulingNotes(lead, earliest, accessoryOnly() ? [] : config?.BlackoutDates ?? [])}`);
    return html`<form novalidate class="flex flex-col gap-6">${opts.informationBefore ?? ""}${mode() !== "NONE" || info.selfCollection ? renderSelfCollection() : ""}${!info.selfCollection ? card(truckReadOnly ? "Truck Capacity" : "Choose Truck Capacity", truckReadOnly ? html`<p>${labelize(info.truckSize)} (${info.truckMaxLoadTon} tons)</p>` : html`<div class="field"><label class="sr-only">Truck capacity</label><div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">${trucks.map((r, i) => html`<label class="flex cursor-pointer items-center gap-3 rounded-lg border bg-background p-3 transition-colors hover:border-primary/50 has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"><input type="radio" name="TruckId" data-tour="order-truck-${r.id}" value="${r.id}" ${info.TruckId === r.id ? "checked" : ""} ${i === 0 ? html`required data-required="Please select truck capacity"` : ""}><img class="h-10 w-14 shrink-0 object-contain" src="${r.ImageUpload?.url ?? "assets/truck.png"}" alt=""><span class="min-w-0"><span class="block font-semibold">${labelize(r.size)}</span><span class="block text-xs text-muted-foreground tabular-nums">${r.maxLoadTon} tons max load</span></span></label>`)}</div></div><label class="flex gap-2 items-center mt-3"><input type="checkbox" name="isLorryCrane" ${info.isLorryCrane ? "checked" : ""}>Lorry Crane (Optional. Additional charge applies)</label>${info.isLorryCrane ? html`<p class="text-muted-foreground mt-2">Transfer via Lorry/Lorry Crane requires further delivery coordination schedule by Local Transporter to site.</p>` : ""}`) : ""}${configError ? html`<div class="alert" data-variant="destructive"><h3>Delivery configuration is unavailable</h3><button type="button" class="btn" data-config-retry>Retry</button></div>` : ""}${scheduling}${!edit && !info.selfCollection && info.numberOfTrucks >= 2 ? card("Order Type", html`<div class="grid grid-cols-1 lg:grid-cols-3 gap-4">${[["COMBINE", "Individual loads", `Enter the total items for all ${info.numberOfTrucks} loads. Creates one order.`], ["REPEAT", "Duplicate loads", "Enter items and quantities for one load. The same items and quantities are used for every load in one order."], ["SPLIT", "Bulk Order", `Enter items and quantities for one load. Creates ${info.numberOfTrucks} orders with the same items and quantities, one per load.`]].map(([v, title, text]) => html`<label class="rounded-lg border p-4 has-[:checked]:border-primary has-[:checked]:bg-primary/5"><input type="radio" name="orderCreationMode" data-tour="order-mode-${v}" value="${v}" ${info.orderCreationMode === v ? "checked" : ""}><strong class="ml-2">${title}</strong><p class="text-sm text-muted-foreground mt-2">${text}</p><div class="mt-3">${highlightLoadCount(v === "SPLIT" ? `${info.numberOfTrucks} orders · 1 load each` : `1 order · ${info.numberOfTrucks} loads`)}</div></label>`)}</div><div class="mt-4">${loadsNotice(info)}</div>`) : ""}${renderCustomerPo()}${buttons()}</form>`;
  }
  async function loadCatalog(category, search = "") {
    const request = ++catalogRequest, version = renderVersion;
    catalogLoading = true; catalogError = ""; renderCatalog(category);
    try {
      const res = await api.orders.availableProducts({ category, search, projectId: opts.availableProductsProjectId, pageSize: 100, fulfillmentMethod: info.selfCollection ? "SELF_COLLECTION" : undefined });
      if (disposed || request !== catalogRequest || version !== renderVersion) return;
      catalog = res.data;
    } catch (err) {
      if (disposed || request !== catalogRequest || version !== renderVersion) return;
      catalogError = err.message; toast("error", "Failed", err.message);
    } finally {
      if (request === catalogRequest) catalogLoading = false;
      if (!disposed && request === catalogRequest && version === renderVersion) renderCatalog(category);
    }
  }
  function renderCatalog(category) {
    const target = el.querySelector("#catalog"); if (!target) return;
    const panel = category === "PANEL";
    if (browse && catalogLoading) { target.innerHTML = html`<div class="skeleton h-24 w-full" aria-busy="true"></div>`; return; }
    if (browse && catalogError) {
      target.innerHTML = html`<div class="alert" data-variant="destructive"><p>${catalogError}</p><button class="btn" type="button" data-catalog-retry>Retry</button></div>`;
      target.querySelector("[data-catalog-retry]").onclick = () => loadCatalog(category, searches[category]); return;
    }
    target.innerHTML = browse ? dataTable({ rows: catalog, columns: [
      { title: panel ? "ADD" : "SELECT", render: r => panel ? html`<button class="btn" type="button" data-variant="outline" data-size="icon-sm" data-add="${r.id}" data-tour="order-add-panel-${r.id}" title="${totalRows() >= 50 ? "Maximum 50 panel and accessory rows combined" : "Add Item"}" ${totalRows() >= 50 ? "disabled" : ""}>${icon("plus")}</button>` : html`<input type="checkbox" aria-label="Select ${r.name}" data-accessory="${r.id}" data-tour="order-accessory-${r.id}" ${accessories.some(a => a.id === r.id) ? "checked" : ""} ${totalRows() >= 50 && !accessories.some(a => a.id === r.id) ? "disabled" : ""}>` },
      { title: "ITEM NAME", render: r => html`<div class="flex gap-3 items-center">${imageZoom({ src: r.ImageUpload?.url, alt: r.name })}<div>${r.name}<p class="text-primary">${r.code}</p></div></div>` }, { title: "DESCRIPTION", render: r => r.displaySpecification }, { title: panel ? "DRY WEIGHT/M²" : "WEIGHT (KG)", render: r => `${formatNumber(panel ? r.dryWeightPerM2 : r.unitWeightKg)}${panel ? " KG/M²" : ""}` },
    ] }) : html`<p class="py-5 text-muted-foreground">Click the search field above to browse and add ${panel ? "panels" : "accessories"}</p>`;
  }
  function renderSelection(category) {
    const panel = category === "PANEL", rows = panel ? panels : accessories;
    const title = panel ? "Select Panel Type" : "Select Accessories";
    if (!canSelectCategory(category)) return html`<form novalidate class="flex flex-col gap-4">
      ${card(title, html`<p class="text-sm text-muted-foreground">Enter ${collectionField(category) === "accessoryCollectionDate" ? "a collection date" : "a collection start and end date"} in Information before selecting ${panel ? "panels" : "accessories"}.</p>
        <button type="button" class="btn mt-3" data-variant="outline" data-set-collection data-tour="order-set-collection-dates">Set collection dates</button>`)}
      ${buttons()}
    </form>`;
    return html`<form novalidate class="flex flex-col gap-6">${!preserveWeights ? card(title, html`<div class="flex gap-2"><input class="input min-w-0 flex-1" id="catalog-search" data-tour="order-catalog-search" type="search" value="${searches[category]}" placeholder="${panel ? "Search panel by name or code..." : "Search accessory by name or code..."}"><button class="btn" data-variant="outline" type="button" data-close-catalog aria-label="Close selection">×</button></div><div id="catalog" class="mt-4 max-h-64 overflow-auto min-w-0"></div>`) : ""}${card("Input Order", html`${!edit && !info.selfCollection && info.orderCreationMode === "REPEAT" ? html`<p class="mb-3 text-muted-foreground">Quantities are per load. The same items will be repeated across ${info.numberOfTrucks} loads.</p>` : ""}<div id="chosen">${chosenTable(category, rows)}</div><div class="flex flex-col sm:flex-row justify-between gap-3 mt-4"><strong id="group-total">Total ${panel ? "Panel" : "Accessories"} Weight: ${formatNumber(group(rows).totalWeight)} KG</strong><div id="load-hint">${loadHint()}</div></div>`)}${buttons()}</form>`;
  }
  function chosenTable(category, rows) {
    const panel = category === "PANEL";
    return dataTable({ rows: rows.map((r, i) => ({ ...r, n: i + 1 })), empty: panel ? "Select Panel Type First" : "Select Accessories First", columns: [
      { title: "#", render: r => r.n }, { title: "ITEM NAME", render: r => html`${r.name}<p class="text-primary" data-code="${r.key}">${r.code}</p>` }, { title: "DESCRIPTION", render: r => r.displaySpecification },
      ...(panel ? [{ title: "LENGTH (MM)", render: r => html`<div class="field min-w-48"><label class="sr-only" for="length-${r.key}">Panel length in millimeters</label><div class="flex items-center gap-1"><button class="btn" type="button" data-variant="outline" data-step-length="-1" data-key="${r.key}" ${bcReadOnly ? "disabled" : ""}>−</button><input class="input w-24" id="length-${r.key}" inputmode="numeric" type="number" name="length-${r.key}" data-length="${r.key}" data-tour="order-panel-length${r.n === 1 ? "" : `-${r.n}`}" value="${r.length ?? ""}" placeholder="Enter length" ${bcReadOnly ? "disabled" : ""}><button class="btn" type="button" data-variant="outline" data-step-length="1" data-key="${r.key}" ${bcReadOnly ? "disabled" : ""}>+</button></div><p class="text-xs text-muted-foreground">${getPanelLengthRules(r) ? `${r.minLengthMm}-${r.maxLengthMm} mm; step ${r.lengthStepMm} mm` : "Length configuration unavailable"}</p></div>` }] : []),
      { title: "QUANTITY", render: r => html`<div class="field min-w-40"><label class="sr-only" for="quantity-${r.key}">Quantity</label><div class="flex items-center gap-1"><button class="btn" type="button" data-variant="outline" data-step-qty="-1" data-key="${r.key}" ${bcReadOnly || r.quantity <= 1 ? "disabled" : ""}>−</button><input class="input w-20" id="quantity-${r.key}" type="number" min="1" step="1" required data-required="Please enter quantity" data-qty="${r.key}" data-tour="order-panel-quantity${r.n === 1 ? "" : `-${r.n}`}" value="${r.quantity}" ${bcReadOnly ? "disabled" : ""}><button class="btn" type="button" data-variant="outline" data-step-qty="1" data-key="${r.key}" ${bcReadOnly ? "disabled" : ""}>+</button></div></div>` },
      { title: "WEIGHT (KG)", render: r => html`<strong data-weight="${r.key}">${formatNumber(r.totalWeight)}</strong>` }, { title: "ACTIONS", render: r => !bcReadOnly ? html`<button class="btn" data-variant="destructive" data-size="icon-sm" type="button" data-remove="${r.key}" aria-label="Remove item">${icon("trash")}</button>` : "" },
    ] });
  }
  function renderReview() {
    const projection = getOrderReviewProjection(info, group(panels), group(accessories), edit);
    const loads = info.numberOfTrucks, multipleLoads = !info.selfCollection && loads >= 2;
    const repeat = !edit && !info.selfCollection && info.orderCreationMode === "REPEAT";
    const split = !edit && !info.selfCollection && info.orderCreationMode === "SPLIT";
    const ordersToCreate = split ? `${loads} separate orders, 1 load each` : repeat ? `1 order, ${loads} loads with identical items` : `1 order, ${loads} ${loads === 1 ? "load" : "loads"}`;
    const perLoadWeight = repeat || split ? totalWeight() : projection.totalWeight / loads;
    const b = bounds(projection.totalWeight, !split), perLoad = bounds();
    const under = !info.selfCollection && !truckReadOnly && projection.totalWeight > 0 && (b.isUnderLowerBound || repeat && perLoad.isUnderLowerBound);
    const over = !info.selfCollection && (b.isOverUpperBound || repeat && perLoad.isOverUpperBound);
    const invalidCount = totalRows() < 1 || totalRows() > 50;
    const canEditReviewQty = !edit && !bcReadOnly;
    const canEditReviewLoads = !edit && !info.selfCollection && !truckReadOnly;
    const reviewTable = (title, data, panel) => data.items.length ? html`
      <section class="min-w-0 mt-6"><h3 class="mb-3 text-lg font-semibold">${title}</h3>
        ${dataTable({ rows: data.items.map((r, i) => ({ ...r, n: i + 1 })), columns: [
          { title: "#", render: r => r.n },
          { title: "ITEM NAME", render: r => html`<div class="flex gap-3 items-center">${imageZoom({ src: r.ImageUpload?.url, alt: r.name })}<div>${r.name}<p class="text-primary">${r.code}</p></div></div>` },
          { title: "DESCRIPTION", render: r => r.displaySpecification },
          ...(panel ? [{ title: "LENGTH (mm)", className: "text-right", render: r => formatNumber(r.length) }] : []),
          { title: "QUANTITY", className: "text-right", render: r => {
            const baseQty = (panel ? panels : accessories).find(item => item.key === r.key)?.quantity ?? r.quantity;
            if (!canEditReviewQty) return html`${formatNumber(r.quantity)}${repeat ? html`<p class="text-xs text-muted-foreground">${info.numberOfTrucks} loads x ${baseQty} ${r.unitOfMeasure || "pcs"}</p>` : ""}`;
            return html`<div class="flex flex-col items-end gap-1"><div class="flex items-center justify-end gap-1"><button class="btn h-8 px-2" type="button" data-variant="outline" data-review-step-qty="-1" data-key="${r.key}" ${baseQty <= 1 ? "disabled" : ""} aria-label="Decrease quantity for ${r.name}">−</button><input class="input h-8 w-20 text-right tabular-nums" type="number" min="1" step="1" required data-review-qty="${r.key}" aria-label="${repeat ? `Quantity per load for ${r.name}` : `Quantity for ${r.name}`}" value="${baseQty}"><button class="btn h-8 px-2" type="button" data-variant="outline" data-review-step-qty="1" data-key="${r.key}" aria-label="Increase quantity for ${r.name}">+</button></div>${repeat ? html`<p class="text-xs text-muted-foreground">${info.numberOfTrucks} loads x ${baseQty} ${r.unitOfMeasure || "pcs"} = ${formatNumber(r.quantity)}</p>` : ""}</div>`;
          } },
          ...(panel ? [{ title: "DRY WEIGHT (KG/M²)", className: "text-right", render: r => r.dryWeightPerM2 == null ? "Unavailable" : formatNumber(r.dryWeightPerM2) }] : []),
          { title: "WEIGHT (KG)", className: "text-right font-semibold", render: r => html`${formatNumber(r.totalWeight)}${repeat ? html`<p class="text-xs font-normal text-muted-foreground">${info.numberOfTrucks} loads x ${formatNumber((panel ? panels : accessories).find(item => item.key === r.key)?.totalWeight)} KG per load</p>` : ""}` },
        ] })}
        <p class="mt-4 text-right font-semibold">Total ${panel ? "Panels" : "Accessories"} Weight: ${formatNumber(data.totalWeight)} KG</p>
        ${repeat ? html`<p class="text-right text-xs text-muted-foreground">${info.numberOfTrucks} loads x ${formatNumber(group(panel ? panels : accessories).totalWeight)} KG per load</p>` : ""}
      </section>` : "";
    const loadsValue = canEditReviewLoads
      ? html`<div class="mt-1 flex items-center gap-1"><button class="btn h-8 px-2" type="button" data-variant="outline" data-review-step-loads="-1" ${info.numberOfTrucks <= 1 ? "disabled" : ""} aria-label="Decrease number of loads">−</button><input class="input h-8 w-20 text-center tabular-nums" type="number" min="1" max="${maxLoads()}" step="1" required data-review-loads aria-label="Number of loads" value="${info.numberOfTrucks}"><button class="btn h-8 px-2" type="button" data-variant="outline" data-review-step-loads="1" ${info.numberOfTrucks >= maxLoads() ? "disabled" : ""} aria-label="Increase number of loads">+</button></div>`
      : highlightLoadCount(loads, multipleLoads);
    const details = [
      ...(!info.selfCollection ? [
        ["SELECTED TRUCK", `${labelize(info.truckSize)} (${info.truckMaxLoadTon} tons)`],
        [split ? "ALLOWED WEIGHT RANGE PER ORDER" : "ALLOWED WEIGHT RANGE", html`${formatNumber(b.lowerBoundTon)} - ${formatNumber(b.upperBoundTon)} tons${repeat ? html`<p class="mt-1 text-sm text-muted-foreground">${info.numberOfTrucks} loads x ${formatNumber(perLoad.lowerBoundTon)} - ${formatNumber(perLoad.upperBoundTon)} tons per load</p>` : ""}`],
      ] : []),
      ...(!accessoryDate() || panels.length ? [[info.selfCollection ? (accessoryOnly() ? "ACCESSORY COLLECTION PERIOD" : "PANEL COLLECTION PERIOD") : "DELIVERY DATE PERIOD", !edit && !info.selfCollection && info.deliveryPeriod === "DAY" ? formatDate(info.deliveryStartDate) : `${formatDate(info.deliveryStartDate)} - ${formatDate(info.deliveryEndDate)}`]] : []),
      ...(accessoryDate() && accessories.length ? [["ACCESSORY COLLECTION DATE", formatDate(info.accessoryCollectionDate)]] : []),
      ...(!info.selfCollection ? [[edit ? "Number of Trucks" : "NUMBER OF LOADS", loadsValue]] : []),
      ...(!info.selfCollection && !edit ? [
        ["PERIOD", labelize(info.deliveryPeriod ?? "DAY")],
        ...(info.numberOfTrucks >= 2 ? [["ORDER TYPE", { COMBINE: "Individual loads", REPEAT: "Duplicate loads", SPLIT: "Bulk Order" }[info.orderCreationMode]]] : []),
        ["ORDERS TO CREATE", highlightLoadCount(ordersToCreate, multipleLoads)],
      ] : []),
      [edit ? "Customer PO Number" : "CUSTOMER PO BASE", edit ? getOrderPoPreview(info.customerPO, initial?.customerPoSuffix, initial?.customerPoNumber) ?? "-" : info.customerPO?.trim() || "-"],
    ];
    return html`<form novalidate class="flex flex-col gap-4">
      ${!info.selfCollection ? card("Shipping Address", html`<dl class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">${[["COMPANY", "shippingCompany"], ["PROJECT", "shippingProjectName"], ["CONTACT", "shippingName"], ["FULL ADDRESS", "shippingAddress"], ["OTHER DETAILS", "shippingOtherDetails"], ["POSTAL CODE", "postalCode"]].map(([label, key]) => html`<div class="min-w-0"><dt class="text-xs text-muted-foreground">${label}</dt><dd class="break-words">${shipping[key] || "-"}</dd></div>`)}</dl>`, html`<button class="btn" data-variant="outline" type="button" data-address data-tour="order-edit-shipping">${icon("pencil")}Edit Address</button>`) : ""}
      ${card("Delivery Detail", html`<dl class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">${details.map(([label, value]) => html`<div class="min-w-0 break-words"><dt class="text-xs text-muted-foreground">${label}</dt><dd class="font-semibold">${value}</dd></div>`)}</dl>
        ${!info.selfCollection && info.isLorryCrane ? html`<div class="alert mt-4"><strong>Lorry Crane</strong><p>Transfer via lorry/lorry crane may be required for restricted access sites.</p></div>` : ""}
        ${reviewTable("Panel List", projection.product, true)}${reviewTable("Accessories List", projection.accessories, false)}`)}
      ${!edit && !info.selfCollection && info.numberOfTrucks >= 2 ? loadsNotice(info) : ""}
      ${invalidCount ? html`<div class="alert" data-variant="destructive">An order must contain between 1 and 50 panel and accessory rows combined.</div>` : ""}
      ${card(split ? "Weight Per Order" : "Total Weight", html`
        <p class="text-3xl font-bold ${over ? "text-destructive" : "text-primary"}">${formatNumber(projection.totalWeight)} KG</p>
        ${multipleLoads ? html`<p class="mt-1">${highlightLoadCount(repeat || split ? `${loads} loads × ${formatNumber(perLoadWeight)} KG per load` : `${loads} loads · ${formatNumber(perLoadWeight)} KG average per load`)}</p>` : ""}
        ${!info.selfCollection ? html`<p class="mt-3">${split ? "Nominal capacity per order" : "Total nominal truck capacity"}: ${formatNumber(b.maxLoadKg)} KG</p>
          <p class="${over ? "text-destructive" : under ? "text-chart-3" : "text-muted-foreground"}">${over ? `Over by ${formatNumber(b.overUpperBoundKg)} KG` : under ? `Under lower bound by ${formatNumber(b.missingToLowerBoundKg)} KG` : `${formatNumber(b.remainingToUpperBoundKg)} KG remaining to upper bound (${formatNumber(b.upperBoundKg ? projection.totalWeight / b.upperBoundKg * 100 : 0)}% used)`}</p>
          <p>Allowed ${split ? "weight per order" : "total weight"} (including tolerance): ${formatNumber(b.lowerBoundKg)} - ${formatNumber(b.upperBoundKg)} KG</p>
          <p>Tolerance per truck: -${info.truckBelowToleranceTon} ton / +${info.truckAboveToleranceTon} ton</p>
          ${under ? html`<div class="alert mt-4"><strong>Additional charges may apply.</strong><p>Total weight is below the lower bound of <strong>${formatNumber(b.lowerBoundKg)} KG</strong>.</p><p>Your current load is below the recommended range for the selected trucks.${repeat ? ` Each load is below ${formatNumber(perLoad.lowerBoundKg)} KG.` : ""}</p><label class="flex items-start gap-2 mt-3"><input type="checkbox" id="ack-underload" data-tour="order-underload" ${acknowledged ? "checked" : ""}>I acknowledge that my current load is below the recommended range and additional charges may apply.</label></div>` : ""}
          ${over ? html`<p class="text-destructive mt-3">${repeat ? "A load or the order total exceeds the upper bound. Reduce items per load or select a larger truck." : split ? "Each order exceeds the one-truck upper bound. Reduce items, select a larger truck, or combine into one order." : "Order exceeds the truck upper bound. Reduce items, increase the number of trucks, or select a larger truck."}</p>` : ""}` : ""}`)}
      <div class="flex justify-end gap-3"><button class="btn" data-variant="outline" type="button" data-back>BACK</button><button class="btn" type="submit" id="make-order" data-tour="order-place" ${submitting || over || under && !acknowledged || invalidCount ? "disabled" : ""} title="${under && !acknowledged ? "Tick the acknowledgement checkbox before placing the order" : ""}">${submitting ? "Saving..." : edit ? "UPDATE ORDER" : "MAKE ORDER"}</button></div>
    </form>`;
  }
  function render() {
    if (disposed) return;
    ++renderVersion;
    const list = stepList(); current = Math.min(current, list.length - 1); const key = list[current].key;
    opts.onStepChange?.(key);
    if (opts.stepsHost) opts.stepsHost.innerHTML = orderSteps(list, current);
    el.innerHTML = html`<div class="flex flex-col gap-8 min-w-0">${opts.stepsHost ? "" : orderSteps(list, current)}<div id="step" class="min-w-0">${key === "information" ? renderInformation() : key === "review" ? renderReview() : renderSelection(key === "product" ? "PANEL" : "ACCESSORY")}</div></div>`;
    const form = el.querySelector("form");
    form.querySelector("[data-back]")?.addEventListener("click", () => { current--; browse = false; render(); });
    if (key === "information") {
      opts.onInformationMount?.(form);
      form.addEventListener("input", e => refreshFieldError(e.target));
      if (form.elements.customerPO) form.elements.customerPO.oninput = e => {
        info.customerPO = e.target.value;
        const preview = form.querySelector("[data-po-preview]");
        if (preview && edit && initial?.customerPoSuffix) preview.textContent = `Final PO: ${e.target.value.trim() ? `${e.target.value.trim()}-${initial.customerPoSuffix}` : "-"}`;
      };
      const toggle = form.elements.selfCollection;
      if (toggle) toggle.onchange = () => { if (mode() === "NONE") { toggle.checked = false; return toast("info", "Self Collection Unavailable", "The active project does not support self collection yet."); } saveInformation(); info = resetOrderFulfillmentInformation(info, toggle.checked, edit); panels = []; accessories = []; render(); };
      ["TruckId", "numberOfTrucks", "deliveryPeriod", "deliveryStartDate", "deliveryEndDate", "accessoryCollectionDate", "orderCreationMode", "isLorryCrane"].forEach(name => form.querySelectorAll(`[name="${name}"]`).forEach(input => input.addEventListener("change", () => { saveInformation(); render(); })));
      form.querySelector("[data-config-retry]")?.addEventListener("click", async () => { await loadConfig(); render(); });
    } else if (["product", "accessories"].includes(key)) {
      const category = key === "product" ? "PANEL" : "ACCESSORY";
      form.querySelector("[data-set-collection]")?.addEventListener("click", () => {
        current = 0; browse = false; render();
        el.querySelector(`#${collectionField(category)}`)?.focus();
      });
      renderCatalog(category);
      const input = form.querySelector("#catalog-search");
      if (input) { input.onfocus = () => { browse = true; loadCatalog(category, input.value); }; input.oninput = () => { browse = true; searches[category] = input.value; clearTimeout(timer); timer = setTimeout(() => loadCatalog(category, input.value), 500); }; }
      form.querySelector("[data-close-catalog]")?.addEventListener("click", () => { browse = false; renderCatalog(category); });
      if (browse && !catalogLoading) loadCatalog(category, searches[category]);
      form.addEventListener("input", e => {
        const target = e.target, row = [...panels, ...accessories].find(r => r.key === (target.dataset.length || target.dataset.qty)); if (!row) return;
        if (target.dataset.length) { row.length = target.value === "" ? null : Number(target.value); target.setCustomValidity(getPanelLengthError(row.length, row, savedLengths.get(row.id)) ?? ""); }
        else row.quantity = Number(target.value);
        refreshFieldError(target);
        updateWeights(); form.querySelectorAll("[data-weight]").forEach(t => { t.textContent = formatNumber([...panels, ...accessories].find(r => r.key === t.dataset.weight)?.totalWeight); }); form.querySelectorAll("[data-code]").forEach(t => { t.textContent = [...panels, ...accessories].find(r => r.key === t.dataset.code)?.code; }); form.querySelectorAll('[data-step-qty="-1"]').forEach(button => { const row = [...panels, ...accessories].find(r => r.key === button.dataset.key); button.disabled = bcReadOnly || row.quantity <= 1; });
        form.querySelector("#group-total").textContent = `Total ${category === "PANEL" ? "Panel" : "Accessories"} Weight: ${formatNumber(group(category === "PANEL" ? panels : accessories).totalWeight)} KG`; form.querySelector("#load-hint").innerHTML = loadHint();
      });
      form.addEventListener("click", e => {
        const b = e.target.closest("[data-add], [data-remove], [data-step-length], [data-step-qty]"); if (!b || bcReadOnly) return;
        if (b.dataset.add) {
          if (totalRows() >= 50) return toast("error", "Item Limit Exceeded", "An order can contain at most 50 panel and accessory rows combined.");
          const p = catalog.find(r => r.id === b.dataset.add); panels.push({ ...p, key: crypto.randomUUID(), itemCodeRef: p.code, length: null, quantity: 1, totalWeight: 0 });
        } else if (b.dataset.remove) { panels = panels.filter(r => r.key !== b.dataset.remove); accessories = accessories.filter(r => r.key !== b.dataset.remove); }
        else { const row = [...panels, ...accessories].find(r => r.key === b.dataset.key); if (b.dataset.stepLength) row.length = getAdjacentPanelLength(row.length, getPanelLengthRules(row), Number(b.dataset.stepLength)) ?? row.length; else row.quantity = Math.max(1, row.quantity + Number(b.dataset.stepQty)); }
        updateWeights(); render();
        if (b.dataset.add) emit("order:panel-selected");
      });
      form.addEventListener("change", e => {
        const input = e.target.closest("[data-accessory]"); if (!input || bcReadOnly) return;
        if (input.checked) { if (totalRows() >= 50) { input.checked = false; return toast("error", "Item Limit Exceeded", "Maximum 50 panel and accessory rows combined."); } const p = catalog.find(r => r.id === input.dataset.accessory); accessories.push({ ...p, key: crypto.randomUUID(), quantity: 1, totalWeight: p.unitWeightKg }); }
        else accessories = accessories.filter(r => r.id !== input.dataset.accessory);
        updateWeights(); render();
        if (input.checked) emit("order:accessory-selected", { id: input.dataset.accessory });
      });
    } else {
      form.querySelector("#ack-underload")?.addEventListener("change", e => { acknowledged = e.target.checked; render(); });
      form.querySelector("[data-address]")?.addEventListener("click", editAddress);
      const applyLoads = next => {
        const cap = maxLoads(), value = Math.max(1, Math.min(cap, Math.trunc(Number(next))));
        if (!Number.isFinite(value)) return;
        info.numberOfTrucks = value;
        if (value < 2) info.orderCreationMode = "COMBINE";
        acknowledged = false;
        render();
      };
      const applyQty = (itemKey, next) => {
        const row = [...panels, ...accessories].find(r => r.key === itemKey);
        const value = Math.max(1, Math.trunc(Number(next)));
        if (!row || !Number.isFinite(value)) return;
        row.quantity = value;
        acknowledged = false;
        updateWeights();
        render();
      };
      form.addEventListener("click", e => {
        const loadBtn = e.target.closest("[data-review-step-loads]");
        if (loadBtn && !edit && !info.selfCollection && !truckReadOnly) return applyLoads(info.numberOfTrucks + Number(loadBtn.dataset.reviewStepLoads));
        const qtyBtn = e.target.closest("[data-review-step-qty]");
        if (qtyBtn && !edit && !bcReadOnly) {
          const row = [...panels, ...accessories].find(r => r.key === qtyBtn.dataset.key);
          if (row) applyQty(row.key, row.quantity + Number(qtyBtn.dataset.reviewStepQty));
        }
      });
      form.addEventListener("change", e => {
        const target = e.target;
        if (target.matches("[data-review-loads]") && !edit && !info.selfCollection && !truckReadOnly) {
          const raw = Number(target.value);
          if (!Number.isInteger(raw) || raw < 1 || raw > maxLoads()) {
            toast("error", "Invalid number of loads", `Enter a whole number from 1 to ${maxLoads()}.`);
            target.value = String(info.numberOfTrucks);
            return;
          }
          applyLoads(raw);
        } else if (target.dataset.reviewQty && !edit && !bcReadOnly) {
          const raw = Number(target.value);
          if (!Number.isInteger(raw) || raw < 1) {
            const row = [...panels, ...accessories].find(r => r.key === target.dataset.reviewQty);
            toast("error", "Invalid quantity", "Quantity must be a whole number of at least 1.");
            if (row) target.value = String(row.quantity);
            return;
          }
          applyQty(target.dataset.reviewQty, raw);
        }
      });
    }
    form.onsubmit = async e => {
      e.preventDefault(); if (submitting) return;
      if (key === "information") {
        saveInformation();
        if (opts.validateInformation && !(await opts.validateInformation(form))) return;
        if (opts.informationNextDisabled || opts.fulfillmentReadOnly) return;
        if (!config) return toast("error", "Delivery configuration is unavailable", "Delivery configuration is unavailable. Please retry.");
        const start = form.elements.deliveryStartDate, end = form.elements.deliveryEndDate;
        const errors = getInformationDateErrors(info, config, {
          isEdit: edit, initialInformation: initial?.information, mode: mode(),
          requirePanel: panels.length > 0 || mode() === "PANEL_ONLY",
          requireAccessory: accessories.length > 0 || mode() === "ACCESSORY_ONLY",
        });
        start.setCustomValidity(errors.start);
        if (end && !end.disabled) end.setCustomValidity(errors.end);
        form.elements.accessoryCollectionDate?.setCustomValidity(errors.accessory);
        const needsCollectionDate = useCollectionDates() && accessoryDate() &&
          !info.deliveryStartDate && !info.deliveryEndDate && !info.accessoryCollectionDate;
        const dateNotice = form.querySelector("[data-collection-required]");
        if (dateNotice) dateNotice.hidden = !needsCollectionDate;
        if (!validate(form) || needsCollectionDate) {
          focusInvalid(form, needsCollectionDate ? start : undefined);
          if (form.elements.numberOfTrucks?.validity.rangeOverflow) emit("order:load-cap-hit");
          if (form.elements.customerPO?.validity.valueMissing) emit("order:validation", { field: "customerPO" });
          if (errors.start || errors.end || errors.accessory || needsCollectionDate) emit("order:validation", { field: "date" });
          return;
        }
      } else if (["product", "accessories"].includes(key)) {
        if (!bcReadOnly) form.querySelectorAll("[data-length]").forEach(input => { const row = panels.find(r => r.key === input.dataset.length); input.setCustomValidity(getPanelLengthError(row.length, row, savedLengths.get(row.id)) ?? ""); });
        if (!validate(form)) {
          focusInvalid(form);
          if ([...form.querySelectorAll("[data-length]")].some(input => !input.validity.valid)) emit("order:validation", { field: "length" });
          return;
        }
        if (!info.selfCollection && !truckReadOnly && bounds().isOverUpperBound) {
          emit("order:validation", { field: "overload" });
          return toast("error", "Truck capacity exceeded", "Reduce the quantity or select a larger truck before continuing.");
        }
        if (totalRows() > 50) return toast("error", "Item Limit Exceeded", "An order can contain at most 50 panel and accessory rows combined.");
        if (current === stepList().length - 2 && !totalRows()) {
          focusInvalid(form, form.querySelector("#catalog-search, [data-set-collection]"));
          return toast("error", "Selection Required", "Please add at least one Panel or Accessory to continue.");
        }
      } else {
        if (!info.selfCollection && !shipping.postalCode) return toast("error", "Postal Code is required", "Please enter postal code");
        const b = bounds(getOrderReviewProjection(info, group(panels), group(accessories), edit).totalWeight, info.orderCreationMode !== "SPLIT");
        if (!info.selfCollection && b.isOverUpperBound || totalRows() < 1 || totalRows() > 50) return;
        if (!info.selfCollection && b.totalWeightKg > 0 && b.isUnderLowerBound && !truckReadOnly) {
          if (!acknowledged) return;
          modal = openModal({ title: "UNDERLOAD CONFIRMATION", body: html`<div class="flex flex-col gap-4 items-center"><img class="h-32 object-contain" src="assets/truck-capacity-warning.png" alt="Truck capacity warning"><p>The total weight of your order is below the recommended minimum for the selected truck capacity. Additional charges may be applied.</p><p>Do you wish to proceed?</p></div>`, footer: html`<button class="btn" data-variant="outline" data-cancel>Cancel</button><button class="btn" data-proceed data-tour="order-proceed-underload">Proceed Anyway</button>` });
          const currentModal = modal; currentModal.footer.querySelector("[data-cancel]").onclick = () => currentModal.close(); currentModal.footer.querySelector("[data-proceed]").onclick = async () => { currentModal.close(); await submit(); }; return;
        }
        return submit();
      }
      current++; browse = false; render();
    };
  }
  function editAddress() {
    modal = openModal({ title: "Edit Shipping Address", size: "xl", body: html`<form novalidate class="flex flex-col gap-4"><div class="grid grid-cols-1 sm:grid-cols-2 gap-4">${[["Company", "shippingCompany", true, true, "-"], ["Full Address", "shippingAddress", true, false, "Enter shipping address"], ["Project", "shippingProjectName", true, true, "-"], ["Other Details", "shippingOtherDetails", false, false, "Enter shipping other details"], ["Contact", "shippingName", true, false, "Enter shipping contact"], ["Postal Code", "postalCode", true, false, "Enter postal code"]].map(([label, key, required, disabled, placeholder]) => field(label, key, ["shippingAddress", "shippingOtherDetails"].includes(key) ? html`<textarea id="${key}" name="${key}" rows="3" placeholder="${placeholder}" ${required ? html`required data-required="Please enter ${label.toLowerCase()}"` : ""}>${shipping[key] ?? ""}</textarea>` : html`<input id="${key}" name="${key}" value="${shipping[key] ?? ""}" ${required ? html`required data-required="Please enter ${label.toLowerCase()}"` : ""} ${disabled ? "disabled" : ""} placeholder="${placeholder}">`))}</div><div class="flex justify-end gap-2"><button class="btn" data-variant="outline" type="button" data-cancel>Cancel</button><button class="btn" type="submit">Save</button></div></form>` });
    const currentModal = modal, form = currentModal.body.querySelector("form");
    form.querySelector("[data-cancel]").onclick = () => currentModal.close();
    form.onsubmit = e => {
      e.preventDefault(); let valid = validate(form);
      for (const [key, message] of [["shippingCompany", "Please enter company"], ["shippingProjectName", "Project is required from selected order/project."]]) {
        if (shipping[key]) continue;
        valid = false; const field = form.elements[key].closest(".field"); field.setAttribute("data-invalid", "");
        const alert = field.querySelector("[role=alert]") ?? field.appendChild(document.createElement("p")); alert.setAttribute("role", "alert"); alert.hidden = false; alert.textContent = message;
      }
      if (!valid) return;
      shipping = { ...shipping, ...values(form), shippingPhone: shipping.shippingPhone || null }; currentModal.close(); render();
    };
  }
  async function submit() {
    if (submitting) return; submitting = true; render();
    try { await opts.onSubmit({ information: { ...info, orderCreationMode: edit || info.selfCollection ? "COMBINE" : info.orderCreationMode }, product: group(panels), accessories: group(accessories), shippingAddress: { ...shipping } }); }
    finally { submitting = false; render(); }
  }
  render();
  return { destroy() { disposed = true; ++catalogRequest; clearTimeout(timer); cleanImages?.(); modal?.close(); }, setSubmitting(value) { submitting = value; render(); }, update(next) { if (disposed) return; if (stepList()[current]?.key === "information") saveInformation(); opts = { ...opts, ...next }; render(); } };
}
