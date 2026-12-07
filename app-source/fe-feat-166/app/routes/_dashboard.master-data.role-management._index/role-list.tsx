import { useMutation, useQuery } from "@tanstack/react-query";
import { App, Button, Table, type TableProps } from "antd";
import { href, useNavigate } from "react-router";
import dayjs from "dayjs";
import { apiClient } from "~/api/client";
import DeleteIcon from "~/assets/delete-icon";
import Edit2Icon from "~/assets/edit-2-icon";
import EyeOutlineIcon from "~/assets/eye-outline-icon";
import { Can } from "~/components/can";
import ConfirmAction from "~/components/confirm-action";
import { queries } from "~/queries";
import useMasterDataRoleManagementSearchParams from "./hooks/useMasterDataRoleManagementSearchParams";

const RoleList = () => {
  const { notification } = App.useApp();
  const navigate = useNavigate();
  const { params, updatePaginationParams } =
    useMasterDataRoleManagementSearchParams();
  const { pageSize, page, search, roleType } = params;

  const { data, isPending, isFetching } = useQuery(
    queries.roles.list({
      page,
      pageSize,
      search,
      roleType: roleType !== "ALL" ? roleType : undefined,
    }),
  );

  const deleteRoleMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.role.v1RoleIdDelete({
        id,
      });
      return response.data;
    },
    meta: {
      invalidates: [queries.roles.list._def],
    },
  });

  const columns: TableProps<
    NonNullable<typeof data>["data"][number]
  >["columns"] = [
    {
      title: "#",
      width: 48,
      render: (_, __, index) => (page - 1) * pageSize + index + 1,
    },
    {
      title: "NAME",
      dataIndex: "name",
    },
    {
      title: "ROLE TYPE",
      dataIndex: "roleType",
    },
    {
      title: "CREATED AT",
      dataIndex: "createdAt",
      render: (value) =>
        value ? dayjs(value).format("DD MMM YYYY HH:mm") : "-",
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
                navigate(
                  href(`/master-data/role-management/:id`, { id: record.id }),
                );
              }
            }}
          />
          <Can permission="master_data.role.update">
            <Button
              title="Edit"
              size="small"
              color="primary"
              variant="outlined"
              icon={<Edit2Icon className="size-4" />}
              onClick={() => {
                if (record.id) {
                  navigate(
                    href(`/master-data/role-management/:id/edit`, {
                      id: record.id,
                    }),
                  );
                }
              }}
            />
          </Can>
          <Can permission="master_data.role.delete">
            <ConfirmAction
              action="delete"
              onConfirm={() => {
                deleteRoleMutation.mutate(String(record.id), {
                  onSuccess: () => {
                    notification.success({
                      message: "Role Deleted Successfully",
                      description: "The role has been deleted.",
                    });
                  },
                  onError: (error) => {
                    const message =
                      error.response?.data?.message ?? error.message;
                    notification.error({
                      message: "Unable to Delete Role",
                      description:
                        message || "Failed to delete role. Please try again.",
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
                  deleteRoleMutation.isPending &&
                  String(record.id) === deleteRoleMutation.variables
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
        loading={isPending || isFetching}
        columns={columns}
        dataSource={data?.data ?? []}
        pagination={{
          total: data?.total,
          pageSize,
          current: page,
          simple: true,
          showQuickJumper: true,
          onChange: (page, pageSize) =>
            updatePaginationParams({ page, pageSize }),
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`,
        }}
        scroll={{ x: 1000 }}
      />
    </div>
  );
};

export default RoleList;
