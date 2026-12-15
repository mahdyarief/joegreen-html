import { orders as rows, orderLogs, replacementClaims, snapshotItem } from "../mock/orders.js";
import { selfCollectionMode } from "./projects.js";
import { projects } from "../mock/projects.js";
import { customers } from "../mock/customers.js";
import { products as masterProducts } from "../mock/products.js";
import { trucks } from "../mock/trucks.js";
import { auth } from "../auth.js";
import { delay, fail, paginate, nextId } from "./_util.js";
import { addDays, getInformationDateErrors, getPanelLengthError } from "../pages/projects/order-logic.js";
import { systemSettings, deliveryBlackouts } from "../mock/settings.js";
import { getReplacementClaimReasonOptions } from "../pages/orders/replacement-claim-reasons.js";
import { replacementClaimLimit, shortDeliveryReason } from "../lib/replacement-claim-quantity.js";
import { registerReleasedSalesOrder, salesOrderFor, isOpenSalesOrder } from "./released-sales-orders.js";
import { mockBcSalesOrderNo } from "../lib/sales-order-source.js";
import { bcPushRun, settleBcPushRun } from "./bc-pull.js";
import { notifyOrder } from "./order-notifications.js";
const internal = () => auth.user?.permissionType === "INTERNAL";
const error = (message, code, details) => Promise.reject(Object.assign(new Error(message), { code, details }));
const match = (value, search) => !search || String(value ?? "").toLowerCase().includes(search.toLowerCase());
const visible = r => internal() || Number(r.ProjectId) === Number(auth.activeProjectId);
const find = id => rows.find(r => String(r.id) === String(id) && visible(r));
const now = () => new Date().toISOString();
const bcRuns = new Map();
function permissions(r) {
  if (r.status === "order_closed") return {
    canEdit: false, canAllowCustomerEdit: false, canCancel: false, canReview: false,
    canEditBcRelevantFields: false, canEditTruckFields: false, canMarkOnDelivery: false, canMarkDelivered: false,
  };
  const project = projects.find(p => Number(p.id) === Number(r.ProjectId)), orderable = !project || project.bsoStatus === "IN_PROGRESS", busy = ["PENDING", "PROCESSING"].includes(bcRuns.get(r.id)?.status), cancelled = r.status === "order_cancelled";
  const canEdit = !cancelled && !busy && orderable && (internal() ? auth.has("order.order.update_any") : ["order_created", "order_rejected_by_customer", "order_rejected_by_admin"].includes(r.status) && (auth.has("order.order.update_project") || auth.has("order.order.update_own") && r.CreatedByAccountId === auth.user?.id));
  const canEditTruckFields = canEdit && r.status !== "order_confirmed" && !r.lockedEdit;
  const hasBcStagingHistory = Boolean(r.bcSalesOrderNo || bcRuns.has(r.id));
  return { canEdit, canAllowCustomerEdit: !cancelled && orderable && auth.has("order.order.allow_customer_edit") && r.status === "order_confirmed" && !r.isCustomerEditAllowed,
    canCancel: !cancelled && !busy && internal() && auth.has("order.order.cancel"), canReview: !cancelled && !busy && (internal() ? auth.has("order.order.approve_admin") && r.status === "order_sent" : auth.has("order.order.approve_customer") && r.status === "order_created"),
    canEditBcRelevantFields: canEditTruckFields && !hasBcStagingHistory, canEditTruckFields, canMarkOnDelivery: false, canMarkDelivered: false };
}
const projectView = r => { const p = projects.find(p => Number(p.id) === Number(r.ProjectId)); return p ? { ...p, Customer: customers.find(c => String(c.id) === String(p.customerId ?? p.CustomerId)) ?? r.Project?.Customer } : r.Project; };
function decorate(r) {
  const released = salesOrderFor(r.id);
  const planned = new Map(released?.lines.map(line => [line.id, line.qtyProductionPlanned]));
  return { ...r, Project: projectView(r), permissions: permissions(r), planningSalesOrderId: isOpenSalesOrder(released) ? released.id : null,
    Items: r.Items.map(item => ({ ...item, qtyProductionPlanned: planned.get(item.id) ?? item.qtyProductionPlanned,
      ProductMaster: masterProducts.find(p => p.id === item.ProductMasterId) ?? item.ProductMaster })) };
}
function log(r, status, note, eventType = "ORDER_STATUS_CHANGED") { orderLogs.push({ id: crypto.randomUUID(), OrderId: r.id, fromStatus: r.status, toStatus: status, note: note ?? null, eventType, createdAt: now() }); r.status = status; r.updatedAt = now(); }
const claim = r => ({ ...r, Order: decorate(rows.find(o => o.id === r.OrderId)), permissions: { canMarkUnderReview: auth.has("order.replacement_claim.approve") && r.status === "SUBMITTED", canApprove: auth.has("order.replacement_claim.approve") && ["SUBMITTED", "UNDER_REVIEW"].includes(r.status), canReject: auth.has("order.replacement_claim.approve") && ["SUBMITTED", "UNDER_REVIEW"].includes(r.status) }, items: r.items.map(i => ({ ...i, OrderItem: rows.find(o => o.id === r.OrderId)?.Items.find(oi => oi.id === i.OrderItemId) })) });
function sort(list, key = "createdAt", order = "ASC", replacement = false) { return list.sort((a, b) => { const value = r => { const o = replacement ? r.Order : r; return key === "companyName" ? o.Project?.Customer?.company : key === "projectName" ? o.Project?.name : o.createdAt; }; return String(value(a) ?? "").localeCompare(String(value(b) ?? "")) * (order === "DESC" ? -1 : 1); }); }
const productById = id => masterProducts.find(p => p.id === id);
function catalogProject(projectId) {
  if (!projectId) throw new Error("Please select a project");
  if (!internal() && Number(projectId) !== Number(auth.activeProjectId)) throw new Error("Invalid project selection");
  const project = projects.find(p => Number(p.id) === Number(projectId));
  if (!project) throw new Error("Project not found");
  return project;
}
function catalogFor(project, fulfillmentMethod = "DELIVERY") {
  const self = fulfillmentMethod === "SELF_COLLECTION";
  const allowed = new Set((project.allowedProducts ?? []).filter(entry =>
    (!self || entry.selfCollectionEnabled) && (!project.externalKey || (entry.bsoLineSummary ?? []).some(line => line.isActiveFromBc !== false && (!line.status || line.status === "ACTIVE")))
  ).map(entry => entry.ProductMasterId));
  const mode = self ? selfCollectionMode(project) : null;
  return masterProducts.filter(p => p.status === "PUBLISHED" && allowed.has(p.id) && (!self || mode === "BOTH" || mode === p.category + "_ONLY"));
}
function validateItems(items, project, method, savedItems = []) {
  const eligible = new Set(catalogFor(project, method).map(p => p.id));
  for (const item of items) {
    const product = productById(item.ProductMasterId), previous = savedItems.filter(r => r.ProductMasterId === item.ProductMasterId);
    // Legacy snapshots remain editable without inventing new catalog entries.
    const savedLegacy = previous.length && !masterProducts.some(p => p.id === item.ProductMasterId);
    if (!product || !eligible.has(product.id) && !savedLegacy || !Number.isInteger(item.quantity) || item.quantity < 1) throw new Error("Invalid order items");
    if (product.category === "PANEL") {
      const savedLengths = new Set(previous.map(r => r.lengthMm));
      const message = getPanelLengthError(item.lengthMm, product, savedLengths);
      if (message) throw new Error(message);
    }
  }
}
// ORD-07: panel collection starts after the Delivery lead time, outside blackouts; accessories may be collected today.
function collectionDateError(body) {
  const requirePanel = body.items.some(item => productById(item.ProductMasterId)?.category === "PANEL");
  const requireAccessory = body.items.some(item => productById(item.ProductMasterId)?.category === "ACCESSORY");
  const mode = requirePanel ? requireAccessory ? "BOTH" : "PANEL_ONLY" : "ACCESSORY_ONLY";
  const errors = getInformationDateErrors({ ...body, selfCollection: true }, deliveryConfig(), {
    mode, requirePanel, requireAccessory,
  });
  return errors.start || errors.end || errors.accessory;
}

