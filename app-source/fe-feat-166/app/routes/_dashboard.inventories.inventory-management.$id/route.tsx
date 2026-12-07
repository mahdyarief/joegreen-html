import { Table, type TableProps } from "antd";
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Link, Navigate, useParams } from "react-router";
import CubeStock from "~/assets/cube-stock";
import DisplayTypeStatus from "~/components/display-type-status";
import { useInventoryMovementHistory } from "~/hooks/use-planning-inventory-queries";
import dayjs from "~/lib/dayjs";
import { isStockReportTimezone, getStockReportPaginationError } from "~/lib/stock-report";
import { queries } from "~/queries";
import type { InventoryMovementHistoryRecord } from "~/sdk";
import StockDetailFilter from "../_dashboard.inventories.stock-management.$id/stock-management-detail-filter";
import useStockMovementDetailSearchParams from "../_dashboard.inventories.stock-management.$id/hooks/useStockMovementDetailSearchParams";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { Permission, usePermission } from "~/lib/permission";

function messageFor(error: unknown) {
  return isAxiosError<{ message?: string }>(error) && error.response?.data?.message
    ? error.response.data.message : error instanceof Error ? error.message : "Unable to load stock movement history.";
}

function InventoryMovementHistoryContent() {
  const { has } = usePermission();
  const { id = "" } = useParams<{ id: string }>();
  const { params, updatePaginationParams } = useStockMovementDetailSearchParams();
  const { page, pageSize, search, createdAt } = params;
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  const dateValid = !createdAt || (/^\d{4}-\d{2}-\d{2}$/.test(createdAt) && dayjs(createdAt).isValid() && dayjs(createdAt).format("YYYY-MM-DD") === createdAt && createdAt >= "1001-01-01" && createdAt <= "9998-12-31");
  const validationError = !validId ? "Invalid Item ID."
    : !isStockReportTimezone(timezone) ? "Display timezone is unavailable."
    : !dateValid ? "Enter a valid movement date."
    : search.trim().length > 150 ? "Search must not exceed 150 characters."
    : getStockReportPaginationError(page, pageSize);
  const item = useQuery({ ...queries.stockManagement.detail(id), enabled: validId });
  const history = useInventoryMovementHistory({ itemId: id, page, pageSize, search: search.trim() || undefined, createdAt: createdAt || undefined, timezone }, !validationError);
  const tableError = validationError || (history.isError ? messageFor(history.error) : undefined);
  const columns: TableProps<InventoryMovementHistoryRecord>["columns"] = [
    { title: "#", width: 50, render: (_, __, index) => (page - 1) * pageSize + index + 1 },
    { title: "MOVEMENT CODE", dataIndex: "movementCode", width: 180, render: (value) => <span className="block break-all font-semibold">{value}</span> },
    { title: "MOVEMENT DATE", width: 130, render: (_, row) => dayjs(row.createdAt).tz(timezone).format("DD MMM YYYY") },
    { title: "MOVEMENT TIME", width: 120, render: (_, row) => dayjs(row.createdAt).tz(timezone).format("HH:mm:ss") },
    { title: "CREATED BY", width: 160, render: (_, row) => row.CreatedByAccount?.fullName || "—" },
    { title: "TYPE", dataIndex: "movementType", width: 80, render: (_, row) => <DisplayTypeStatus status={row.movementType} /> },
    { title: "QTY BEFORE", dataIndex: "qtyBefore", width: 120, align: "right" },
    { title: "QTY IN", width: 100, align: "right", render: (_, row) => row.movementType === "IN" ? <span className="text-primary">+{row.qty}</span> : "—" },
    { title: "QTY OUT", width: 100, align: "right", render: (_, row) => row.movementType === "OUT" ? <span className="text-red-500">-{row.qty}</span> : "—" },
    { title: "QTY AFTER", dataIndex: "qtyAfter", width: 120, align: "right" },
    { title: "REFERENCE", dataIndex: "refCode", width: 200, render: (_, row) =>
      row.refType === "PRODUCTION_PLANNING" && has(Permission.INVENTORY_PRODUCTION_PLANNING_READ)
        ? <Link className="text-primary break-all" to={`/inventories/production-planning/${row.refId}`}>{row.refCode}</Link>
        : <span className="break-all">{row.refCode}</span> },
  ];
  return <>
    <Meta title="Stock Movement History" />
    <PageTitle title={`Stock Management - ${item.data?.ProductMaster?.name ?? "—"}`} description={item.data?.itemCode}
      backUrl="/inventories/inventory-management" backLabel="Back to Stock Management"
      action={<div className="px-4 py-2 bg-white border rounded-lg flex items-center gap-3"><CubeStock className="size-5 text-primary" /><div className="flex items-baseline gap-1"><span className="font-semibold text-sm">Current Stock:</span><span className="font-bold text-lg text-primary">{item.isSuccess ? item.data?.stockPcs ?? "—" : "—"}</span></div></div>} />
    <StockDetailFilter />
    <div className="section py-6">
      <Table<InventoryMovementHistoryRecord> rowKey="id" columns={columns} scroll={{ x: 1450 }} loading={!validationError && history.isFetching}
        dataSource={tableError ? [] : history.data?.records ?? []}
        locale={tableError ? { emptyText: <span role="status" className="break-words text-body-1 text-red-600">{tableError}</span> } : undefined}
        pagination={{ current: page, pageSize, total: tableError ? 0 : history.data?.count ?? 0, simple: true, showQuickJumper: true,
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`,
          onChange: (nextPage, nextSize) => updatePaginationParams({ page: nextPage, pageSize: nextSize }) }} />
    </div>
  </>;
}

function InventoryMovementHistoryPage() {
  const { hasAll } = usePermission();

  if (
    !hasAll([
      Permission.INVENTORY_STOCK_MOVEMENT_READ,
      Permission.INVENTORY_ITEM_READ,
    ])
  ) {
    return <Navigate to="/403" replace />;
  }

  return <InventoryMovementHistoryContent />;
}

export default InventoryMovementHistoryPage;
