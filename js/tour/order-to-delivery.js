import { api } from "../api.js";
import { emit, on } from "./events.js";
import { formatLaneLabel } from "../lib/lane-label.js";
import { delivery, deliveryExample as example, captureReleasedOrder, setupDelivery, startDelivery } from "./order-to-delivery-setup.js";
import { cuttingExample, setupCuttingList } from "./cutting-list-setup.js";

const planning = "/inventories/production-planning";
const orderDetail = (customer = false) => `${customer ? "/projects/order-history" : "/orders/order-list-and-tracking"}/${delivery.orderId}`;
const saveProgress = () => delivery;
const mobilePlan = /^\/planning\/[^/?]+$/;
const [shortPanel, longPanel] = cuttingExample.panelLines;

const click = (target, text, done, route) => ({ target, text, act: ["click"], done, ...(route ? { route } : {}) });
const clickButton = (target, text, done) => ({ ...click(target, text, done), act: ["click", "button"] });
const choose = (target, text) => ({ target, text, act: ["check"], done: { input: true } });
const type = (target, text, value) => typeof value === "function"
  ? { target, text, value, act: ["type"], done: { input: true } }
  : { target, text, act: ["type", String(value)], done: { input: String(value) } };
const event = (name, match) => ({ event: name, match });
const route = path => ({ route: path });
const appear = target => ({ appear: target });

export const planningSourceSteps = [
  { ...type("planning-date", "Use {value} as the production due date.", () => delivery.date), route: `${planning}/add` },
  { ...type("planning-shift", "Select Night in the Shift field.", cuttingExample.shift), done: event("planning:shift-selected", { shift: cuttingExample.shift }) },
  click("planning-pick-so", "Open Select Sales Orders for released lines due on or before this date.", appear("planning-so-search")),
  type("planning-so-search", "Search for the confirmed Sales Order {value}.", () => delivery.so),
  choose(() => `planning-so-pick-${delivery.orderId}`, "Tick the matching Sales Order."),
  click("planning-so-add", "Add its order lines.", event("planning:sources-added")),
];

const stockSteps = flow => [
  click(`mobile-${flow}`, `Open ${flow === "stock-in" ? "Stock In" : "Stock Out"}.`, route(`/${flow}`)),
  type("mobile-scan-code", "Enter the code from the plan label: {value}.", () => delivery.bundleCode),
  clickButton("mobile-scan-add", "Add the bundle. You can also scan its QR with the scanner.", event("scan:ok", { flow })),
  click("mobile-alert-0", "Acknowledge the scan result.", event("mobile:alert-closed", { title: "Success" })),
  clickButton("mobile-scan-review", "Review the scanned bundle and its pieces.", route(`/${flow}/review`)),
  clickButton("mobile-stock-confirm", "Confirm the movement and review the receipt.", appear("mobile-receipt-done")),
  clickButton("mobile-receipt-done", "When the bundle shows Completed, click Done.", event("stock:receipt-closed", { flow, success: true })),
];

