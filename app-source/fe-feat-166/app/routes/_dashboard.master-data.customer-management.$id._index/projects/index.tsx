import { useQuery } from "@tanstack/react-query";
import { Button, Table } from "antd";
import dayjs from "dayjs";
import { href, useNavigate } from "react-router";
import BoxTickIcon from "~/assets/box-tick-icon";
import Edit2Icon from "~/assets/edit-2-icon";
import EyeOutlineIcon from "~/assets/eye-outline-icon";
import PeopleIcon from "~/assets/people-icon";
import { Can } from "~/components/can";
import type { TagColor } from "~/components/tag";
import Tag from "~/components/tag";
import { capitalize } from "~/lib/utils";
import { queries } from "~/queries";
import {
  getProjectBsoStatusColor,
  getProjectBsoStatusLabel,
} from "~/routes/_dashboard.master-data.project-management._index/project-bso-status";

const CustomerManagementProjects = ({
  customerId,
}: {
  customerId: string;
  customerName: string;
}) => {
  const navigate = useNavigate();
  const { data, isPending } = useQuery(
    queries.customers.detail(customerId)._ctx.projects({
      page: 1,
      pageSize: 100,
    }),
  );
  return (
    <div className="section py-6">
      <Table
        rowKey="id"
        columns={[
          {
            title: "#",
            dataIndex: "no",
            width: 48,
            render: (_, __, index) => index + 1,
          },
          {
            title: "PROJECT CODE",
            dataIndex: "code",
          },
          {
            title: "PROJECT NAME",
            dataIndex: "name",
          },
          {
            title: "STATUS",
            dataIndex: "status",
            width: 160,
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
            align: "right",
            className: "text-neutral-60",
            width: 150,
            render: (value) => {
              return dayjs(value).format("DD MMM YYYY");
            },
          },
          {
            title: "ACTIONS",
            key: "actions",
            width: 100,
            align: "center",
            render: (_, record) => (
              <div className="flex items-center gap-2">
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
        ]}
        loading={isPending}
        dataSource={data?.data ?? []}
        pagination={false}
      />
    </div>
  );
};

export default CustomerManagementProjects;
