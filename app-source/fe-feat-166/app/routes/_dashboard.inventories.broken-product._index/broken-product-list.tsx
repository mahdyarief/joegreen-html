import { useQuery } from "@tanstack/react-query";
import { Checkbox, Table, type TableProps } from "antd";
import { Link, useSearchParams } from "react-router";
import { queries } from "~/queries";
import useInventoriesBrokenProductSearchParams from "./hooks/useInventoriesBrokenProductSearchParams";
import DisplayStatus from "~/components/display-status";

const BrokenProductList = () => {
  const { params } = useInventoriesBrokenProductSearchParams();
  const { keyword, page, limit, status } = params;

  const { data, isPending } = useQuery(
    queries.brokenProduct.list({ keyword, page, limit, status }),
  );

  type BrokenProductItem = NonNullable<typeof data>["data"][number];

  const columns: TableProps<BrokenProductItem>["columns"] = [
    {
      title: <Checkbox />,
      width: 50,
      align: "center",
      render: () => <Checkbox />,
    },
    {
      title: "#",
      width: 48,
      sorter: true,
      render: (_, __, index) => index + 1,
    },
    {
      title: "DATE",
      dataIndex: "date",
      width: 190,
      sorter: true,
    },
    {
      title: "BATCH ID",
      dataIndex: "batchId",
      width: 190,
      sorter: true,
    },
    {
      title: "BUNDLE ID",
      dataIndex: "bundleId",
      width: 180,
      sorter: true,
    },
    {
      title: "ITEM CODE",
      dataIndex: "itemCode",
      width: 200,
      sorter: true,
      render: (value) => <span style={{ fontSize: 11 }}>{value}</span>,
    },
    {
      title: "PRODUCT NAME",
      dataIndex: "productName",
      width: 386,
      render: (value, record) => (
        <div>
          <div style={{ fontWeight: 500, lineHeight: 1.3 }}>{value}</div>
          <div style={{ fontSize: 11 }}>{record.productCode}</div>
        </div>
      ),
    },
    {
      title: "TOTAL PIECES",
      dataIndex: "piecesPerBundle",
      width: 275,
      align:'center'
    },
    {
      title: "BROKEN",
      dataIndex: "totalBroken",
      width: 118,
      align:'center'
    },
    {
      title: "STATUS",
      dataIndex: "status",
      width: 118,
      render: (status) => <DisplayStatus status={status} />,
    },
    {
      title: "REPLACEMENT PO",
      dataIndex: "replacementFile",
      width: 160,
      render: (file, record) =>
        file ? (
          <Link
            to={`/inventories/broken-product/${record.id}`}
            className="font-semibold underline!"
          >
            {file}
          </Link>
        ) : (
          "-"
        ),
    },
  ];

  return (
    <div className="section py-6">
      <Table<BrokenProductItem>
        rowKey="id"
        loading={isPending}
        columns={columns}
        dataSource={data?.data ?? []}
        pagination={{
          total: data?.total,
          pageSize: 10,
          simple: true,
          showQuickJumper: true,
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`,
        }}
        scroll={{ x: 1100 }}
      />
    </div>
  );
};

export default BrokenProductList;
