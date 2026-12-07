import { useQuery } from "@tanstack/react-query";
import { Button, Table, Tooltip, type TableProps } from "antd";
import { useNavigate } from "react-router";
import EyeOutlineIcon from "~/assets/eye-outline-icon";
import dayjs from "~/lib/dayjs";
import { queries } from "~/queries";
import useAdjustmentSearchParams from "./hooks/useAdjustmentSearchParams";

const AdjustmentList = () => {
  const navigate = useNavigate();
  const { params, updatePaginationParams } = useAdjustmentSearchParams();
  const { page, pageSize, searchNewItemCode, searchSourceItemCode } = params;

  const { data, isPending, isFetching } = useQuery(
    queries.adjustments.list({
      page,
      pageSize,
      searchNewItemCode,
      searchSourceItemCode,
    }),
  );

  type AdjustmentItem = NonNullable<typeof data>["data"][number];

  const columns: TableProps<AdjustmentItem>["columns"] = [
    {
      title: "#",
      width: 56,
      render: (_, __, index) => (page - 1) * pageSize + index + 1,
    },
    {
      title: "ADJUSTMENT ID",
      width: 200,
      dataIndex: "code",
    },
    {
      title: "NEW ITEM CODE",
      width: 220,
      dataIndex: "newItemCodes",
      render: (value) => (value?.length > 0 ? value.join(", ") : "-"),
    },
    {
      title: "NEW BATCH ID",
      width: 180,
      dataIndex: "newBatchCodes",
      render: (value) => (value?.length > 0 ? value.join(", ") : "-"),
    },
    {
      title: "REPACKING DATETIME",
      width: 220,
      render: (_, record) => {
        const value = record.createdAt;
        return value ? dayjs(value).format("DD-MM-YYYY hh:mm:ss A") : "-";
      },
    },
    {
      title: "SOURCE ITEM CODE",
      width: 220,
      dataIndex: "sourceItemCodes",
      render: (value) => (value?.length > 0 ? value.join(", ") : "-"),
    },
    {
      title: "CREATED BY",
      width: 180,
      render: (_, record) => {
        const fullName = record.CreatedByAccount?.fullName || "-";

        return (
          <Tooltip title={fullName === "-" ? undefined : fullName}>
            <span className="line-clamp-2 block w-[148px] whitespace-normal [overflow-wrap:anywhere]">
              {fullName}
            </span>
          </Tooltip>
        );
      },
    },
    {
      title: "ACTION",
      key: "action",
      width: 100,
      align: "center",
      render: (_, record) => {
        const id = record.id;
        return (
          <Button
            title="Detail"
            size="small"
            variant="outlined"
            color="primary"
            disabled={!id}
            icon={<EyeOutlineIcon className="size-4" />}
            onClick={() => {
              if (id) navigate(`/inventories/adjustment/${id}`);
            }}
          />
        );
      },
    },
  ];

  return (
    <div className="section py-6">
      <Table<AdjustmentItem>
        rowKey="id"
        loading={isPending || isFetching}
        columns={columns}
        dataSource={data?.data ?? []}
        pagination={{
          total: data?.total,
          pageSize,
          current: page,
          simple: true,
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`,
          onChange: (page, pageSize) =>
            updatePaginationParams({ page, pageSize }),
        }}
        scroll={{ x: 1000 }}
      />
    </div>
  );
};

export default AdjustmentList;
