import { useQuery } from "@tanstack/react-query";
import { Table } from "antd";
import dayjs from "dayjs";
import DisplayOrderStatus from "~/components/display-order-status";
import { queries } from "~/queries";

const OrderLog = ({ orderId }: { orderId: string }) => {
  const { data, isPending } = useQuery({
    ...queries.orders.detail(orderId)._ctx.logs({ page: 1, pageSize: 100 }),
    enabled: Boolean(orderId),
  });
  return (
    <div className="space-y-3 print:space-y-1">
      <h3 className="text-heading-5 text-neutral-90 font-bold print:text-heading-6">
        Order Log
      </h3>
      <Table
        rowKey="id"
        loading={isPending}
        dataSource={data?.data ?? []}
        pagination={false}
        locale={{ emptyText: <div className="text-left">No log yet</div> }}
        columns={[
          {
            title: "#",
            key: "rowNumber",
            render: (_value, _record, index) => index + 1,
          },
          {
            title: "DATE TIME",
            dataIndex: "createdAt",
            width: 150,
            render: (date) =>
              date ? dayjs(date).format("DD-MM-YYYY HH:mm") : "-",
          },
          {
            title: "STATUS",
            dataIndex: "toStatus",
            render: (status) =>
              status ? <DisplayOrderStatus status={status} /> : "-",
          },
          { title: "NOTE", dataIndex: "note", render: (note) => note || "-" },
        ]}
      />
    </div>
  );
};

export default OrderLog;
