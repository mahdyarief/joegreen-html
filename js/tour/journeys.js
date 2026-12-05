// Guided journeys: data only. Plan: docs/plan/guided-journey/ (one doc per journey).
// Chapters come from workflow/requirement.md §3 / §3.2 (J1–J9); `role` is a seeded role in js/mock/roles.js.
// Steps are added per chapter when the tour engine is built (docs/plan/guided-journey/engine.md).
export const journeys = [
  { no: 0, title: "Master data setup", goal: "Map BC codes, sync customers, products, projects and yards, then set what BC does not hold.", chapters: [
    { id: "bc-mapping", no: "0.1", title: "Set the BC mapping rules", persona: "Admin", role: "Admin", app: "Web" },
    { id: "customer-sync", no: "0.2", title: "Sync customers from BC", persona: "Admin", role: "Admin", app: "Web" },
    { id: "product-sync", no: "0.3", title: "Sync products from BC and publish", persona: "Admin", role: "Admin", app: "Web" },
    { id: "project-setup", no: "0.4", title: "Sync projects (BSO) and set them up", persona: "Admin, sales", role: "Admin", app: "Web" },
    { id: "yard-setup", no: "0.5", title: "Sync yard lanes and set capacity", persona: "Admin", role: "Admin", app: "Web" },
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
