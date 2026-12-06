// Guided journeys: data only. Plan: docs/plan/guided-journey/ (one doc per journey).
// Chapters come from workflow/requirement.md §3 / §3.2 (J1–J9); `role` is a seeded role in js/mock/roles.js.
// `target` is a data-tour attribute on the element the step points at; `done` is the real action that advances.
// `act` is that action, done for the user by Skip step and by scripts/journeys-check.mjs: ["click", child?] |
// ["type", value?] (no value: commit what the field holds) | ["check", child?].
export const journeys = [
  { no: 0, title: "Master data setup", goal: "Map BC codes, sync customers, products, projects and yards, then set what BC does not hold.", chapters: [
    { id: "bc-mapping", no: "0.1", title: "Set the BC mapping rules", persona: "Admin", role: "Admin", app: "Web",
      goal: "The rules that turn a BC Item No into a product.",
      next: "customer-sync",
      steps: [
        { route: "/master-data/product", target: "bc-mapping-link", text: "Open BC Mapping from the Product page. These rules decide which BC Items become products.", act: ["click"], done: { route: "/master-data/product/bc-mapping" } },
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
    // QX07064076003000W30 (skipped, R1) and PC07064076003000W30 (New → product "BC Panel 1"): js/mock/bc-items.js.
    { id: "product-sync", no: "0.3", title: "Sync products from BC and publish", persona: "Admin", role: "Admin", app: "Web",
      goal: "Import a BC item into the Product Master, then publish it.",
      next: "project-setup",
      steps: [
        { route: "/master-data/product", target: "product-bc-import", text: "Products come from BC Items, through the mapping rules. Click Import From BC.", act: ["click"], done: { event: "bc:import-opened" } },
        { target: "bc-import-field-no", text: "First a skipped item: type QX in Item No.", act: ["type", "QX"], done: { input: "QX" } },
        { target: "bc-import-search", text: "Click Search.", act: ["click"], done: { event: "bc:searched" } },
        { target: "bc-import-field-no", text: "QX07064076003000W30 is Skipped with the rule that stopped it: R1, prefix QX not mapped (chapter 0.1 fixes that). Now replace Item No. with PC07064076003000W30.", act: ["type", "PC07064076003000W30"], done: { input: "PC07064076003000W30" } },
        { target: "bc-import-search", text: "Click Search again.", act: ["click"], done: { event: "bc:searched" } },
        { target: "bc-import-results", text: "PC07064076003000W30 is New. Tick its checkbox.", act: ["check", "input[data-bc-select=\"PC07064076003000W30\"]"], done: { input: true } },
        { target: "bc-import-submit", text: "Click Import Selected.", act: ["click"], done: { event: "product:imported" } },
        { target: "bc-import-close", text: "Click Close.", act: ["click"], done: { event: "bc:import-closed" } },
        { target: "product-search", text: "Type BC Panel 1 in the search. An imported product starts as Draft.", act: ["type", "BC Panel 1"], done: { input: "BC Panel 1" } },
        { target: "product-table", text: "Click Edit on BC Panel 1 (PX0706407600XXXXW30).", act: ["click", "a[href$=\"/edit\"]"], done: { route: /\/master-data\/product\/[^/]+\/edit$/ } },
        { target: "product-status", text: "Set Status to Published.", act: ["type", "PUBLISHED"], done: { input: "PUBLISHED" } },
        { target: "product-save", text: "Click Save. A published product can be ordered on projects whose BSO lines allow it.", act: ["click"], done: { event: "product:published" } },
      ] },
    // C-00001 PT Bangun Hijau, project PRJ-0001 Green Residence Tower A (BC-linked): js/mock/customers.js, projects.
    { id: "project-setup", no: "0.4", title: "Sync projects (BSO) and set them up", persona: "Admin, sales", role: "Admin", app: "Web",
      goal: "A BSO becomes a project; its load cap, self collection and users are set here.",
      next: "yard-setup",
      steps: [
        { route: "/master-data/customer-management", target: "customer-projects", text: "Projects belong to a customer. Click Projects on C-00001 PT Bangun Hijau (first row).", act: ["click"], done: { route: /\/master-data\/customer-management\/[^/?]+\?tab=Projects/ } },
        { target: "project-edit", text: "PRJ-0001 Green Residence Tower A came from a BC BSO. Click Edit on it.", act: ["click"], done: { route: /\/master-data\/project-management\/[^/]+\/edit$/ } },
        { target: "project-load-cap", text: "Type Max Loads per Order: the loads one order may book before the customer must acknowledge. Empty uses 20.", act: ["type"], done: { input: true } },
        { target: "project-save", text: "Click Save. You land on Project Management.", act: ["click"], done: { event: "project:saved" } },
        { target: "project-allowed-products", text: "Click Allowed Products on PRJ-0001 (first row).", act: ["click"], done: { route: /\/master-data\/project-management\/[^/?]+\?tab=allowed-products/ } },
        { target: "project-self-collection", text: "Products on the BSO lines are allowed here. Switch Self Collection for a product the customer picks up.", act: ["check"], done: { input: true } },
        // All active users of C-00001 are already on PRJ-0001 in the seed, so the chapter shows them instead of assigning.
        { target: "project-tab-customer-users", text: "Click Customer Users: the customer's users who can order on this project. Assign User adds another of the customer's users.", act: ["click"], done: { route: /\/master-data\/project-management\/[^/?]+\?tab=customer-users/ } },
      ] },
    { id: "yard-setup", no: "0.5", title: "Sync yard lanes and set capacity", persona: "Admin", role: "Admin", app: "Web",
      goal: "Lanes come from BC Resources; their capacity is set in the yard.",
      steps: [
        { route: "/master-data/yard-configuration", target: "yard-view", text: "Yards and lanes come from the BC Resource sync. Click View on the first yard.", act: ["click"], done: { route: /\/master-data\/yard-configuration\/[^/]+$/ } },
        { target: "yard-edit", text: "Click Edit.", act: ["click"], done: { route: /\/master-data\/yard-configuration\/[^/]+\/edit$/ } },
        { target: "yard-capacity", text: "Type the capacity in metres for the first lane. Every available lane needs one.", act: ["type"], done: { input: true } },
        { target: "yard-save", text: "Click Save.", act: ["click"], done: { event: "yard:saved" } },
      ] },
  ] },
  { no: 1, title: "Order to delivery", goal: "One order from the customer to the trailer, through planning, QR and stock.", chapters: [
    { id: "order-create", no: "1.1", title: "Customer creates an order", persona: "Customer", role: "Customer Creator", app: "Web" },
    { id: "order-approve", no: "1.2", title: "The order is approved", persona: "Customer approver, sales", role: "Customer Approver", app: "Web" },
    { id: "plan", no: "1.3", title: "Plan the open order lines", persona: "Planner", role: "Admin", app: "Web" },
    { id: "print", no: "1.4", title: "Print the cutting list and QR labels", persona: "Planner", role: "Admin", app: "Web" },
    { id: "stock-in", no: "1.5", title: "Scan bundles into stock", persona: "Packer", role: "Warehouse", app: "Mobile" },
    { id: "plan-report", no: "1.6", title: "Check planned vs stocked", persona: "Planner", role: "Admin", app: "Web" },
    { id: "stock-out", no: "1.7", title: "Scan bundles out for delivery", persona: "Forklift picker", role: "Warehouse", app: "Mobile" },
  ] },
  { no: 2, title: "Stock correction", goal: "Fix stock when bundles are recut or broken.", chapters: [
    { id: "recut", no: "2.1", title: "Recut bundles to a new length", persona: "Repacking team", role: "Warehouse", app: "Mobile" },
    { id: "broken", no: "2.2", title: "Record a broken product", persona: "Logistics", role: "Admin", app: "Web" },
  ] },
  { no: 3, title: "Access", goal: "Give a role scanner access and open the app as that role.", chapters: [
    { id: "role-access", no: "3.1", title: "Give a role scanner access", persona: "Admin", role: "Admin", app: "Web" },
    { id: "role-mobile", no: "3.2", title: "Open the scanner as that role", persona: "Admin", role: "New role", app: "Web → Mobile" },
  ] },
];
