import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { html } from "../js/lib/dom.js";
import { formatDate, formatNumber } from "../js/lib/format.js";
import { icon } from "../js/lib/icons.js";
import { labelize } from "../js/components/status-badge.js";
import { dataTable } from "../js/components/data-table.js";
import { imageZoom } from "../js/components/image-zoom.js";
import { orderSteps } from "../js/pages/projects/order-form/order-steps.js";
import { mountFilters, orderDate, orderDateTime } from "../js/pages/orders/order-ui.js";
import * as logic from "../js/pages/projects/order-logic.js";

const storage = new Map(); globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) };
const { auth } = await import("../js/auth.js"), { users } = await import("../js/mock/users.js");
const { orders } = await import("../js/api/orders.js");
const { projects } = await import("../js/mock/projects.js");
const { products } = await import("../js/mock/products.js");
auth.save(users[0]);
const projectId = users[1].projectIds[0], first = projects.find(p => p.id === projectId);
const other = projects.find(p => p.id !== projectId);
const catalog = (await orders.availableProducts({ projectId, pageSize: 100 })).data;
assert(catalog.length > 0 && catalog.every(p => p.status === "PUBLISHED" && products.some(real => real.id === p.id)));
await assert.rejects(orders.availableProducts({}), /select a project/);
assert.equal((await orders.availableProducts({ projectId, fulfillmentMethod: "SELF_COLLECTION" })).meta.total, 0);
const product = catalog.find(p => p.category === "PANEL"), originalStatus = product.status;
products.find(p => p.id === product.id).status = "INACTIVE";
assert(!(await orders.availableProducts({ projectId, pageSize: 100 })).data.some(p => p.id === product.id));
products.find(p => p.id === product.id).status = originalStatus;
const entry = first.allowedProducts.find(a => a.ProductMasterId === product.id), originalMapping = entry.bsoLineSummary;
entry.bsoLineSummary = [];
assert(!(await orders.availableProducts({ projectId })).data.some(p => p.id === product.id)); entry.bsoLineSummary = originalMapping;
const accessory = catalog.find(item => item.category === "ACCESSORY");
const accessoryEntry = first.allowedProducts.find(row => row.ProductMasterId === accessory.id);
accessoryEntry.selfCollectionEnabled = true;
assert.deepEqual((await orders.availableProducts({ projectId, fulfillmentMethod: "SELF_COLLECTION" })).data.map(row => row.id), [accessory.id]);
auth.save(users[1], projectId);
await assert.rejects(orders.availableProducts({ projectId: other.id }), /Invalid project selection/);
const payload = { ProjectId: projectId, fulfillmentMethod: "SELF_COLLECTION", customerPoBase: first.code,
  items: [{ ProductMasterId: product.id, lengthMm: 3000, quantity: 1 }] };
await assert.rejects(orders.create(payload), /Invalid order items/);
entry.selfCollectionEnabled = true;
const collection = (await orders.availableProducts({ projectId, fulfillmentMethod: "SELF_COLLECTION" })).data;
assert(collection.length > 0 && collection.length < catalog.length);
assert(collection.every(p => first.allowedProducts.some(a => a.ProductMasterId === p.id && a.selfCollectionEnabled)));
const { trucks } = await import("../js/mock/trucks.js");
const deliveryDate = logic.firstAvailableCollectionDate(await orders.config(), false);
const created = await orders.create({ ...payload, fulfillmentMethod: "DELIVERY", TruckId: trucks[0].id, truckCount: 1,
  deliveryStartDate: deliveryDate, deliveryEndDate: deliveryDate });
