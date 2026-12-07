import { useMutation, useQuery } from "@tanstack/react-query";
import { App } from "antd";
import { href, useNavigate, useParams } from "react-router";
import { apiClient } from "~/api/client";
import Breadcrumb from "~/components/breadcrumb";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import { queries } from "~/queries";
import type { V1CustomerIdPatchRequest } from "~/sdk";
import CustomerForm from "../_dashboard.master-data.customer-management.add/customer-form";
import Loading from "~/components/loading";

const MasterDataEditCustomerPage = () => {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { notification } = App.useApp();

  const updateCustomerMutation = useMutation({
    mutationFn: (payload: V1CustomerIdPatchRequest) => {
      return apiClient.customer.v1CustomerIdPatch({
        id,
        v1CustomerIdPatchRequest: payload,
      });
    },
    meta: {
      invalidates: [
        queries.customers.list().queryKey,
        queries.customers.detail(id).queryKey,
      ],
    },
  });

  const { data, isPending, isSuccess } = useQuery({
    ...queries.customers.detail(id || ""),
    enabled: !!id,
  });

  return (
    <>
      <Meta title="Edit Customer" />
      <PageTitle title="Edit Customer" backUrl={-1} />
      <Breadcrumb
        items={[
          { title: "MASTER DATA", href: href("/master-data") },
          {
            title: "CUSTOMER MANAGEMENT",
            href: href("/master-data/customer-management"),
          },
          { title: "EDIT CUSTOMER" },
        ]}
      />
      {isPending && <Loading />}
      {isSuccess && (
        <>
          <CustomerForm
            initialValues={{
              registrationNumber: data?.registrationNumber,
              businessRegistrationNumber: data?.businessRegistrationNumber,
              name: data?.name,
              company: data?.company,
              email: data?.email ?? "",
              status: data?.status,
              phone: data?.phone ?? "",
              postalCode: data?.postalCode ?? "",
              fullAddress: data?.fullAddress ?? "",
              otherDetails: data?.otherDetails ?? "",
            }}
            isBcLinked
            requireEmail={false}
            onSubmit={(values) => {
              const payload: Partial<typeof values> = {
                otherDetails: values.otherDetails ?? "",
                status: values.status,
              };

              updateCustomerMutation.mutate(payload as V1CustomerIdPatchRequest, {
                onSuccess: () => {
                  notification.success({
                    message: "Customer Update Successfully",
                    description: "Customer has been update to the system.",
                  });
                  navigate(href("/master-data/customer-management"));
                },
                onError: (error) => {
                  notification.error({
                    message: "Error Updating Customer",
                    description: error
                      ? (error.response?.data?.message ?? error.message)
                      : "Failed to update customer.",
                  });
                },
              });
            }}
            loading={updateCustomerMutation.isPending}
          />
        </>
      )}
    </>
  );
};

export default withPermission(
  MasterDataEditCustomerPage,
  "master_data.customer.update",
);
