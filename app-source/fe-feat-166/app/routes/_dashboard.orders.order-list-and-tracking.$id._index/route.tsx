import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { App, Button, Spin } from "antd";
import { useEffect, useRef } from "react";
import { useParams, useSearchParams } from "react-router";
import { apiClient } from "~/api/client";
import CancelOrderButton from "~/components/cancel-order-button";
import PrintIcon from "~/assets/print-icon";
import Breadcrumb from "~/components/breadcrumb";
import { Can } from "~/components/can";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { printPdfBlob } from "~/lib/pdf";
import { usePermission, withPermission } from "~/lib/permission";
import { queries } from "~/queries";
import OrderDetail from "~/routes/_dashboard.orders.order-list-and-tracking.$id._index/order-detail";
import {
  BC_SO_CONFIRM_DEBUG_ENABLED,
  BC_SO_CONFIRM_DEBUG_SCENARIOS,
  type BcSoConfirmDebugScenario,
  getDebugBcSoConfirmStatus,
  isBcSoConfirmDebugScenarioActive,
} from "./bc-so-confirm-debug";

const OrderDetailPage = () => {
  const { notification } = App.useApp();
  const { id = "" } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { has } = usePermission();
  const queryClient = useQueryClient();
  const bcSoDebugStartedAtRef = useRef(Date.now());
  const canManageBcSync = has("order.order.approve_admin");
  const { data, isPending } = useQuery({
    ...queries.orders.detail(id),
    enabled: Boolean(id),
  });
  const bcSoDebugScenario =
    searchParams.get("bcSoDebug") as BcSoConfirmDebugScenario | null;
  const isBcSoDebugScenarioEnabled = Boolean(
    BC_SO_CONFIRM_DEBUG_ENABLED &&
      bcSoDebugScenario &&
      BC_SO_CONFIRM_DEBUG_SCENARIOS.includes(bcSoDebugScenario) &&
      isBcSoConfirmDebugScenarioActive(bcSoDebugScenario),
  );

  useEffect(() => {
    bcSoDebugStartedAtRef.current = Date.now();
  }, [bcSoDebugScenario]);

  const bcSoStagingStatusQuery = useQuery({
    ...queries.orders.bcSoStagingStatus({ orderId: id }),
    queryKey: [
      ...queries.orders.bcSoStagingStatus({ orderId: id }).queryKey,
      isBcSoDebugScenarioEnabled ? bcSoDebugScenario : "real",
    ],
    enabled: Boolean(id && canManageBcSync && data?.status === "order_sent"),
    queryFn: async () => {
      if (isBcSoDebugScenarioEnabled && bcSoDebugScenario) {
        return getDebugBcSoConfirmStatus(
          id,
          data?.status,
          bcSoDebugScenario,
          bcSoDebugStartedAtRef.current,
        );
      }

      const response = await apiClient.order.v1OrdersOrderIdBcSoStagingStatusGet({
        orderId: id,
      });

      return response.data.data ?? null;
    },
    refetchInterval: (query) =>
      query.state.data?.isProcessing ? 3_000 : false,
  });

  useEffect(() => {
    if (
      bcSoStagingStatusQuery.data?.isSuccess ||
      bcSoStagingStatusQuery.data?.orderStatus === "order_confirmed"
    ) {
      queryClient.invalidateQueries({
        queryKey: queries.orders.detail(id).queryKey,
      });
      queryClient.invalidateQueries({
        queryKey: queries.orders.list().queryKey,
      });
    }
  }, [
    bcSoStagingStatusQuery.data?.isSuccess,
    bcSoStagingStatusQuery.data?.orderStatus,
    id,
    queryClient,
  ]);

  const previewMutation = useMutation({
    mutationFn: async (orderId: string) => {
      const response = await apiClient.order.v1OrdersIdPrintPdfGet(
        { id: orderId },
        { responseType: "blob" },
      );

      return response;
    },
  });

  return (
    <>
      <Meta title={`ORDER ID ${data?.orderCode}`} />
      <PageTitle
        title={`ORDER ID ${data?.orderCode}`}
        backUrl={-1}
        action={
          <div className="flex gap-4">
            <Can permission="order.order.print_detail">
              <>
                <Button
                  size="middle"
                  icon={<PrintIcon />}
                  color="primary"
                  variant="outlined"
                  loading={previewMutation.isPending}
                  disabled={!data}
                  onClick={() => {
                    previewMutation.mutate(id, {
                      onSuccess: (response) => {
                        printPdfBlob(response.data as unknown as Blob);
                      },
                      onError: (error) => {
                        notification.error({
                          message: "Failed",
                          description:
                            error.response?.data?.message ??
                            error.message ??
                            "Failed to print order PDF.",
                        });
                      },
                    });
                  }}
                >
                  Print
                </Button>
              </>
            </Can>
            {data?.permissions?.canCancel && (
              <CancelOrderButton orderId={id} size="middle" />
            )}
          </div>
        }
      />
      <Breadcrumb
        items={[
          {
            title: "ORDER MANAGEMENT",
            href: "/orders/order-list-and-tracking",
          },
          {
            title: (
              <span>
                ORDER ID {data?.orderCode}{" "}
                <span className="text-neutral-50 break-all">
                  (PO: {data?.customerPoNumber ?? "-"})
                </span>
              </span>
            ),
          },
        ]}
      />
      <Spin spinning={isPending}>
        <OrderDetail
          data={data}
          isBcConfirmProcessing={Boolean(
            bcSoStagingStatusQuery.data?.isProcessing,
          )}
        />
      </Spin>
    </>
  );
};

export default withPermission(OrderDetailPage, "order.order.read_any");