function deliveryConfig() {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Singapore", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const delivery = Number(systemSettings.find(r => r.key === "delivery.leadTimeDays")?.value ?? 2);
  const collection = Number(systemSettings.find(r => r.key === "collection.leadTimeDays")?.value ?? 1);
  return { timezone: "Asia/Singapore", currentDateBusiness: today, leadTimeDays: delivery, deliveryLeadTimeDays: delivery,
    collectionLeadTimeDays: collection, earliestDeliveryDate: addDays(today, delivery), earliestCollectionDate: addDays(today, collection),
    BlackoutDates: deliveryBlackouts.filter(r => r.status === "ACTIVE") };
}

export const orders = {
  list(f = {}) { const list = rows.filter(r => visible(r) && (!f.projectId || Number(f.projectId) === Number(r.ProjectId)) && (!f.search || match(r.orderCode, f.search) || match(r.customerPoNumber, f.search) || match(r.bcSalesOrderNo, f.search)) && match(projectView(r).Customer?.company, f.companyName) && match(projectView(r).name, f.projectName) && (!f.status || r.status === f.status) && (!f.fulfillmentMethod || r.fulfillmentMethod === f.fulfillmentMethod)).map(decorate); return delay(paginate(sort(list, f.sortBy, f.sortOrder), f)); },
  get(id) { const row = find(id); return row ? delay(decorate(row)) : fail("Order not found"); },
  listLogs(id, params = {}) { return find(id) ? delay(paginate(orderLogs.filter(r => String(r.OrderId) === String(id)), params)) : fail("Order not found"); },
  listOrderReplacementClaims(id, params = {}) { return find(id) ? delay(paginate(replacementClaims.filter(r => String(r.OrderId) === String(id)).map(claim), params)) : fail("Order not found"); },
  bcSoStagingStatus(id) {
    const r = find(id); if (!r) return fail("Order not found"); const run = bcRuns.get(r.id);
    if (run && ["PENDING", "PROCESSING"].includes(run.status)) {
      run.calls++;
      run.status = run.calls < 3 ? "PROCESSING" : r.bcScenario === "fail" ? "FAILED" : "SUCCESS";
      const documentNo = run.status === "SUCCESS" ? mockBcSalesOrderNo(r) : null;
      settleBcPushRun(run.log, run.status, { error: run.status === "FAILED" ? "Business Central did not accept the sales order." : null, documentNo });
      if (run.status === "SUCCESS") {
        r.bcSalesOrderNo = documentNo;
        log(r, "order_confirmed");
        registerReleasedSalesOrder(decorate(r));
      }
    }
    return delay({ orderId: r.id, orderStatus: r.status, bcSoStagingStatus: run?.status ?? null, isProcessing: ["PENDING", "PROCESSING"].includes(run?.status), isSuccess: run?.status === "SUCCESS", isFailed: run?.status === "FAILED", bcDocumentNo: r.bcSalesOrderNo, processedAt: run?.status === "SUCCESS" ? now() : null, updatedAt: r.updatedAt });
  },
  approval(id, { action, note }) {
    const r = find(id); if (!r) return fail("Order not found"); if (!permissions(r).canReview) return error("Order status does not allow this action");
    if (action === "reject") {
      if (!note?.trim()) return error("Please provide reasons for rejection");
      r.rejectNote = note;
      log(r, internal() ? "order_rejected_by_admin" : "order_rejected_by_customer", note);
      notifyOrder(r, r.status.toUpperCase(), note);
      return delay(decorate(r));
    }
    if (internal()) {
      if (["quantity_shortage", "line_mapping_required", "availability_check_failed"].includes(r.bcScenario)) {
        const mapping = r.bcScenario === "line_mapping_required", unavailable = r.bcScenario === "availability_check_failed";
        const items = r.Items.slice(0, 20).map(item => {
          const requestedQty = item.quantity;
          const availableQty = mapping || unavailable ? null : Math.max(0, requestedQty - 1);
          return { productName: item.snapProductName, itemCode: item.itemCode, productCode: item.snapProductCode,
            displaySpecification: item.snapDisplaySpecification, lengthMm: item.lengthMm, requestedQty, availableQty,
            shortageQty: availableQty == null ? null : requestedQty - availableQty, uom2ndCode: item.snapUnitOfMeasure };
        });
        return error(
          unavailable ? "Unable to verify BSO availability from Business Central. Please try again."
            : mapping ? "Update the BSO if needed, synchronize the relevant Item/BSO data, and confirm again." : "Quantity is not available for this order.",
          unavailable ? "ORDER_BSO_AVAILABILITY_CHECK_FAILED" : mapping ? "ORDER_BSO_LINE_MAPPING_REQUIRED" : "ORDER_BSO_QUANTITY_INSUFFICIENT",
          { retryable: unavailable, items, unavailableItems: items, unmappedItems: mapping ? items : [],
            summary: { totalItems: r.Items.length, fulfilledItems: 0, unavailableItems: r.Items.length,
              unmappedItems: mapping ? r.Items.length : 0, displayedUnmappedItems: mapping ? items.length : 0, truncated: items.length < r.Items.length } },
        );
      }
      bcRuns.set(r.id, { status: "PENDING", calls: 0, log: bcPushRun({ domain: "SO_STAGING", sourceType: "ORDER", sourceId: r.id }) }); return delay({ id: r.id, orderCode: r.orderCode, status: r.status, bcSoStagingStatus: "PENDING", isBcProcessing: true });
    }
    log(r, "order_sent");
    notifyOrder(r, "ORDER_SENT");
    return delay({ ...decorate(r), isBcProcessing: false });
  },
  cancel(id) { const r = find(id); if (!r) return fail("Order not found"); if (r.status === "order_confirmed") return error("A confirmed order cannot be cancelled."); if (r.status === "order_cancelled") return error("Order already cancelled"); if (!permissions(r).canCancel) return error("Order status does not allow this action"); log(r, "order_cancelled"); return delay(decorate(r)); },
  allowCustomerEdit(id) { const r = find(id); return error(r?.status === "order_confirmed" ? "Order cannot be edited in the current status" : "Order status does not allow this action"); },
  printPdf(id) { return find(id) ? delay({ ok: true }) : fail("Order not found"); },
  availableProducts(f = {}) {
    try {
      const project = catalogProject(f.projectId ?? (!internal() ? auth.activeProjectId : null));
      return delay(paginate(catalogFor(project, f.fulfillmentMethod).filter(r => (!f.category || r.category === f.category) && (!f.search || match(r.name, f.search) || match(r.code, f.search))), { page: f.page ?? 1, pageSize: f.pageSize ?? 100 }));
    } catch (err) { return fail(err.message); }
  },
  config() { return delay(deliveryConfig()); },
  create(body) {
    const projectId = Number(body.ProjectId ?? auth.activeProjectId), project = projects.find(r => Number(r.id) === projectId); if (!project || project.status !== "ACTIVE" || project.bsoStatus !== "IN_PROGRESS") return error("Project is not available for new orders");
    if (!body.items?.length || body.items.length > 50) return error("An order must contain between 1 and 50 panel and accessory rows combined.");
    try { catalogProject(projectId); validateItems(body.items, project, body.fulfillmentMethod); } catch (err) { return error(err.message); }
    const poBase = body.customerPoBase?.trim();
    if (!poBase) return error("Customer PO Number is required");
    // ORD-02.5: compare the entered PO before suffix generation; block an exact duplicate within the same project.
    const poBaseOf = r => r.customerPoBase ?? (r.customerPoSuffix && r.customerPoNumber?.endsWith(`-${r.customerPoSuffix}`) ? r.customerPoNumber.slice(0, -(r.customerPoSuffix.length + 1)) : r.customerPoNumber);
    if (rows.some(r => Number(r.ProjectId) === projectId && poBaseOf(r) === poBase)) return error("Duplicate Customer PO Number: this Customer PO Number has already been used in this project.");

    const cap = project.maxLoadsPerOrder ?? 20;
    if (body.fulfillmentMethod !== "SELF_COLLECTION" && (!Number.isInteger(body.truckCount) || body.truckCount < 1 || body.truckCount > cap)) return error(`Maximum ${cap} loads for this project`);
    if (body.fulfillmentMethod === "SELF_COLLECTION") { const dateError = collectionDateError(body); if (dateError) return error(dateError); }
    else {
      const dates = getInformationDateErrors(body, deliveryConfig());
      const dateError = dates.start || dates.end;
      if (dateError) return error(dateError);
    }
    if (body.fulfillmentMethod !== "SELF_COLLECTION" && !trucks.some(t => t.id === body.TruckId && t.status === "ACTIVE")) return error("Please select truck capacity");
    const count = body.fulfillmentMethod !== "SELF_COLLECTION" && body.orderCreationMode === "SPLIT" ? body.truckCount : 1, created = [];
    for (let n = 0; n < count; n++) {
      const id = nextId(rows), truck = trucks.find(t => String(t.id) === String(body.TruckId)), suffix = `PID${id.toString(36).toUpperCase().padStart(6, "0")}`;
      const Items = body.items.map((r, i) => snapshotItem(productById(r.ProductMasterId), r.quantity, r.lengthMm, id, i));
      const row = { ...body, id, orderCode: `ORD${String(id).padStart(6, "0")}`, ProjectId: projectId, Project: { ...project, Customer: customers.find(c => String(c.id) === String(project.customerId ?? project.CustomerId)) }, status: "order_created", truckCount: body.orderCreationMode === "SPLIT" ? 1 : body.truckCount,
        truckSize: truck?.size ?? null, truckMaxLoadTon: truck?.maxLoadTon ?? null, truckBelowToleranceTon: truck?.belowToleranceTon ?? null, truckAboveToleranceTon: truck?.aboveToleranceTon ?? null, customerPoSuffix: suffix, customerPoNumber: body.customerPoBase ? `${body.customerPoBase}-${suffix}` : null, Items, CreatedByAccountId: auth.user?.id, createdAt: now(), updatedAt: null, bcSalesOrderNo: null, rejectNote: null };
      delete row.items; rows.push(row); log(row, "order_created"); if (internal()) log(row, "order_sent");
      notifyOrder(row, row.status.toUpperCase());
      created.push({ id, orderCode: row.orderCode });
    }
    return delay({ orders: created });
  },
  update(id, body) {
    const r = find(id); if (!r) return fail("Order not found"); const p = permissions(r); if (!p.canEdit) return error("Order cannot be edited in the current status");
    const patch = { ...body };
    delete patch.isRevisionSubmit;
    if (!p.canEditBcRelevantFields) { delete patch.items; delete patch.fulfillmentMethod; delete patch.customerPoBase; }
    if (!p.canEditTruckFields) { delete patch.TruckId; delete patch.truckCount; }
    // ORD-03.5: a lower cap never blocks an order that already has more loads; only an increase is checked.
    if (Object.hasOwn(patch, "truckCount") && patch.truckCount !== r.truckCount) { const cap = projects.find(x => Number(x.id) === Number(r.ProjectId))?.maxLoadsPerOrder ?? 20; if (patch.truckCount > Math.max(cap, r.truckCount ?? 1)) return error(`Maximum ${cap} loads for this project`); }
    if (patch.items) {
      if (!patch.items.length || patch.items.length > 50) return error("An order must contain between 1 and 50 panel and accessory rows combined.");
      const keyOf = item => `${item.ProductMasterId}:${item.lengthMm ?? ""}`;
      const nextByKey = new Map(patch.items.map(item => [keyOf(item), item]));
      const blockedPlan = r.Items.some(existing => (existing.qtyProductionPlanned ?? 0) > 0 && ((nextByKey.get(keyOf(existing))?.quantity ?? 0) < existing.qtyProductionPlanned));
      if (blockedPlan) return error("Cannot remove or reduce items that are already planned for production.");
      try { validateItems(patch.items, catalogProject(r.ProjectId), patch.fulfillmentMethod ?? r.fulfillmentMethod, r.Items); } catch (err) { return error(err.message); }
      r.Items = patch.items.map((item, index) => snapshotItem(productById(item.ProductMasterId), item.quantity, item.lengthMm, r.id, index)); delete patch.items;
    }
    Object.assign(r, patch, { updatedAt: now() });
    if (r.fulfillmentMethod === "SELF_COLLECTION") Object.assign(r, { TruckId: null, truckCount: null, truckSize: null, truckMaxLoadTon: null, truckBelowToleranceTon: null, truckAboveToleranceTon: null });
    else if (Object.hasOwn(patch, "TruckId")) { const truck = trucks.find(t => t.id === patch.TruckId); if (truck) Object.assign(r, { truckSize: truck.size, truckMaxLoadTon: truck.maxLoadTon, truckBelowToleranceTon: truck.belowToleranceTon, truckAboveToleranceTon: truck.aboveToleranceTon }); }
    if (Object.hasOwn(patch, "customerPoBase")) r.customerPoNumber = patch.customerPoBase ? `${patch.customerPoBase}-${r.customerPoSuffix}` : null;
    if (!internal() && body.isRevisionSubmit && ["order_rejected_by_admin", "order_rejected_by_customer"].includes(r.status)) {
      log(r, "order_created");
      notifyOrder(r, "ORDER_REVISION_SUBMITTED");
    }
    return delay(decorate(r));
  },
  dropdown(f = {}) { return delay(rows.filter(r => visible(r) && (!f.projectId || Number(r.ProjectId) === Number(f.projectId)) && (!f.status || r.status === f.status) && (!f.search || match(r.orderCode, f.search) || match(r.customerPoNumber, f.search))).slice(0, f.pageSize ?? 100).map(({ id, orderCode, customerPoNumber, ProjectId, status, createdAt }) => ({ id, orderCode, customerPoNumber, ProjectId, status, createdAt }))); },
  dropdownItems({ orderId, search, pageSize = 100 }) { const r = find(orderId); return r ? delay(r.Items.filter(i => match(i.snapProductName, search) || match(i.itemCode, search)).slice(0, pageSize)) : fail("Order not found"); },
  listReplacementClaims(f = {}) { const list = replacementClaims.filter(r => { const o = find(r.OrderId); return o && (!f.projectId || Number(o.ProjectId) === Number(f.projectId)) && match(o.orderCode, f.search) && match(o.customerPoNumber, f.poNumber) && match(projectView(o).Customer?.company, f.companyName) && match(projectView(o).name, f.projectName) && (!f.type || r.type === f.type) && (!f.status || r.status === f.status); }).map(claim); return delay(paginate(sort(list, f.sortBy, f.sortOrder, true), f)); },
  getReplacementClaim(id) { const r = replacementClaims.find(r => r.id === id && find(r.OrderId)); return r ? delay(claim(r)) : fail("Replacement claim not found"); },
  reviewReplacementClaim(id, body) {
    const r = replacementClaims.find(r => r.id === id && find(r.OrderId)); if (!r) return fail("Replacement claim not found");
    if (!auth.has("order.replacement_claim.approve") || !["approve", "reject", "under_review"].includes(body.action)
      || !["SUBMITTED", "UNDER_REVIEW"].includes(r.status) || body.action === "under_review" && r.status !== "SUBMITTED") return error("Replacement claim status does not allow this action");
    if (body.action === "approve") {
      const approved = new Map(body.items?.map(item => [item.id, item.approvedQty]));
      if (body.items?.length !== r.items.length || approved.size !== r.items.length || r.items.some(item => !approved.has(item.id))) return error("Enter an approved quantity for every claim item.");
      if (r.items.some(item => !Number.isInteger(approved.get(item.id)) || approved.get(item.id) < 0 || approved.get(item.id) > item.claimQty)) return error("Approved quantity cannot exceed claimed quantity");
      if (![...approved.values()].some(quantity => quantity > 0)) return error("Approve at least one piece to complete the claim.");
      r.items.forEach(item => item.approvedQty = approved.get(item.id));
      // Source: backend-feat-166 ApproveOrderReplacementClaimUseCase.ts:235-243 (code on approval, per-order sequence).
      const order = find(r.OrderId);
      r.approvalSequence = Math.max(0, ...replacementClaims.filter(c => c.OrderId === r.OrderId && c.status === "APPROVED").map(c => c.approvalSequence ?? 0)) + 1;
      r.code = `RPLC-${order.orderCode}-${r.approvalSequence}`;
    }
    if (body.action === "reject") {
      if (!body.note?.trim()) return error("Please provide reasons for rejection");
      r.items.forEach(item => item.approvedQty = 0); // Backend rejectClaim resets every approvedQty.
    }
    r.status = body.action === "approve" ? "APPROVED" : body.action === "reject" ? "REJECTED" : "UNDER_REVIEW"; r.reviewedAt = body.action === "under_review" ? null : now(); r.rejectReason = body.action === "reject" ? body.note : null;
    if (body.action !== "under_review") r.ReviewedByAccountId = auth.user?.id;
    const o = find(r.OrderId); log(o, o.status, body.note ?? `Replacement claim ${r.code}: ${r.status}`, `REPLACEMENT_CLAIM_${r.status}`); return delay(claim(r));
  },
  createReplacementClaim(body) {
    const order = find(body.OrderId); if (!order) return fail("Order not found"); if (order.status !== "order_confirmed") return error("Order status does not allow this action");
    if (!auth.has("order.replacement_claim.create") || projects.find(p => Number(p.id) === Number(order.ProjectId))?.bsoStatus !== "IN_PROGRESS") return error("This project cannot be used to submit a replacement claim.");
    if (!["PHYSICAL_REPLACEMENT", "CREDIT"].includes(body.type)) return error("Please select replacement type");
    if (!body.items?.length || new Set(body.items.map(item => item.OrderItemId)).size !== body.items.length) return error("Invalid replacement claim items");
    const items = [];
    for (const [index, item] of body.items.entries()) {
      const ordered = order.Items.find(row => row.id === item.OrderItemId);
      const deliveryLine = order.sampleDelivery?.lines.find(line => line.OrderItemId === item.OrderItemId);
      if (!ordered || !Number.isInteger(item.claimQty) || item.claimQty < 1
        || !getReplacementClaimReasonOptions(ordered.category).some(reason => reason.value === item.reasonCode)
        || (item.Photos?.length ?? item.photoUploadIds?.length ?? 0) > 5) return error("Invalid replacement claim items");
      const limit = replacementClaimLimit(ordered, item.reasonCode, deliveryLine);
      if (item.claimQty > limit) return error(`Claim quantity cannot exceed ${limit} ${ordered.category === "PANEL" ? "pcs" : "units"} for the selected reason.`);
      if (item.useDeliveryNote && !deliveryLine) return error("Delivery note not found for this item.");
      if (item.reasonCode === shortDeliveryReason && !item.useDeliveryNote && !item.Photos?.length && !item.photoUploadIds?.length) {
        return error("Attach the Delivery Note or photo as proof of the shortage.");
      }
      const { useDeliveryNote, ...fields } = item;
      items.push({ ...fields, id: crypto.randomUUID(), approvedQty: 0, displayOrder: index + 1, Photos: item.Photos ?? [],
        DeliveryNote: useDeliveryNote ? { ...deliveryLine, salesOrderNo: order.sampleDelivery.salesOrderNo, planCode: order.sampleDelivery.planCode } : null });
    }
    // Source: backend-feat-166 CreateOrderReplacementClaimUseCase.ts (code is generated only on approval).
    const row = { id: crypto.randomUUID(), OrderId: order.id, code: null, approvalSequence: null, type: body.type, status: "SUBMITTED", createdAt: now(), reviewedAt: null, rejectReason: null, CreatedByAccountId: auth.user?.id, ReviewedByAccountId: null, items };
    replacementClaims.push(row); return delay(claim(row));
  },
};
