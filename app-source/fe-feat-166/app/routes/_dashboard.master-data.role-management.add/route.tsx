import { useMutation } from "@tanstack/react-query";
import { App } from "antd";
import { href, useNavigate } from "react-router";
import { apiClient } from "~/api/client";
import Breadcrumb from "~/components/breadcrumb";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import { queries } from "~/queries";
import RoleForm from "~/routes/_dashboard.master-data.role-management.add/role-form";
import type { V1RolePostRequest } from "~/sdk";

const MasterDataAddRolePage = () => {
  const navigate = useNavigate();
  const { notification } = App.useApp();

  const createRoleMutation = useMutation({
    mutationFn: (payload: V1RolePostRequest) => {
      return apiClient.role.v1RolePost({ v1RolePostRequest: payload });
    },
    meta: {
      invalidates: [queries.roles.list().queryKey],
    },
  });

  return (
    <>
      <Meta title="Add New Role" />
      <PageTitle title="Add New Role" backUrl={-1} />
      <Breadcrumb
        items={[
          { title: "MASTER DATA", href: href("/master-data") },
          {
            title: "ROLE MANAGEMENT",
            href: href("/master-data/role-management"),
          },
          { title: "ADD NEW ROLE" },
        ]}
      />
      <RoleForm
        onSubmit={(values) => {
          createRoleMutation.mutate(
            {
              name: values.name,
              roleType: values.roleType,
              PermissionIds: values.permissions.filter(
                (permissionKey) => !permissionKey.startsWith("label_"),
              ),
            },
            {
              onSuccess: () => {
                notification.success({
                  message: "Role Created Successfully",
                  description: "The new role has been added to system.",
                });
                navigate(href("/master-data/role-management"));
              },
              onError: (error) => {
                const message = error.response?.data?.message ?? error.message;
                notification.error({
                  message: "Unable to Create Role",
                  description: message,
                });
              },
            },
          );
        }}
        loading={createRoleMutation.isPending}
      />
    </>
  );
};

export default withPermission(MasterDataAddRolePage, "master_data.role.create");