const saved = await orders.get(created.orders[0].id);
assert.equal(saved.Items[0].ProductMasterId, product.id);
assert.equal(saved.Items[0].totalWeightKg, logic.roundWeightKg(product.dryWeightPerM2 * product.widthMm / 1000 * 3));
const { currentDateBusiness: today } = await orders.config();
const panelItems = [{ id: product.id, length: 3000, quantity: 1 }];
const accessoryItems = [{ id: accessory.id, quantity: 1 }];
const collectionPayload = (panels, accessories, suffix) => logic.buildCreateOrderPayload({
  information: { selfCollection: true, customerPO: `COLLECTION-${suffix}`, deliveryStartDate: deliveryDate,
    deliveryEndDate: deliveryDate, accessoryCollectionDate: today },
  product: { items: panels }, accessories: { items: accessories }, shippingAddress: {},
}, projectId);
const panelOnly = collectionPayload(panelItems, [], "PANEL");
const accessoryOnly = collectionPayload([], accessoryItems, "ACCESSORY");
const bothCategories = collectionPayload(panelItems, accessoryItems, "BOTH");
assert.equal(panelOnly.accessoryCollectionDate, undefined);
assert.equal(accessoryOnly.deliveryStartDate, today);
assert.equal(accessoryOnly.deliveryEndDate, today);
assert.equal(bothCategories.deliveryStartDate, deliveryDate);
assert.equal(bothCategories.accessoryCollectionDate, today);
await assert.rejects(orders.create({ ...panelOnly, deliveryStartDate: "", deliveryEndDate: "" }), /collection start date/);
await assert.rejects(orders.create({ ...bothCategories, accessoryCollectionDate: "" }), /accessory collection date/);
for (const body of [panelOnly, accessoryOnly, bothCategories]) {
  const { orders: [createdOrder] } = await orders.create(body);
  const result = await orders.get(createdOrder.id);
  assert.deepEqual(result.Items.map(item => item.ProductMasterId), body.items.map(item => item.ProductMasterId));
  assert.equal(result.deliveryStartDate, body.deliveryStartDate);
  assert.equal(result.accessoryCollectionDate, body.accessoryCollectionDate);
}
await assert.rejects(orders.update(saved.id, { items: [] }), /between 1 and 50/);
const legacy = await orders.get(saved.id), legacyItem = legacy.Items[0];
await orders.update(legacy.id, { items: legacy.Items.map(i => ({ ProductMasterId: i.ProductMasterId, lengthMm: i.lengthMm, quantity: i.quantity, displayOrder: i.displayOrder })) });
assert.equal((await orders.get(legacy.id)).Items[0].snapProductName, legacyItem.snapProductName);
auth.save(users[0]);
for (const direction of ["ASC", "DESC"]) {
  const claims = (await orders.listReplacementClaims({ sortBy: "createdAt", sortOrder: direction, pageSize: 100 })).data;
  const dates = claims.map(r => r.Order.createdAt);
  assert.deepEqual(dates, [...dates].sort((a,b) => a.localeCompare(b) * (direction === "DESC" ? -1 : 1)));
}
console.log("PASS: canonical catalog, project isolation, live publication/BSO mapping, fulfillment eligibility, create weights, legacy edit, replacement ORDER DATE sort");

// Dispatch real EventTarget events across repeated mounts on one persistent root.
class Input extends EventTarget { constructor() { super(); this.tagName = "INPUT"; this.dataset = { filter: "search" }; this.value = "hello"; } }
class Root extends EventTarget { constructor(inputs) { super(); this.inputs = inputs; this.button = { dataset: { page: "2" } }; } querySelectorAll() { return this.inputs; } closest(selector) { return selector === "[data-page]" ? this.button : null; } }
const input = new Input(), root = new Root([input]), changes = [], state = { query: new URLSearchParams(), set: (...args) => changes.push(args) };
let cleanup = mountFilters(root, state); root.dispatchEvent(new Event("click")); assert.equal(changes.length, 1);
cleanup(); root.dispatchEvent(new Event("click")); assert.equal(changes.length, 1);
input.dispatchEvent(new Event("input")); await new Promise(r => setTimeout(r, 550)); assert.equal(changes.length, 1);
cleanup = mountFilters(root, state); root.dispatchEvent(new Event("click")); assert.equal(changes.length, 2);
input.dispatchEvent(new Event("input")); cleanup(); await new Promise(r => setTimeout(r, 550)); assert.equal(changes.length, 2);
console.log("PASS: delegated click/input handlers removed on cleanup, debounce cancelled, persistent root remount fires once");

