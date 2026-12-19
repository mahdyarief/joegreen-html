import { api } from "../api.js";
import { emit, on } from "./events.js";
import { formatLaneLabel } from "../lib/lane-label.js";
import { delivery, deliveryExample as example, deliveryPanelLines, captureReleasedOrder, setupDelivery, startDelivery } from "./order-to-delivery-setup.js";

const planning = "/inventories/production-planning";
const orderDetail = (customer = false) => `${customer ? "/projects/order-history" : "/orders/order-list-and-tracking"}/${delivery.orderId}`;
const saveProgress = () => delivery;
const mobilePlan = /^\/planning\/[^/?]+$/;
const [shortPanel, longPanel] = deliveryPanelLines;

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
  { ...type("planning-shift", `Use the ${example.shift === "DAY" ? "Day" : "Night"} shift for this plan.`, example.shift) },
  { ...type("planning-yard", `Select ${example.yardCode}. A plan uses one yard and shift.`, example.yardId) },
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

export const orderInformationSteps = {
  truck: { ...choose(`order-truck-${example.truckId}`, `For staging project ${example.projectCode}, select its recorded Standard truck. This walkthrough creates a local delivery order.`), route: "/projects/create-order" },
  date: type("order-delivery-date", "Choose {value} as the Day delivery date. Lead time and blackout dates come from System Settings.", () => delivery.date),
  po: type("order-customer-po", `Enter ${example.po} as the sample Customer PO Number.`, example.po),
  next: click("order-information-next", "Continue to Panel.", event("order:step", { key: "product" })),
};
export const panelSearchSteps = [
  type("order-catalog-search", `Search for ${example.productCode}, ${example.productName}, in the project catalog.`, example.productCode),
  click(`order-add-panel-${example.productId}`, "Add the panel from the project’s allowed products.", event("order:panel-selected")),
];
export function panelLineSteps(line, suffix = "") {
  return [
    type("order-panel-length" + suffix, `Enter ${line.lengthMm} mm, the length of staging item ${line.itemCode}.`, line.lengthMm),
    type("order-panel-quantity" + suffix, `Enter ${line.quantity} pieces for this length.`, line.quantity),
  ];
}
export const selectAccessorySteps = [
  type("order-catalog-search", `Search for ${example.accessory.code}, ${example.accessory.name}, on the same project BSO.`, example.accessory.code),
  { ...choose(`order-accessory-${example.accessory.id}`, "Select the accessory. Keep the default quantity of one."),
    done: event("order:accessory-selected", { id: example.accessory.id }) },
];
export const reviewOrderStep = click("order-information-next", "Continue to Review and verify the items and dates.", event("order:step", { key: "review" }));
export const accessoriesStep = click("order-information-next", "Continue to Accessories.", event("order:step", { key: "accessories" }));
export const underloadSteps = [
  choose("order-underload", "Acknowledge the additional charges for a load below the truck’s range."),
  click("order-place", "Place the order to open the under-load confirmation.", appear("order-proceed-underload")),
  { ...click("order-proceed-underload", "Click Proceed Anyway to submit the order and return to Order History.", route("/projects/order-history")),
    prepare: () => on("order:created", order => { delivery.orderId = order.id; }) },
];

