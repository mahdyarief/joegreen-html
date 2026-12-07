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
import CustomerUserForm from "~/routes/_dashboard.master-data.customer-management.$id.users.add/customer-user-form";
import type { V1AccountIdPatchRequest } from "~/sdk";

const MasterDataCustomerManagementEditUserPage = () => {
  const { id = "", userId = "" } = useParams<{ id: string; userId: string }>();
  const navigate = useNavigate();
  const { notification } = App.useApp();

  const updateUserMutation = useMutation({
    mutationFn: (payload: V1AccountIdPatchRequest) => {
      return apiClient.account.v1AccountIdPatch({
        id: userId,
        v1AccountIdPatchRequest: payload,
      });
    },
    meta: {
      invalidates: [
        queries.customers.detail(id)._ctx.users().queryKey,
        queries.users.detail(userId).queryKey,
      ],
    },
  });

  const queryCustomer = useQuery({
    ...queries.customers.detail(id),
    enabled: !!id,
  });

  const { data, isPending, isSuccess } = useQuery({
    ...queries.users.detail(userId),
    enabled: !!userId,
  });

  return (
    <>
      <Meta title="Edit User" />
      <PageTitle title="Edit User" backUrl={-1} />
      <Breadcrumb
        items={[
          { title: "MASTER DATA", href: href("/master-data") },
          {
            title: "CUSTOMER MANAGEMENT",
            href: href("/master-data/customer-management"),
          },
          {
            title: queryCustomer.data?.company?.toUpperCase() ?? "",
            href: `${href("/master-data/customer-management/:id", { id })}?tab=Users`,
          },
          { title: "EDIT USER" },
        ]}
      />
      {(isPending || queryCustomer.isPending) && <Loading />}
      {isSuccess && (
        <CustomerUserForm
          customerId={id}
          initialValues={{
            fullName: data?.fullName,
            email: data?.email,
            RoleId: data?.RoleId,
            status: data?.status,
            ProjectIds: data?.Projects
              ? data.Projects.map((project) => project.id!)
              : null,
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
                  message: "User Updated Successfully",
                  description:
                    "The user’s information has been updated for this customer.",
                });
                navigate(
                  `${href("/master-data/customer-management/:id", { id })}?tab=Users`,
                );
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
  MasterDataCustomerManagementEditUserPage,
  "master_data.customer.update",
);
