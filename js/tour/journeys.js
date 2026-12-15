import { master, orderData, production } from "../mock/staging-data.js";
import { panelTypesChapter, wireTypesChapter, concreteDensityChapter, productSettingsEndToEndChapter } from "./staging-settings-chapters.js";
import { orderToDelivery } from "./order-to-delivery.js";
import { orderToDeliveryScenarios } from "./order-to-delivery-scenarios.js";
import { productionReferenceReview } from "./production-reference-review.js";
import { replacementJourney } from "./replacement-journey.js";
import { stockCorrection } from "./stock-correction.js";
import { accessJourney } from "./access.js";
import { bcMappingChapter, bcMappingGrooveTailChapter, bcMappingRecoveryChapter, bcMappingSkipChapter, productLifecycleChapter } from "./bc-mapping-chapters.js";

// Journey 1 stages follow journey-1-workflow.mmd. Each chapter is listed once, in the stage where most of its
// walkthrough runs; 1.3 confirms the Sales Order and then plans it, so it sits in Production planning.
const orderToDeliveryStages = [
  ["Create order", ["order-create", "order-bulk-week", "order-duplicate-loads", "order-individual-loads", "order-collection-dates"]],
  ["Approval and Sales Order confirmation", ["order-approve", "order-revision-request", "order-bc-shortage", "order-bc-line-mapping", "order-bc-unavailable", "order-bc-failed", "order-closed-audit"]],
  ["Production planning", ["plan", "print", "planning-draft-resume", "production-reference-t45"]],
  ["Stock In and monitoring", ["stock-in", "stock-short-quantity", "stock-extra-quantity", "stock-scan-validation", "stock-production-output-retry", "stock-movement-undo", "planning-shortfall-monitor", "stock-scan-history", "stock-web-quantity"]],
  ["Lane validation to Stock Out", ["plan-report", "stock-out", "replacement-damaged-panel", "replacement-short-delivery", "replacement-review", "replacement-report"]],
];
const orderToDeliveryChapters = [...orderToDelivery, ...orderToDeliveryScenarios, productionReferenceReview, ...replacementJourney];
const orderToDeliveryById = new Map(orderToDeliveryChapters.map(chapter => [chapter.id, chapter]));
const orderToDeliveryByStage = orderToDeliveryStages.flatMap(([phase, ids]) => ids.map(id => {
  const chapter = orderToDeliveryById.get(id);
  if (!chapter) throw new Error(`Journey 1 stage lists an unknown chapter: ${id}`);
  return { ...chapter, phase };
}));
if (orderToDeliveryByStage.length !== orderToDeliveryChapters.length)
  throw new Error("Journey 1 stages must list every chapter exactly once");

const order = orderData.orders[0];
const plan = production.plannings.find(row => row.status === "PROCESSED");
const yard = master.yards.find(row => row.id === plan?.YardConfigurationId);
const review = (route, text, target) => ({ route, text, target });
const unavailable = (id, no, title, role = "Admin", app = "Web") => ({
  id, no, title, persona: role, role, app, unavailable: true,
});
// Journey 0 setup phases, in setup order (docs/plan/guided-journey/journey-0-master-data-setup.md).
const masterDataPhase = Object.fromEntries([
  ["panel-types", "Catalog setup and item review"],
  ["wire-types", "Catalog setup and item review"],
  ["bc-mapping", "Catalog setup and item review"],
  ["bc-mapping-groove-tail", "Catalog setup and item review"],
  ["concrete-density", "Catalog setup and item review"],
  ["product-settings-e2e", "Product import and sync"],
  ["product-sync", "Product import and sync"],
  ["bc-mapping-recovery", "Product import and sync"],
  ["product-lifecycle", "Product import and sync"],
  ["customer-sync", "Customer, project and yard"],
  ["project-setup", "Customer, project and yard"],
  ["yard-setup", "Customer, project and yard"],
]);

