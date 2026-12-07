import { useMutation } from "@tanstack/react-query";
import { App } from "antd";
import dayjs from "dayjs";
import { href, useNavigate } from "react-router";
import { apiClient } from "~/api/client";
import Breadcrumb from "~/components/breadcrumb";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { queries } from "~/queries";
import type { V1QrBatchesPostRequest } from "~/sdk";
import QRForm, { type QRFormFields } from "./qr-form";
import { withPermission } from "~/lib/permission";

function getApiErrorMessage(error: unknown, fallback: string) {
  if (typeof error === "object" && error && "response" in error) {
    return (
      (error as { response?: { data?: { message?: string } } }).response?.data
        ?.message ??
      (error instanceof Error ? error.message : fallback)
    );
  }

  return error instanceof Error ? error.message : fallback;
}

function getBcMappingPayload(values: QRFormFields) {
  const productionOrderLineId =
    values.bcProductionOrderLineRecord?.id ?? values.bcProductionOrderLine;

  if (!productionOrderLineId) return {};

  return {
    BcReleasedProdOrderLineId: productionOrderLineId,
  };
}

function formatDateOnly(value: QRFormFields["bcProdOrderDueDate"]) {
  if (!value) return undefined;
  if (typeof value === "string") return value;
  return dayjs(value).format("YYYY-MM-DD");
}

const CreateQRGeneratorPage = () => {
  const navigate = useNavigate();
  const { notification } = App.useApp();

  const createQrMutation = useMutation({
    mutationFn: (payload: V1QrBatchesPostRequest) =>
      apiClient.qrBatch.v1QrBatchesPost({ v1QrBatchesPostRequest: payload }),
    meta: {
      invalidates: [queries.qrBatches.list._def, queries.stockReports._def],
    },
  });

  return (
    <>
      <Meta
        title="Create Production Plan"
        description="Create a production plan for a product batch."
      />
      <PageTitle
        title="Create Production Plan"
        backUrl={-1}
        description="Create a production plan for a product batch."
      />
      <Breadcrumb
        items={[
          {
            title: "INVENTORY",
            href: href("/"),
          },
          {
            title: "PRODUCTION PLANNING",
            href: href("/inventories/qr-generator"),
          },
          {
            title: "CREATE",
          },
        ]}
      />
      <QRForm
        onSubmit={(values) => {
          createQrMutation.mutate(
            {
              ProductMasterId: values.productMaster?.id,
              bundles: values.bundles.map((bundle, index) => ({
                index: index + 1,
                qty: bundle.qty,
              })),
              lengthMm: Number(values.lengthMm),
              ProjectId: values.project?.value
                ? `${values.project.value}`
                : undefined,
              bcProdOrderDueDate: formatDateOnly(values.bcProdOrderDueDate),
              actualResourceCode: values.actualResourceCode,
              ...getBcMappingPayload(values),
            },
            {
              onSuccess: () => {
                notification.success({
                  message: "Production Plan Created Successfully",
                  description:
                    "The production plan has been created. Business Central sync will run when enabled.",
                });
                navigate(href("/inventories/qr-generator"));
              },
              onError: (error) => {
                notification.error({
                  message: "Error Creating Production Plan",
                  description: getApiErrorMessage(
                    error,
                    "Failed to create production plan. Please try again.",
                  ),
                });
              },
            },
          );
        }}
        loading={createQrMutation.isPending}
      />
    </>
  );
};

export default withPermission(
  CreateQRGeneratorPage,
  "inventory.qr_batch.create",
);
