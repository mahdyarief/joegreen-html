import { useMutation, useQuery } from "@tanstack/react-query";
import { App } from "antd";
import { href, useNavigate, useParams } from "react-router";
import { apiClient } from "~/api/client";
import Breadcrumb from "~/components/breadcrumb";
import Loading from "~/components/loading";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import { capitalize } from "~/lib/utils";
import { queries } from "~/queries";
import TruckForm from "~/routes/_dashboard.master-data.truck.add/truck-form";
import type { V1TrucksIdPutRequest } from "~/sdk";

const MasterDataDetailTruckPage = () => {
  const navigate = useNavigate();
  const { notification } = App.useApp();
  const { id = "" } = useParams<{ id: string }>();

  const { data, isPending, isSuccess } = useQuery({
    ...queries.trucks.detail(id),
    enabled: !!id,
  });

  const updateTruckMutation = useMutation({
    mutationFn: (payload: V1TrucksIdPutRequest) => {
      return apiClient.truck.v1TrucksIdPut({
        id,
        v1TrucksIdPutRequest: payload,
      });
    },
    meta: {
      invalidates: [
        queries.trucks.list().queryKey,
        queries.trucks.detail(id).queryKey,
      ],
    },
  });

  return (
    <>
      <Meta
        title={`${capitalize(data?.size ?? "")} (${data?.maxLoadTon} tons)`}
      />
      <PageTitle
        title={`${capitalize(data?.size ?? "")} (${data?.maxLoadTon} tons)`}
        backUrl={-1}
      />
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
            title: "EDIT TRUCK",
          },
        ]}
      />
      {isPending && <Loading />}
      {isSuccess && (
        <TruckForm
          onSubmit={(values) => {
            updateTruckMutation.mutate(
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
                    message: "Truck Updated Successfully",
                    description: "The truck information has been updated.",
                  });
                  navigate(href("/master-data/truck"));
                },
                onError: (error) => {
                  const message =
                    error.response?.data?.message ?? error.message;
                  notification.error({
                    message: "Unable to Update Truck",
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
          loading={updateTruckMutation.isPending}
          initialValues={{
            size: data?.size,
            status: data?.status,
            maximumLoad: data?.maxLoadTon,
            belowToleranceTon: data?.belowToleranceTon,
            aboveToleranceTon: data?.aboveToleranceTon,
            imageUpload: data?.ImageUpload
              ? [
                  {
                    uid: data?.ImageUpload?.id ?? "",
                    name: data?.ImageUpload?.originalName ?? "",
                    url: data?.ImageUpload?.url,
                    status: "done",
                  },
                ]
              : [],
          }}
        />
      )}
    </>
  );
};

export default withPermission(
  MasterDataDetailTruckPage,
  "master_data.truck.update",
);
