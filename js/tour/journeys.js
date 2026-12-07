// Guided journeys: data only. Plan: docs/plan/guided-journey/ (one doc per journey).
// Chapters come from workflow/requirement.md §3 / §3.2 (J1–J9); `role` is a seeded role in js/mock/roles.js.
// `target` is a data-tour attribute on the element the step points at; `done` is the real action that advances.
// `act` is that action, used by Next, Auto and scripts/journeys-check.mjs: ["click", child?] |
// ["type", value?] (no value: commit what the field holds) | ["check", child?].
import { orderToDeliveryScenarios } from "./order-to-delivery-scenarios.js";
import { orderToDelivery } from "./order-to-delivery.js";
import { stagedBcPulls } from "../mock/bc-pull-responses.js";
// QX acceptance item in js/mock/bc-items.js. The onboarding and lifecycle chapters start independently.
const qxItem = "QX07064076003000W30";
// Mock only: change the upstream response for the next click on the normal Sync From BC button.
function stageBcPull(domain, response) {
  return () => {
    stagedBcPulls.set(domain, response);
    return () => { if (stagedBcPulls.get(domain) === response) stagedBcPulls.delete(domain); };
  };
}
async function prepareQx(api) {
  const mapping = await api.bcMapping.get();
  await api.bcMapping.save({ ...mapping, prefixes: { ...mapping.prefixes, QX: "XS" } });
  await api.products.bcImport({ itemNos: [qxItem] });
  const { items: [item] } = await api.products.bcSearch({ no: qxItem });
  await api.products.update(item.localStatus.productMasterId, { status: "PUBLISHED" });
}
export const journeys = [
  { no: 0, title: "Master data setup", goal: "Map BC codes, sync customers, products, projects and yards, then set what BC does not hold.", chapters: [
    { id: "bc-mapping", no: "0.1", title: "Set the BC mapping rules", persona: "Admin", role: "Admin", app: "Web",
      goal: "The rules that turn a BC Item No into a product.",
      next: "customer-sync",
      steps: [
        { route: "/master-data/product", target: "nav-master-data-product-settings", text: "Open Product Settings in the Master Data sidebar.", act: ["click"], done: { route: "/master-data/product-settings" } },
        { target: "product-setting-bc-mapping", text: "Open BC Mapping. These rules decide which BC items become products.", act: ["click"], done: { route: "/master-data/product/bc-mapping" } },
        // QX07064076003000W30: the unmapped-prefix row in js/mock/bc-items.js (MD-01 acceptance example), skipped by R1 today.
        { target: "bc-mapping-add-prefixes", text: "R1–R4 map an Item No to a panel or accessory type, R6 sets the standard lengths. BC item QX07064076003000W30 is skipped today: its prefix QX is not in R1. Click Add row under Panel prefix → panel type.", act: ["click"], done: { event: "mapping:row-added", match: { group: "prefixes" } } },
        { target: "bc-mapping-new-prefixes", text: "Type QX, the first 2 letters of the BC Item No, then click outside the field.", act: ["type", "QX"], done: { event: "mapping:key-set", match: { group: "prefixes", key: "QX" } } },
        { target: "bc-mapping-value-prefixes-QX", text: "Choose the panel type BC means by QX.", act: ["type", "XS"], done: { event: "mapping:value-set", match: { group: "prefixes", key: "QX" } } },
        { target: "bc-mapping-save", text: "Save the mapping. Import or sync BC items again and QX07064076003000W30 is no longer skipped (chapter 0.3).", act: ["click"], done: { event: "mapping:saved" } },
      ] },
    // C-00015: first BC customer not imported yet (js/mock/customers.js: local C-00001…C-00014, BC C-00012…C-00023).
    { id: "customer-sync", no: "0.2", title: "Sync customers from BC", persona: "Admin", role: "Admin", app: "Web",
      goal: "Import a customer that exists in Business Central.",
      next: "product-sync",
      steps: [
        { route: "/master-data/customer-management", target: "customer-bc-import", text: "Customers come from BC. Click Import From BC.", act: ["click"], done: { event: "bc:import-opened" } },
        { target: "bc-import-field-customerNo", text: "Type C-00015 in Customer No. It is a BC customer that is not in E-Ordering yet.", act: ["type", "C-00015"], done: { input: "C-00015" } },
        { target: "bc-import-search", text: "Click Search.", act: ["click"], done: { event: "bc:searched" } },
        { target: "bc-import-results", text: "C-00015 BC Customer 4 is marked New. Tick its checkbox. Rows marked Imported cannot be ticked.", act: ["check", "input[data-bc-select=\"C-00015\"]"], done: { input: true } },
        { target: "bc-import-submit", text: "Click Import Selected.", act: ["click"], done: { event: "customer:imported" } },
        { target: "bc-import-close", text: "Click Close. BC Customer 4 is now in the customer list.", act: ["click"], done: { event: "bc:import-closed" } },
      ] },
    { id: "product-sync", no: "0.3", title: "Recover a skipped BC item and publish it", persona: "Admin", role: "Admin", app: "Web",
      goal: "Resolve a mapping error, pull the same item, publish it, and inspect the result.",
      next: "project-setup",
      steps: [
        { route: "/master-data/product", target: "product-bc-import", text: "Open Import From BC to inspect the skipped item.", act: ["click"], done: { event: "bc:import-opened" } },
        { target: "bc-import-field-no", text: "Type QX in Item No.", act: ["type", "QX"], done: { input: "QX" } },
        { target: "bc-import-search", text: "Click Search.", act: ["click"], done: { event: "bc:searched" } },
        { target: "bc-import-add-mapping", text: "The QX item was skipped by R1. Click Add mapping to open its missing prefix rule.", act: ["click"], done: { route: /bc-mapping\?group=prefixes&key=QX$/ } },
        { target: "bc-mapping-value-prefixes-QX", text: "Choose XS for the QX demo item.", act: ["type", "XS"], done: { event: "mapping:value-set", match: { group: "prefixes", key: "QX" } } },
        { target: "bc-mapping-save", text: "Save the mapping.", act: ["click"], done: { route: "/master-data/product" } },
        { target: "product-bc-sync", text: "Click Sync From BC. Wait for the item pull to finish.", act: ["click"], done: { event: "bc:pull-finished", match: { domain: "ITEM" } } },
        { target: "product-search", text: "Search for BC panel with prefix QX. The pull imported it as Draft.", act: ["type", "BC panel with prefix QX"], done: { input: "BC panel with prefix QX" } },
        { target: "product-recovered-row", text: "Click Edit on the recovered QX product.", act: ["click", "a[href$='/edit']"], done: { route: /\/master-data\/product\/[^/]+\/edit$/ } },
        { target: "product-status", text: "Set Status to Published.", act: ["type", "PUBLISHED"], done: { input: "PUBLISHED" } },
        { target: "product-save", text: "Save. The product is now eligible for projects that have an active BSO line for it.", act: ["click"], done: { event: "product:published", match: { itemNo: qxItem } } },
        { target: "product-bc-logs", text: "Open BC Integration Logs to find the item pull.", act: ["click"], done: { route: "/settings/bc-integration-logs?domain=ITEM" } },
        { target: "bc-log-details", text: "Open the latest run. The QX record shows that it was imported. Other records can still show their own skip reasons.", act: ["click"], done: { event: "bc:log-opened" } },
        { target: "bc-log-close", text: "Close the run details.", act: ["click"], done: { event: "bc:log-closed" } },
      ] },
    { id: "project-setup", no: "0.4", title: "Import a BSO and onboard the customer", persona: "Admin, customer creator", role: "Admin", app: "Web",
      goal: "Import a project for C-00015, set its cap and collection rules, and place the first order as an assigned user.",
      next: "yard-setup",
      setup: async ({ api }) => {
        await prepareQx(api);
        await api.customers.bcImport({ customerNos: ["C-00015"] });
        const customer = (await api.customers.list({ search: "C-00015" })).data[0];
        const creator = (await api.auth.roles()).find(role => role.name === "Customer Creator");
        // Mock only: reuse the imported BC customer's name and email for an unassigned demo account.
        await api.customers.createUser({ CustomerId: customer.id, fullName: customer.name, email: customer.email, RoleId: creator.id, ProjectIds: [], status: "ACTIVE" });
      },
      steps: [
        { route: "/master-data/customer-management/15?tab=Projects", target: "customer-project-import", text: "C-00015 is already imported in this chapter. On its Projects tab, click Import From BC.", act: ["click"], done: { event: "bc:import-opened", match: { domain: "projects" } } },
        { target: "bc-import-field-bsoNoPrefix", text: "Enter BSO-25002. The search is scoped to C-00015.", act: ["type", "BSO-25002"], done: { input: "BSO-25002" } },
        { target: "bc-import-search", text: "Click Search.", act: ["click"], done: { event: "bc:searched", match: { domain: "projects" } } },
        { target: "bc-import-results", text: "Tick the in-progress BSO-25002.", act: ["check", "input[data-bc-select='BSO-25002']"], done: { input: true } },
        { target: "bc-import-submit", text: "Click Import Selected. The BC line links the recovered QX product to this project.", act: ["click"], done: { event: "project:imported", match: { bsoNo: "BSO-25002" } } },
        { target: "bc-import-close", text: "Close the import when it completes.", act: ["click"], done: { event: "bc:import-closed" } },
        { target: "project-edit", text: "Edit the new project from this customer’s Projects tab.", act: ["click"], done: { route: /project-management\/[^/]+\/edit\?from=customer$/ } },
        { target: "project-load-cap", text: "Enter 30 for Max Loads per Order. The app blocks delivery orders above the limit.", act: ["type", "30"], done: { input: "30" } },
        { target: "project-save", text: "Save the cap.", act: ["click"], done: { event: "project:saved" } },
        { target: "project-allowed-products", text: "Open Allowed Products to see the item from the BSO line.", act: ["click"], done: { route: /project-management\/[^/?]+\?tab=allowed-products&from=customer$/ } },
        { target: "project-self-collection", text: "Enable Self Collection for the QX product.", act: ["check"], done: { input: true } },
        { target: "project-tab-customer-users", text: "Open Customer Users.", act: ["click"], done: { route: /project-management\/[^/?]+\?tab=customer-users&from=customer$/ } },
        { target: "project-assign", text: "Click Assign User.", act: ["click"], done: { event: "project:assign-opened" } },
        { target: "project-select-user", text: "Tick the customer creator account.", act: ["check"], done: { input: true } },
        { target: "project-assign-save", text: "Save the assignment.", act: ["click"], done: { event: "project:assign-finished" } },
        { target: "project-view-as-user", text: "Click Preview Create Order to open the assigned customer’s order form.", act: ["click"], done: { route: "/projects/create-order" } },
        { target: "order-load-count", text: "Enter 31 loads to test the limit you set.", act: ["type", "31"], done: { input: "31" } },
        { target: "order-information-next", text: "Click Next. The app shows the 30-load maximum and keeps you on this step.", act: ["click"], done: { event: "order:load-cap-hit" } },
        { target: "order-load-count", text: "Enter 30 loads. The Number of Loads field shows the limit you saved.", act: ["type", "30"], done: { input: "30" } },
        { target: "order-self-collection", text: "Switch to Self Collection. Collection has no delivery loads.", act: ["check"], done: { input: true } },
        { target: "order-collection-start", text: "Choose the first available Start Date. Panel collection follows the delivery lead time and blackout dates.", act: ["type", { from: "min" }], done: { input: true } },
        { target: "order-collection-end", text: "For collection on one day, select the same End Date.", act: ["type", { from: "min" }], done: { input: true } },
        { target: "order-customer-po", text: "Use BSO-25002 as the PO reference for this demo order.", act: ["type", "BSO-25002"], done: { input: "BSO-25002" } },
        { target: "order-information-next", text: "Click Next to see the panels available for self collection on this project.", act: ["click"], done: { event: "order:step", match: { key: "product" } } },
        { target: "order-catalog-search", text: "Search for QX in the project catalog.", act: ["type", "QX"], done: { input: "QX" } },
        { target: "order-add-panel", text: "Add the QX panel that came from the BSO.", act: ["click"], done: { event: "order:panel-selected" } },
        { target: "order-panel-length", text: "Enter the BSO item's length of 3000 mm. Leave the quantity at one.", act: ["type", "3000"], done: { input: "3000" } },
        { target: "order-information-next", text: "Click Next to reach Accessories.", act: ["click"], done: { event: "order:step", match: { key: "accessories" } } },
        { target: "order-information-next", text: "Continue to Review with the selected panel.", act: ["click"], done: { event: "order:step", match: { key: "review" } } },
        { target: "order-place", text: "Review the collection order and click Make Order. The order appears in Order History.", act: ["click"], done: { route: "/projects/order-history" } },
      ] },
    { id: "yard-setup", no: "0.5", title: "Sync a lane and verify its planning capacity", persona: "Admin", role: "Admin", app: "Web",
      goal: "Add a lane from BC, configure its capacity, then verify the effect of its removal.",
      next: "product-lifecycle",
      setup: ({ api }) => api.yards.demoBeforeLaneSync("yard-2", "YRD-B-L01"),
      steps: [
        { route: "/master-data/yard-configuration", target: "yard-bc-sync", text: "Click Sync From BC. The mock resource response includes new lane YRD-B-L01.", act: ["click"], done: { event: "bc:pull-finished", match: { domain: "RESOURCE" } } },
        { target: "yard-view-configurable", text: "View YRD-B. The new lane needs a capacity.", act: ["click"], done: { route: "/master-data/yard-configuration/yard-2" } },
        { target: "yard-edit", text: "Edit the yard.", act: ["click"], done: { route: "/master-data/yard-configuration/yard-2/edit" } },
        { target: "yard-initial-capacity", text: "Enter 12.345 metres, using the value already configured on the first lane of YRD-A.", act: ["type", "12.345"], done: { input: "12.345" } },
        { target: "yard-apply-capacity", text: "Click Apply to Lanes to fill the available lanes without a capacity.", act: ["click"], done: { event: "yard:capacity-applied" } },
        { target: "yard-save", text: "Save the yard.", act: ["click"], done: { event: "yard:saved" } },
        { target: "yard-view-configurable", text: "View YRD-B again.", act: ["click"], done: { route: "/master-data/yard-configuration/yard-2" } },
        { target: "yard-plan-report", text: "Click View Lane Usage to open the Production Plan Report for YRD-B.", act: ["click"], done: { route: /production-plan-report\?.*yard=yard-2/ } },
        { target: "plan-report-lane-YRD-B-L01", text: "Open L01. The report shows that this lane is available with 12.345 m capacity.", act: ["click"], done: { event: "plan-report:lane-opened", match: { laneCode: "YRD-B-L01", ready: true } } },
        { target: "plan-report-lane-close", text: "Close the lane details.", act: ["click"], done: { event: "plan-report:lane-closed" } },
        { target: "nav-master-data-yard-configuration", text: "Return to Yard Configuration from the sidebar.", act: ["click"], done: { route: "/master-data/yard-configuration" } },
        { target: "yard-bc-sync", text: "Click Sync From BC. This time the demo BC response omits YRD-B-L01.", act: ["click"], prepare: stageBcPull("RESOURCE", { omitLaneNo: "YRD-B-L01" }), done: { event: "bc:pull-finished", match: { domain: "RESOURCE" } } },
        { target: "yard-view-configurable", text: "Open YRD-B. The lane is marked Missing from BC.", act: ["click"], done: { route: "/master-data/yard-configuration/yard-2" } },
        { target: "yard-plan-report", text: "Open View Lane Usage again to check the current availability.", act: ["click"], done: { route: /production-plan-report\?.*yard=yard-2/ } },
        { target: "plan-report-lane-YRD-B-L01", text: "Open L01 in the report. A lane missing from BC is unavailable for new plans.", act: ["click"], done: { event: "plan-report:lane-opened", match: { laneCode: "YRD-B-L01", ready: false } } },
        { target: "plan-report-lane-close", text: "Close the lane details.", act: ["click"], done: { event: "plan-report:lane-closed" } },
      ] },
    { id: "product-lifecycle", no: "0.6", title: "Check product removal, failed pulls, and return", persona: "Admin", role: "Admin", app: "Web",
      goal: "Verify that a failed pull preserves status, a complete pull inactivates a missing product, and a return restores it.",
      next: "concrete-density",
      setup: ({ api }) => prepareQx(api),
      steps: [
        { route: "/master-data/product?search=BC+panel+with+prefix+QX", target: "product-bc-sync", text: "Click Sync From BC. The demo pull is interrupted and QX stays Published.", act: ["click"], prepare: stageBcPull("ITEM", { incomplete: true }), done: { event: "bc:pull-finished", match: { domain: "ITEM", status: "FAILED" } } },
        { target: "product-bc-logs", text: "Open BC Integration Logs to see the failed pull.", act: ["click"], done: { route: "/settings/bc-integration-logs?domain=ITEM" } },
        { target: "bc-log-details", text: "Open the latest run to check why the pull failed.", act: ["click"], done: { event: "bc:log-opened" } },
        { target: "bc-log-close", text: "Close the failed run details.", act: ["click"], done: { event: "bc:log-closed" } },
        { target: "nav-master-data-product", text: "Return to Product from the sidebar.", act: ["click"], done: { route: "/master-data/product" } },
        { target: "product-bc-sync", text: "Click Sync From BC. This complete demo pull omits QX, so it becomes Inactive.", act: ["click"], prepare: stageBcPull("ITEM", { omitItemNo: qxItem }), done: { event: "bc:pull-finished", match: { domain: "ITEM", status: "PARTIAL_SUCCESS" } } },
        { target: "product-bc-logs", text: "Open BC Integration Logs to check the status change.", act: ["click"], done: { route: "/settings/bc-integration-logs?domain=ITEM" } },
        { target: "bc-log-details", text: "Open the latest run. The QX row records Published → Inactive.", act: ["click"], done: { event: "bc:log-opened" } },
        { target: "bc-log-close", text: "Close the run details.", act: ["click"], done: { event: "bc:log-closed" } },
        { target: "nav-master-data-product", text: "Return to Product for the next pull.", act: ["click"], done: { route: "/master-data/product" } },
        { target: "product-bc-sync", text: "Click Sync From BC. QX returns in the demo response and goes back to Published.", act: ["click"], done: { event: "bc:pull-finished", match: { domain: "ITEM", status: "PARTIAL_SUCCESS" } } },
        { target: "product-bc-logs", text: "Open BC Integration Logs to verify the restoration.", act: ["click"], done: { route: "/settings/bc-integration-logs?domain=ITEM" } },
        { target: "bc-log-details", text: "Open the latest run. The QX row records Inactive → Published.", act: ["click"], done: { event: "bc:log-opened" } },
        { target: "bc-log-close", text: "Close the run details.", act: ["click"], done: { event: "bc:log-closed" } },
      ] },
    { id: "concrete-density", no: "0.7", title: "Set concrete density for planning", persona: "Admin", role: "Admin", app: "Web",
      goal: "Configure one panel type, update X2 and set the fallback for products without a configured density.",
      next: "panel-types",
      steps: [
        { route: "/master-data/product", target: "nav-master-data-product-settings", text: "Open Product Settings in the Master Data sidebar.", act: ["click"], done: { route: "/master-data/product-settings" } },
        { target: "product-setting-concrete-density", text: "Open Concrete Density.", act: ["click"], done: { route: "/master-data/product/concrete-density" } },
        { target: "density-add", text: "Click Add density in Concrete Density.", act: ["click"], done: { event: "density:row-added" } },
        { target: "density-type-new", text: "Select XS Waterproof.", act: ["type", "XS_WATERPROOF"], done: { input: "XS_WATERPROOF" } },
        { target: "density-value-new", text: "Enter 2370 kg/m³ for XS Waterproof, the MD-06 acceptance example.", act: ["type", "2370"], done: { input: "2370" } },
        { target: "density-value-X2", text: "Change X2 to 1350 kg/m³. New and edited plans use the new setting, and processed plans keep their recorded density.", act: ["type", "1350"], done: { input: "1350" } },
        { target: "density-fallback", text: "Enter 1100 kg/m³ as the fallback. Planning still shows an estimate warning for types without a row.", act: ["type", "1100"], done: { input: "1100" } },
        { target: "concrete-shift-limit", text: "Cutting List uses this limit to flag a shift that may need overtime. Click Next to continue." },
        { target: "density-save", text: "Click Save settings.", act: ["click"], done: { event: "density:saved" } },
      ] },
    { id: "panel-types", no: "0.8", title: "Manage the panel type catalog", persona: "Admin", role: "Admin", app: "Web",
      goal: "Find where to add a panel type, then deactivate and reactivate X2.",
      steps: [
        { route: "/master-data/product", target: "nav-master-data-product-settings", text: "Open Product Settings in the Master Data sidebar.", act: ["click"], done: { route: "/master-data/product-settings" } },
        { target: "product-setting-panel-types", text: "Open Panel Types. Product Master, BC Mapping and Concrete Density use this catalog.", act: ["click"], done: { route: "/master-data/product/panel-types" } },
        { target: "panel-type-add", text: "Click Add panel type to see how a new type is registered.", act: ["click"], done: { event: "panel-type:opened" } },
        { target: "panel-type-cancel", text: "A new type needs a code, name and two-letter product prefix. For separate standard and custom item prefixes, fill both fields. Click Cancel to practice on an existing type.", act: ["click"], done: { event: "panel-type:closed" } },
        { target: "panel-type-edit-X2", text: "Edit X2. You can change its name or status here.", act: ["click"], done: { event: "panel-type:opened", match: { code: "X2" } } },
        { target: "panel-type-status", text: "Select Inactive to hide X2 from new selections.", act: ["type", "INACTIVE"], done: { input: "INACTIVE" } },
        { target: "panel-type-save", text: "Save. Existing products and settings that use X2 keep their reference.", act: ["click"], done: { event: "panel-type:saved", match: { code: "X2", active: false } } },
        { target: "panel-type-edit-X2", text: "Edit X2 again to make it available for new selections.", act: ["click"], done: { event: "panel-type:opened", match: { code: "X2" } } },
        { target: "panel-type-status", text: "Select Active.", act: ["type", "ACTIVE"], done: { input: "ACTIVE" } },
        { target: "panel-type-save", text: "Save the active status.", act: ["click"], done: { event: "panel-type:saved", match: { code: "X2", active: true } } },
      ] },
  ] },
  { no: 1, title: "Order to delivery", goal: "One order from the customer to the trailer, through planning, QR and stock.", chapters: [...orderToDelivery, ...orderToDeliveryScenarios] },
  { no: 2, title: "Stock correction", goal: "Fix stock when bundles are recut or broken.", chapters: [
    { id: "recut", no: "2.1", title: "Recut bundles to a new length", persona: "Repacking team", role: "Warehouse", app: "Mobile" },
    { id: "broken", no: "2.2", title: "Record a broken product", persona: "Logistics", role: "Admin", app: "Web" },
  ] },
  { no: 3, title: "Access", goal: "Give a role scanner access and open the app as that role.", chapters: [
    { id: "role-access", no: "3.1", title: "Give a role scanner access", persona: "Admin", role: "Admin", app: "Web" },
    { id: "role-mobile", no: "3.2", title: "Open the scanner as that role", persona: "Admin", role: "New role", app: "Web → Mobile" },
  ] },
];
