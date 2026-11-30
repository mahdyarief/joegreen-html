// Sidebar menus, mirrors fe-feat-166/app/routes/_dashboard/sidebar.tsx.
import { auth } from "./auth.js";

const item = (label, path, permission, icon, children) => ({ label, path, permission, icon, children });

const customerMenus = [
  item("Projects", "/projects", null, "folder", [
    item("Order History", "/projects/order-history", "order.order.read_active_project", "history"),
    item("Create Order", "/projects/create-order", "order.order.create", "plus"),
    item("Order Replacement", "/projects/order-replacement", "order.replacement_claim.read_active_project", "shapes"),
  ]),
  item("User Guide", "/settings/user-guide", "settings.user_guide.read", "note"),
];

const adminMenus = [
  item("Orders", "/orders", null, "history", [
    item("Order List & Tracking", "/orders/order-list-and-tracking", "order.order.read_any", "box"),
    item("Create Order", "/orders/create-order", "order.order.create_any", "plus"),
    item("Order Replacement", "/orders/order-replacement", "order.replacement_claim.read_any", "shapes"),
  ]),
  item("Inventory", "/inventories", null, "warehouse", [
    item("Production Planning", "/inventories/production-planning", "inventory.production_planning.read", "calendarPlus"),
    item("Sales Order Planning Monitor", "/inventories/sales-order-planning-monitor", "inventory.sales_order_planning_monitor.read", "trend"),
    item("Stock Management", "/inventories/inventory-management", "inventory.item.read", "chart"),
    item("Production Plan Report", "/inventories/production-plan-report", "inventory.production_plan_report.read", "trend"),
    // Legacy QR Generator + Stock Management (Legacy) are intentionally not ported (owner decision 2026-11-30).
    item("Adjustment", "/inventories/adjustment", "inventory.repacking.read", "ruler"),
  ]),
  item("Master Data", "/master-data", null, "settings", [
    item("Truck", "/master-data/truck", "master_data.truck.read", "truck"),
    item("User Management", "/master-data/user-management", "master_data.account.read", "userSquare"),
    item("Customer Management", "/master-data/customer-management", "master_data.customer.read", "users"),
    item("Product", "/master-data/product", "master_data.product_master.read", "boxCheck"),
    item("Yard Configuration", "/master-data/yard-configuration", "master_data.yard_configuration.read", "layout"),
    item("Project Management", "/master-data/project-management", "master_data.project.read", "boxCheck"),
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
const filter = (items) =>
  items
    .filter((i) => auth.has(i.permission))
    .map((i) => (i.children ? { ...i, children: filter(i.children) } : i))
    .filter((i) => !i.children || i.children.length);

export function menus(activeProject) {
  if (auth.user?.permissionType === "INTERNAL") return filter(adminMenus);
  // Customer can only create orders on an orderable (IN_PROGRESS) project.
  const hideCreate = activeProject?.bsoStatus !== "IN_PROGRESS"; // isProjectBsoOrderable in project-bso-status.ts
  const strip = (items) =>
    items
      .filter((i) => !(hideCreate && i.path === "/projects/create-order"))
      .map((i) => (i.children ? { ...i, children: strip(i.children) } : i));
  return filter(strip(customerMenus));
}

// Flat list of leaf paths, used to register placeholder routes.
export const allMenuPaths = [...new Set([...customerMenus, ...adminMenus].flatMap((i) => (i.children ?? [i]).map((c) => c.path)))];
export const menuLabel = (path) =>
  [...customerMenus, ...adminMenus].flatMap((i) => i.children ?? [i]).find((c) => c.path === path)?.label;
