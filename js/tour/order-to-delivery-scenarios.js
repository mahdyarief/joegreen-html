import { api } from "../api.js";
import { syncClosedSalesOrders } from "../api/released-sales-orders.js";
import { stagedProductionOutputFailures } from "../mock/bc-production-output.js";
import { on } from "./events.js";
import { orderInformationSteps as info, panelSearchSteps, panelLineSteps, accessoriesStep, selectAccessorySteps, reviewOrderStep, underloadSteps, planningSourceSteps } from "./order-to-delivery.js";
import { delivery, deliveryExample, deliveryPanelLines, adjustableBundle, setupDelivery, startDelivery, setupConfirmationIssue } from "./order-to-delivery-setup.js";
import { master } from "../mock/staging-data.js";

const click = (target, text, done, child) => ({ target, text, act: child ? ["click", child] : ["click"], done });
const check = (target, text) => ({ target, text, act: ["check"], done: { input: true } });
const input = (target, text, value) => typeof value === "function"
  ? { target, text, value, act: ["type"], done: { input: true } }
  : { target, text, act: ["type", String(value)], done: { input: String(value) } };
const event = (name, match) => ({ event: name, match });
const route = path => ({ route: path });
const appear = target => ({ appear: target });
const submitInfo = (text, done) => click("order-information-next", text, done);
const [shortPanel, longPanel] = deliveryPanelLines;
const adjustPlan = { quantity: adjustableBundle.total, bundlePieces: adjustableBundle.planned };
const shortPieces = adjustableBundle.planned - 1;
const extraPieces = adjustableBundle.planned + 1;
const shortReason = "One piece missing at packing";
const orderDetail = (id, customer = false) => `${customer ? "/projects/order-history" : "/orders/order-list-and-tracking"}/${id}`;
const stockDetail = () => `/inventories/inventory-management/${delivery.stockItemId}?search=${encodeURIComponent(delivery.planCode)}`;

function multiLoad({ id, no, title, mode, label, dateMode, checks = false }) {
  const outcome = {
    SPLIT: "Review three orders for the delivery week under one Customer PO base.",
    REPEAT: `Review one order with ${longPanel.quantity} pieces repeated across three loads, for ${3 * longPanel.quantity} pieces total.`,
    COMBINE: `Review one order with the entered total of ${longPanel.quantity} pieces across three loads.`,
  };
  return {
    id, no, title, persona: "Customer", role: "Customer Creator", app: "Web", setup: startDelivery,
    goal: dateMode === "WEEK" ? "Schedule one delivery week and place three separate orders under the customer PO."
      : `Use three loads and check the outcome of ${label} in Review.`,
    steps: [
      info.truck,
      ...(dateMode === "WEEK" ? [check("order-period-WEEK", "Choose Week for the delivery period.")] : []),
      ...(checks ? [
        input("order-delivery-date", "Try {value}, which is before the delivery lead time.", () => delivery.today),
        submitInfo("Click Next. The date must respect the delivery lead time.", event("order:validation", { field: "date" })),
      ] : []),
      input("order-delivery-date", "Set {value} as the start date.", () => dateMode === "WEEK" ? delivery.week : delivery.date),
      ...(checks ? [
        submitInfo("Leave the PO blank and click Next to see the required PO warning.", event("order:validation", { field: "customerPO" })),
        info.po,
        input("order-load-count", "Enter {value}, one load above the project's cap.", () => delivery.maxLoads + 1),
        submitInfo("Click Next to see the cap enforced.", event("order:load-cap-hit")),
      ] : [info.po]),
      input("order-load-count", "Set the number of loads to 3.", 3),
      ...(mode === "COMBINE" ? [] : [check(`order-mode-${mode}`, `Choose ${label}. Review the highlighted load and order counts.`)]),
      info.next,
      ...panelSearchSteps,
      ...(checks ? [
        input("order-panel-length", `Try ${deliveryExample.invalidLength} mm, which is above this product's maximum.`, deliveryExample.invalidLength),
        submitInfo("Continue to see length validation on the panel row.", event("order:validation", { field: "length" })),
      ] : []),
      panelLineSteps(longPanel)[0],
      ...(checks ? [
        input("order-panel-quantity", `Enter ${deliveryExample.overloadQuantity} pieces to exceed the selected truck’s upper limit.`, deliveryExample.overloadQuantity),
        submitInfo("Click Next. The overload must be corrected on the Product step.", event("order:validation", { field: "overload" })),
      ] : []),
      panelLineSteps(longPanel)[1], accessoriesStep, reviewOrderStep,
      { target: "order-place", text: outcome[mode] },
      ...underloadSteps,
    ],
  };
}