const config = { currentDateBusiness: "2026-11-30", earliestDeliveryDate: "2026-12-03", earliestCollectionDate: "2026-12-01", deliveryLeadTimeDays: 3, collectionLeadTimeDays: 1, BlackoutDates: [{ startDate: "2026-12-05", endDate: "2026-12-06", type: "HOLIDAY", reason: "Holiday" }] };
assert.equal(logic.getInformationDateErrors({ deliveryStartDate: "", deliveryEndDate: "" }, config).start, "Please select a valid delivery date.");
assert.match(logic.getInformationDateErrors({ deliveryStartDate: "2026-12-02", deliveryEndDate: "2026-12-02" }, config).start, /^Earliest delivery date/);
assert.match(logic.getInformationDateErrors({ deliveryStartDate: "2026-12-03", deliveryEndDate: "2026-12-09" }, config).start, /^Delivery period overlaps Holiday/);
const selfCollection = { selfCollection: true, deliveryStartDate: "2026-12-03", deliveryEndDate: "2026-12-09", accessoryCollectionDate: config.currentDateBusiness };
const collectionErrors = logic.getInformationDateErrors(selfCollection, config, { mode: "BOTH", requirePanel: true, requireAccessory: true });
assert.match(collectionErrors.start, /^Panel collection period overlaps a blackout date/);
assert.equal(collectionErrors.accessory, "");
const oldDates = { selfCollection: false, deliveryStartDate: "2026-11-20", deliveryEndDate: "2026-11-21" };
assert.deepEqual(logic.getInformationDateErrors(oldDates, config, { isEdit: true, initialInformation: oldDates }), { start: "", end: "", accessory: "" });
assert.equal(logic.getInformationDateErrors({ ...oldDates, deliveryEndDate: "2026-11-19" }, config, { isEdit: true, initialInformation: oldDates }).end, "End date must be on or after start date");
assert.deepEqual(logic.getOrderFormSteps(true, "ACCESSORY_ONLY").map(s => s.key), ["information", "accessories", "review"]);
assert.deepEqual(logic.getOrderFormSteps(true, "PANEL_ONLY").map(s => s.key), ["information", "product", "review"]);
assert.equal(orderDate("2026-11-02T03:15:00Z"), "02-11-2026"); assert.match(orderDateTime("2026-11-02T03:15:00Z"), /^02-11-2026 \d{2}:\d{2}$/);

