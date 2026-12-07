import { useMemo } from "react";
import { Navigate } from "react-router";
import { useAuth } from "~/providers/auth-provider";

const InternalPermission = {
  ORDER_ALLOW_CUSTOMER_EDIT: "order.order.allow_customer_edit",
  INVENTORY_ITEM_READ: "inventory.item.read",
  INVENTORY_SCAN_REPORT_READ_ALL: "inventory.scan_report.read_all",
  INVENTORY_SCAN_REPORT_READ_OWN: "inventory.scan_report.read_own",
  INVENTORY_STOCK_REPORT_READ: "inventory.stock_report.read",
  INVENTORY_REPACKING_CREATE: "inventory.repacking.create",
  INVENTORY_REPACKING_READ: "inventory.repacking.read",
  INVENTORY_PRODUCTION_PLANNING_READ: "inventory.production_planning.read",
  INVENTORY_PRODUCTION_PLANNING_CREATE: "inventory.production_planning.create",
  INVENTORY_PRODUCTION_PLANNING_UPDATE: "inventory.production_planning.update",
  INVENTORY_PRODUCTION_PLANNING_DELETE: "inventory.production_planning.delete",
  INVENTORY_PRODUCTION_PLANNING_PRINT: "inventory.production_planning.print",
  INVENTORY_PRODUCTION_PLANNING_DOWNLOAD: "inventory.production_planning.download",
  INVENTORY_PRODUCTION_PLAN_REPORT_READ: "inventory.production_plan_report.read",
  INVENTORY_PRODUCTION_PLAN_REPORT_VALIDATE:
    "inventory.production_plan_report.validate",
  INVENTORY_SALES_ORDER_PLANNING_MONITOR_READ: "inventory.sales_order_planning_monitor.read",
  INVENTORY_QR_BATCH_CREATE: "inventory.qr_batch.create",
  INVENTORY_QR_BATCH_DOWNLOAD: "inventory.qr_batch.download",
  INVENTORY_QR_BATCH_PRINT: "inventory.qr_batch.print",
  INVENTORY_QR_BATCH_READ: "inventory.qr_batch.read",
  INVENTORY_QR_BUNDLE_READ: "inventory.qr_bundle.read",
  INVENTORY_STOCK_MOVEMENT_READ: "inventory.stock_movement.read",
  INVENTORY_STOCK_MOVEMENT_STOCK_IN: "inventory.stock_movement.stock_in",
  INVENTORY_STOCK_MOVEMENT_STOCK_OUT: "inventory.stock_movement.stock_out",
  INVENTORY_STOCK_MOVEMENT_STOCK_OUT_MANUAL:
    "inventory.stock_movement.stock_out_manual",
  MASTER_DATA_ACCOUNT_CREATE: "master_data.account.create",
  MASTER_DATA_ACCOUNT_DELETE: "master_data.account.delete",
  MASTER_DATA_ACCOUNT_READ: "master_data.account.read",
  MASTER_DATA_ACCOUNT_UPDATE: "master_data.account.update",
  MASTER_DATA_CUSTOMER_CREATE: "master_data.customer.create",
  MASTER_DATA_CUSTOMER_DELETE: "master_data.customer.delete",
  MASTER_DATA_CUSTOMER_READ: "master_data.customer.read",
  MASTER_DATA_CUSTOMER_UPDATE: "master_data.customer.update",
  MASTER_DATA_CUSTOMER_READ_PROJECTS: "master_data.customer.read_projects",
  MASTER_DATA_CUSTOMER_READ_USERS: "master_data.customer.read_users",
  MASTER_DATA_CUSTOMER_CREATE_USER: "master_data.customer.create_user",
  MASTER_DATA_CUSTOMER_UPDATE_USER: "master_data.customer.update_user",
  MASTER_DATA_PRODUCT_MASTER_CREATE: "master_data.product_master.create",
  MASTER_DATA_PRODUCT_MASTER_DELETE: "master_data.product_master.delete",
  MASTER_DATA_PRODUCT_MASTER_READ: "master_data.product_master.read",
  MASTER_DATA_PRODUCT_MASTER_UPDATE: "master_data.product_master.update",
  MASTER_DATA_PROJECT_ASSIGN_ACCOUNT: "master_data.project.assign_account",
  MASTER_DATA_PROJECT_CREATE: "master_data.project.create",
  MASTER_DATA_PROJECT_MANAGE_ALLOWED_PRODUCT:
    "master_data.project.manage_allowed_product",
  MASTER_DATA_PROJECT_READ: "master_data.project.read",
  MASTER_DATA_PROJECT_READ_ALLOWED_PRODUCT:
    "master_data.project.read_allowed_product",
  MASTER_DATA_PROJECT_READ_CUSTOMER_USERS:
    "master_data.project.read_customer_users",
  MASTER_DATA_PROJECT_UNASSIGN_ACCOUNT: "master_data.project.unassign_account",
  MASTER_DATA_PROJECT_DELETE: "master_data.project.delete",
  MASTER_DATA_PROJECT_UPDATE: "master_data.project.update",
  MASTER_DATA_YARD_CONFIGURATION_CREATE: "master_data.yard_configuration.create",
  MASTER_DATA_YARD_CONFIGURATION_READ: "master_data.yard_configuration.read",
  MASTER_DATA_YARD_CONFIGURATION_UPDATE: "master_data.yard_configuration.update",
  MASTER_DATA_ROLE_CREATE: "master_data.role.create",
  MASTER_DATA_ROLE_DELETE: "master_data.role.delete",
  MASTER_DATA_ROLE_READ: "master_data.role.read",
  MASTER_DATA_ROLE_UPDATE: "master_data.role.update",
  MASTER_DATA_TRUCK_CREATE: "master_data.truck.create",
  MASTER_DATA_TRUCK_READ: "master_data.truck.read",
  MASTER_DATA_TRUCK_UPDATE: "master_data.truck.update",
  MASTER_DATA_TRUCK_DELETE: "master_data.truck.delete",
  ORDER_APPROVE_ADMIN: "order.order.approve_admin",
  ORDER_CANCEL: "order.order.cancel",
  ORDER_CREATE_ANY: "order.order.create_any",
  ORDER_MARK_DELIVERED: "order.order.mark_delivered",
  ORDER_MARK_ON_DELIVERY: "order.order.mark_on_delivery",
  ORDER_READ_ANY: "order.order.read_any",
  ORDER_UPDATE_ANY: "order.order.update_any",
  REPORT_CUSTOMER_ACTIVITY_READ: "reports.customer_activity.read",
  REPORT_CUSTOMER_COMPLAINT_READ: "reports.customer_complaint.read",
  REPORT_ORDER_VOLUME_TREND_READ: "reports.order_volume_trend.read",
  REPORT_PRODUCT_CONTRIBUTION_READ: "reports.product_contribution.read",
  SETTINGS_DELIVERY_BLACKOUT_CREATE: "settings.delivery_blackout.create",
  SETTINGS_DELIVERY_BLACKOUT_DELETE: "settings.delivery_blackout.delete",
  SETTINGS_DELIVERY_BLACKOUT_READ: "settings.delivery_blackout.read",
  SETTINGS_DELIVERY_BLACKOUT_UPDATE: "settings.delivery_blackout.update",
  SETTINGS_SYSTEM_SETTING_MANAGE: "settings.system_setting.manage",
  SETTINGS_SYSTEM_SETTING_READ: "settings.system_setting.read",
  SETTINGS_USER_GUIDE_CREATE: "settings.user_guide.create",
  SETTINGS_USER_GUIDE_DELETE: "settings.user_guide.delete",
  SETTINGS_USER_GUIDE_UPDATE: "settings.user_guide.update",
  ORDER_REPLACEMENT_CLAIM_READ_ANY: "order.replacement_claim.read_any",
  ORDER_REPLACEMENT_CLAIM_APPROVE: "order.replacement_claim.approve",
} as const;

