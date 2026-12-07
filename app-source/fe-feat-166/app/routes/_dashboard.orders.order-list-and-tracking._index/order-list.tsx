import { useQuery } from "@tanstack/react-query";
import { Button, Table, type TableProps } from "antd";
import dayjs from "dayjs";
import { href, Link, useNavigate } from "react-router";
import AllowCustomerEditButton from "~/components/allow-customer-edit-button";
import { Can } from "~/components/can";
import CancelOrderButton from "~/components/cancel-order-button";
import DisplayOrderStatus from "~/components/display-order-status";
import Edit2Icon from "~/assets/edit-2-icon";
import EyeOutlineIcon from "~/assets/eye-outline-icon";
import { capitalize } from "~/lib/utils";
import { queries } from "~/queries";
import useOrderListSearchParams from "~/routes/_dashboard.orders.order-list-and-tracking._index/hooks/useOrderListSearchParams";

const OrderList = () => {
  const navigate = useNavigate();
  const { params, updateSorterParams, updatePaginationParams } =
    useOrderListSearchParams();
  const {
    search,
    pageSize,
    page,
    status,
    orderType,
    order,
    orderBy,
    companyName,
    projectName,
  } = params;
  const { data, isPending } = useQuery(
    queries.orders.list({
      page,
      pageSize,
      search,
      status,
      fulfillmentMethod: orderType,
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
      dataIndex: "orderCode",
      width: 120,
      className: "leading-tight",
      render: (value, record) => (
        <Link
          to={href(`/orders/order-list-and-tracking/:id`, {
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
      title: "PROJECT",
      dataIndex: ["Project", "code"],
      width: 160,
      sortOrder:
        orderBy === "projectName" && order
          ? order === "ASC"
            ? "ascend"
            : "descend"
          : undefined,
      render: (value, record) => (
        <div>
          <div className="text-neutral-60 text-xs">{`${value}`}</div>
          <div className="leading-tight">{record.Project?.name}</div>
        </div>
      ),
    },
    {
      title: "COMPANY NAME",
      dataIndex: ["Project", "Customer", "company"],
      key: "companyName",
      sorter: true,
      width: 160,
      className: "leading-tight",
      sortOrder:
        orderBy === "companyName" && order
          ? order === "ASC"
            ? "ascend"
            : "descend"
          : undefined,
    },
    {
      title: "ORDER DATE",
      dataIndex: "createdAt",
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
      title: "STATUS",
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
      width: 90,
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
      width: 120,
      render: (_, record) => (
        <div className="flex gap-2">
          <Can permission="order.order.read_any">
            <Button
              size="small"
              color="primary"
              variant="outlined"
              title="Order Detail"
              icon={<EyeOutlineIcon className="size-4" />}
              onClick={() => {
                navigate(
                  href(`/orders/order-list-and-tracking/:id`, {
                    id: `${record.id}`,
                  }),
                );
              }}
            />
          </Can>
          <Can permission="order.order.update_any">
            {record.permissions?.canEdit && (
              <Button
                size="small"
                color="primary"
                variant="outlined"
                title="Edit Order"
                icon={<Edit2Icon className="size-4" />}
                onClick={() => {
                  navigate(
                    href(`/orders/order-list-and-tracking/:id/edit`, {
                      id: `${record.id}`,
                    }),
                  );
                }}
              />
            )}
          </Can>
          <Can permission="order.order.allow_customer_edit">
            {record.permissions?.canAllowCustomerEdit && (
              <AllowCustomerEditButton
                orderId={`${record.id}`}
                showLabel={false}
                onClick={(event) => {
                  event.stopPropagation();
                }}
              />
            )}
          </Can>
          {record.permissions?.canCancel && (
            <CancelOrderButton
              orderId={`${record.id}`}
              showLabel={false}
              onClick={(event) => {
                event.stopPropagation();
              }}
            />
          )}
        </div>
      ),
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
        scroll={{ x: "max-content" }}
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

export default OrderList;