async function startCollection(context) {
  await startDelivery(context);
  // Mock only: use the same staged project and activate two of its existing BSO product entries for this chapter.
  const productIds = new Set([deliveryExample.productId, deliveryExample.accessory.id]);
  const project = master.projects.find(row => row.id === deliveryExample.projectId);
  for (const entry of project.allowedProducts) if (productIds.has(entry.ProductMasterId)) entry.selfCollectionEnabled = true;
}
const collection = {
  id: "order-collection-dates", no: "1.11", title: "Self collect panels and accessories on different dates",
  persona: "Customer", role: "Customer Creator", app: "Web", setup: startCollection,
  goal: "Use the project that allows both categories and submit one order with two collection dates.",
  steps: [
    { ...check("order-self-collection", "Turn on Self Collection. The preview enables one panel and one accessory from the staging BSO."), route: "/projects/create-order" },
    info.po,
    input("order-accessory-date", "Set accessory collection to today, {value}. Leave the panel dates blank for this step.", () => delivery.today),
    info.next,
    click("order-set-collection-dates", "Panel selection is locked until both panel dates are set. Open Set collection dates.", appear("order-collection-start")),
    input("order-collection-start", "Set the panel collection date to {value} after the delivery lead time.", () => delivery.date),
    input("order-collection-end", "Use {value} for the end of panel collection as well.", () => delivery.date),
    info.next, ...panelSearchSteps, ...panelLineSteps(shortPanel),
    accessoriesStep, ...selectAccessorySteps, reviewOrderStep,
    click("order-place", "Place the self-collection order.", route("/projects/order-history")),
  ],
};

function bcIssue(id, no, title, issue, errorCode, resolution) {
  return {
    id, no, title, persona: "Sales / Admin", role: "Admin", app: "Web", setup: setupConfirmationIssue(issue), start: () => orderDetail(delivery.orderId),
    goal: resolution,
    steps: [
      click("order-approve", "Open order confirmation.", event("order:approval-opened")),
      { ...click("order-approve-submit", "Send the confirmation and review the Business Central response.", event("order:approval-blocked", { code: errorCode })), waitMs: 15000 },
    ],
  };
}

const revision = {
  id: "order-revision-request", no: "1.12", title: "Request a correction before customer approval",
  persona: "Customer Approver", role: "Customer Approver", app: "Web",
  setup: setupDelivery("created"), start: () => orderDetail(delivery.orderId, true),
  goal: "Reject the submitted order with a reason so the creator can revise it.",
  steps: [
    click("order-revise", "Open Revise on the submitted order.", appear("order-revise-reason")),
    input("order-revise-reason", "Enter what the creator needs to correct.", "Check the requested delivery date"),
    click("order-revise-save", "Save the reason and verify that the order is returned for revision.", event("order:revision-requested")),
  ],
};

const draft = {
  id: "planning-draft-resume", no: "1.17", title: "Save and reopen a planning draft",
  persona: "Planner", role: "Admin", app: "Web", setup: setupDelivery("released"),
  goal: "Save the released order line in a draft and reopen it before processing.",
  steps: [
    ...planningSourceSteps,
    { ...click("planning-save-draft", "Save the draft from Select Sources.", event("planning:draft-saved")),
      prepare: () => on("planning:draft-saved", row => { delivery.draftId = row.id; }) },
    click("nav-inventories-production-planning", "Return to the planning list.", route("/inventories/production-planning")),
    click(() => `planning-edit-${delivery.draftId}`, "Reopen the saved draft and check that the Sales Order line is still selected.", route(/production-planning\/[^/?]+\/edit/)),
  ],
};

const mobileStockIn = code => [
  { ...click("mobile-stock-in", "Open Stock In.", route("/stock-in")), route: "/home" },
  input("mobile-scan-code", "Enter bundle code {value}.", code),
  click("mobile-scan-add", "Add the bundle.", event("scan:ok", { flow: "stock-in" }), "button"),
  click("mobile-alert-0", "Acknowledge the scan.", event("mobile:alert-closed", { title: "Success" })),
];
const mobileReview = click("mobile-scan-review", "Open Review Stock In.", route("/stock-in/review"), "button");
const mobileSubmit = [
  click("mobile-stock-confirm", "Confirm Stock In and review the receipt.", appear("mobile-receipt-done"), "button"),
  click("mobile-receipt-done", "Close the completed Stock In receipt.", event("stock:receipt-closed", { flow: "stock-in", success: true }), "button"),
];

