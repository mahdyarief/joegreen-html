import { useMutation, useQuery } from "@tanstack/react-query";
import { Alert, App, Button, Tooltip } from "antd";
import { href, useParams } from "react-router";
import { apiClient } from "~/api/client";
import DownloadIcon from "~/assets/download-icon";
import PrintIcon from "~/assets/print-icon";

import Breadcrumb from "~/components/breadcrumb";
import { Can } from "~/components/can";
import Loading from "~/components/loading";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { usePermission, withPermission } from "~/lib/permission";
import { printPdfBlob } from "~/lib/pdf";

import { queries } from "~/queries";
import DetailQRBundles from "~/routes/_dashboard.inventories.qr-generator.$id._index/detail-qr-bundles";

const QRGeneratorDetailPage = () => {
  const { notification } = App.useApp();
  const { id = "" } = useParams<{ id: string }>();
  const { has } = usePermission();
  const isAllowedManageQrBatch = has("inventory.qr_batch.read");
  const isAllowedManageQrBundles = has("inventory.qr_bundle.read");
  const queryDetailQrBatch = useQuery({
    ...queries.qrBatches.detail(id),
    enabled: !!id && isAllowedManageQrBatch,
  });

  const queryQrBundles = useQuery({
    ...queries.qrBundles.list({ qrBatchId: id }),
    enabled: !!id && isAllowedManageQrBundles,
  });

  const printMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.qrBatch.v1QrBatchesIdPrintPdfGet(
        {
          id,
        },
        {
          responseType: "blob",
        },
      );
      return response.data as unknown as Blob;
    },
  });

  const downloadMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.qrBatch.v1QrBatchesIdDownloadPdfUrlGet({
        id,
        download: "1",
      });
      return response.data.data?.url;
    },
  });

  const disabledExport = queryDetailQrBatch?.data?.exportStatus !== "READY";

  return (
    <>
      <Meta
        title={`Production Plan: ${queryDetailQrBatch?.data?.batchCode ?? ""}`}
      />
      <PageTitle
        title={`${queryDetailQrBatch?.data?.batchCode ?? ""}`}
        backUrl={-1}
        action={
          <div className="flex flex-wrap gap-4">
            <Can permission="inventory.qr_batch.print">
              <Tooltip
                title={disabledExport ? "Print QR Bundles is not ready" : ""}
              >
                <Button
                  size="middle"
                  icon={<PrintIcon />}
                  color="primary"
                  variant="outlined"
                  disabled={disabledExport}
                  onClick={() => {
                    printMutation.mutate(id, {
                      onSuccess: (blob) => {
                        if (blob) {
                          printPdfBlob(blob);
                        }
                      },
                      onError: (error) => {
                        notification.error({
                          message: "Failed",
                          description: error
                            ? (error.response?.data?.message ?? error.message)
                            : "Failed to download QR batch PDF.",
                        });
                      },
                    });
                  }}
                  loading={printMutation.isPending}
                >
                  Print
                </Button>
              </Tooltip>
            </Can>
            <Can permission="inventory.qr_batch.download">
              <Tooltip
                title={
                  disabledExport ? "Download PDF QR Bundles is not ready" : ""
                }
              >
                <Button
                  size="middle"
                  icon={<DownloadIcon />}
                  color="primary"
                  variant="outlined"
                  loading={downloadMutation.isPending}
                  disabled={disabledExport}
                  onClick={() => {
                    downloadMutation.mutate(id, {
                      onSuccess: (url) => {
                        if (url) {
                          window.open(url, "_blank");
                        }
                      },
                      onError: (error) => {
                        notification.error({
                          message: "Failed",
                          description: error
                            ? (error.response?.data?.message ?? error.message)
                            : "Failed to download QR batch PDF.",
                        });
                      },
                    });
                  }}
                >
                  Download PDF
                </Button>
              </Tooltip>
            </Can>
          </div>
        }
      />

      <Breadcrumb
        items={[
          { title: "INVENTORY", href: href("/") },
          { title: "PRODUCTION PLANNING", href: href("/inventories/qr-generator") },
          { title: queryDetailQrBatch?.data?.batchCode ?? "" },
        ]}
      />
      {queryDetailQrBatch.isPending && <Loading />}
      {queryDetailQrBatch.isError && (
        <div className="section py-6">
          <Alert
            type="error"
            showIcon
            message="Unable to load production plan."
            action={
              <Button loading={queryDetailQrBatch.isFetching} onClick={() => void queryDetailQrBatch.refetch()}>
                Retry
              </Button>
            }
          />
        </div>
      )}
      {queryDetailQrBatch.isSuccess && (
        <DetailQRBundles
          showQRBundles={isAllowedManageQrBundles}
          data={queryDetailQrBatch.data}
          bundles={queryQrBundles.data?.data ?? []}
          isLoadingFetchingBundles={queryQrBundles.isFetching}
          bundlesError={queryQrBundles.isError}
          onRetryBundles={() => void queryQrBundles.refetch()}
        />
      )}
    </>
  );
};

export default withPermission(QRGeneratorDetailPage, "inventory.qr_batch.read");
