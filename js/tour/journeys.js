import { master, orderData, production } from "../mock/staging-data.js";
import { panelTypesChapter, wireTypesChapter, concreteDensityChapter, productSettingsEndToEndChapter } from "./staging-settings-chapters.js";
import { orderToDelivery } from "./order-to-delivery.js";
import { orderToDeliveryScenarios } from "./order-to-delivery-scenarios.js";
import { bcMappingChapter, bcMappingGrooveTailChapter, bcMappingRecoveryChapter, bcMappingSkipChapter, productLifecycleChapter } from "./bc-mapping-chapters.js";

const order = orderData.orders[0];
const plan = production.plannings.find(row => row.status === "PROCESSED");
const yard = master.yards.find(row => row.id === plan?.YardConfigurationId);
const review = (route, text, target) => ({ route, text, target });
const unavailable = (id, no, title, role = "Admin", app = "Web") => ({
  id, no, title, persona: role, role, app, unavailable: true,
});

export const journeys = [
  {
    no: 0, title: "Master data setup", goal: "Set up Product Settings (Panel Types, Wire Types, BC Mapping, Concrete Density), sync BC products, then review customers, projects, and yards.", chapters: [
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
    ],
  },
  {
    no: 1, title: "Order to delivery", goal: "Create a local delivery from staging master data and follow it from order to Stock Out.",
    chapters: [...orderToDelivery, ...orderToDeliveryScenarios],
  },
  {
    no: 2, title: "Stock correction", goal: "Fix stock when bundles are recut or broken.", chapters: [
      unavailable("recut", "2.1", "Recut bundles to a new length", "Repacking Team", "Mobile"),
      unavailable("broken", "2.2", "Record a broken product"),
    ],
  },
  {
    no: 3, title: "Access", goal: "Inspect the roles used by the web and scanner previews.", chapters: [
      unavailable("role-access", "3.1", "Give a role scanner access"),
      unavailable("role-mobile", "3.2", "Open the scanner as that role", "Admin", "Web → Mobile"),
    ],
  },
];
