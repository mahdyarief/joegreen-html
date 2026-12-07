// Mock API entry. One module per domain in js/api/, data in js/mock/.
// Every call is async so a page can later switch to fetch() without changing callers.
// To add a domain: create js/api/<domain>.js + js/mock/<domain>.js, then add ONE import + ONE key here.
import { auth } from "./api/auth.js";
import { orders } from "./api/orders.js";
import { replacementClaims } from "./api/replacementClaims.js";
import { projects } from "./api/projects.js";
import { notifications } from "./api/notifications.js";
import { trucks } from "./api/trucks.js";
import { profile } from "./api/profile.js";
import { settings } from "./api/settings.js";
import { reports } from "./api/reports.js";
import { accounts } from "./api/accounts.js";
import { roles } from "./api/roles.js";
import { permissions } from "./api/permissions.js";
import { products } from "./api/products.js";
import { panelTypes } from "./api/panel-types.js";
import { panelWeights } from "./api/panel-weights.js";
import { bcMappingApi as bcMapping } from "./api/bc-mapping.js";
import { customers } from "./api/customers.js";
import { yards } from "./api/yards.js";
import { stock } from "./api/stock.js";
import { adjustments } from "./api/adjustments.js";
import { brokenProduct } from "./api/broken-product.js";
import { productionPlannings } from "./api/production-plannings.js";
import { salesOrderPlanningMonitors } from "./api/sales-order-planning-monitors.js";
import { productionPlanReports } from "./api/production-plan-reports.js";

export const api = {
  auth,
  orders,
  replacementClaims,
  projects,
  notifications,
  trucks,
  profile,
  settings,
  reports,
  accounts,
  roles,
  permissions,
  products,
  panelTypes,
  panelWeights,
  bcMapping,
  customers,
  yards,
  stock,
  adjustments,
  brokenProduct,
  productionPlannings,
  salesOrderPlanningMonitors,
  productionPlanReports,
};
