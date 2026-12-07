import { Layout, Menu, type MenuProps } from "antd";
import React, { useState } from "react";
import { href, Link, useLocation } from "react-router";
import AlertIcon from "~/assets/alert-icon";
import ArrowDownIcon from "~/assets/arrow-down";
import AvgIcon from "~/assets/avg-icon";
import BoxIcon from "~/assets/box-icon";
import BoxTickIcon from "~/assets/box-tick-icon";
import Calendar2Icon from "~/assets/calendar-2-icon";
import CalendarAddIcon from "~/assets/calendar-add-icon";
import ChartIcon from "~/assets/chart-icon";
import ClockIcon from "~/assets/clock-icon";
import CreateOrderIcon from "~/assets/create-order-icon";
import GraphIcon from "~/assets/graph-icon";
import NoteIcon from "~/assets/note-icon";
import OrderHistoryIcon from "~/assets/order-history-icon";
import PeopleIcon from "~/assets/people-icon";
import ProjectIcon from "~/assets/project-icon";
import RulerIcon from "~/assets/ruler-icon";
import SafeHomeIcon from "~/assets/safe-home-icon";
import ScanBarcodeIcon from "~/assets/scan-barcode-icon";
import SecuritySafeIcon from "~/assets/security-safe-icon";
import SettingIcon from "~/assets/setting-icon";
import ShapeIcon from "~/assets/shape-icon";
import TruckIcon from "~/assets/truck-icon";
import UserSquareIcon from "~/assets/user-square-icon";
import YardLayoutIcon from "~/assets/yard-layout-icon";
import { Permission, usePermission } from "~/lib/permission";
import { cn } from "~/lib/utils";
import { useAuth } from "~/providers/auth-provider";
import { useSelectedProject } from "~/providers/project-provider";
import { SIDEBAR_WIDTH } from "~/routes/_dashboard/route";
import { isProjectBsoOrderable } from "~/routes/_dashboard.master-data.project-management._index/project-bso-status";
const { Sider } = Layout;

type MenuItem = Required<MenuProps>["items"][number];

type AppMenuItem = MenuItem & {
  permission?: Permission;
  children?: AppMenuItem[];
};

function getItem(
  label: React.ReactNode,
  key: string,
  permission?: Permission,
  icon?: React.ReactNode,
  children?: AppMenuItem[],
): AppMenuItem {
  return {
    key,
    icon,
    permission,
    children,
    label:
      children && children?.length > 0 ? label : <Link to={key}>{label}</Link>,
  } as AppMenuItem;
}

function filterMenuByPermission(
  items: AppMenuItem[],
  has: (p: Permission) => boolean,
): MenuItem[] {
  return items
    .filter((item) => {
      if (!item.permission) return true;
      return has(item.permission);
    })
    .map((item) => {
      if (!item.children) return item;

      const filteredChildren = filterMenuByPermission(item.children, has);

      return {
        ...item,
        children: filteredChildren,
      };
    })
    .filter((item) => {
      // Remove parent items with no visible children
      if (item.children && item.children.length === 0) return false;
      return true;
    })
    .filter(Boolean) as AppMenuItem[];
}

/** Removes transaction-only customer menu entries while keeping history menus visible. */
function filterMenuByHiddenKeys(
  items: AppMenuItem[],
  hiddenKeys: Set<string>,
): AppMenuItem[] {
  return items
    .filter((item) => {
      return !hiddenKeys.has(String(item?.key ?? ""));
    })
    .map((item) => {
      if (!item.children) return item;

      return {
        ...item,
        children: filterMenuByHiddenKeys(item.children, hiddenKeys),
      };
    })
    .filter((item) => {
      return !item.children || item.children.length > 0;
    });
}