function quantityCase(id, no, actual) {
  const isShort = actual < adjustableBundle.planned;
  return {
    id, no, title: isShort ? "Stock in a short bundle" : "Stock in a bundle with extra pieces",
    persona: "Packer", role: "Loading Team", app: "Mobile", setup: setupDelivery("plan", adjustPlan),
    ...(isShort ? { next: "planning-shortfall-monitor", handoff: () => delivery } : {}),
    goal: isShort ? `Stock ${shortPieces} pieces from a ${adjustableBundle.planned}-piece QR and return one piece to its Sales Order.`
      : `Stock ${extraPieces} pieces from a ${adjustableBundle.planned}-piece QR. The extra piece affects stock only.`,
    steps: [
      ...mobileStockIn(() => delivery.adjustableCode), mobileReview,
      click("stock-change-quantity", "Open Adjust quantity to compare planned and packed pieces.", { toggle: { open: true } }),
      input("stock-actual-pcs", `Compare the ${adjustableBundle.planned} planned pieces with the actual bundle. Enter ${actual} packed pieces.`, actual),
      input("stock-quantity-reason", "Record the reason for the corrected count.", isShort ? shortReason : "One extra piece packed"),
      ...mobileSubmit,
    ],
  };
}

const scannerValidation = {
  id: "stock-scan-validation", no: "1.20", title: "Reject unknown and duplicate QR codes",
  persona: "Packer", role: "Loading Team", app: "Mobile", setup: setupDelivery("plan"),
  goal: "See why an unknown QR and a duplicate are rejected before a Stock In submission.",
  steps: [
    { ...click("mobile-stock-in", "Open Stock In.", route("/stock-in")), route: "/home" },
    input("mobile-scan-code", "Enter an unknown label.", "UNKNOWN"),
    click("mobile-scan-add", "Try to add it.", appear("mobile-alert-0"), "button"),
    click("mobile-alert-0", "Read and close the Bundle not found message.", event("mobile:alert-closed", { title: "Error" })),
    ...mobileStockIn(() => delivery.bundleCode).slice(1),
    input("mobile-scan-code", "Enter the same bundle code again.", () => delivery.bundleCode),
    click("mobile-scan-add", "Try to add the bundle a second time.", appear("mobile-alert-0"), "button"),
    click("mobile-alert-0", "Close Duplicate Scan. The draft contains one eligible bundle and stock is unchanged.", event("mobile:alert-closed", { title: "Duplicate Scan" })),
  ],
};

const retry = {
  id: "stock-production-output-retry", no: "1.21", title: "Retry a failed BC production output",
  persona: "Admin", role: "Admin", app: "Web", start: stockDetail,
  goal: "Retry the output against the original Production Order without posting stock again.",
  async setup(context) {
    await setupDelivery("plan")(context);
    const bundle = await api.stock.lookupBundle(delivery.bundleCode);
    stagedProductionOutputFailures.add(bundle.id);
    await api.stock.submitMovement("IN", [bundle.id], context.user);
  },
  steps: [click("stock-retry-bc", "The Stock In is recorded, and the BC production output failed. Retry the posting and wait for Success.", appear("stock-bc-success"))],
};

const undo = {
  id: "stock-movement-undo", no: "1.22", title: "Undo an incorrect scan",
  persona: "Admin", role: "Admin", app: "Web", start: stockDetail,
  goal: "Return a bundle scanned out by mistake. A Stock In already posted to Business Central can no longer be undone.",
  async setup(context) {
    await setupDelivery("stocked")(context);
    const bundle = await api.stock.lookupBundle(delivery.bundleCode);
    if (bundle.status === "IN_STOCK") await api.stock.submitMovement("OUT", [bundle.id], context.user);
  },
  steps: [
    click("stock-undo", "This bundle was stocked out by mistake. Open Undo to review the projected balance.", appear("stock-undo-reason")),
    input("stock-undo-reason", "Choose Wrong item scanned.", "WRONG_ITEM_SCANNED"),
    click("stock-post-undo", "Post Undo and check the updated stock and history.", event("stock:undone")),
  ],
};

const shortfall = {
  id: "planning-shortfall-monitor", no: "1.23", title: "Trace one returned piece in the Planning Monitor",
  persona: "Planner", role: "Admin", app: "Web", start: () => `/inventories/sales-order-planning-monitor/${delivery.orderId}`,
  goal: "See the previous allocation, the piece returned at Stock In, and the remaining quantity to plan.",
  async setup(context) {
    await setupDelivery("plan", adjustPlan)(context);
    const bundle = await api.stock.lookupBundle(delivery.adjustableCode);
    if (bundle.status === "QR_GENERATED") {
      const receipt = await api.stock.submitMovement("IN", [bundle.id], context.user, {
        [bundle.id]: { piecesCount: shortPieces, reason: shortReason },
      });
      if (receipt.successCount !== 1) throw new Error("The demo short bundle could not be stocked in.");
    } else if (bundle.status !== "IN_STOCK" || bundle.piecesCount !== shortPieces) {
      throw new Error("Stock in the short bundle before reviewing its Sales Order allocation.");
    }
  },
  steps: [click("monitor-expand-all", `Expand the allocations. Compare ${adjustableBundle.total} planned pieces, one returned, and ${adjustableBundle.total - 1} still planned.`, appear("monitor-allocation"))],
};

