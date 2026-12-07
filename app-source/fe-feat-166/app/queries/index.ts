import { mergeQueryKeys } from "@lukemorales/query-key-factory";
import { deliveryBlackouts } from "~/queries/blackout";
import { bcIntegration } from "~/queries/bc-integration";
import { brokenProduct } from "~/queries/broken-product";
import { customers } from "~/queries/customers";
import { notification } from "~/queries/notification";
import { orders } from "~/queries/orders";
import { adjustments } from "~/queries/adjustments";
import { products } from "~/queries/products";
import { qrBatches } from "~/queries/qr-batches";
import { qrBundles } from "~/queries/qr-bundles";
import { reports } from "~/queries/reports";
import { scanReports } from "~/queries/scan-reports";
import { stockReports } from "~/queries/stock-reports";
import { roles } from "~/queries/roles";
import { stockManagement } from "~/queries/stock-management";
import { stockMovement } from "~/queries/stock-movement";
import { systemSetting } from "~/queries/system-setting";
import { trucks } from "~/queries/trucks";
import { users } from "~/queries/users";
import { userGuides } from "~/queries/user-guides";
import { projects } from "./projects";
import { permissions } from "~/queries/permissions";
import { orderReplacement } from "~/queries/order-replacement";
import { yardConfiguration } from "~/queries/yard-configuration";
import { productionPlannings } from "~/queries/production-plannings";
import { salesOrderPlanningMonitors } from "~/queries/sales-order-planning-monitors";
import { inventoryMovements } from "~/queries/planning-inventory";
import { productionPlanReports } from "~/queries/production-plan-reports";

export const queries = mergeQueryKeys(
  orders,
  adjustments,
  bcIntegration,
  trucks,
  users,
  stockManagement,
  stockMovement,
  brokenProduct,
  customers,
  permissions,
  products,
  projects,
  roles,
  notification,
  qrBatches,
  qrBundles,
  reports,
  scanReports,
  stockReports,
  systemSetting,
  deliveryBlackouts,
  orderReplacement,
  userGuides,
  yardConfiguration,
  productionPlannings,
  salesOrderPlanningMonitors,
  inventoryMovements,
  productionPlanReports,
);
