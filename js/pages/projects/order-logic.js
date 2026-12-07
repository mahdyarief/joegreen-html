export const ORDER_FORM_LIMITS = { trucks: 20, itemRows: 50, poBaseLength: 25 };
export const MAX_ORDER_PANEL_LENGTH_MM = 9999;
export const isProjectBsoOrderable = status => status === "IN_PROGRESS";
export const roundWeightKg = n => Math.round(n * 100) / 100;
const positive = n => Number.isFinite(Number(n)) && Number(n) > 0 ? Number(n) : 0;
export function getTruckToleranceBoundsTon({ maxLoadTon, belowToleranceTon, aboveToleranceTon, truckCount } = {}) {
  const max = positive(maxLoadTon), below = positive(belowToleranceTon), above = positive(aboveToleranceTon), count = Number.isInteger(Number(truckCount)) && Number(truckCount) >= 1 ? Number(truckCount) : 1;
  return { maxLoadTon: max, belowToleranceTon: below, aboveToleranceTon: above, truckCount: count, aggregateMaxLoadTon: max * count, lowerBoundTon: Math.max(0, max - below) * count, upperBoundTon: (max + above) * count };
}
export function getTruckToleranceBoundsKg(truck) { const b = getTruckToleranceBoundsTon(truck); return { ...b, maxLoadKg: b.aggregateMaxLoadTon * 1000, lowerBoundKg: b.lowerBoundTon * 1000, upperBoundKg: b.upperBoundTon * 1000 }; }
export function getTruckWeightValidation({ totalWeightKg, ...truck }) {
  const b = getTruckToleranceBoundsKg(truck), total = roundWeightKg(positive(totalWeightKg));
  return { ...b, totalWeightKg: total, isUnderLowerBound: total < b.lowerBoundKg, isOverUpperBound: total > b.upperBoundKg, isWithinTolerance: total >= b.lowerBoundKg && total <= b.upperBoundKg,
    missingToLowerBoundKg: Math.max(b.lowerBoundKg - total, 0), remainingToUpperBoundKg: Math.max(b.upperBoundKg - total, 0), overUpperBoundKg: Math.max(total - b.upperBoundKg, 0) };
}
export const calculateOrderItemsTotalWeight = (items = []) => items.reduce((sum, r) => ["PANEL", "ACCESSORY"].includes(r.category) && Number.isFinite(Number(r.totalWeightKg)) ? sum + Number(r.totalWeightKg) : sum, 0);
export function getPanelLengthRules(p) { const min = p.minLengthMm, max = p.maxLengthMm, step = p.lengthStepMm; return [min, max, step].every(Number.isInteger) && min > 0 && max >= min && step > 0 && min <= 9999 ? { min, max: Math.min(max, 9999), step } : null; }
export function getPanelLengthError(value, product, saved) {
  if (value == null || value === "") return "Please enter length";
  if (!Number.isInteger(value) || value < 1 || value > 9999) return "Enter a whole number from 1 to 9999 mm";
  if (saved?.has(value)) return;
  const rules = getPanelLengthRules(product);
  if (!rules) return "Panel length configuration is unavailable. Please contact an administrator.";
  if (value < rules.min || value > rules.max) return `Length must be between ${rules.min} and ${rules.max} mm`;
  if ((value - rules.min) % rules.step) return `Length must increase by ${rules.step} mm from ${rules.min} mm`;
}
export function getAdjacentPanelLength(value, rules, direction) {
  if (!rules) return; if (value == null || value === "") return direction === 1 ? rules.min : undefined;
  const offset = (Number(value) - rules.min) / rules.step, next = rules.min + (direction === 1 ? Math.floor(offset) + 1 : Math.ceil(offset) - 1) * rules.step;
  return next >= rules.min && next <= rules.max ? next : undefined;
}
export const dateOnly = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const addDays = (value, days) => { const d = new Date(`${value}T12:00:00`); d.setDate(d.getDate() + days); return dateOnly(d); };
export function getOrderDeliveryEndDate(start, period) {
  if (!start || !/^\d{4}-\d{2}-\d{2}$/.test(start) || Number.isNaN(+new Date(`${start}T12:00:00`))) return null;
  if (period === "DAY") return start; if (period === "WEEK") return addDays(start, 6);
  const d = new Date(`${start}T12:00:00`), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + 1); const end = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, end)); return dateOnly(d);
}
export const getEffectiveTruckCount = (count, mode, isEdit) => !isEdit && ["SPLIT", "REPEAT"].includes(mode) ? 1 : count ?? 1;
export const getOrderQuantityMultiplier = (i, isEdit = false) => !isEdit && !i.selfCollection && i.orderCreationMode === "REPEAT" ? i.numberOfTrucks : 1;
export const getOrderPoPreview = (base, suffix, stored) => !suffix ? stored ?? null : base?.trim() ? `${base.trim()}-${suffix}` : null;
export function normalizeCreateOrderInformation(i) { const period = i.selfCollection ? null : i.deliveryPeriod ?? "DAY"; return { ...i, orderCreationMode: i.selfCollection || i.numberOfTrucks === 1 ? "COMBINE" : i.orderCreationMode ?? "COMBINE", deliveryPeriod: period, deliveryEndDate: period ? getOrderDeliveryEndDate(i.deliveryStartDate, period) : i.deliveryEndDate }; }
export function resetOrderFulfillmentInformation(i, selfCollection, isEdit) {
  const reset = { ...i, selfCollection, TruckId: "", truckMaxLoadTon: 0, truckBelowToleranceTon: 0, truckAboveToleranceTon: 0, truckSize: "", numberOfTrucks: 1, orderCreationMode: "COMBINE" };
  return isEdit ? reset : normalizeCreateOrderInformation({
    ...reset, deliveryPeriod: selfCollection ? null : "DAY", deliveryStartDate: "", deliveryEndDate: "", accessoryCollectionDate: "",
  });
}
export { generateItemCode } from "../inventories/item-code-logic.js";
export function getOrderReviewProjection(information, product, accessories, isEdit = false) {
  const multiplier = getOrderQuantityMultiplier(information, isEdit);
  const project = (group, panel) => { const items = group.items.map(r => { const quantity = r.quantity * multiplier; return { ...r, quantity, totalWeight: multiplier === 1 ? r.totalWeight : roundWeightKg((panel ? Number(r.dryWeightPerM2 ?? 0) * r.widthMm / 1000 * r.length / 1000 : Number(r.unitWeightKg ?? 0)) * quantity) }; }); return { items, totalWeight: roundWeightKg(items.reduce((sum, r) => sum + r.totalWeight, 0)) }; };
  const p = project(product, true), a = project(accessories, false); return { product: p, accessories: a, totalWeight: roundWeightKg(p.totalWeight + a.totalWeight) };
}
export function buildCreateOrderPayload(values, projectId) {
  const i = normalizeCreateOrderInformation(values.information), multiplier = getOrderQuantityMultiplier(i), self = i.selfCollection, shipping = values.shippingAddress;
  const accessoryCollectionDate = self && values.accessories.items.length ? i.accessoryCollectionDate : null;
  // Order history reads the primary period, so a standalone accessory date becomes a one-day period.
  const accessoryOnlyDate = !values.product.items.length ? accessoryCollectionDate : null;
  return { ...(projectId ? { ProjectId: projectId } : {}), fulfillmentMethod: self ? "SELF_COLLECTION" : "DELIVERY", TruckId: self ? null : i.TruckId,
    deliveryStartDate: accessoryOnlyDate || i.deliveryStartDate, deliveryEndDate: accessoryOnlyDate || i.deliveryEndDate,
    lorryCrane: self ? null : i.isLorryCrane, customerPoBase: i.customerPO?.trim() || null, ...(accessoryCollectionDate ? { accessoryCollectionDate } : {}), ...(!self ? { orderCreationMode: i.orderCreationMode, deliveryPeriod: i.deliveryPeriod } : {}), truckCount: self ? null : i.numberOfTrucks,
    items: [...values.product.items.map(r => ({ ProductMasterId: r.id, lengthMm: r.length, quantity: r.quantity * multiplier })), ...values.accessories.items.map(r => ({ ProductMasterId: r.id, quantity: r.quantity * multiplier }))].map((r, index) => ({ ...r, displayOrder: index + 1 })),
    ...Object.fromEntries(["shippingName", "shippingCompany", "shippingPhone", "shippingAddress", "postalCode", "shippingOtherDetails"].map(k => [k, self ? null : shipping[k] || null])) };
}
export function getCreateOrderErrorMessage(err) {
  const data = err?.response?.data ?? err;
  if (data && typeof data === "object") {
    const messages = Array.isArray(data.errors) ? data.errors.flatMap(issue => issue && typeof issue.message === "string" ? [issue.message] : []) : [];
    if (messages.length) return [...new Set(messages)].join("; ");
    if (typeof data.message === "string" && data.message) return data.message;
  }
  return err?.message || "Failed to create order";
}