const customerMenus: AppMenuItem[] = [
  getItem("Projects", "/projects", undefined, <ProjectIcon />, [
    getItem(
      "Order History",
      "/projects/order-history",
      "order.order.read_active_project",
      <OrderHistoryIcon />,
    ),
    getItem(
      "Create Order",
      "/projects/create-order",
      "order.order.create",
      <CreateOrderIcon />,
    ),
    getItem(
      "Order Replacement ",
      "/projects/order-replacement",
      "order.replacement_claim.read_active_project",
      <ShapeIcon />,
    ),
  ]),
  getItem(
    "User Guide",
    "/settings/user-guide",
    Permission.SETTINGS_USER_GUIDE_READ,
    <NoteIcon />,
  ),
  // getItem("Settings", "/settings", <SettingIcon />, [
  //   getItem("Profile", "/settings/profile", <ProfileIcon />),
  // ]),
];

const adminMenus: AppMenuItem[] = [
  getItem("Orders", "/orders", undefined, <OrderHistoryIcon />, [
    getItem(
      "Order List & Tracking",
      "/orders/order-list-and-tracking",
      "order.order.read_any",
      <BoxIcon />,
    ),
    getItem(
      "Create Order",
      "/orders/create-order",
      "order.order.create_any",
      <CreateOrderIcon />,
    ),
    getItem(
      "Order Replacement ",
      "/orders/order-replacement",
      "order.replacement_claim.read_any",
      <ShapeIcon />,
    ),
  ]),
  getItem("Inventory", "/inventories", undefined, <SafeHomeIcon />, [
    getItem(
      "Production Planning",
      "/inventories/production-planning",
      "inventory.production_planning.read",
      <CalendarAddIcon />,
    ),
    getItem(
      "Sales Order Planning Monitor",
      "/inventories/sales-order-planning-monitor",
      "inventory.sales_order_planning_monitor.read",
      <GraphIcon />,
    ),
    getItem(
      "Stock Management",
      "/inventories/inventory-management",
      Permission.INVENTORY_ITEM_READ,
      <ChartIcon />,
    ),
    getItem(
      "Production Plan Report",
      "/inventories/production-plan-report",
      Permission.INVENTORY_PRODUCTION_PLAN_REPORT_READ,
      <GraphIcon />,
    ),
    {
      ...getItem(
        "QR Generator (Legacy)",
        "/inventories/qr-generator",
        "inventory.qr_batch.read",
        <ScanBarcodeIcon />,
      ),
      className: "legacy-qr-menu-item",
    },
    {
      ...getItem(
        "Stock Management (Legacy)",
        "/inventories/stock-management",
        "inventory.item.read",
        <ChartIcon />,
      ),
      className: "legacy-stock-menu-item",
    },
    getItem(
      "Adjustment",
      "/inventories/adjustment",
      "inventory.repacking.read",
      <RulerIcon />,
    ),
  ]),
  getItem("Master Data", "/master-data", undefined, <SettingIcon />, [
    getItem(
      "Truck",
      "/master-data/truck",
      "master_data.truck.read",
      <TruckIcon />,
    ),
    getItem(
      "User Management",
      "/master-data/user-management",
      "master_data.account.read",
      <UserSquareIcon />,
    ),
    getItem(
      "Customer Management",
      "/master-data/customer-management",
      "master_data.customer.read",
      <PeopleIcon />,
    ),
    getItem(
      "Product",
      "/master-data/product",
      "master_data.product_master.read",
      <BoxTickIcon />,
    ),
    getItem(
      "Yard Configuration",
      "/master-data/yard-configuration",
      "master_data.yard_configuration.read",
      <YardLayoutIcon />,
    ),
    getItem(
      "Project Management",
      "/master-data/project-management",
      "master_data.project.read",
      <BoxTickIcon />,
    ),
    getItem(
      "Role Management",
      "/master-data/role-management",
      "master_data.role.read",
      <SecuritySafeIcon />,
    ),
  ]),
  getItem("Reports", "/reports", undefined, <NoteIcon />, [
    getItem(
      "Order Volume & Trend",
      "/reports/order-trend",
      "reports.order_volume_trend.read",
      <AvgIcon />,
    ),
    getItem(
      "Product Contribution",
      "/reports/product-contribution",
      "reports.product_contribution.read",
      <GraphIcon />,
    ),
    getItem(
      "Customer Activity",
      "/reports/customer-activity",
      "reports.customer_activity.read",
      <PeopleIcon />,
    ),
    {
      ...getItem(
        "Customer Complaint / Panel Replacement",
        "/reports/broken-products",
        "reports.customer_complaint.read",
        <AlertIcon />,
      ),
      className: "customer-complaint-menu-item",
    },
  ]),
  getItem("Settings", "/settings", undefined, <SettingIcon />, [
    getItem(
      "Delivery Calendar",
      "/settings/setting-calendar",
      "settings.system_setting.read",
      <Calendar2Icon />,
    ),
    getItem(
      "BC Integration Logs",
      "/settings/bc-integration-logs",
      "settings.system_setting.manage",
      <ClockIcon />,
    ),
    getItem(
      "User Guide",
      "/settings/user-guide",
      Permission.SETTINGS_USER_GUIDE_READ,
      <NoteIcon />,
    ),
  ]),
];