const closedOrder = {
  id: "order-closed-audit", no: "1.24", title: "Review the audit history of a closed Sales Order",
  persona: "Sales", role: "Admin", app: "Web", start: () => "/orders/order-list-and-tracking?status=order_closed",
  goal: "Find a Sales Order closed by BC sync and open its read-only record.",
  async setup(context) {
    await setupDelivery("released")(context);
    syncClosedSalesOrders([delivery.so]);
  },
  steps: [click(() => `order-link-${delivery.orderId}`, "Open the Closed order and check Closed in Business Central in the Order Log.", appear("order-log"))],
};

const scanHistory = {
  id: "stock-scan-history", no: "1.25", title: "Trace a bundle in Scan History",
  persona: "Admin", role: "Admin", app: "Web", setup: setupDelivery("stocked"),
  goal: "Find the bundle code, actor, quantity and plan reference in Scan History.",
  steps: [
    { ...click("stock-scan-history", "Open Scan History for today's scan date.", route("/inventories/stock-management/scan-report")),
      route: "/inventories/inventory-management" },
    { target: () => `scan-history-bundle-${delivery.bundleCode}`, value: () => delivery.bundleCode,
      text: "Find {value} and check the recorded user, plan reference and pieces. Admin can filter this history by user and date." },
  ],
};

const webQuantity = {
  id: "stock-web-quantity", no: "1.26", title: "Block a web Stock In adjustment without a reason",
  persona: "Admin", role: "Admin", app: "Web", setup: setupDelivery("plan", adjustPlan),
  goal: "Change packed pieces without a reason and see the Summary hold Confirm. Stock and the Sales Order allocation stay unchanged.",
  steps: [
    { ...click("stock-web-create", "Open the Create menu in Stock Management.", event("stock:web-menu")), route: "/inventories/inventory-management" },
    click("stock-web-in", "Choose Stock In.", appear("stock-web-scan")),
    input("stock-web-scan", "Enter the plan bundle code {value}.", () => delivery.adjustableCode),
    click("stock-web-scan", "Scan the plan bundle.", event("stock:web-scan-added"), "button"),
    click("stock-web-next", "Open Summary to review the selected bundle.", event("stock:web-summary")),
    click("stock-adjust-quantity", "Open Adjust quantity.", { toggle: { open: true } }),
    input("stock-actual-pcs", `Record ${shortPieces} packed pieces.`, shortPieces),
    // No receipt this time: S6 keeps Confirm locked while the reason is blank, so the step is done once the note is shown.
    { target: "stock-in-reason-error", text: "Leave the reason blank. Confirm stays locked and the Summary explains that a reason is required; no receipt appears and stock does not change." },
  ],
};

export const orderToDeliveryScenarios = [
  // ORD-05 (2026-12-19): the ids of 1.8 and 1.9 keep the old names because saved progress and links use them.
  multiLoad({ id: "order-bulk-week", no: "1.8", title: "Validate an order and submit a weekly Duplicate Order", label: "Duplicate Order", mode: "SPLIT", dateMode: "WEEK", checks: true }),
  multiLoad({ id: "order-duplicate-loads", no: "1.9", title: "Place a Bulk Order with the same panels in every load", label: "Bulk Order", mode: "REPEAT" }),
  multiLoad({ id: "order-individual-loads", no: "1.10", title: "Enter the combined quantities for individual loads", label: "Individual loads", mode: "COMBINE" }),
  collection, revision,
  bcIssue("order-bc-shortage", "1.13", "Review a BC quantity shortage", "quantity_shortage", "ORDER_BSO_QUANTITY_INSUFFICIENT",
    "Compare requested and available quantities. Resolve the shortage before confirming the order."),
  bcIssue("order-bc-line-mapping", "1.14", "Review an unmapped BSO line", "line_mapping_required", "ORDER_BSO_LINE_MAPPING_REQUIRED",
    "Identify the unmapped order item so the item and BSO data can be corrected and synchronized."),
  bcIssue("order-bc-unavailable", "1.15", "Handle an unavailable BC availability check", "availability_check_failed", "ORDER_BSO_AVAILABILITY_CHECK_FAILED",
    "Recognize a retryable availability error while the order remains pending."),
  bcIssue("order-bc-failed", "1.16", "Handle a failed BC order confirmation", "fail", "BC_CONFIRMATION_FAILED",
    "Review the failed asynchronous confirmation. The order stays pending with no released Sales Order."),
  draft,
  quantityCase("stock-short-quantity", "1.18", shortPieces), quantityCase("stock-extra-quantity", "1.19", extraPieces),
  scannerValidation, retry, undo, shortfall, closedOrder, scanHistory, webQuantity,
];