const ExternalPermission = {
  ORDER_APPROVE_CUSTOMER: "order.order.approve_customer",
  ORDER_CREATE: "order.order.create",
  ORDER_PRINT_DETAIL: "order.order.print_detail",
  ORDER_READ_ACTIVE_PROJECT: "order.order.read_active_project",
  ORDER_UPDATE: "order.order.update",
  ORDER_UPDATE_OWN: "order.order.update_own",
  ORDER_UPDATE_PROJECT: "order.order.update_project",
  ORDER_UPDATE_SHIPPING: "order.order.update_shipping",
  ORDER_REPLACEMENT_CLAIM_CREATE: "order.replacement_claim.create",
  ORDER_REPLACEMENT_CLAIM_READ_ACTIVE_PROJECT:
    "order.replacement_claim.read_active_project",
} as const;

const SharedPermission = {
  SETTINGS_USER_GUIDE_READ: "settings.user_guide.read",
} as const;

export const Permission = {
  ...InternalPermission,
  ...ExternalPermission,
  ...SharedPermission,
} as const;

export type Permission = (typeof Permission)[keyof typeof Permission];

export function usePermission() {
  const { user } = useAuth();

  const permissionSet = useMemo(
    () => new Set(user?.permissions ?? []),
    [user?.permissions],
  );

  function has(permission: Permission) {
    return permissionSet.has(permission);
  }

  function hasAll(permissions: Permission[]) {
    return permissions.every((p) => permissionSet.has(p));
  }

  function hasAny(permissions: Permission[]) {
    return permissions.some((p) => permissionSet.has(p));
  }

  return { has, hasAll, hasAny };
}

export function withPermission<T extends object>(
  Component: React.ComponentType<T>,
  ...permissions: Permission[]
) {
  const WrappedComponent = (props: T) => {
    const { has, hasAny } = usePermission();

    const allowed =
      permissions.length <= 1
        ? has(permissions[0] as Permission)
        : hasAny(permissions);

    if (!allowed) {
      return <Navigate to="/403" replace />;
    }

    return <Component {...props} />;
  };

  return WrappedComponent;
}
