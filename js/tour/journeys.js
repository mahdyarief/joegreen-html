// Guided journeys: data only. Plan: docs/plan/guided-journey/ (one doc per journey).
// Chapters come from workflow/requirement.md §3 / §3.2 (J1–J9); `role` is a seeded role in js/mock/roles.js.
// `target` is a data-tour attribute on the element the step points at; `done` is the real action that advances.
export const journeys = [
  { no: 0, title: "Master data setup", goal: "Map BC codes, sync customers, products, projects and yards, then set what BC does not hold.", chapters: [
    { id: "bc-mapping", no: "0.1", title: "Set the BC mapping rules", persona: "Admin", role: "Admin", app: "Web",
      goal: "The rules that turn a BC Item No into a product.",
      next: "customer-sync",
      steps: [
        { route: "/master-data/product", target: "bc-mapping-link", text: "Open BC Mapping from the Product page. These rules decide which BC Items become products.", done: { route: "/master-data/product/bc-mapping" } },
        { target: "bc-mapping-save", text: "R1–R4 map an Item No to a panel or accessory type. Add a code when BC adds one, then save the mapping.", done: { event: "mapping:saved" } },
      ] },
    { id: "customer-sync", no: "0.2", title: "Sync customers from BC", persona: "Admin", role: "Admin", app: "Web",
      goal: "Import a customer that exists in Business Central.",
      next: "product-sync",
      steps: [
        { route: "/master-data/customer-management", target: "customer-bc-import", text: "Customers come from BC. Click Import From BC to choose the customers to add.", done: { event: "bc:import-opened" } },
        { target: "bc-import-form", text: "Search by Customer No., name or business registration no. Only rows marked New can be imported.", done: { event: "bc:searched" } },
        { target: "bc-import-submit", text: "Tick a New customer, then Import Selected.", done: { event: "customer:imported" } },
      ] },
    { id: "product-sync", no: "0.3", title: "Sync products from BC and publish", persona: "Admin", role: "Admin", app: "Web",
      goal: "Import a BC item into the Product Master, then publish it.",
      next: "project-setup",
      steps: [
        { route: "/master-data/product", target: "product-bc-import", text: "Import From BC pulls an item through the mapping rules. A row with a skip reason names the rule to change.", done: { event: "bc:import-opened" } },
        { target: "bc-import-form", text: "Search by Item No. or description. New items can be selected; skipped items show the rule that stopped them.", done: { event: "bc:searched" } },
        { target: "bc-import-submit", text: "Tick a New item, then Import Selected.", done: { event: "product:imported" } },
        { target: "bc-import-close", text: "Close the import window. The new product is in the list.", done: { event: "bc:import-closed" } },
        { target: "product-table", text: "Search for the new product code, then open Edit on its row.", done: { route: /\/master-data\/product\/[^/]+\/edit$/ } },
        { target: "product-status", text: "Set Status to Published, then Save.", done: { event: "product:published" } },
      ] },
    { id: "project-setup", no: "0.4", title: "Sync projects (BSO) and set them up", persona: "Admin, sales", role: "Admin", app: "Web",
      goal: "A BSO becomes a project; its local details and load cap are set here.",
      next: "yard-setup",
      steps: [
        { route: "/master-data/customer-management", target: "customer-projects", text: "Projects belong to a customer. Open Projects on the customer that owns the BSO.", done: { route: /\/master-data\/customer-management\/[^/?]+\?tab=Projects/ } },
        { target: "project-edit", text: "The project arrives from the BC BSO sync. Open Edit to set what BC does not hold.", done: { route: /\/master-data\/project-management\/[^/]+\/edit$/ } },
        { target: "project-load-cap", text: "Set Max Loads per Order (blank uses 20). Accounts and self-collection are on the project tabs; save when done.", done: { event: "project:saved" } },
      ] },
    { id: "yard-setup", no: "0.5", title: "Sync yard lanes and set capacity", persona: "Admin", role: "Admin", app: "Web",
      goal: "Lanes come from BC Resources; their capacity is set in the yard.",
      steps: [
        { route: "/master-data/yard-configuration", target: "yard-view", text: "Yards and lanes come from the BC Resource sync. Open a yard to see its lanes.", done: { route: /\/master-data\/yard-configuration\/[^/]+$/ } },
        { target: "yard-edit", text: "Open Edit to set lane capacity.", done: { route: /\/master-data\/yard-configuration\/[^/]+\/edit$/ } },
        { target: "yard-capacity", text: "Enter capacity in metres for each available lane, then Save.", done: { event: "yard:saved" } },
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