// Execute the actual template renderer with its closure values, without a DOM.
const source = readFileSync(new URL("../js/pages/projects/order-form/order-form.js", import.meta.url), "utf8");
const schedulingNotes = source.slice(source.indexOf("function loadsNotice("), source.indexOf("export async function mountOrderForm("));
const renderInfo = source.slice(source.indexOf("  function renderSelfCollection() {"), source.indexOf("  async function loadCatalog("));
function informationMarkup(patch = {}) {
  const defaults = { info: { numberOfTrucks: 1, orderCreationMode: "COMBINE", deliveryPeriod: "DAY", selfCollection: false, customerPO: "", deliveryStartDate: "2026-12-03" }, edit: false, truckReadOnly: false, bcReadOnly: false, initial: null, opts: {}, config, configError: null, trucks: [{ id: "truck", size: "STANDARD", maxLoadTon: 4 }], mode: () => "NONE", maxLoads: () => 20, accessoryOnly: () => false, accessoryDate: () => false, html, icon, labelize, formatDate, getOrderDeliveryEndDate: logic.getOrderDeliveryEndDate, getOrderPoPreview: logic.getOrderPoPreview, firstAvailableCollectionDate: logic.firstAvailableCollectionDate, buttons: () => html`<button>NEXT</button>`, field: (label,name,body) => html`<div class="field"><label for="${name}">${label}</label>${body}</div>`, card: (label, body) => html`<div class="card"><h2>${label}</h2>${body}</div>` };
  const values = { ...defaults, ...patch }; return Function(...Object.keys(values), `const useCollectionDates = () => !edit && info.selfCollection; ${schedulingNotes}${renderInfo};return renderInformation().toString();`)(...Object.values(values));
}
let markup = informationMarkup(); assert(!markup.includes('name="selfCollection"')); assert.match(markup, /name="deliveryPeriod"[^>]*value="DAY"/); assert.match(markup, /name="deliveryPeriod"[^>]*value="WEEK"/); assert(!markup.includes('name="deliveryEndDate"')); assert(markup.includes('name="TruckId"'));
markup = informationMarkup({ config: { ...config, BlackoutDates: [{ type: "HOLIDAY", startDate: "2026-12-03", endDate: "2026-12-04", reason: "Public holiday" }] } });
assert.match(markup, /Unavailable dates/); assert.match(markup, /03 Dec 2026 – 04 Dec 2026/); assert.match(markup, /Public holiday/);
markup = informationMarkup({ info: { numberOfTrucks: 3, selfCollection: false, deliveryPeriod: "WEEK", orderCreationMode: "SPLIT", deliveryStartDate: "2026-12-03" } });
assert(markup.includes("End Date (Read-only)") && markup.includes('value="2026-12-09"')); assert(markup.includes("Individual loads") && !markup.includes("Duplicate loads") && markup.includes("3 orders"));
// ORD-05 (2026-12-19): REPEAT = Bulk Order (one order), SPLIT = Duplicate Order (one order per load).
assert.match(markup, /value="REPEAT"[^>]*><strong class="ml-2">Bulk Order<\/strong>(?:(?!<\/label>).)*1 order · 3 loads/s);
assert.match(markup, /value="SPLIT"[^>]*><strong class="ml-2">Duplicate Order<\/strong>(?:(?!<\/label>).)*3 orders · 1 load each/s);
markup = informationMarkup({ mode: () => "ACCESSORY_ONLY", accessoryOnly: () => true, info: { selfCollection: true, deliveryStartDate: "2026-12-01", numberOfTrucks: 1 } }); assert(markup.includes("Collection Period for Accessories") && !markup.includes("Choose Truck Capacity"));
// ORD-07 both: panel period + separate accessory date; ORD-04 red load badge; ORD-03 cap in max.
markup = informationMarkup({ mode: () => "BOTH", accessoryDate: () => true, info: { selfCollection: true, deliveryStartDate: "2026-12-10", numberOfTrucks: 1 } });
assert(markup.includes("Collection Period for Panel") && markup.includes("Collection Period for Accessories"));
assert.match(markup, /name="accessoryCollectionDate"[^>]*value=""[^>]*min="2026-11-30"/);
assert.match(markup, /Enter a start and end date to select panels/);
assert.match(markup, /Enter a collection date to select accessories/);
markup = informationMarkup({ maxLoads: () => 30, info: { numberOfTrucks: 3, selfCollection: false, deliveryPeriod: "DAY", orderCreationMode: "REPEAT", deliveryStartDate: "2026-12-03", customerPO: "" } }); assert(markup.includes('max="30"') && markup.includes('class="alert bg-destructive/10 text-destructive"') && markup.includes('<strong class="text-lg font-bold">3 loads</strong>') && markup.includes('placeholder="COMPANY-PROJECT-XXX"') && markup.includes("Customer PO Number is required"));
console.log("PASS: source date validation, unchanged edit dates, conditional steps, source date format, actual Information renderer DAY/WEEK/SPLIT/self-collection states");

