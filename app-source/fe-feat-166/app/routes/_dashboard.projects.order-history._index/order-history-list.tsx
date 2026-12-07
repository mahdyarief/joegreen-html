import { useQuery } from "@tanstack/react-query";
import { Button, Table, type TableProps } from "antd";
import dayjs from "dayjs";
import { href, Link, useNavigate } from "react-router";
import Edit2Icon from "~/assets/edit-2-icon";
import EyeOutlineIcon from "~/assets/eye-outline-icon";
import { Can } from "~/components/can";
import DisplayOrderStatus from "~/components/display-order-status";
import { capitalize } from "~/lib/utils";
import { queries } from "~/queries";
import useOrderHistorySearchParams from "~/routes/_dashboard.projects.order-history._index/hooks/useOrderHistorySearchParams";

const OrderHistoryList = () => {
  const navigate = useNavigate();
  const { params, updateSorterParams } = useOrderHistorySearchParams();
  const { search, pageSize, page, status, orderType, order, orderBy } = params;
  const { data, isPending } = useQuery(
    queries.orders.list({
      page,
      pageSize,
      search,
      status,
      fulfillmentMethod: orderType,
      sortBy: orderBy,
      sortOrder: order,
    }),
  );

  const columns: TableProps<
    NonNullable<typeof data>["data"][number]
  >["columns"] = [
    {
      title: "ORDER ID",
      dataIndex: "orderCode",
      width: 120,
      render: (value, record) => (
        <Link
          to={href(`/projects/order-history/:id`, {
            id: `${record.id}`,
          })}
          className="text-primary hover:underline!"
        >
          {value}
        </Link>
      ),
    },
    {
      title: "TYPE",
      dataIndex: "fulfillmentMethod",
      render: (fulfillmentMethod) =>
        fulfillmentMethod === "SELF_COLLECTION"
          ? "Self Collection"
          : "Delivery",
    },
    {
      title: "CUSTOMER PO",
      dataIndex: "customerPoNumber",
      className: "text-neutral-60 whitespace-normal break-all",
      width: 220,
      render: (value) => value || "-",
    },
    {
      title: "ORDER DATE",
      dataIndex: "createdAt",
      width: 130,
      render: (date) => (date ? dayjs(date).format("YYYY-MM-DD") : "-"),
      key: "createdAt",
      sorter: true,
      sortOrder:
        orderBy === "createdAt" && order
          ? order === "ASC"
            ? "ascend"
            : "descend"
          : undefined,
    },
    {
      title: "ORDER STATUS",
      dataIndex: "status",
      render: (status) => <DisplayOrderStatus status={status} />,
    },
    {
      title: "TRUCKS",
      dataIndex: "truckCount",
      render: (value, record) =>
        record.fulfillmentMethod === "SELF_COLLECTION" ? "-" : value,
    },
    {
      title: "CAPACITY",
      dataIndex: "truckMaxLoadTon",
      render: (capacity, record) =>
        record.fulfillmentMethod === "SELF_COLLECTION" ? (
          "-"
        ) : (
          <div>
            <div>{capitalize(record.truckSize ?? "")}</div>
            <div>({Number(capacity)} tons)</div>
          </div>
        ),
    },
    {
      title: "DELIVERY PERIOD",
      key: "deliveryDate",
      render: (_value, record) =>
        record.deliveryStartDate && record.deliveryEndDate ? (
          <div>
            <div className="grid grid-cols-[40px_1fr]">
              <span className="text-neutral-60">Start:</span>{" "}
              {dayjs(record.deliveryStartDate).format("YYYY-MM-DD")}
            </div>
            <div className="grid grid-cols-[40px_1fr]">
              <span className="text-neutral-60">End:</span>{" "}
              {dayjs(record.deliveryEndDate).format("YYYY-MM-DD")}
            </div>
          </div>
        ) : (
          "-"
        ),
    },
    {
      title: "ACTIONS",
      key: "actions",
      width: 200,
      render: (_, record) => {
        return (
          <div className="flex items-center gap-2">
            <Can
              permission={[
                "order.order.read_active_project",
                "order.order.approve_customer",
              ]}
              mode="any"
            >
              <Button
                size="small"
                color="primary"
                variant="outlined"
                title="Review Order"
                icon={
                  record.permissions?.canReview ? (
                    <Edit2Icon className="size-4" />
                  ) : (
                    <EyeOutlineIcon className="size-4" />
                  )
                }
                onClick={() => {
                  navigate(
                    href(`/projects/order-history/:id`, {
                      id: `${record.id}`,
                    }),
                  );
                }}
              >
                {record.permissions?.canReview ? "Review" : "Detail"}
              </Button>
            </Can>
            <Can
              permission={[
                "order.order.update_own",
                "order.order.update_project",
              ]}
              mode="any"
            >
              {record.permissions?.canEdit && (
                <Button
                  size="small"
                  color="primary"
                  variant="outlined"
                  title="Edit Order"
                  icon={<Edit2Icon className="size-4" />}
                  onClick={() => {
                    navigate(
                      href(`/projects/order-history/:id/edit`, {
                        id: `${record.id}`,
                      }),
                    );
                  }}
                >
                  Edit
                </Button>
              )}
            </Can>
          </div>
        );
      },
    },
  ];

  return (
    <div className="section py-6">
      <Table
        rowKey="id"
        loading={isPending}
        columns={columns}
        dataSource={data?.data ?? []}
        pagination={{
          total: data?.total,
          pageSize,
          current: page,
          simple: true,
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`,
        }}
        scroll={{ x: 1250 }}
        onChange={(pagination, _filters, sorter) => {
          const hasOrder = !Array.isArray(sorter) && sorter.order;
          updateSorterParams({
            page: pagination.current ?? 1,
            pageSize: pagination.pageSize ?? 10,
            orderBy: hasOrder ? (sorter.columnKey as string) : undefined,
            order: hasOrder
              ? sorter.order === "ascend"
                ? "ASC"
                : "DESC"
              : undefined,
          });
        }}
      />
    </div>
  );
};

export default OrderHistoryList;
