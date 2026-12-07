import { useMutation, useQuery } from "@tanstack/react-query";
import { App, Button, Form, Input, Select, Table } from "antd";
import { href, Link, useNavigate } from "react-router";
import { useDebouncedCallback } from "use-debounce";
import { apiClient } from "~/api/client";
import AddIcon from "~/assets/add-icon";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import DeleteIcon from "~/assets/delete-icon";
import Edit2Icon from "~/assets/edit-2-icon";
import EyeOutlineIcon from "~/assets/eye-outline-icon";
import SearchIcon from "~/assets/search-icon";
import { Can } from "~/components/can";
import ConfirmAction from "~/components/confirm-action";
import type { TagColor } from "~/components/tag";
import Tag from "~/components/tag";
import { capitalize } from "~/lib/utils";
import { queries } from "~/queries";
import useCustomerManagementUserSearchParams from "~/routes/_dashboard.master-data.customer-management.$id._index/users/hooks/useCustomerManagementUserSearchParams";

const statusOptions = ["Active", "Inactive"];

const CustomerManagementUsers = ({ customerId }: { customerId: string }) => {
  const { notification } = App.useApp();
  const navigate = useNavigate();
  const { params, updatePaginationParams, updateParams } =
    useCustomerManagementUserSearchParams();
  const { search, pageSize, page, status, role } = params;

  const updateKeyword = useDebouncedCallback((value: string) => {
    updateParams("search", value || undefined);
  }, 500);

  const { data, isPending } = useQuery(
    queries.customers.detail(customerId)._ctx.users({
      page,
      pageSize,
      search,
      status: status || undefined,
      roleId: role || undefined,
    }),
  );

  const rolesQuery = useQuery(
    queries.roles.list({ page: 1, pageSize: 100, roleType: "EXTERNAL" }),
  );

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.account.v1AccountIdDelete({
        id,
      });
      return response.data;
    },
    meta: {
      invalidates: [queries.customers.detail(customerId)._ctx.users._def],
    },
  });

  return (
    <div className="section py-6 grid gap-4">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <Form
          initialValues={{ search, role, status }}
          className="flex gap-4 flex-wrap"
        >
          <Form.Item name="search" style={{ marginBottom: 0 }}>
            <Input
              placeholder="Search User"
              prefix={<SearchIcon className="size-6" />}
              allowClear
              onChange={(e) => updateKeyword(e.target.value)}
            />
          </Form.Item>
          <Form.Item name="role" style={{ marginBottom: 0 }}>
            <Select
              onChange={(value) => updateParams("role", value)}
              style={{ width: 220 }}
              placeholder="All Roles"
              allowClear
              options={rolesQuery?.data?.data.map((role) => ({
                label: role.name,
                value: role.id,
              }))}
              suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
            />
          </Form.Item>
          <Form.Item name="status" style={{ marginBottom: 0 }}>
            <Select
              onChange={(value) => updateParams("status", value)}
              style={{ width: 180 }}
              placeholder="All Status"
              allowClear
              options={statusOptions.map((status) => ({
                label: status,
                value: status.toUpperCase(),
              }))}
              suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
            />
          </Form.Item>
        </Form>
        <Can permission="master_data.account.create">
          <Button
            size="middle"
            icon={<AddIcon className="size-4" />}
            onClick={() => {
              navigate(
                href("/master-data/customer-management/:id/users/add", {
                  id: customerId!,
                }),
              );
            }}
            variant="solid"
            color="default"
          >
            Add User
          </Button>
        </Can>
      </div>
      <Table
        rowKey="id"
        loading={isPending}
        columns={[
          {
            title: "#",
            dataIndex: "no",
            width: 48,
            render: (_, __, index) => (page - 1) * pageSize + index + 1,
          },
          {
            title: "NAME",
            dataIndex: "fullName",
          },
          {
            title: "EMAIL",
            dataIndex: "email",
          },
          {
            title: "ROLE",
            dataIndex: ["Role", "name"],
          },
          {
            title: "PROJECT",
            dataIndex: ["Projects"],
            render: (value, record) => {
              if (!value) {
                return "";
              }
              return (
                <div className="flex flex-wrap gap-2">
                  {record.Projects?.map((project, index, projects) => {
                    const isLast = index === projects.length - 1;
                    return (
                      <div key={project.id}>
                        <Link
                          to={href("/master-data/project-management/:id", {
                            id: project.id!,
                          })}
                          className="font-semibold hover:underline!"
                        >
                          {project.name}
                        </Link>
                        {isLast ? null : <span>,</span>}
                      </div>
                    );
                  })}
                </div>
              );
            },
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
              <div className="flex items-center gap-2">
                <Can permission="master_data.account.read">
                  <Button
                    title="Detail"
                    size="small"
                    color="primary"
                    variant="outlined"
                    icon={<EyeOutlineIcon className="size-4" />}
                    onClick={() => {
                      navigate(
                        href(
                          `/master-data/customer-management/:id/users/:userId`,
                          {
                            id: customerId!,
                            userId: record.id!,
                          },
                        ),
                      );
                    }}
                  />
                </Can>
                <Can permission="master_data.account.update">
                  <Button
                    title="Edit"
                    size="small"
                    color="primary"
                    variant="outlined"
                    icon={<Edit2Icon className="size-4" />}
                    onClick={() => {
                      navigate(
                        href(
                          `/master-data/customer-management/:id/users/:userId/edit`,
                          {
                            id: customerId!,
                            userId: record.id!,
                          },
                        ),
                      );
                    }}
                  />
                </Can>
                <Can permission="master_data.account.delete">
                  <ConfirmAction
                    action="delete"
                    onConfirm={() => {
                      deleteMutation.mutate(String(record.id), {
                        onSuccess: () => {
                          notification.success({
                            message: "User Deleted Successfully",
                            description:
                              "The user has been removed from this customer.",
                          });
                        },
                        onError: (error) => {
                          const message =
                            error.response?.data?.message ?? error.message;
                          notification.error({
                            message: "Unable to Delete User",
                            description:
                              message || "Failed to delete user. Please try again.",
                          });
                        },
                      });
                    }}
                  >
                    <Button
                      title="Delete"
                      size="small"
                      color="danger"
                      variant="outlined"
                      icon={<DeleteIcon className="size-4" />}
                      loading={
                        deleteMutation.isPending &&
                        String(record.id) === deleteMutation.variables
                      }
                    />
                  </ConfirmAction>
                </Can>
              </div>
            ),
          },
        ]}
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
      />
    </div>
  );
};

export default CustomerManagementUsers;