const loadMarkup = source.slice(source.indexOf("function loadsNotice("), source.indexOf("function renderSchedulingNotes("));
const reviewSource = source.slice(source.indexOf("  function renderReview() {"), source.indexOf("  function render() {"));
function reviewMarkup({ selfCollection = false, creationMode = "COMBINE", loads = 1, quantity = 20, edit = false, acknowledged = false } = {}) {
  const info = { selfCollection, orderCreationMode: creationMode, numberOfTrucks: loads, truckSize: "STANDARD", truckMaxLoadTon: 4, truckBelowToleranceTon: 0.5, truckAboveToleranceTon: 0.3, deliveryPeriod: "DAY", deliveryStartDate: "2026-12-20", deliveryEndDate: "2026-12-20", customerPO: "PO" };
  const panels = [{ id: "product", key: "panel", category: "PANEL", code: "PANEL", name: "Panel", dryWeightPerM2: 100, widthMm: 600, length: 3000, quantity, totalWeight: 180 * quantity }];
  const group = items => ({ items, totalWeight: items.reduce((sum,item) => sum + item.totalWeight,0) });
  const values = { info, panels, accessories: [], edit, truckReadOnly: false, bcReadOnly: false, maxLoads: () => 20, initial: { customerPoSuffix: "PID000001", customerPoNumber: "PO-PID000001" }, shipping: { shippingCompany: "Company", shippingProjectName: "Project", postalCode: "13920" }, acknowledged, submitting: false,
    group, bounds: (total = group(panels).totalWeight, aggregate = false) => logic.getTruckWeightValidation({ maxLoadTon: 4, belowToleranceTon: 0.5, aboveToleranceTon: 0.3, truckCount: aggregate ? loads : logic.getEffectiveTruckCount(loads, creationMode, edit), totalWeightKg: total }), totalRows: () => 1, totalWeight: () => group(panels).totalWeight,
    accessoryOnly: () => false, accessoryDate: () => false,
    getOrderReviewProjection: logic.getOrderReviewProjection, getOrderPoPreview: logic.getOrderPoPreview, html, icon, labelize, formatDate, formatNumber, imageZoom, dataTable, card: (label,body,action = "") => html`<div class="card"><header><h2>${label}</h2>${action}</header><section>${body}</section></div>` };
  return Function(...Object.keys(values), `${loadMarkup}${reviewSource};return renderReview().toString();`)(...Object.values(values));
}
markup = reviewMarkup(); assert(markup.includes("Shipping Address") && !markup.includes("ORDER TYPE") && markup.includes("data-review-loads") && markup.includes('data-review-qty="panel"'));
markup = reviewMarkup({ selfCollection: true }); assert(!markup.includes("Shipping Address") && !markup.includes("SELECTED TRUCK") && !markup.includes("ORDERS TO CREATE") && !markup.includes("data-review-loads") && markup.includes('data-review-qty="panel"') && markup.includes("PANEL COLLECTION PERIOD"));
markup = reviewMarkup({ edit: true }); assert(markup.includes("Number of Trucks") && markup.includes("Customer PO Number") && markup.includes("PO-PID000001") && !markup.includes("ORDERS TO CREATE") && !markup.includes("data-review-loads") && !markup.includes("data-review-qty"));
markup = reviewMarkup({ creationMode: "REPEAT", loads: 3 }); assert.match(markup, /ORDER TYPE<\/dt><dd class="font-semibold">Bulk Order</); assert(markup.includes("3 loads x 20 pcs") && markup.includes("10,800") && markup.includes("3 loads with identical items") && markup.includes("You are ordering") && markup.indexOf("You are ordering") > markup.indexOf("Delivery Detail"));
markup = reviewMarkup({ creationMode: "SPLIT", loads: 3 }); assert.match(markup, /ORDER TYPE<\/dt><dd class="font-semibold">Duplicate Order</); assert(markup.includes("Weight Per Order") && markup.includes("3 separate orders, 1 load each") && markup.includes("Nominal capacity per order"));
markup = reviewMarkup({ quantity: 100 }); assert(/id="make-order"[^>]*disabled/.test(markup) && markup.includes("Order exceeds the truck upper bound"));
markup = reviewMarkup({ quantity: 1 }); assert(/id="make-order"[^>]*disabled/.test(markup) && markup.includes("Additional charges may apply."));
markup = reviewMarkup({ quantity: 1, acknowledged: true }); assert(!/id="make-order"[^>]*disabled/.test(markup));
markup = orderSteps(logic.getOrderFormSteps(false), 1).toString(); assert(markup.includes('aria-current="step"') && markup.includes("Browse Product You Want") && !markup.includes(">1</span>"));
console.log("PASS: actual Review renderer conditions, REPEAT/SPLIT, edit PO, overload lock, underload acknowledgement, source icon stepper");
