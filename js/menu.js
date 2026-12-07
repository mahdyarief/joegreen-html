// Sidebar menus, mirrors fe-feat-166/app/routes/_dashboard/sidebar.tsx.
import { auth, hasPermission } from "./auth.js";

const item = (label, path, permission, icon, children) => ({ label, path, permission, icon, children });

const productSettings = item("Product Settings", "/master-data/product-settings", "settings.system_setting.read", "settings");
// Ordered as the Admin sets up products: panel and wire types, then BC import rules, then production density.
const productSettingsLinks = [
  { slug: "panel-types", label: "Panel Types", permission: "settings.system_setting.read", description: "Manage panel types and the prefixes used to generate product and item codes." },
  { slug: "wire-types", label: "Wire Types", permission: "settings.system_setting.read", description: "Manage wire types and the tail each writes in product codes." },
  { slug: "bc-mapping", label: "BC Mapping", permission: "master_data.product_master.read", description: "Configure how Business Central item codes map to products." },
  { slug: "concrete-density", label: "Concrete Density", permission: "settings.system_setting.read", description: "Set panel density, the planning fallback and the concrete volume limit per shift." },
].map(link => ({ ...link, path: `/master-data/product/${link.slug}` }));
export const PRODUCT_SETTINGS_PATH = productSettings.path;
export const PRODUCT_SETTINGS_PERMISSION = productSettings.permission;
export const visibleProductSettingsLinks = (user = auth.user) =>
  productSettingsLinks.filter(link => hasPermission(user, link.permission));
export const activeMenuPath = (pathname, user = auth.user) =>
  hasPermission(user, productSettings.permission) && visibleProductSettingsLinks(user).some(link => link.path === pathname)
    ? productSettings.path : pathname;

const customerMenus = [
  item("Projects", "/projects", null, "folder", [
    item("Order History", "/projects/order-history", "order.order.read_active_project", "history"),
    item("Create Order", "/projects/create-order", "order.order.create", "plus"),
    item("Order Replacement", "/projects/order-replacement", "order.replacement_claim.read_active_project", "shapes"),
  ]),
  item("User Guide", "/settings/user-guide", "settings.user_guide.read", "note"),
];

const adminMenus = [
  item("Order Management", "/orders", null, "box", [
    item("Order List & Tracking", "/orders/order-list-and-tracking", "order.order.read_any", "box"),
    item("Create Order", "/orders/create-order", "order.order.create_any", "plus"),
    item("Order Replacement", "/orders/order-replacement", "order.replacement_claim.read_any", "shapes"),
  ]),
  // Items follow the work: see what is open → plan → check the result → print for the floor.
  item("Plan Management", "/plans", null, "calendarPlus", [
    item("Sales Order Planning Monitor", "/inventories/sales-order-planning-monitor", "inventory.sales_order_planning_monitor.read", "trend"),
    item("Production Planning", "/inventories/production-planning", "inventory.production_planning.read", "calendarPlus"),
    item("Production Plan Report", "/inventories/production-plan-report", "inventory.production_plan_report.read", "chart"),
    item("Cutting List", "/plans/cutting-list", "inventory.production_plan_report.read", "printer"),
  ]),
  // Legacy QR Generator + Stock Management (Legacy) are intentionally not ported (owner decision 2026-11-30).
  item("Inventory Management", "/inventories", null, "warehouse", [
    item("Stock Management", "/inventories/inventory-management", "inventory.item.read", "qr"),
    item("Adjustment", "/inventories/adjustment", "inventory.repacking.read", "ruler"),
    // No dedicated broken-product permission exists yet; repacking read is the closest.
    item("Broken Product", "/inventories/broken-product", "inventory.repacking.read", "alert"),
  ]),
  // Related data side-by-side: customer + project → catalog, fleet & yard → access (users + roles).
  item("Master Data", "/master-data", null, "book", [
    item("Customer Management", "/master-data/customer-management", "master_data.customer.read", "users"),
    item("Project Management", "/master-data/project-management", "master_data.project.read", "folder"),
    item("Product", "/master-data/product", "master_data.product_master.read", "boxCheck"),
    productSettings,
    item("Truck", "/master-data/truck", "master_data.truck.read", "truck"),
    item("Yard Configuration", "/master-data/yard-configuration", "master_data.yard_configuration.read", "layout"),
    item("User Management", "/master-data/user-management", "master_data.account.read", "userSquare"),
    item("Role Management", "/master-data/role-management", "master_data.role.read", "shield"),
  ]),
  item("Reports", "/reports", null, "note", [
    item("Order Volume & Trend", "/reports/order-trend", "reports.order_volume_trend.read", "chart"),
    item("Product Contribution", "/reports/product-contribution", "reports.product_contribution.read", "trend"),
    item("Customer Activity", "/reports/customer-activity", "reports.customer_activity.read", "users"),
    item("Customer Complaint / Panel Replacement", "/reports/broken-products", "reports.customer_complaint.read", "alert"),
  ]),
  item("Settings", "/settings", null, "settings", [
    item("Delivery Calendar", "/settings/setting-calendar", "settings.system_setting.read", "calendar"),
    item("BC Integration Logs", "/settings/bc-integration-logs", "settings.system_setting.manage", "clock"),
    item("User Guide", "/settings/user-guide", "settings.user_guide.read", "note"),
  ]),
];

// Drop items without permission, then parents left with no children.
const filter = (items, user) =>
  items
    .filter((i) => hasPermission(user, i.permission))
    .map((i) => (i.children ? { ...i, children: filter(i.children, user) } : i))
    .filter((i) => !i.children || i.children.length);

// user defaults to the signed-in one; the login page passes a role's demo user to preview its menu.
export function menus(activeProject, user = auth.user) {
  if (user?.permissionType === "INTERNAL") return filter(adminMenus, user);
  // Customer can only create orders on an orderable (IN_PROGRESS) project.
  const hideCreate = activeProject?.bsoStatus !== "IN_PROGRESS"; // isProjectBsoOrderable in project-bso-status.ts
  const strip = (items) =>
    items
      .filter((i) => !(hideCreate && i.path === "/projects/create-order"))
      .map((i) => (i.children ? { ...i, children: strip(i.children) } : i));
  return filter(strip(customerMenus), user);
}

// Landing page: the first page in the user's own menu (a role without menus lands on Profile).
export function homePath(user = auth.user) {
  const first = menus({ bsoStatus: "IN_PROGRESS" }, user)[0];
  return (first?.children?.[0] ?? first)?.path ?? "/settings/profile";
}

// Mobile scanner app (/mobile/): what each permission shows. Source: inventory-scanner src/constants/permissions.ts,
// app/(tabs)/_layout.tsx (tabs) and app/(tabs)/index.tsx (Home cards).
export const mobileMenus = [
  { label: "Stock In", permission: "inventory.stock_movement.stock_in" },
  { label: "Stock Out", permission: "inventory.stock_movement.stock_out" },
  { label: "Planning", permission: "inventory.qr_batch.read" },
  { label: "Adjustment", permission: "inventory.repacking.read" },
];
export const mobileMenusFor = (user) => (user?.permissionType === "EXTERNAL" ? [] : mobileMenus.filter((m) => hasPermission(user, m.permission)));

// Flat list of leaf paths, used to register placeholder routes.
export const allMenuPaths = [...new Set([...customerMenus, ...adminMenus].flatMap((i) => (i.children ?? [i]).map((c) => c.path)))];
export const menuLabel = (path) =>
  [...customerMenus, ...adminMenus].flatMap((i) => i.children ?? [i]).find((c) => c.path === path)?.label;
