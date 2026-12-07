import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Table, Tooltip, type TableProps } from "antd";
import { href, useNavigate } from "react-router";
import Edit2Icon from "~/assets/edit-2-icon";
import Tag from "~/components/tag";
import BundleMilestone from "~/components/bundle-milestone";
import { getBcProductionOrderCreateStatusColor } from "~/lib/bc-production-order-create-status";
import { queries } from "~/queries";
import useInventoriesQrGeneratorSearchParams from "./hooks/useInventoriesQrGeneratorSearchParams";

const QRList = () => {
  const navigate = useNavigate();
  const { params, validationError, updatePaginationParams } =
    useInventoriesQrGeneratorSearchParams();
  const { page, pageSize, search, stockInStatus } = params;

  const { data, isPending, isFetching, isError, refetch } = useQuery({
    ...queries.qrBatches.list({ page, pageSize, search, stockInStatus }),
    enabled: !validationError,
  });

  type QrItem = NonNullable<typeof data>["data"][number];

  const columns: TableProps<QrItem>["columns"] = [
    {
      title: "#",
      dataIndex: "no",
      width: 48,
      render: (_, __, index) => (page - 1) * pageSize + index + 1,
    },
    {
      title: "BATCH ID",
      dataIndex: "batchCode",
      width: 160,
      render: (value) => <span className="break-all">{value}</span>,
    },
    {
      title: "ITEM CODE",
      dataIndex: ["Item", "itemCode"],
      width: 180,
      render: (value) => <span className="break-all">{value}</span>,
    },
    {
      title: "ITEM NAME",
      width: 240,
      dataIndex: ["Item", "ProductMaster", "name"],
      render: (value, record) => {
        return (
          <div className="break-words">
            <div className="font-medium">{value}</div>
            <div className="text-xs text-gray-500">
              {record.Item?.ProductMaster?.displaySpecification}
            </div>
          </div>
        );
      },
    },
    {
      title: "BC PRODUCTION ORDER",
      key: "bcProductionOrder",
      width: 190,
      render: (_value, record) => record.bcProdOrderNo ?? "-",
    },
    {
      title: "BC PROD. LINE",
      key: "bcProductionOrderLine",
      width: 150,
      align: "center",
      render: (_value, record) => record.bcProdOrderLineNo ?? "-",
    },
    {
      title: "BC STATUS",
      key: "bcProductionOrderCreateStatus",
      width: 140,
      align: "center",
      render: (_value, record) => {
        const label = record.bcProductionOrderCreateStatusLabel;
        if (!label) return "-";

        return (
          <Tag
            color={getBcProductionOrderCreateStatusColor(
              record.bcProductionOrderCreateStatus,
            )}
          >
            {label}
          </Tag>
        );
      },
    },
    {
      title: "STOCK IN",
      key: "stockIn",
      width: 245,
      render: (_, record) => (
        <BundleMilestone progress={record.stockIn} validBundles={record.validBundles} />
      ),
    },
    {
      title: "BUNDLES",
      dataIndex: "totalBundles",
      align: "center",
      render: (value, record) => (
        <div>
          <div>{value?.toLocaleString() ?? "-"}</div>
          {record.invalidBundles > 0 && (
            <div className="text-body-1 text-neutral-70">
              {record.invalidBundles.toLocaleString()} invalid
            </div>
          )}
        </div>
      ),
    },
    {
      title: "TOTAL PIECES",
      dataIndex: "totalPieces",
      align: "center",
      render: (value) => value?.toLocaleString() ?? "-",
    },
    {
      title: "CREATED BY",
      dataIndex: ["CreatedByAccount", "fullName"],
      width: 200,
      render: (value) => {
        const displayValue = value ?? "-";
        return (
          <Tooltip title={displayValue}>
            <div className="max-w-[180px] truncate">{displayValue}</div>
          </Tooltip>
        );
      },
    },
    {
      title: "ACTION",
      key: "action",
      align: "center",
      width: 64,
      render: (_, record) => (
        <Tooltip title="View production plan">
          <Button
            aria-label="View production plan"
            size="small"
            variant="outlined"
            color="primary"
            icon={<Edit2Icon className="size-4" />}
            onClick={() => {
              navigate(href(`/inventories/qr-generator/:id`, { id: record.id! }));
            }}
          />
        </Tooltip>
      ),
    },
  ];

  if (validationError || isError) {
    return (
      <div className="section py-6">
        <Alert
          type="error"
          showIcon
          message={validationError ?? "Unable to load production plans."}
          action={!validationError && (
            <Button size="small" loading={isFetching} onClick={() => void refetch()}>Retry</Button>
          )}
        />
      </div>
    );
  }

  return (
    <div className="section py-6">
      {!isPending && data?.data.length === 0 && data.total > 0 && (
        <Alert
          type="info"
          className="mb-4"
          message="No production plans on this page."
          action={
            <Button size="small" onClick={() => updatePaginationParams({ page: 1, pageSize })}>
              Go to first page
            </Button>
          }
        />
      )}
      <Table<QrItem>
        rowKey="id"
        loading={isPending || isFetching}
        columns={columns}
        dataSource={data?.data ?? []}
        locale={{ emptyText: "No production plans found." }}
        pagination={{
          total: data?.total,
          pageSize,
          current: page,
          simple: true,
          showQuickJumper: true,
          onChange: (page, pageSize) =>
            updatePaginationParams({
              page,
              pageSize,
            }),
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`,
        }}
        scroll={{ x: 1660 }}
      />
    </div>
  );
};

export default QRList;
