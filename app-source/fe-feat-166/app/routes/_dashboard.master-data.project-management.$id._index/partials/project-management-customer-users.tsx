import { useMutation, useQuery } from "@tanstack/react-query";
import { App, Button, Form, Input, Modal, Select, Table } from "antd";
import { useState } from "react";
import { href, useNavigate } from "react-router";
import { apiClient } from "~/api/client";
import AddIcon from "~/assets/add-icon";
import ArrowDownBoldIcon from "~/assets/arrow-down-bold-icon";
import EyeOutlineIcon from "~/assets/eye-outline-icon";
import MinusIcon from "~/assets/minus-icon";
import { Can } from "~/components/can";
import type { TagColor } from "~/components/tag";
import Tag from "~/components/tag";
import { usePermission } from "~/lib/permission";
import { capitalize } from "~/lib/utils";
import { queries } from "~/queries";
import type {
  V1ProjectsIdAssignAccountsPostRequest,
  V1ProjectsIdGet200ResponseData,
  V1ProjectsIdUnassignAccountsPostRequest,
} from "~/sdk";

interface FormAssignUserFields {
  company: string;
  project: string;
  users: Array<{ label: string; value: string }>;
}
const FormAssignUser = ({
  customerId,
  initialValues,
  onClose,
  onSubmit,
  isSubmitting,
}: {
  customerId: string;
  initialValues: {
    company: string;
    project: string;
    users: Array<{ label: string; value: string }>;
  };
  onClose: () => void;
  onSubmit: (values: V1ProjectsIdAssignAccountsPostRequest) => void;
  isSubmitting?: boolean;
}) => {
  const { data, isPending } = useQuery(
    queries.customers
      .detail(customerId)
      ._ctx.users({ page: 1, pageSize: 100, status: "ACTIVE" }),
  );

  const currentSelectedUserIds = initialValues.users?.map(
    (user) => user.value!,
  );

  return (
    <Form<FormAssignUserFields>
      layout="vertical"
      requiredMark={false}
      initialValues={{
        company: initialValues.company,
        project: initialValues.project,
      }}
      onFinish={(values) => {
        onSubmit({
          AccountIds: values.users.map((user) => user.value),
        });
      }}
      size="large"
    >
      <Form.Item<FormAssignUserFields>
        name="project"
        label="Project"
        style={{ marginBottom: 24 }}
      >
        <Input disabled />
      </Form.Item>
      <Form.Item<FormAssignUserFields>
        name="company"
        label="Customer"
        style={{ marginBottom: 24 }}
      >
        <Input disabled />
      </Form.Item>
      <Form.Item<FormAssignUserFields> name="users" label="Customer Users">
        <Select
          mode="multiple"
          placeholder="Select User(s)"
          options={data?.data?.map((companyUser) => ({
            value: companyUser.id,
            disabled: currentSelectedUserIds.includes(companyUser.id!),
            label: `${companyUser.fullName} - ${companyUser.Role?.name}`,
          }))}
          suffixIcon={<ArrowDownBoldIcon className="text-neutral-60" />}
          allowClear
          loading={isPending || isSubmitting}
          labelInValue
        />
      </Form.Item>
      <div className="flex items-center justify-end gap-6">
        <Button htmlType="button" onClick={() => onClose()}>
          Cancel
        </Button>
        <Button
          htmlType="submit"
          loading={isSubmitting}
          variant="solid"
          color="default"
          className="min-w-[150px]!"
        >
          Save
        </Button>
      </div>
    </Form>
  );
};
const CustomerUsersTableList = ({
  data,
}: {
  data: V1ProjectsIdGet200ResponseData;
}) => {
  const { has } = usePermission();
  const isAllowedManageUser = has("master_data.project.assign_account");

  const { notification } = App.useApp();
  const [openModalAssignUser, setOpenModalAssignUser] = useState(false);
  const navigate = useNavigate();

  const assignUserMutation = useMutation({
    mutationFn: (payload: V1ProjectsIdAssignAccountsPostRequest) => {
      return apiClient.project.v1ProjectsIdAssignAccountsPost({
        id: data.id!,
        v1ProjectsIdAssignAccountsPostRequest: payload,
      });
    },
    meta: {
      invalidates: [queries.projects.detail(data.id!).queryKey],
    },
  });

  const unAssignUserMutation = useMutation({
    mutationFn: (payload: V1ProjectsIdUnassignAccountsPostRequest) => {
      return apiClient.project.v1ProjectsIdUnassignAccountsPost({
        id: data.id!,
        v1ProjectsIdUnassignAccountsPostRequest: payload,
      });
    },
    meta: {
      invalidates: [queries.projects.detail(data.id!).queryKey],
    },
  });

  return (
    <>
      <div className="section py-6">
        {isAllowedManageUser && (
          <div className="flex justify-end mb-4">
            <Button
              size="middle"
              icon={<AddIcon className="size-4" />}
              onClick={() => {
                setOpenModalAssignUser(true);
              }}
              variant="solid"
              color="default"
            >
              Assign User
            </Button>
          </div>
        )}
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
                <div className="flex items-center gap-2">
                  <Button
                    title="Detail"
                    size="small"
                    color="primary"
                    variant="outlined"
                    icon={<EyeOutlineIcon className="size-4" />}
                    onClick={() => {
                      navigate(
                        href(`/master-data/user-management/:id`, {
                          id: record.id!,
                        }),
                      );
                    }}
                  />
                  {isAllowedManageUser && (
                    <Button
                      title="Remove User"
                      size="small"
                      variant="outlined"
                      danger
                      icon={<MinusIcon className="size-4" />}
                      loading={
                        unAssignUserMutation.isPending &&
                        unAssignUserMutation.variables.AccountIds.includes(
                          record.id!,
                        )
                      }
                      onClick={() => {
                        unAssignUserMutation.mutate(
                          { AccountIds: [record.id!] },
                          {
                            onSuccess: () => {
                              notification.success({
                                message: "User removed",
                                description:
                                  "Removed from the project successfully.",
                              });
                              setOpenModalAssignUser(false);
                            },
                            onError: (error) => {
                              notification.error({
                                message: "Remove failed",
                                description:
                                  error.response?.data?.message ??
                                  error.message ??
                                  "Unable to remove user from project.",
                              });
                            },
                          },
                        );
                      }}
                    />
                  )}
                </div>
              ),
            },
          ]}
          dataSource={data?.Accounts ?? []}
          pagination={false}
        />
      </div>
      <Modal
        title="Assign User to Project"
        open={openModalAssignUser}
        onCancel={() => setOpenModalAssignUser(false)}
        footer={null}
        width={700}
        destroyOnHidden
      >
        {openModalAssignUser && (
          <FormAssignUser
            isSubmitting={assignUserMutation.isPending}
            onClose={() => setOpenModalAssignUser(false)}
            customerId={data.Customer?.id!}
            initialValues={{
              company: data.Customer?.company!,
              project: `${data.code} - ${data.name}`,
              users:
                data.Accounts?.map((account) => ({
                  label: `${account.fullName} - ${account.Role?.name}`,
                  value: account.id!,
                })) ?? [],
            }}
            onSubmit={(values) =>
              assignUserMutation.mutate(values, {
                onSuccess: () => {
                  notification.success({
                    message: "User Assigned Successfully",
                    description: "User has been assigned to this project.",
                  });
                  setOpenModalAssignUser(false);
                },
                onError: (error) => {
                  notification.error({
                    message: "Error Assigning User",
                    description: error
                      ? (error.response?.data?.message ?? error.message)
                      : "Failed to assign user.",
                  });
                },
              })
            }
          />
        )}
      </Modal>
    </>
  );
};

export default CustomerUsersTableList;