export const journeys = [
  {
    no: 0, title: "Master data setup", goal: "Configure Panel Types, Wire Types and standard lengths, sync BC products, then review customers, projects, and yards.", chapters: [
      panelTypesChapter,
      wireTypesChapter,
      bcMappingChapter,
      bcMappingGrooveTailChapter,
      concreteDensityChapter,
      productSettingsEndToEndChapter,
      bcMappingSkipChapter,
      bcMappingRecoveryChapter,
      productLifecycleChapter,
      {
        id: "customer-sync", no: "0.10", title: "Review a BC customer, users, and projects", persona: "Admin", role: "Admin", app: "Web",
        goal: "Inspect a synced BC customer, check its Customer Users tab, and open its Projects tab.",
        next: "project-setup",
        steps: order?.Project?.Customer ? [
          { route: "/master-data/customer-management?search=" + order.Project.Customer.registrationNumber,
            target: "customer-detail-" + order.Project.Customer.id,
            text: "Open the customer linked to the sample order. Customers sync from Business Central (or via Import From BC).",
            act: ["click"], done: { route: "/master-data/customer-management/" + order.Project.Customer.id } },
          { target: "customer-tab-Users",
            text: "Open Customer Users to verify the external accounts under this customer.",
            act: ["click"], done: { route: "/master-data/customer-management/" + order.Project.Customer.id + "?tab=Users" } },
          { target: "customer-tab-Projects",
            text: "Open Projects to see the customer's BC projects (BSO) and where new projects are imported or synced.",
            act: ["click"], done: { route: "/master-data/customer-management/" + order.Project.Customer.id + "?tab=Projects" } },
          { target: "customer-project-import",
            text: "Projects are imported or synced from Business Central here before configuring allowed products and users." },
        ] : [],
      },
      {
        id: "project-setup", no: "0.11", title: "Inspect a project, allowed products, and users", persona: "Admin", role: "Admin", app: "Web",
        goal: "Check the project's BSO overview, allowed products (including self collection), and assigned customer users.",
        next: "yard-setup",
        steps: order?.Project ? [
          { route: "/master-data/project-management/" + order.Project.id,
            target: "project-tab-overview",
            text: "Review the project overview: confirm BSO Status is In Progress and check Max Loads per Order for " + order.orderCode + "." },
          { target: "project-tab-allowed-products",
            text: "Open Allowed Products to review the published BC products available on this BSO and their Self Collection flags.",
            act: ["click"], done: { route: "/master-data/project-management/" + order.Project.id + "?tab=allowed-products" } },
          { target: "project-tab-customer-users",
            text: "Open Customer Users to verify which customer accounts are assigned to place or approve orders on this project.",
            act: ["click"], done: { route: "/master-data/project-management/" + order.Project.id + "?tab=customer-users" } },
        ] : [],
      },
      {
        id: "yard-setup", no: "0.12", title: "Inspect a configured yard and lane capacity", persona: "Admin", role: "Admin", app: "Web",
        goal: "Review a configured yard's lane capacity and hand off to Production Planning / Journey 1.",
        next: "order-create",
        steps: yard ? [
          { route: "/master-data/yard-configuration/" + yard.id,
            target: "yard-edit",
            text: "Review yard " + yard.code + " and click Edit to see how net casting length (m) is configured per lane.",
            act: ["click"], done: { route: "/master-data/yard-configuration/" + yard.id + "/edit" } },
          { target: "yard-helper",
            text: "New or unconfigured BC lanes need a net lane capacity (m) here before Production Planning can use them. Lanes missing from BC are excluded." },
          { target: "yard-cancel",
            text: "Click Cancel to return to Yard Configuration. Master data setup is complete and ready for Journey 1 · Order to delivery.",
            act: ["click"], done: { route: "/master-data/yard-configuration" } },
        ] : [],
      },
    ].map(chapter => ({ ...chapter, phase: masterDataPhase[chapter.id], carryState: true })),
  },
  {
    no: 1, title: "Order to delivery", goal: "Follow an order through Stock Out and customer replacement claims.",
    chapters: orderToDeliveryByStage,
  },
  {
    no: 2, title: "Stock correction", goal: "Fix stock when bundles are recut or broken.", chapters: stockCorrection,
  },
  {
    no: 3, title: "Access", goal: "Configure scanner access and compare order notifications by role.", chapters: accessJourney,
  },
];
