import { useMutation } from "@tanstack/react-query";
import { App } from "antd";
import { href, useNavigate } from "react-router";
import { apiClient } from "~/api/client";
import Breadcrumb from "~/components/breadcrumb";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import { queries } from "~/queries";
import TruckForm from "~/routes/_dashboard.master-data.truck.add/truck-form";
import type { V1TrucksPostRequest } from "~/sdk";

const MasterDataAddTruckPage = () => {
  const navigate = useNavigate();
  const { notification } = App.useApp();

  const createTruckMutation = useMutation({
    mutationFn: (payload: V1TrucksPostRequest) => {
      return apiClient.truck.v1TrucksPost({
        v1TrucksPostRequest: payload,
      });
    },
    meta: {
      invalidates: [queries.trucks.list().queryKey],
    },
  });

  return (
    <>
      <Meta title="Add New Truck" />
      <PageTitle title="Add New Truck" backUrl={-1} />
      <Breadcrumb
        items={[
          {
            title: "MASTER DATA",
            href: href("/master-data"),
          },
          {
            title: "TRUCK",
            href: href("/master-data/truck"),
          },
          {
            title: "ADD NEW TRUCK",
          },
        ]}
      />
      <TruckForm
        onSubmit={(values) => {
          createTruckMutation.mutate(
            {
              maxLoadTon: values.maximumLoad,
              belowToleranceTon: values.belowToleranceTon,
              aboveToleranceTon: values.aboveToleranceTon,
              size: values.size,
              status: values.status,
              ImageUploadId: values.ImageUploadId,
            },
            {
              onSuccess: () => {
                notification.success({
                  message: "Truck Created Successfully",
                  description: "The new truck has been added to the system.",
                });
                navigate(href("/master-data/truck"));
              },
              onError: (error) => {
                const message = error.response?.data?.message ?? error.message;
                notification.error({
                  message: "Unable to Create Truck",
                  description: error
                    ? message.startsWith("truck_size_maxload_unique")
                      ? "This truck configuration already exists. Please choose a different size or maximum load."
                      : message
                    : "Failed to update truck. Please try again.",
                });
              },
            },
          );
        }}
        loading={createTruckMutation.isPending}
      />
    </>
  );
};

export default withPermission(
  MasterDataAddTruckPage,
  "master_data.truck.create",
);
