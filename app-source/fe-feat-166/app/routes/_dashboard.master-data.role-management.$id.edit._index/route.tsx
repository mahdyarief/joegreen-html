import { useMutation, useQuery } from "@tanstack/react-query";
import { App } from "antd";
import { href, useNavigate, useParams } from "react-router";
import { apiClient } from "~/api/client";
import Breadcrumb from "~/components/breadcrumb";
import Loading from "~/components/loading";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import { queries } from "~/queries";
import RoleForm from "~/routes/_dashboard.master-data.role-management.add/role-form";
import type {
  V1RoleIdGet200ResponseDataPermissionsInner,
  V1RoleIdPatchRequest,
} from "~/sdk";

export function mapPermissionsToFormValues(
  permissions: V1RoleIdGet200ResponseDataPermissionsInner[],
) {
  const result = new Set<string>();
  permissions.forEach((perm) => {
    const segments = perm?.code?.split(".") ?? [];
    for (let i = 1; i <= segments.length - 1; i++) {
      const parentPath = segments.slice(0, i).join(".");
      result.add(`key__${parentPath}`);
    }
    result.add(perm?.id ?? "");
  });
  return Array.from(result);
}

const MasterDataEditRolePage = () => {
  const navigate = useNavigate();
  const { notification } = App.useApp();
  const { id = "" } = useParams<{ id: string }>();

  const { data, isPending, isSuccess } = useQuery({
    ...queries.roles.detail(id),
    enabled: !!id,
  });

  const updateRoleMutation = useMutation({
    mutationFn: (payload: V1RoleIdPatchRequest) => {
      return apiClient.role.v1RoleIdPatch({
        id,
        v1RoleIdPatchRequest: payload,
      });
    },
    meta: {
      invalidates: [
        queries.roles.list().queryKey,
        queries.roles.detail(id).queryKey,
      ],
    },
  });

  return (
    <>
      <Meta title={data?.name ?? "Edit Role"} />
      <PageTitle title={data?.name ?? "Edit Role"} backUrl={-1} />
      <Breadcrumb
        items={[
          { title: "MASTER DATA", href: href("/master-data") },
          {
            title: "ROLE MANAGEMENT",
            href: href("/master-data/role-management"),
          },
          { title: "EDIT ROLE" },
        ]}
      />
      {isPending && <Loading />}
      {isSuccess && (
        <RoleForm
          onSubmit={(values) => {
            updateRoleMutation.mutate(
              { name: values.name, PermissionIds: values.permissions },
              {
                onSuccess: () => {
                  notification.success({
                    message: "Role Updated Successfully",
                    description: "The role information has been updated.",
                  });
                  navigate(href("/master-data/role-management"));
                },
                onError: (error) => {
                  const message =
                    error.response?.data?.message ?? error.message;
                  notification.error({
                    message: "Unable to Update Role",
                    description: message,
                  });
                },
              },
            );
          }}
          loading={updateRoleMutation.isPending}
          initialValues={{
            name: data?.name,
            permissions: data?.PermissionIds ?? [],
            roleType: data?.roleType,
          }}
        />
      )}
    </>
  );
};

export default withPermission(
  MasterDataEditRolePage,
  "master_data.role.update",
);
