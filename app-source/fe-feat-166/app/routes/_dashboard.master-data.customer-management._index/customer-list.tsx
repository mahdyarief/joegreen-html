import { useQuery } from "@tanstack/react-query";
import { Button, Table, type TableProps } from "antd";
import { href, useNavigate } from "react-router";
import Edit2Icon from "~/assets/edit-2-icon";
import EyeOutlineIcon from "~/assets/eye-outline-icon";
import PeopleIcon from "~/assets/people-icon";
import ProjectIcon from "~/assets/project-icon";
import { Can } from "~/components/can";
import type { TagColor } from "~/components/tag";
import Tag from "~/components/tag";
import { capitalize } from "~/lib/utils";
import { queries } from "~/queries";
import useMasterDataCustomerSearchParams from "./hooks/useMasterDataCustomerManagementSearchParams";

const CustomerList = () => {
  const navigate = useNavigate();
  const { params, updatePaginationParams } =
    useMasterDataCustomerSearchParams();
  const { search, pageSize, page, status } = params;

  const { data, isPending } = useQuery(
    queries.customers.list({
      page,
      pageSize,
      search,
      status: status !== "ALL" ? status : undefined,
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
      title: "CUSTOMER NO.",
      dataIndex: "registrationNumber",
      width: 180,
    },
    {
      title: "PIC NAME",
      dataIndex: "name",
    },
    {
      title: "COMPANY",
      dataIndex: "company",
    },
    {
      title: "PHONE",
      dataIndex: "phone",
      width: 250,
      render: (value) => value || "-",
    },
    {
      title: "EMAIL",
      dataIndex: "email",
      render: (value) => value || "-",
    },
    {
      title: "STATUS",
      dataIndex: "status",
      width: 150,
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
                href(`/master-data/customer-management/:id`, {
                  id: record.id!,
                }),
              )
            }
          />
          <Can permission="master_data.customer.read_projects">
            <Button
              title="Projects"
              size="small"
              color="primary"
              variant="outlined"
              icon={<ProjectIcon className="size-4" />}
              onClick={() =>
                navigate(
                  `${href(`/master-data/customer-management/:id`, {
                    id: record.id!,
                  })}?tab=Projects`,
                )
              }
            />
          </Can>
          <Can permission="master_data.customer.read_users">
            <Button
              title="Users"
              size="small"
              color="primary"
              variant="outlined"
              icon={<PeopleIcon className="size-4" />}
              onClick={() =>
                navigate(
                  `${href(`/master-data/customer-management/:id`, {
                    id: record.id!,
                  })}?tab=Users`,
                )
              }
            />
          </Can>
          <Can permission="master_data.customer.update">
            <Button
              title="Edit"
              size="small"
              color="primary"
              variant="outlined"
              icon={<Edit2Icon className="size-4" />}
              onClick={() =>
                navigate(
                  href(`/master-data/customer-management/:id/edit`, {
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

export default CustomerList;
