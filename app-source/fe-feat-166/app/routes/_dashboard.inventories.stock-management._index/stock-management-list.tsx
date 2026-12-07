import { useQuery } from "@tanstack/react-query";
import { Button, Table, type TableProps } from "antd";
import type { ColumnType } from "antd/es/table";
import { href, Link } from "react-router";
import { usePermission } from "~/lib/permission";
import { queries } from "~/queries";
import useInvetoriesStockManagementSearchParams from "./hooks/useInvetoriesStockManagementSearchParams";

type StockManagementListProps = {
  historyDestination?: (itemId: string) => string;
  showReadErrors?: boolean;
};

const StockManagementList = ({
  historyDestination,
  showReadErrors = false,
}: StockManagementListProps = {}) => {
  const { params, updatePaginationParams } =
    useInvetoriesStockManagementSearchParams();

  const { has } = usePermission();
  const isAllowedReadStockMovement = has("inventory.stock_movement.read");
  const { page, pageSize, search, lowStockOnly } = params;
  const { data, isPending, isFetching, isError, refetch } = useQuery(
    queries.stockManagement.list({
      page,
      pageSize,
      search,
      lowStockOnly,
    }),
  );
  const readFailed = showReadErrors && isError;

  type StockItem = NonNullable<typeof data>["data"][number];

  const columns: TableProps<StockItem>["columns"] = [
    {
      title: "#",
      width: 50,
      render: (_, __, index) => index + 1,
    },
    {
      title: "ITEM CODE",
      dataIndex: "itemCode",
      width: 200,
    },
    {
      title: "ITEM NAME",
      width: 400,
      render: (_, record) => (
        <div>
          <div className="font-medium">{record.ProductMaster?.name}</div>
          <span style={{ color: "gray", fontSize: 12 }}>
            {record.ProductMaster?.displaySpecification}
          </span>
        </div>
      ),
    },
    {
      title: "CURRENT STOCK",
      dataIndex: "stockPcs",
      width: 150,
    },
    {
      title: "TOTAL AREA (m²)",
      dataIndex: "totalAreaM2",
      width: 150,
    },
    ...(isAllowedReadStockMovement
      ? ([
        {
          title: "STOCK MOVEMENT",
          width: 150,
          render: (_, record) => {
            if (!record.id) return "-";
            return (
              <Link
                to={
                  historyDestination?.(record.id) ??
                  href("/inventories/stock-management/:id", {
                    id: record.id,
                  })
                }
                className="font-semibold underline!"
              >
                See History
              </Link>
            );
          },
        },
      ] as ColumnType<StockItem>[])
      : []),
  ];

  return (
    <div className="section py-6">
      <Table
        rowKey="id"
        loading={showReadErrors ? isFetching : isPending}
        columns={columns}
        dataSource={readFailed ? [] : data?.data ?? []}
        locale={readFailed ? {
          emptyText: <div role="status" className="space-y-2 text-body-1">
            <p className="text-red-600">Unable to load current stock. Refresh the list to view verified balances.</p>
            <Button size="small" loading={isFetching} onClick={() => void refetch()}>Refresh list</Button>
          </div>,
        } : undefined}
        pagination={{
          total: readFailed ? 0 : data?.total,
          pageSize,
          current: page,
          simple: true,
          showQuickJumper: true,
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`,
          onChange: (page, pageSize) =>
            updatePaginationParams({ page, pageSize }),
        }}
        scroll={{ x: 1100 }}
      />
    </div>
  );
};

export default StockManagementList;