export const orderToDelivery = [
  { id: "order-create", no: "1.1", title: "Customer creates an order", persona: "Customer", role: "Customer Creator", app: "Web",
    goal: "Submit a delivery order with a customer PO and two lengths of the same panel from the project catalog.",
    next: "order-approve", setup: startDelivery, handoff: saveProgress,
    steps: [
      { ...choose(`order-truck-${example.truckId}`, "Select the first Standard truck. Its weight range is shown on the truck tile."), route: "/projects/create-order" },
      type("order-delivery-date", "Choose {value} as the Day delivery date. Lead time and blackout dates come from Delivery Calendar.", () => delivery.date),
      type("order-customer-po", `Enter ${example.po} as the required Customer PO Number.`, example.po),
      click("order-information-next", "Click Next. The project limits the number of loads you can request.", event("order:step", { key: "product" })),
      type("order-catalog-search", `Search for ${example.productName} in the project's panel catalog.`, example.productName),
      click("order-add-panel", "Add XS Panel 2 from the project's allowed panel types.", event("order:panel-selected")),
      type("order-panel-length", `Enter ${shortPanel.lengthMm} mm. The allowed lengths come from Product Master.`, shortPanel.lengthMm),
      type("order-panel-quantity", `Enter ${shortPanel.quantity} pieces for the ${shortPanel.lengthMm} mm row.`, shortPanel.quantity),
      click("order-add-panel", `Add ${example.productName} again to order the same Product ID in another length.`, event("order:panel-selected")),
      type("order-panel-length-2", `Enter ${longPanel.lengthMm} mm on the second row.`, longPanel.lengthMm),
      type("order-panel-quantity-2", `Enter ${longPanel.quantity} pieces for the ${longPanel.lengthMm} mm row.`, longPanel.quantity),
      click("order-information-next", "Continue to Accessories.", event("order:step", { key: "accessories" })),
      click("order-information-next", "Continue to Review with the selected panels.", event("order:step", { key: "review" })),
      choose("order-underload", "This load is below the truck's range. Acknowledge the additional-charges notice."),
      click("order-place", "Place the order to open the under-load confirmation.", appear("order-proceed-underload")),
      { ...click("order-proceed-underload", "Click Proceed Anyway to submit the order and return to Order History.", route("/projects/order-history")),
        prepare: () => on("order:created", order => { delivery.orderId = order.id; }) },
    ] },
  { id: "order-approve", no: "1.2", title: "Customer approver reviews the order", persona: "Customer Approver", role: "Customer Approver", app: "Web",
    goal: "Approve the submitted order and send it to Sales/Admin.",
    next: "plan", setup: setupDelivery("created", cuttingExample), start: () => orderDetail(true), handoff: saveProgress,
    steps: [
      click("order-approve", "Review the order and click Approve.", event("order:approval-opened")),
      click("order-approve-submit", "Confirm approval. The order is sent to Sales/Admin for Business Central confirmation.", event("order:approved")),
    ] },
  { id: "plan", no: "1.3", title: "Confirm the order and plan its released lines", persona: "Sales / Planner", role: "Admin", app: "Web",
    goal: "Confirm the Sales Order in BC and allocate both lengths of the same Product ID to one lane.",
    next: "print", setup: setupDelivery("sent", cuttingExample), start: orderDetail, handoff: saveProgress,
    steps: [
      click("order-approve", "Click Confirm as Admin after reviewing the customer's approved order.", event("order:approval-opened")),
      { ...click("order-approve-submit", "Confirm and wait for Business Central to assign the Sales Order number. The released Sales Order becomes available in Planning.", event("journey:so-released")), waitMs: 15000,
        prepare: () => on("order:confirmed", async () => { await captureReleasedOrder(api); emit("journey:so-released"); }) },
      click("nav-group-plans", "Open Plan Management in the sidebar.", event("nav:group-opened", { path: "/plans" })),
      click("nav-inventories-production-planning", "Open Production Planning. Each plan shows its products, lengths and quantities in the list.", route(planning)),
      click("planning-create", "Start a production plan.", route(`${planning}/add`)),
      ...planningSourceSteps,
      click("planning-next", `Check the ${shortPanel.lengthMm} mm and ${longPanel.lengthMm} mm order lines, then continue to Auto Bundle.`, event("planning:step", { step: 1 })),
      click("planning-auto-bundle", "Generate the bundles using the product's pieces-per-bundle range.", event("planning:bundled")),
      click("planning-next", "Continue to Auto Lane.", event("planning:step", { step: 2 })),
      type("planning-yard", `Select ${cuttingExample.yardCode}. A plan uses one yard and shift.`, cuttingExample.yardId),
      click("planning-select-lanes", "Open Select Lanes for this Product ID. Each available lane can be assigned one Product ID for the selected date and shift.", appear("planning-apply-lanes")),
      choose(`planning-lane-${cuttingExample.laneCode}`, `Select lane ${formatLaneLabel(cuttingExample.laneCode, cuttingExample.yardCode)}. The selected order fits in its available capacity.`),
      click("planning-apply-lanes", "Apply the selected lane.", event("planning:lanes-selected")),
      click("planning-auto-lane", `Allocate both lengths in the same lane. The ${longPanel.lengthMm} mm bundle goes first.`, event("planning:allocated")),
      click("planning-next", "Continue to the Summary and review pieces, bundles and concrete volume.", event("planning:step", { step: 3 })),
      { target: "planning-packing-instruction", text: "Leave the packing instruction blank for Standard. The plan allocates one 12-piece bundle and one QR for each length. Click Next to continue." },
      click("planning-submit", "Open the submission dialog.", appear("planning-process")),
      { ...click("planning-process", "Process the plan to generate one QR per bundle.", event("planning:processed")),
        prepare: () => on("planning:processed", plan => { delivery.planId = plan.id; delivery.planCode = plan.code; }) },
    ] },
  { id: "print", no: "1.4", title: "Review the cutting and packing lists", persona: "Planner", role: "Admin", app: "Web",
    goal: "Review five Product IDs across seven lanes, then check rows with several bundles and different pieces per bundle.",
    next: "stock-in", setup: setupCuttingList, start: () => `${planning}/${delivery.planId}`, handoff: saveProgress,
    steps: [
      click("planning-cutting-list", "Review the lane, products and pieces in the plan, then open Cutting List for this yard and shift.", appear("cutting-results")),
      { target: "cutting-results", text: `Find ${example.productName} on ${formatLaneLabel(cuttingExample.laneCode, cuttingExample.yardCode)}. The ${longPanel.lengthMm} mm row comes before ${shortPanel.lengthMm} mm. Click Next to continue.` },
      click("planning-view-packing", "Open Packing List for the same yard and shift.", appear("packing-results")),
      { target: "packing-results", text: "Find X3 Panel 6 at 500 mm. Pack two bundles of 12 pieces and one of 4 pieces. View bundles shows the three QR codes. Click Next to continue." },
      { target: "packing-special-instruction", text: "XS Panel 3 at 3,000 mm has a special instruction to set its four-piece stock bundle aside for replacement of broken panels. Click Next to finish." },
    ] },
  { id: "stock-in", no: "1.5", title: "Scan a plan bundle into stock", persona: "Packer", role: "Warehouse", app: "Mobile",
    goal: "Stock in one of the plan's two bundles and check the movement receipt.",
    next: "plan-report", setup: setupDelivery("plan", cuttingExample), start: () => "/home", handoff: saveProgress,
    steps: [
      click("mobile-tab-planning", "Open Planning to find the plan processed on the web.", route("/planning")),
      type("mobile-plan-search", "Find plan {value}.", () => delivery.planCode),
      click(() => `mobile-plan-${delivery.planId}`, "Open the plan to see its QR bundles and Stock In progress.", route(mobilePlan)),
      click("mobile-back", "Return to the Planning list.", route("/planning")),
      click("mobile-tab-home", "Go to Home.", route("/home")),
      ...stockSteps("stock-in"),
    ] },
  { id: "plan-report", no: "1.6", title: "Validate the lane and return unused pieces", persona: "Planner", role: "Admin", app: "Web",
    goal: "Compare the mobile scan with the plan, then invalidate the unused QR and release its pieces back to planning.",
    next: "stock-out", setup: setupDelivery("stocked", cuttingExample), handoff: saveProgress,
    start: () => `/inventories/production-plan-report?${new URLSearchParams({ productionDueDate: delivery.date, shift: cuttingExample.shift, yard: cuttingExample.yardId })}`,
    steps: [
      click(() => `plan-report-plan-${delivery.planId}-${cuttingExample.laneCode}`, "Open the plan from L02 to see Stock In & Validation for that lane.", appear("planning-validate")),
      click("planning-validate", "One bundle is stocked in and one is outstanding. Open Validate Lane.", appear("planning-validate-note")),
      type("planning-validate-note", "Enter why the outstanding bundle will not be stocked in.", example.laneNote),
      click("planning-validate-submit", "Confirm. The unused QR becomes invalid, and its pieces are returned to the Sales Order.", event("planning:lane-validated")),
    ] },
  { id: "stock-out", no: "1.7", title: "Scan the plan bundle out for delivery", persona: "Picker", role: "Warehouse", app: "Mobile",
    goal: "Scan out the stocked bundle. The delivery order and picking list are handled in Business Central.",
    setup: setupDelivery("validated", cuttingExample), start: () => "/home", steps: [
      click("mobile-stock-out", "Open Stock Out.", route("/stock-out")),
      type("mobile-scan-code", "Try the unused QR {value} that was cancelled by lane validation.", () => delivery.unusedCode),
      clickButton("mobile-scan-add", "Add the code and read the invalid-status message.", appear("mobile-alert-0")),
      click("mobile-alert-0", "Acknowledge the message. The cancelled QR does not add any stock to the shipment.", event("mobile:alert-closed", { title: "Invalid Status" })),
      ...stockSteps("stock-out").slice(1),
    ],
  },
];
