import { useQuery } from "@tanstack/react-query";
import { Button, Table, Tooltip, type TableProps } from "antd";
import dayjs from "dayjs";
import { href, useNavigate } from "react-router";
import Edit2Icon from "~/assets/edit-2-icon";
import EyeOutlineIcon from "~/assets/eye-outline-icon";
import type { TagColor } from "~/components/tag";
import { capitalize } from "~/lib/utils";
import { queries } from "~/queries";
import useMasterDataProjectManagementSearchParams from "./hooks/useMasterDataProjectManagementSearchParams";
import Tag from "~/components/tag";
import PeopleIcon from "~/assets/people-icon";
import BoxTickIcon from "~/assets/box-tick-icon";
import { Can } from "~/components/can";
import {
  getProjectBsoStatusColor,
  getProjectBsoStatusLabel,
} from "./project-bso-status";

const ProjectList = () => {
  const navigate = useNavigate();
  const { params, updatePaginationParams } =
    useMasterDataProjectManagementSearchParams();
  const { page, pageSize, keyword, status, bsoStatus, customer } = params;

  const { data, isPending } = useQuery(
    queries.projects.list({
      page,
      pageSize,
      search: keyword || undefined,
      status: status !== "ALL" ? status : undefined,
      bsoStatus,
      customerId: customer?.value || undefined,
    }),
  );

  const columns: TableProps<
    NonNullable<typeof data>["data"][number]
  >["columns"] = [
    {
      title: "#",
      dataIndex: "no",
      width: 48,
      render: (_, __, index) => (page - 1) * pageSize + index + 1,
    },
    {
      title: "PROJECT",
      dataIndex: "name",
      width: 280,
      render: (value, record) => (
        <div className="min-w-0">
          <Tooltip title={value}>
            <div className="line-clamp-2 break-words text-sm font-semibold">
              {value || "-"}
            </div>
          </Tooltip>
          <div className="mt-1 break-words text-xs text-neutral-60">
            {record.code || "-"}
          </div>
        </div>
      ),
    },
    {
      title: "CUSTOMER",
      dataIndex: ["Customer", "company"],
    },
    {
      title: "STATUS",
      dataIndex: "status",
      width: 120,
      render: (value, record) => {
        let color = "red" as TagColor;
        switch (record.status) {
          case "ACTIVE":
            color = "green";
            break;
          default:
            color = "red";
            break;
        }
        return <Tag color={color}>{capitalize(value)}</Tag>;
      },
    },
    {
      title: "BSO STATUS",
      dataIndex: "bsoStatus",
      width: 150,
      render: (value) => (
        <Tag color={getProjectBsoStatusColor(value)}>
          {getProjectBsoStatusLabel(value)}
        </Tag>
      ),
    },
    {
      title: "#USERS",
      dataIndex: "accountCount",
      width: 120,
      align: "right",
    },
    {
      title: "#PRODUCTS",
      dataIndex: "allowedProductCount",
      width: 120,
      align: "right",
    },
    {
      title: "UPDATED AT",
      dataIndex: "updatedAt",
      align: "center",
      width: 200,
      className: "text-neutral-60",
      render: (value) => {
        return dayjs(value).format("DD MMM YYYY");
      },
    },
    {
      title: "ACTIONS",
      key: "actions",
      width: 150,
      align: "center",
      render: (_, record) => (
        <div className="flex items-center justify-center gap-2">
          <Button
            title="Detail"
            size="small"
            color="primary"
            variant="outlined"
            icon={<EyeOutlineIcon className="size-4" />}
            onClick={() =>
              navigate(
                href(`/master-data/project-management/:id`, {
                  id: record.id!,
                }),
              )
            }
          />
          <Can permission="master_data.project.read_customer_users">
            <Button
              title="Customer Users"
              size="small"
              color="primary"
              variant="outlined"
              icon={<PeopleIcon className="size-4" />}
              onClick={() =>
                navigate(
                  `${href(`/master-data/project-management/:id`, {
                    id: record.id!,
                  })}?tab=customer-users`,
                )
              }
            />
          </Can>
          <Can permission="master_data.project.read_allowed_product">
            <Button
              title="Allowed Products"
              size="small"
              color="primary"
              variant="outlined"
              icon={<BoxTickIcon className="size-4" />}
              onClick={() =>
                navigate(
                  `${href(`/master-data/project-management/:id`, {
                    id: record.id!,
                  })}?tab=allowed-products`,
                )
              }
            />
          </Can>
          <Can permission="master_data.project.update">
            <Button
              title="Edit"
              size="small"
              color="primary"
              variant="outlined"
              icon={<Edit2Icon className="size-4" />}
              onClick={() =>
                navigate(
                  href(`/master-data/project-management/:id/edit`, {
                    id: record.id!,
                  }),
                )
              }
            />
          </Can>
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
          showQuickJumper: true,
          onChange: (page, pageSize) =>
            updatePaginationParams({
              page,
              pageSize,
            }),
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`,
        }}
        scroll={{ x: 1350 }}
      />
    </div>
  );
};

export default ProjectList;