export function firstAvailableCollectionDate(config, accessoryOnly) {
  if (accessoryOnly) return config?.currentDateBusiness;
  let date = config?.earliestDeliveryDate;
  for (const blackout of [...(config?.BlackoutDates ?? [])].sort((a, b) => a.startDate.localeCompare(b.startDate))) {
    if (date >= blackout.startDate && date <= blackout.endDate) date = addDays(blackout.endDate, 1);
  }
  return date;
}

const isOrderDate = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && dateOnly(new Date(`${value}T12:00:00`)) === value;

export function getInformationDateErrors(info, config, { isEdit = false, initialInformation, mode = "NONE", requirePanel = false, requireAccessory = false } = {}) {
  const errors = { start: "", end: "", accessory: "" };
  // ORD-07: panels follow the Delivery lead time + blackouts; accessory-only collection may start today, no blackout.
  const accessoryOnly = info.selfCollection && mode === "ACCESSORY_ONLY";
  const createCollection = info.selfCollection && !isEdit;
  const createDelivery = !isEdit && !info.selfCollection;
  const validatePeriod = !createCollection || info.deliveryStartDate || info.deliveryEndDate || (accessoryOnly ? requireAccessory : requirePanel);
  if (validatePeriod) {
    if (!isOrderDate(info.deliveryStartDate)) errors.start = createDelivery ? "Please select a valid delivery date." : createCollection ? "Please enter a collection start date." : "Please enter delivery start date";
    if (!isOrderDate(info.deliveryEndDate)) errors.end = createCollection ? "Please enter a collection end date." : "Please enter delivery end date";
  }
  if (!config) { errors.start ||= "Delivery configuration is unavailable. Please retry."; return errors; }
  const earliest = accessoryOnly ? config.currentDateBusiness : config.earliestDeliveryDate;
  const validateAccessoryDate = info.selfCollection && (mode === "BOTH" && (!createCollection || requireAccessory) || Boolean(info.accessoryCollectionDate));
  if (validateAccessoryDate) {
    const changedAccessory = !isEdit || info.accessoryCollectionDate !== initialInformation?.accessoryCollectionDate;
    errors.accessory = !isOrderDate(info.accessoryCollectionDate) ? "Please select accessory collection date" : changedAccessory && info.accessoryCollectionDate < config.currentDateBusiness ? "Accessory collection date cannot be in the past." : "";
  }
  const changedStart = !isEdit || info.deliveryStartDate !== initialInformation?.deliveryStartDate;
  if (!validatePeriod) return errors;
  if (!errors.start && changedStart && info.deliveryStartDate < earliest) {
    const earliestLabel = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${earliest}T12:00:00`));
    errors.start = createCollection ? accessoryOnly ? "Accessory collection date cannot be in the past." : `Earliest panel collection date is ${earliestLabel}.` : `Earliest delivery date is ${earliestLabel}.`;
  }
  if (!errors.end && info.deliveryEndDate < info.deliveryStartDate) errors.end = "End date must be on or after start date";
  if (!errors.start && !errors.end && !accessoryOnly) {
    const overlap = config.BlackoutDates.find(b => !isEdit
      ? info.deliveryStartDate <= b.endDate && info.deliveryEndDate >= b.startDate
      : (changedStart && info.deliveryStartDate >= b.startDate && info.deliveryStartDate <= b.endDate) || (info.deliveryEndDate !== initialInformation?.deliveryEndDate && info.deliveryEndDate >= b.startDate && info.deliveryEndDate <= b.endDate));
    if (overlap) errors.start = `${createCollection ? "Panel collection period overlaps a blackout date" : "Delivery period overlaps"} ${overlap.type === "HOLIDAY" ? "Holiday" : "Operational Issue"}: ${overlap.startDate} - ${overlap.endDate}${overlap.reason ? ` (${overlap.reason})` : ""}. Choose another start date or period.`;
  }
  return errors;
}

export function getOrderFormSteps(selfCollection, mode = "NONE") {
  return [{ key: "information", title: "Information", description: "Project Information" },
    ...(!selfCollection || ["PANEL_ONLY", "BOTH"].includes(mode) ? [{ key: "product", title: "Product", description: "Browse Product You Want" }] : []),
    ...(!selfCollection || ["ACCESSORY_ONLY", "BOTH"].includes(mode) ? [{ key: "accessories", title: "Accessories", description: "Select Accessories" }] : []),
    { key: "review", title: "Review", description: "Review Order" }];
}
