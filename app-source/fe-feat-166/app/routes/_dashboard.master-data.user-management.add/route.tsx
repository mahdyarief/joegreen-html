import { useMutation } from "@tanstack/react-query";
import { App } from "antd";
import { href, useNavigate } from "react-router";
import { apiClient } from "~/api/client";
import Breadcrumb from "~/components/breadcrumb";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import { queries } from "~/queries";
import type { V1AccountPostRequest } from "~/sdk";
import UserForm from "./user-form";

const MasterDataAddUserPage = () => {
  const navigate = useNavigate();
  const { notification } = App.useApp();

  const createUserMutation = useMutation({
    mutationFn: (payload: V1AccountPostRequest) => {
      return apiClient.account.v1AccountPost({
        v1AccountPostRequest: payload,
      });
    },
    meta: {
      invalidates: [queries.users.list().queryKey],
    },
  });

  return (
    <>
      <Meta title="Add New User" />
      <PageTitle title="Add New User" backUrl={-1} />
      <Breadcrumb
        items={[
          { title: "MASTER DATA", href: href("/master-data") },
          {
            title: "USER MANAGEMENT",
            href: href("/master-data/user-management"),
          },
          { title: "ADD NEW USER" },
        ]}
      />

      <UserForm
        onSubmit={(values) => {
          createUserMutation.mutate(
            {
              email: values.email,
              password: values.password,
              confirmPassword: values.confirmPassword,
              fullName: values.fullName,
              RoleId: values.RoleId,
              status: values.status,
            },
            {
              onSuccess: () => {
                notification.success({
                  message: "User Created Successfully",
                  description: "The new user has been added to the system.",
                });
                navigate(href("/master-data/user-management"));
              },
              onError: (error) => {
                notification.error({
                  message: "Error Creating User",
                  description: error
                    ? (error.response?.data?.message ?? error.message)
                    : "Failed to create user.",
                });
              },
            },
          );
        }}
        loading={createUserMutation.isPending}
      />
    </>
  );
};

export default withPermission(
  MasterDataAddUserPage,
  "master_data.account.create",
);
