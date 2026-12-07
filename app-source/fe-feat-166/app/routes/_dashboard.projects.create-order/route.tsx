import { useMutation } from "@tanstack/react-query";
import { App, Button, Result } from "antd";
import { href, useNavigate } from "react-router";
import { apiClient } from "~/api/client";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import { useSelectedProject } from "~/providers/project-provider";
import { queries } from "~/queries";
import { buildCreateOrderPayload } from "~/lib/order-create-payload";
import { getCreateOrderErrorMessage } from "~/lib/order-create-error";
import OrderForm from "~/routes/_dashboard.projects.create-order/order-form";
import { isProjectBsoOrderable } from "~/routes/_dashboard.master-data.project-management._index/project-bso-status";
import type { V1OrdersPostRequest } from "~/sdk";

const CreateOrderPage = () => {
  const { notification } = App.useApp();
  const navigate = useNavigate();
  const { activeProject } = useSelectedProject();
  const canCreateOrderForActiveProject = isProjectBsoOrderable(
    activeProject?.bsoStatus,
  );

  const createMutation = useMutation({
    mutationFn: async (payload: V1OrdersPostRequest) => {
      return apiClient.order.v1OrdersPost({
        v1OrdersPostRequest: payload,
      });
    },
    meta: {
      invalidates: [queries.orders.list().queryKey],
    },
  });

  if (!canCreateOrderForActiveProject) {
    return (
      <>
        <Meta title="Create Order Unavailable" />
        <div className="section py-6">
          <Result
            status="403"
            title="Create Order Unavailable"
            subTitle="This project is completed and can no longer be used to create a new order."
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
      <Meta
        title="Create Order"
        description="Create a new order with our multi-step form. Provide project information, select products, choose accessories, and review your order."
      />
      <PageTitle
        title="Create Order"
        description="Follow the steps below to create your order. You can navigate between completed steps at any time."
      />
      <OrderForm
        key={activeProject?.id}
        isSubmitting={createMutation.isPending}
        onSubmit={(values) => {
          createMutation.mutate(
            buildCreateOrderPayload(values),
            {
              onSuccess: (response) => {
                const count = response.data.data?.orders?.length ?? 1;
                notification.success({
                  message: count === 1 ? "Order Created" : "Orders Created",
                  description: count === 1 ? "Your order has been created successfully" : `${count} orders have been created successfully`,
                });
                navigate(href("/projects/order-history"), { replace: true });
              },
              onError: (error) => {
                notification.error({
                  message: "Failed to create order",
                  description: getCreateOrderErrorMessage(error),
                });
              },
            },
          );
        }}
      />
    </>
  );
};

export default withPermission(CreateOrderPage, "order.order.create");
