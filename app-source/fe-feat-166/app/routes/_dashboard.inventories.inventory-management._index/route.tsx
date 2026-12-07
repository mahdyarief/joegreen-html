import { Button, Dropdown, type MenuProps } from "antd";
import { BarChartOutlined } from "@ant-design/icons";
import type { ItemType } from "antd/es/menu/interface";
import { useState } from "react";
import { Link } from "react-router";
import AddIcon from "~/assets/add-icon";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import { useAuth } from "~/providers/auth-provider";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { usePermission, withPermission } from "~/lib/permission";
import PlanningInventoryMovementModal from "~/components/planning-inventory-movement-modal";
import StockManagementList from "../_dashboard.inventories.stock-management._index/stock-management-list";
import StockFilter from "../_dashboard.inventories.stock-management._index/stock-management-list-filter";

const StockManagementListPage = () => {
  const [openStockIn, setOpenStockIn] = useState(false);
  const [openStockOut, setOpenStockOut] = useState(false);
  const { has } = usePermission();
  const { user } = useAuth();
  const isAllowedStockIn = has("inventory.stock_movement.stock_in");
  const isAllowedStockReport =
    user?.permissionType === "INTERNAL" &&
    has("inventory.production_plan_report.read");
  const isAllowedStockOut = has("inventory.stock_movement.stock_out");

  const items: MenuProps["items"] = [
    ...(isAllowedStockIn
      ? ([
          {
            key: "in",
            label: (
              <div className="flex items-center pl-2 gap-2">
                <AddIcon className="size-4" />
                <span className="font-semibold">Stock In</span>
              </div>
            ),
            onClick: () => setOpenStockIn(true),
          },
          ...(isAllowedStockOut ? [{ type: "divider" }] : []),
        ] as ItemType[])
      : []),
    ...(isAllowedStockOut
      ? [
          {
            key: "out",
            label: (
              <div className="flex items-center pl-2 gap-2">
                <AddIcon className="size-4" />
                <span className="font-semibold">Stock Out</span>
              </div>
            ),
            onClick: () => setOpenStockOut(true),
          },
        ]
      : []),
  ];

  return (
    <>
      <Meta
        title="Stock Management"
        description="Track, update, and optimize inventory levels in real time."
      />

      <PageTitle
        title="Stock Management"
        description="Track, update, and optimize inventory levels in real time."
        action={
          <div className="flex flex-wrap items-center gap-3">
            {isAllowedStockReport && (
              <Link to="/inventories/production-plan-report">
                <Button size="middle" icon={<BarChartOutlined />}>
                  Production Plan Report
                </Button>
              </Link>
            )}
            {(isAllowedStockIn || isAllowedStockOut) && (
              <Dropdown menu={{ items }} trigger={["click"]}>
                <Button
                  size="middle"
                  icon={<AddIcon className="size-4" />}
                  variant="solid"
                  color="default"
                >
                  Create
                  <ArrowDownBoldIcon />
                </Button>
              </Dropdown>
            )}
          </div>
        }
      />

      <StockFilter />

      <StockManagementList
        showReadErrors
        historyDestination={(id) =>
          `/inventories/inventory-management/${encodeURIComponent(id)}`
        }
      />

      {/* Modals */}
      {isAllowedStockIn && openStockIn && (
        <PlanningInventoryMovementModal
          open={openStockIn}
          direction="IN"
          onClose={() => setOpenStockIn(false)}
        />
      )}
      {isAllowedStockOut && openStockOut && (
        <PlanningInventoryMovementModal
          open={openStockOut}
          direction="OUT"
          onClose={() => setOpenStockOut(false)}
        />
      )}
    </>
  );
};

export default withPermission(StockManagementListPage, "inventory.item.read");
