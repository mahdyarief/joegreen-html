import { useMutation, useQuery } from "@tanstack/react-query";
import { App, Button, Result, Spin } from "antd";
import { href, useNavigate, useParams } from "react-router";
import { apiClient } from "~/api/client";
import PrintIcon from "~/assets/print-icon";
import Breadcrumb from "~/components/breadcrumb";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import useProjectDeepLinkParam from "~/hooks/use-project-deep-link-param";
import { queries } from "~/queries";
import { printPdfBlob } from "~/lib/pdf";
import { withPermission } from "~/lib/permission";
import { useSelectedProject } from "~/providers/project-provider";
import SendIcon from "~/assets/send-icon";
import { Can } from "~/components/can";
import OrderDetail from "~/routes/_dashboard.orders.order-list-and-tracking.$id._index/order-detail";
import { isProjectBsoOrderable } from "~/routes/_dashboard.master-data.project-management._index/project-bso-status";

const OrderDetailPage = () => {
  const { notification } = App.useApp();
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { activeProject } = useSelectedProject();
  const { isSyncingProject, projectAccessDenied } =
    useProjectDeepLinkParam("pid");
  const { data, error, isError, isPending } = useQuery({
    ...queries.orders.detail(id),
    enabled: Boolean(id) && !isSyncingProject && !projectAccessDenied,
  });
  const isOrderNotFound = isError && error.response?.status === 404;

  const previewMutation = useMutation({
    mutationFn: async (orderId: string) => {
      const response = await apiClient.order.v1OrdersIdPrintPdfGet(
        { id: orderId },
        { responseType: "blob" },
      );

      return response;
    },
  });
  const orderTitle = data?.orderCode
    ? `ORDER ID ${data.orderCode}`
    : "Order Detail";
  const canCreateReplacementForActiveProject = isProjectBsoOrderable(
    activeProject?.bsoStatus,
  );

  if (projectAccessDenied) {
    return (
      <>
        <Meta title="Project Access Denied" />
        <div className="section py-6">
          <Result
            status="403"
            title="403"
            subTitle="Sorry, you are not authorized to access this project."
            extra={
              <Button
                type="primary"
                onClick={() => navigate(href("/projects/order-history"))}
              >
                Back to Order History
              </Button>
            }
          />
        </div>
      </>
    );
  }

  if (isOrderNotFound) {
    return (
      <>
        <Meta title="Order Not Found" />
        <div className="section py-6">
          <Result
            status="404"
            title="404"
            subTitle="Sorry, the requested order could not be found."
            extra={
              <Button
                type="primary"
                onClick={() => navigate(href("/projects/order-history"))}
              >
                Back to Order History
              </Button>
            }
          />
        </div>
      </>
    );
  }

  return (
    <>
      <Meta title={orderTitle} />
      <PageTitle
        title={orderTitle}
        backUrl={-1}
        action={
          <div className="flex gap-4">
            {data?.status === "order_confirmed" && (
              <Can permission="order.order.print_detail">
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
              </Can>
            )}
            {data?.status === "order_confirmed" &&
              canCreateReplacementForActiveProject && (
                <Can permission="order.replacement_claim.create">
                  <Button
                    size="middle"
                    icon={<SendIcon />}
                    color="primary"
                    variant="outlined"
                    onClick={() => {
                      navigate(
                        `${href("/projects/order-replacement/create")}?order=${id}__${data?.orderCode}`,
                      );
                    }}
                  >
                    Submit Replacement Claim
                  </Button>
                </Can>
              )}
          </div>
        }
      />
      <Breadcrumb
        items={[
          {
            title: "ORDER HISTORY",
            href: "/projects/order-history",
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
      <Spin spinning={isPending || isSyncingProject}>
        {data ? (
          <OrderDetail data={data} />
        ) : (
          <div className="section py-6 min-h-40" />
        )}
      </Spin>
    </>
  );
};

export default withPermission(
  OrderDetailPage,
  "order.order.read_active_project",
);