const getMenuKeys = (
  menus: MenuItem[],
  pathname: string,
): { selectedKeys: string[]; openKeys: string[] } => {
  const allKeys: string[] = [];
  const childToParentMap: { [key: string]: string } = {};

  const extractKeys = (items: MenuItem[], parentKey?: string) => {
    items.forEach((item) => {
      if (
        item &&
        typeof item === "object" &&
        "key" in item &&
        item.key &&
        typeof item.key === "string"
      ) {
        allKeys.push(item.key);

        if (parentKey) {
          childToParentMap[item.key] = parentKey;
        }

        if (
          item &&
          typeof item === "object" &&
          "children" in item &&
          item.children
        ) {
          extractKeys(item.children, item.key);
        }
      }
    });
  };

  extractKeys(menus);
  const selectedKey = allKeys
    .filter((key) => pathname.startsWith(key))
    .sort((a, b) => b.length - a.length)[0];

  const openKey = selectedKey ? childToParentMap[selectedKey] : undefined;
  return {
    selectedKeys: selectedKey ? [selectedKey] : [],
    openKeys: openKey ? [openKey] : [],
  };
};

export function useMenus() {
  const { user } = useAuth();
  const { activeProject } = useSelectedProject();
  const { has } = usePermission();

  if (user?.permissionType === "INTERNAL") {
    return filterMenuByPermission(adminMenus, has);
  }

  const hiddenKeys = isProjectBsoOrderable(activeProject?.bsoStatus)
    ? new Set<string>()
    : new Set<string>(["/projects/create-order"]);

  return filterMenuByPermission(
    filterMenuByHiddenKeys(customerMenus, hiddenKeys),
    has,
  );
}

const Sidebar = ({ collapsed }: { collapsed: boolean }) => {
  const location = useLocation();
  const menus = useMenus();

  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [openKeys, setOpenKeys] = useState<string[]>([]);

  React.useEffect(() => {
    const { selectedKeys: newSelectedKeys, openKeys: newOpenKeys } =
      getMenuKeys(menus, location.pathname);
    setSelectedKeys(newSelectedKeys);
    setOpenKeys(newOpenKeys);
  }, [location.pathname]);

  return (
    <div className="p-2 fixed! top-0 left-0 z-10 bottom-0 bg-white">
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        width={SIDEBAR_WIDTH}
        className="rounded-xl h-full"
        style={{ overflowY: "auto", overflowX: "hidden" }}
      >
        <Link to={href("/")} className="flex py-14 justify-center items-center">
          <img
            src="/logo.png"
            alt="logo"
            className={cn("h-12 w-auto", collapsed && "h-6")}
          />
        </Link>
        <Menu
          mode="inline"
          items={menus}
          selectedKeys={selectedKeys}
          openKeys={openKeys}
          onSelect={({ selectedKeys }) => setSelectedKeys(selectedKeys)}
          onOpenChange={(openKeys) => setOpenKeys(openKeys)}
          expandIcon={(props) => (
            <ArrowDownIcon
              className={cn(
                "size-5 transition-transform",
                props.isOpen && "rotate-180",
              )}
            />
          )}
        />
      </Sider>
    </div>
  );
};

export default Sidebar;
