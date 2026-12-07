import { useMutation } from "@tanstack/react-query";
import { App, Button, Result } from "antd";
import { href, useNavigate, useSearchParams } from "react-router";
import { apiClient } from "~/api/client";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import { useSelectedProject } from "~/providers/project-provider";
import { queries } from "~/queries";
import ReplacementOrderForm from "~/routes/_dashboard.projects.order-replacement.create._index/replacement-order-form";
import { isProjectBsoOrderable } from "~/routes/_dashboard.master-data.project-management._index/project-bso-status";
import type { V1ReplacementClaimsPostRequest } from "~/sdk";

const CreateOrderReplacementPage = () => {
  const { notification } = App.useApp();
  const navigate = useNavigate();
  const { activeProject } = useSelectedProject();
  const [searchParams] = useSearchParams();
  const order = searchParams.get("order") ?? "";
  const canCreateReplacementForActiveProject = isProjectBsoOrderable(
    activeProject?.bsoStatus,
  );
  const createMutation = useMutation({
    mutationFn: async (payload: V1ReplacementClaimsPostRequest) => {
      await apiClient.replacementClaim.v1ReplacementClaimsPost({
        v1ReplacementClaimsPostRequest: payload,
      });
    },
    meta: {
      invalidates: [queries.orderReplacement.list._def],
    },
  });

  const defaultOrder = order.split("__");
  const orderId = defaultOrder[0];
  const orderCode = defaultOrder[1];

  if (!canCreateReplacementForActiveProject) {
    return (
      <>
        <Meta title="Submit Replacement Claim Unavailable" />
        <div className="section py-6">
          <Result
            status="403"
            title="Submit Replacement Claim Unavailable"
            subTitle="This project is completed and can no longer be used to submit a replacement claim."
            extra={
              <Button
                type="primary"
                onClick={() => navigate(href("/projects/order-replacement"))}
              >
                Back to Order Replacement
              </Button>
            }
          />
        </div>
      </>
    );
  }

  return (
    <>
      <Meta title="Submit Replacement Claim" />
      <PageTitle title="Submit Replacement Claim" backUrl={-1} />
      <ReplacementOrderForm
        isSubmitting={createMutation.isPending}
        onSubmit={(values) => {
          createMutation.mutate(values, {
            onSuccess: () => {
              notification.success({
                message: "Order Replacement Created",
                description:
                  "Your order replacement has been created successfully",
              });
              navigate(href("/projects/order-replacement"), {
                replace: true,
              });
            },
            onError: (error) => {
              notification.error({
                message: "Failed to create order replacement",
                description: error
                  ? (error.response?.data?.message ?? error.message)
                  : "Failed to create order replacement",
              });
            },
          });
        }}
        initialValues={{
          order:
            orderId && orderCode
              ? { label: orderCode, value: orderId }
              : undefined,
        }}
      />
    </>
  );
};

export default withPermission(
  CreateOrderReplacementPage,
  "order.replacement_claim.create",
);
