import { useQuery } from "@tanstack/react-query";
import { Button, Table, type TableProps } from "antd";
import { href, useNavigate } from "react-router";
import Edit2Icon from "~/assets/edit-2-icon";
import EyeOutlineIcon from "~/assets/eye-outline-icon";
import { Can } from "~/components/can";
import Tag, { type TagColor } from "~/components/tag";
import ZoomImage from "~/components/zoom-image";
import { capitalize, cn } from "~/lib/utils";
import { queries } from "~/queries";
import useMasterDataProductSearchParams from "~/routes/_dashboard.master-data.product._index/hooks/useMasterDataProductSearchParams";

const ProductList = () => {
  const navigate = useNavigate();
  const { params, updatePaginationParams } = useMasterDataProductSearchParams();
  const { category, search, pageSize, page, status } = params;

  const { data, isPending } = useQuery(
    queries.products.list({
      page,
      pageSize,
      search,
      status: status !== "ALL" ? status : undefined,
      category: category !== "ALL" ? category : undefined,
    }),
  );

  type ProductItem = NonNullable<typeof data>["data"][number];

  const columns: TableProps<ProductItem>["columns"] = [
    {
      title: "#",
      width: 70,
      render: (_, __, index) => (page - 1) * pageSize + index + 1,
    },
    {
      title: "PRODUCT MASTER CODE",
      dataIndex: "code",
      render(value, record) {
        return (
          <div className="flex gap-4 items-center">
            <div className="size-12 rounded-md overflow-hidden shrink-0 border flex items-center justify-center bg-neutral-10">
              <ZoomImage src={record.ImageUpload?.url} alt="truck-image" />
            </div>
            {value}
          </div>
        );
      },
    },
    {
      title: "PRODUCT NAME",
      dataIndex: "name",
    },
    {
      title: "DIMENSION",
      dataIndex: "displaySpecification",
      className: "text-neutral-60",
    },
    {
      title: "CATEGORY",
      dataIndex: "category",
      width: 120,
      render: (category, record) => (
        <div
          className={cn(
            "inline-flex items-center gap-2 px-2.5 py-1 rounded-full border ",
            record.category === "PANEL" && "text-green-700",
            record.category === "ACCESSORY" && "text-blue-500",
          )}
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              record.category === "PANEL" && "bg-green-700",
              record.category === "ACCESSORY" && "bg-blue-500",
            )}
          />
          <span className="text-xs font-medium leading-none">
            {capitalize(category)}
          </span>
        </div>
      ),
    },
    {
      title: "DRY WEIGHT/m2",
      dataIndex: "dryWeightPerM2",
      align: "right",
      width: 140,
    },
    {
      title: "STATUS",
      dataIndex: "status",
      width: 131,
      render: (status, record) => {
        let color = "default" as TagColor;
        switch (record.status) {
          case "PUBLISHED":
            color = "green";
            break;
          case "INACTIVE":
            color = "red";
            break;
          default:
            color = "default";
            break;
        }
        return <Tag color={color}>{capitalize(status)}</Tag>;
      },
    },
    {
      title: "ACTIONS",
      key: "actions",
      width: 100,
      align: "center",
      render: (_, record) => (
        <div className="flex items-center justify-center gap-2">
          <Button
            title="Detail"
            size="small"
            color="primary"
            variant="outlined"
            icon={<EyeOutlineIcon className="size-4" />}
            onClick={() => {
              if (record.id) {
                navigate(href("/master-data/product/:id", { id: record.id }), {
                  viewTransition: true,
                });
              }
            }}
          />
          <Can permission="master_data.product_master.update">
            <Button
              title="Edit"
              size="small"
              color="primary"
              variant="outlined"
              icon={<Edit2Icon className="size-4" />}
              onClick={() => {
                if (record.id) {
                  navigate(
                    href("/master-data/product/:id/edit", { id: record.id }),
                  );
                }
              }}
            />
          </Can>
        </div>
      ),
    },
  ];

  return (
    <div className="section py-6">
      <Table<ProductItem>
        rowKey="id"
        loading={isPending}
        columns={columns}
        dataSource={data?.data ?? []}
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
        scroll={{ x: 1200 }}
      />
    </div>
  );
};

export default ProductList;
