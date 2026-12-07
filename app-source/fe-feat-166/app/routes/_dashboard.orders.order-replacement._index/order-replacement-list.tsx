import { useQuery } from "@tanstack/react-query";
import { Button, Table, Tooltip, type TableProps } from "antd";
import dayjs from "dayjs";
import { href, Link, useNavigate } from "react-router";
import EyeOutlineIcon from "~/assets/eye-outline-icon";
import DisplayReplacementOrderStatus from "~/components/display-replacement-order-status";
import { capitalize } from "~/lib/utils";
import { queries } from "~/queries";
import ActionsOrderReplacementApproval from "~/routes/_dashboard.orders.order-replacement._index/actions-order-replacement-approval";
import useOrderReplacementSearchParams from "~/routes/_dashboard.orders.order-replacement._index/hooks/useOrderReplacementSearchParams";

const OrderReplacementList = () => {
  const navigate = useNavigate();
  const { params, updateSorterParams } = useOrderReplacementSearchParams();
  const {
    search,
    poNumber,
    pageSize,
    page,
    status,
    type,
    order,
    orderBy,
    companyName,
    projectName,
  } = params;
  const { data, isPending } = useQuery(
    queries.orderReplacement.list({
      page,
      pageSize,
      search,
      poNumber,
      status,
      type,
      companyName,
      projectName,
      sortBy: orderBy,
      sortOrder: order,
    }),
  );

  const columns: TableProps<
    NonNullable<typeof data>["data"][number]
  >["columns"] = [
    {
      title: "ORDER ID",
      dataIndex: "OrderId",
      render: (value, record) => (
        <Link
          to={href(`/orders/order-list-and-tracking/:id`, {
            id: `${value}`,
          })}
          className="text-primary hover:underline!"
        >
          {record.Order?.orderCode}
        </Link>
      ),
    },
    {
      title: "CUSTOMER PO",
      dataIndex: ["Order", "customerPoNumber"],
      className: "text-neutral-60",
    },
    {
      title: "REPLACEMENT ORDER ID",
      dataIndex: "code",
    },
    {
      title: "REPLACEMENT TYPE",
      dataIndex: "type",
      render: (type) => capitalize(type),
    },
    {
      title: "REPLACEMENT STATUS",
      dataIndex: "status",
      width: 200,
      render: (status) => <DisplayReplacementOrderStatus status={status} />,
    },
    {
      title: "ORDER TYPE",
      dataIndex: ["Order", "fulfillmentMethod"],
      render: (fulfillmentMethod) =>
        fulfillmentMethod === "SELF_COLLECTION"
          ? "Self Collection"
          : "Delivery",
    },

    {
      title: "PROJECT NAME",
      dataIndex: ["Order", "Project", "name"],
      key: "projectName",
      sorter: true,
      sortOrder:
        orderBy === "projectName" && order
          ? order === "ASC"
            ? "ascend"
            : "descend"
          : undefined,
    },
    {
      title: "PROJECT CODE",
      dataIndex: ["Order", "Project", "code"],
      className: "text-neutral-60",
    },
    {
      title: "COMPANY NAME",
      dataIndex: ["Order", "Project", "Customer", "company"],
      key: "companyName",
      sorter: true,
      sortOrder:
        orderBy === "companyName" && order
          ? order === "ASC"
            ? "ascend"
            : "descend"
          : undefined,
    },
    {
      title: "ORDER DATE",
      dataIndex: ["Order", "createdAt"],
      key: "createdAt",
      width: 130,
      render: (date) => (date ? dayjs(date).format("YYYY-MM-DD") : "-"),
      sorter: true,
      sortOrder:
        orderBy === "createdAt" && order
          ? order === "ASC"
            ? "ascend"
            : "descend"
          : undefined,
    },

    {
      title: "NUMBER OF TRUCKS",
      dataIndex: ["Order", "truckCount"],
      render: (value, record) =>
        record.Order?.fulfillmentMethod === "SELF_COLLECTION" ? "-" : value,
    },
    {
      title: "TRUCK CAPACITY",
      dataIndex: ["Order", "truckMaxLoadTon"],
      render: (capacity, record) =>
        record.Order?.fulfillmentMethod === "SELF_COLLECTION"
          ? "-"
          : capacity && record.Order?.truckSize
            ? `${capitalize(record.Order.truckSize)} (${Number(capacity)} tons)`
            : "-",
    },
    {
      title: "DELIVERY PERIOD",
      key: "deliveryDate",
      width: 220,
      render: (_value, record) =>
        record.Order?.deliveryStartDate && record.Order?.deliveryEndDate
          ? `${dayjs(record.Order.deliveryStartDate).format("DD MMM YYYY")} - ${dayjs(
              record.Order.deliveryEndDate,
            ).format("DD MMM YYYY")}`
          : "-",
    },
    {
      title: "ACTIONS",
      key: "actions",
      width: 195,
      align: "center",
      render: (_, record) => {
        return (
          <div className="flex gap-3 items-center justify-center">
            <ActionsOrderReplacementApproval
              orderId={String(record.OrderId)}
              replacementClaimId={String(record.id)}
              permissions={record.permissions}
            />
            <Tooltip title="View replacement claim details">
              <Button
                size="small"
                variant="outlined"
                icon={<EyeOutlineIcon className="size-5" />}
                onClick={() => {
                  navigate(
                    href(`/orders/order-list-and-tracking/:id`, {
                      id: `${record.OrderId}`,
                    }),
                  );
                }}
                aria-label="View replacement claim details"
              />
            </Tooltip>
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
        scroll={{ x: 2800 }}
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

export default OrderReplacementList;
