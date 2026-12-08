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
        id: "customer-sync", no: "0.10", title: "Review staged customers", persona: "Admin", role: "Admin", app: "Web",
        next: "project-setup",
        steps: [review("/master-data/customer-management" + (order?.Project?.Customer ? "?search=" + order.Project.Customer.registrationNumber : ""),
          "Check the BC customer number and company. Staging shows the customer record linked to the sample order.")],
      },
      {
        id: "project-setup", no: "0.11", title: "Inspect a project and its BC products", persona: "Admin", role: "Admin", app: "Web",
        next: "yard-setup",
        steps: order?.Project ? [review("/master-data/project-management/" + order.Project.id,
          "This project contains the BSO and allowed products for " + order.orderCode + ".")] : [],
      },
      {
        id: "yard-setup", no: "0.12", title: "Inspect a configured yard", persona: "Admin", role: "Admin", app: "Web",
        steps: yard ? [review("/master-data/yard-configuration/" + yard.id,
          "Review yard " + yard.code + " and its capacity from the staging configuration.")] : [],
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
