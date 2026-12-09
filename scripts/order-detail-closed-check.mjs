// ORD-07.4 + PRD-02.3 browser acceptance. Run with the HTTP server on port 5599.
// ORD-07.4: the order detail shows the panel collection period and the accessory
// collection date when a self-collection order has both categories. The fixture is
// a mock-only order created through the mock API (project H038/04 customer; its
// panel + accessory products get selfCollectionEnabled flipped in-page only,
// mirroring the real Project Management self-collection setting).
// PRD-02.3: a simulated BC close (syncClosedSalesOrders) removes the SO from the
// monitor and planning sources while the order stays listed as Closed, read-only,
// with its history (a closed log row) retained.
import assert from "node:assert/strict";
import { launch } from "./cdp.mjs";

const OUT = process.env.JG_ORDER_DETAIL_SCREENSHOT_DIR ?? "/tmp";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const page = await launch({ width: 1440, height: 900 });
try {
  await page.login(); // admin@joegreen.test (js/mock/users.js)

  // ---- ORD-07.4: detail shows panel collection period + accessory collection date ----
  const fixture = await page.evaluate(async () => {
    const { api } = await import("/js/api.js");
    const { auth } = await import("/js/auth.js");
    const { users } = await import("/js/mock/users.js");
    const { projects } = await import("/js/mock/projects.js");
    const customer = users.find((u) => u.permissionType === "EXTERNAL" && u.projectIds?.length);
    const projectId = customer.projectIds[0];
    auth.save(customer, projectId);
    const config = await api.orders.config();
    const catalog = (await api.orders.availableProducts({ projectId, pageSize: 100 })).data;
    const panel = catalog.find((p) => p.category === "PANEL");
    const accessory = catalog.find((p) => p.category === "ACCESSORY");
    if (!panel || !accessory) return { missing: true };
    // Mock only: enable self collection for these two real products in this page
    // session (the shipped mock has no project with both categories enabled).
    const project = projects.find((p) => p.id === projectId);
    project.allowedProducts.forEach((e) => { if (e.ProductMasterId === panel.id || e.ProductMasterId === accessory.id) e.selfCollectionEnabled = true; });
    const { orders: [order] } = await api.orders.create({
      ProjectId: projectId, fulfillmentMethod: "SELF_COLLECTION", customerPoBase: "ORD0704-QA",
      deliveryStartDate: config.earliestDeliveryDate, deliveryEndDate: config.earliestDeliveryDate,
      accessoryCollectionDate: config.currentDateBusiness,
      items: [
        { ProductMasterId: panel.id, lengthMm: panel.minLengthMm, quantity: 1 },
        { ProductMasterId: accessory.id, quantity: 2 },
      ],
    });
    const saved = await api.orders.get(order.id);
    auth.save(users[0]); // back to admin for the detail page
    return { id: order.id, orderCode: order.orderCode, panelDate: saved.deliveryStartDate, accessoryDate: saved.accessoryCollectionDate };
  });
  assert(!fixture.missing, "project has a self-collection panel and accessory product");
  assert(fixture.panelDate && fixture.accessoryDate, "fixture dates read back from the API");

  await page.evaluate(`location.hash = "#/orders/order-list-and-tracking/${fixture.id}"`);
  await page.waitForSelector("[data-tour=\"order-log\"]", 30000);
  await sleep(500);
  const detailText = await page.text("main");
  assert.match(detailText, /PANEL COLLECTION PERIOD/, "panel collection period shown");
  assert.match(detailText, /ACCESSORY COLLECTION DATE/, "accessory collection date shown");
  assert(!detailText.includes("Shipping Address"), "self-collection detail hides shipping address");
  await page.screenshot(`${OUT}/ord074-detail.png`, { fullPage: false });
  console.log("PASS order detail shows panel collection period and accessory collection date (ORD-07.4)");

  // ---- PRD-02.3: simulated BC close hides the SO from processing, keeps the order Closed ----
  const closed = await page.evaluate(async () => {
    const { api } = await import("/js/api.js");
    const { syncClosedSalesOrders } = await import("/js/api/released-sales-orders.js");
    const so17 = "SO-C015/03/2026/12/000001"; // staging sample, js/mock/staging-data.js (SO id 17)
    const before = (await api.salesOrderPlanningMonitors.list({ search: so17 })).meta.total;
    syncClosedSalesOrders([so17]);
    syncClosedSalesOrders([so17]); // sync is idempotent: one closed log row
    const monitor = (await api.salesOrderPlanningMonitors.list({ search: so17 })).meta.total;
    const candidates = await api.productionPlannings.salesOrderCandidates({ search: so17 });
    const order = (await api.orders.list({ status: "order_closed", pageSize: 100 })).data.find((o) => o.bcSalesOrderNo === so17);
    const detail = order ? await api.orders.get(order.id) : null;
    const logs = order ? (await api.orders.listLogs(order.id)).data.filter((l) => l.toStatus === "order_closed") : [];
    return { before, monitor, candidates: candidates.meta.total, closedOrder: order ? { id: order.id, code: order.orderCode, status: order.status, canEdit: order.permissions.canEdit, canReview: order.permissions.canReview, canCancel: order.permissions.canCancel } : null, detailStatus: detail?.status ?? null, closedLogNotes: logs.map((l) => l.note) };
  });
  assert.equal(closed.before, 1, "SO-C015 is listed in the monitor before the BC close");
  assert.equal(closed.monitor, 0, "closed SO hidden from the monitor");
  assert.equal(closed.candidates, 0, "closed SO hidden from planning sources");
  assert(closed.closedOrder, "order still listed with Closed status");
  assert.equal(closed.closedOrder.status, "order_closed");
  assert.equal(closed.closedOrder.canEdit, false, "closed order is read-only (edit)");
  assert.equal(closed.closedOrder.canReview, false, "closed order is read-only (review)");
  assert.equal(closed.closedOrder.canCancel, false, "closed order is read-only (cancel)");
  assert.deepEqual(closed.closedLogNotes, ["Closed in Business Central"], "sync twice keeps exactly one closed history entry");

  // Order List filter shows the Closed order; detail + history stay readable.
  await page.evaluate(`location.hash = "#/orders/order-list-and-tracking?status=order_closed"`);
  await sleep(1200);
  const listText = await page.text("main");
  assert.match(listText, /Closed/, "status filter lists the Closed order");
  await page.evaluate(`location.hash = "#/orders/order-list-and-tracking/${closed.closedOrder.id}"`);
  await page.waitForSelector("[data-tour=\"order-log\"]", 30000);
  await sleep(500);
  const closedDetail = await page.text("main");
  assert.match(closedDetail, /Closed/, "detail shows the Closed badge");
  assert.match(closedDetail, /Closed in Business Central/, "history keeps the BC close entry");
  assert(!/Make Order|Approve order|Cancel order/i.test(closedDetail), "closed detail offers no mutating actions");
  await page.screenshot(`${OUT}/prd023-closed.png`, { fullPage: false });
  console.log("PASS BC-closed SO leaves monitor/planning; order stays Closed and read-only with history (PRD-02.3)");

  assert.deepEqual(page.errors, []);
  console.log("PASS order detail collection + BC-closed SO browser check (ORD-07.4, PRD-02.3)");
} finally {
  await page.close();
}