export const orderToDelivery = [
  { id: "order-create", no: "1.1", title: "Customer creates an order", persona: "Customer", role: "Customer Creator", app: "Web",
    goal: "Submit a Day delivery order using two panel lengths, an accessory and the staging project’s delivery address.",
    next: "order-approve", setup: startDelivery, handoff: saveProgress,
    steps: [
      ...Object.values(orderInformationSteps),
      ...panelSearchSteps, ...panelLineSteps(shortPanel),
      click(`order-add-panel-${example.productId}`, "Add a second row for the same Product ID.", event("order:panel-selected")),
      ...panelLineSteps(longPanel, "-2"),
      accessoriesStep, ...selectAccessorySteps, reviewOrderStep,
      { target: "order-edit-shipping", text: `Check the staged ship-to contact, delivery address, and postal code ${example.postalCode} under Shipping Address.` },
      ...underloadSteps,
    ] },
  { id: "order-approve", no: "1.2", title: "Customer approver reviews the order", persona: "Customer Approver", role: "Customer Approver", app: "Web",
    goal: "Approve the submitted order and send it to Sales/Admin.",
    next: "plan", setup: setupDelivery("created"), start: () => orderDetail(true), handoff: saveProgress,
    steps: [
      click("order-approve", "Review the order and click Approve.", event("order:approval-opened")),
      click("order-approve-submit", "Confirm approval. The order is sent to Sales/Admin for Business Central confirmation.", event("order:approved")),
    ] },
  { id: "plan", no: "1.3", title: "Confirm the order and plan its released lines", persona: "Sales / Planner", role: "Admin", app: "Web",
    goal: "Confirm the Sales Order in BC and allocate both lengths of the same Product ID to one lane.",
    next: "print", setup: setupDelivery("sent"), start: orderDetail, handoff: saveProgress,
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
      click("planning-select-lanes", "Open Select Lanes for this Product ID. Each available lane can be assigned one Product ID for the selected date and shift.", appear("planning-apply-lanes")),
      choose(`planning-lane-${example.laneCode}`, `Select lane ${formatLaneLabel(example.laneCode, example.yardCode)}. The selected order fits in its available capacity.`),
      click("planning-apply-lanes", "Apply the selected lane.", event("planning:lanes-selected")),
      click("planning-auto-lane", `Allocate both lengths in the same lane. The ${longPanel.lengthMm} mm bundle goes first.`, event("planning:allocated")),
      click("planning-next", "Continue to the Summary and review pieces, bundles and concrete volume.", event("planning:step", { step: 3 })),
      { target: "planning-packing-instruction", text: `Check the packing option for each line (it starts with the one that fits the bundle size). Check ${shortPanel.quantity} pcs at ${shortPanel.lengthMm} mm and ${longPanel.quantity} pcs at ${longPanel.lengthMm} mm. Each bundle gets its own QR.` },
      click("planning-submit", "Open the submission dialog.", appear("planning-process")),
      { ...click("planning-process", "Process the plan to generate one QR per bundle.", event("planning:processed")),
        prepare: () => on("planning:processed", plan => { delivery.planId = plan.id; delivery.planCode = plan.code; }) },
    ] },
  { id: "print", no: "1.4", title: "Review the Production List and bundle QR codes", persona: "Planner", role: "Admin", app: "Web",
    goal: "Check the two lengths and their bundle codes for the processed local Sales Order plan.",
    next: "stock-in", setup: setupDelivery("plan"), start: () => `${planning}/${delivery.planId}`, handoff: saveProgress,
    steps: [
      click("planning-cutting-list", "Open the Production List for this yard and shift.", appear("cutting-results")),
      { target: "cutting-results", text: `Find ${longPanel.lengthMm} mm before ${shortPanel.lengthMm} mm on lane ${formatLaneLabel(example.laneCode, example.yardCode)}.` },
      click("cutting-plan-report", "Open Production Plan Report for the same yard and shift.",
        appear(() => `plan-report-plan-${delivery.planId}-${example.laneCode}`)),
      click(() => `plan-report-plan-${delivery.planId}-${example.laneCode}`, "Open the processed plan for this lane.", appear("planning-detail-tab-bundles")),
      click("planning-detail-tab-bundles", "Open Bundles to review both QR codes.", appear("planning-bundle-results")),
      { target: "planning-bundle-results", text: `Check the two separate item codes and QR codes for ${longPanel.quantity} pcs at ${longPanel.lengthMm} mm and ${shortPanel.quantity} pcs at ${shortPanel.lengthMm} mm.` },
    ] },
  { id: "stock-in", no: "1.5", title: "Scan a plan bundle into stock", persona: "Packer", role: "Loading Team", app: "Mobile",
    goal: "Stock in one of the plan's two bundles and check the movement receipt.",
    next: "plan-report", setup: setupDelivery("plan"), start: () => "/home", handoff: saveProgress,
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
    next: "stock-out", setup: setupDelivery("stocked"), handoff: saveProgress,
    start: () => `/inventories/production-plan-report?${new URLSearchParams({ productionDueDate: delivery.date, shift: example.shift, yard: example.yardId })}`,
    steps: [
      click(() => `plan-report-plan-${delivery.planId}-${example.laneCode}`, `Open the plan for lane ${formatLaneLabel(example.laneCode, example.yardCode)} to see Stock In & Validation.`, appear("planning-validate")),
      click("planning-validate", `One bundle with ${longPanel.quantity} pcs is stocked in. Open Validate Lane to review the outstanding ${shortPanel.quantity} pcs.`, appear("planning-validate-note")),
      type("planning-validate-note", "Enter why the outstanding bundle will not be stocked in.", example.laneNote),
      click("planning-validate-submit", "Confirm. The unused QR becomes invalid, and its pieces are returned to the Sales Order.", event("planning:lane-validated")),
    ] },
  { id: "stock-out", no: "1.7", title: "Scan the plan bundle out for delivery", persona: "Picker", role: "Loading Team", app: "Mobile",
    goal: "Scan out the stocked bundle. The delivery order and picking list are handled in Business Central.",
    next: "replacement-damaged-panel", handoff: saveProgress, setup: setupDelivery("validated"), start: () => "/home", steps: [
      click("mobile-stock-out", "Open Stock Out.", route("/stock-out")),
      type("mobile-scan-code", "Try the unused QR {value} that was cancelled by lane validation.", () => delivery.unusedCode),
      clickButton("mobile-scan-add", "Add the code and read the invalid-status message.", appear("mobile-alert-0")),
      click("mobile-alert-0", "Acknowledge the message. The cancelled QR does not add any stock to the shipment.", event("mobile:alert-closed", { title: "Invalid Status" })),
      ...stockSteps("stock-out").slice(1),
    ],
  },
];
