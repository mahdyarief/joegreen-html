import { useMutation, useQuery } from "@tanstack/react-query";
import { App, Button, Checkbox, Table, type TableProps } from "antd";
import { href, useNavigate } from "react-router";
import { apiClient } from "~/api/client";
import DeleteIcon from "~/assets/delete-icon";
import Edit2Icon from "~/assets/edit-2-icon";
import EyeOutlineIcon from "~/assets/eye-outline-icon";
import ConfirmAction from "~/components/confirm-action";
import { queries } from "~/queries";
import useMasterDataUserManagementSearchParams from "./hooks/useMasterDataUserManagementSearchParams";
import Tag, { type TagColor } from "~/components/tag";
import { capitalize } from "~/lib/utils";
import { Can } from "~/components/can";

const UserList = () => {
  const { notification } = App.useApp();
  const navigate = useNavigate();
  const { params, updatePaginationParams } =
    useMasterDataUserManagementSearchParams();
  const { search, pageSize, page, status, roleId } = params;

  const { data, isPending } = useQuery(
    queries.users.list({
      page,
      pageSize,
      search,
      status: status !== "ALL" ? status : undefined,
      accountType: "INTERNAL",
      roleId: roleId || undefined,
    }),
  );

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.account.v1AccountIdDelete({
        id,
      });
      return response.data;
    },
    meta: {
      invalidates: [queries.users.list._def],
    },
  });

  const columns: TableProps<
    NonNullable<typeof data>["data"][number]
  >["columns"] = [
    {
      title: <Checkbox />,
      width: 50,
      align: "center",
      render: () => <Checkbox />,
    },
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
            onClick={() =>
              navigate(
                href(`/master-data/user-management/:id`, {
                  id: record.id!,
                }),
              )
            }
          />
          <Can permission="master_data.account.update">
            <Button
              title="Edit"
              size="small"
              color="primary"
              variant="outlined"
              icon={<Edit2Icon className="size-4" />}
              onClick={() =>
                navigate(
                  href(`/master-data/user-management/:id/edit`, {
                    id: record.id!,
                  }),
                )
              }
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
                      description: "The user has been deleted.",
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
        scroll={{ x: 1200 }}
      />
    </div>
  );
};

export default UserList;
