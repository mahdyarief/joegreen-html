import { useMutation, useQuery } from "@tanstack/react-query";
import { App } from "antd";
import { href, useNavigate, useParams } from "react-router";
import { apiClient } from "~/api/client";
import Breadcrumb from "~/components/breadcrumb";
import Loading from "~/components/loading";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { queries } from "~/queries";
import type { V1AccountPostRequest } from "~/sdk";
import CustomerUserForm from "./customer-user-form";
import { withPermission } from "~/lib/permission";

const MasterDataCustomerManagementAddUserPage = () => {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { notification } = App.useApp();

  const { data, isPending, isSuccess } = useQuery({
    ...queries.customers.detail(id),
    enabled: !!id,
  });

  const createUserMutation = useMutation({
    mutationFn: (payload: V1AccountPostRequest) => {
      return apiClient.account.v1AccountPost({
        v1AccountPostRequest: payload,
      });
    },
    meta: {
      invalidates: [queries.customers.detail(id)._ctx.users().queryKey],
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
            title: "CUSTOMER MANAGEMENT",
            href: href("/master-data/customer-management"),
          },
          {
            title: data?.company?.toUpperCase() ?? "",
            href: `${href("/master-data/customer-management/:id", { id })}?tab=Users`,
          },
          { title: "ADD NEW USER" },
        ]}
      />
      {isPending && <Loading />}
      {isSuccess && data && (
        <CustomerUserForm
          customerId={data.id!}
          onSubmit={(values) => {
            createUserMutation.mutate(
              {
                CustomerId: id,
                email: values.email,
                password: values.password,
                confirmPassword: values.confirmPassword,
                fullName: values.fullName,
                RoleId: values.RoleId,
                status: values.status,
                ProjectIds: values.ProjectIds,
              },
              {
                onSuccess: () => {
                  notification.success({
                    message: "User Created Successfully",
                    description:
                      "The user has been successfully added to this customer.",
                  });
                  navigate(
                    `${href("/master-data/customer-management/:id", { id })}?tab=Users`,
                  );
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
      )}
    </>
  );
};

export default withPermission(
  MasterDataCustomerManagementAddUserPage,
  "master_data.customer.create",
);
