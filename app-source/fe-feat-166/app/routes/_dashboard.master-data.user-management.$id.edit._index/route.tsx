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
import type { V1AccountIdPatchRequest } from "~/sdk";
import UserForm from "../_dashboard.master-data.user-management.add/user-form";

const MasterDataEditUserPage = () => {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { notification } = App.useApp();

  const updateUserMutation = useMutation({
    mutationFn: (payload: V1AccountIdPatchRequest) => {
      return apiClient.account.v1AccountIdPatch({
        id,
        v1AccountIdPatchRequest: payload,
      });
    },
    meta: {
      invalidates: [
        queries.users.list().queryKey,
        queries.users.detail(id).queryKey,
      ],
    },
  });

  const { data, isPending, isSuccess } = useQuery({
    ...queries.users.detail(id || ""),
    enabled: !!id,
  });

  return (
    <>
      <Meta title="Edit User" />
      <PageTitle title="Edit User" backUrl={-1} />
      <Breadcrumb
        items={[
          { title: "MASTER DATA", href: href("/master-data") },
          {
            title: "USER MANAGEMENT",
            href: href("/master-data/user-management"),
          },
          { title: "EDIT USER" },
        ]}
      />
      {isPending && <Loading />}
      {isSuccess && (
        <UserForm
          initialValues={{
            fullName: data?.fullName,
            email: data?.email,
            RoleId: data?.RoleId,
            status: data?.status,
          }}
          onSubmit={({ password, confirmPassword, ...values }) => {
            const payload: V1AccountIdPatchRequest = values;
            if (password && confirmPassword) {
              payload.password = password;
              payload.confirmPassword = confirmPassword;
            }
            updateUserMutation.mutate(payload, {
              onSuccess: () => {
                notification.success({
                  message: "User Update Successfully",
                  description: "User has been update to the system.",
                });
                navigate(href("/master-data/user-management"));
              },
              onError: (error) => {
                notification.error({
                  message: "Error Updating User",
                  description: error
                    ? (error.response?.data?.message ?? error.message)
                    : "Failed to update user.",
                });
              },
            });
          }}
          loading={updateUserMutation.isPending}
        />
      )}
    </>
  );
};

export default withPermission(
  MasterDataEditUserPage,
  "master_data.account.update",
);
