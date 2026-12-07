import { Button, Dropdown, type MenuProps } from "antd";
import { BarChartOutlined } from "@ant-design/icons";
import type { ItemType } from "antd/es/menu/interface";
import { useState } from "react";
import { Link } from "react-router";
import AddIcon from "~/assets/add-icon";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import ScanBarcodeIcon from "~/assets/scan-barcode-icon";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { usePermission, withPermission } from "~/lib/permission";
import StockInModal from "./partials/modal-stock-in";
import StockOutModal from "./partials/modal-stock-out";
import StockManagementList from "./stock-management-list";
import StockFilter from "./stock-management-list-filter";

const StockManagementListPage = () => {
  const [openStockIn, setOpenStockIn] = useState(false);
  const [openStockOut, setOpenStockOut] = useState(false);
  const { has, hasAny } = usePermission();
  const isAllowedScanReport = hasAny([
    "inventory.scan_report.read_all",
    "inventory.scan_report.read_own",
  ]);
  const isAllowedStockIn = has("inventory.stock_movement.stock_in");
  const isAllowedStockReport = has("inventory.stock_report.read");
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
        title="Stock Management (Legacy)"
        description="Track, update, and optimize inventory levels in real time."
      />

      <PageTitle
        title="Stock Management (Legacy)"
        description="Track, update, and optimize inventory levels in real time."
        action={
          <div className="flex flex-wrap items-center gap-3">
            {isAllowedScanReport && (
              <Link to="/inventories/stock-management/scan-report">
                <Button size="middle" icon={<ScanBarcodeIcon className="size-5" />}>
                  Scan History
                </Button>
              </Link>
            )}
            {isAllowedStockReport && (
              <Link to="/inventories/stock-management/stock-report">
                <Button size="middle" icon={<BarChartOutlined />}>
                  Stock Report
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

      <StockManagementList />

      {/* Modals */}
      <StockInModal open={openStockIn} onClose={() => setOpenStockIn(false)} />
      <StockOutModal
        open={openStockOut}
        onClose={() => setOpenStockOut(false)}
      />
    </>
  );
};

export default withPermission(StockManagementListPage, "inventory.item.read");
