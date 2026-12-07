import { useMutation, useQuery } from "@tanstack/react-query";
import { App } from "antd";
import { useCallback, useMemo, useState } from "react";
import { href, useNavigate } from "react-router";
import { apiClient } from "~/api/client";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { withPermission } from "~/lib/permission";
import { queries } from "~/queries";
import { buildCreateOrderPayload } from "~/lib/order-create-payload";
import { getCreateOrderErrorMessage } from "~/lib/order-create-error";
import OrderForm, {
  type SelfCollectionMode,
} from "~/routes/_dashboard.projects.create-order/order-form";
import type { ShippingAddressFields } from "~/routes/_dashboard.projects.create-order/4-review-step";
import CustomerProjectSection, {
  type CustomerProjectSelection,
} from "~/routes/_dashboard.orders.create-order/customer-project-section";
import type { V1OrdersPostRequest } from "~/sdk";

const InternalCreateOrderPage = () => {
  const { notification } = App.useApp();
  const navigate = useNavigate();
  const [selection, setSelection] = useState<CustomerProjectSelection>({});
  const [formResetKey, setFormResetKey] = useState(0);
  const selectedProjectId = selection.projectId ?? "";
  const projectDetailQuery = useQuery({
    ...queries.projects.detail(selectedProjectId),
    enabled: Boolean(selectedProjectId),
  });

  const shippingDefaults = useMemo<ShippingAddressFields | undefined>(() => {
    const project = projectDetailQuery.data;

    if (!project) {
      return undefined;
    }

    return {
      shippingName: project.shipToContact ?? "",
      shippingCompany: project.Customer?.company ?? "",
      shippingProjectName: project.name ?? "",
      shippingPhone: project.Customer?.phone ?? "",
      shippingAddress: project.siteAddress ?? "",
      postalCode: project.postalCode ?? "",
      shippingOtherDetails: "",
    };
  }, [projectDetailQuery.data]);

  const selfCollectionMode: SelfCollectionMode =
    projectDetailQuery.data?.selfCollectionMode ?? "NONE";
  const isProjectDetailLoading =
    Boolean(selectedProjectId) &&
    projectDetailQuery.isFetching &&
    !projectDetailQuery.data;
  const isProjectDetailError =
    Boolean(selectedProjectId) && projectDetailQuery.isError;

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

  const handleSelectionChange = useCallback(
    (nextSelection: CustomerProjectSelection) => {
      if (
        selection.customerId !== nextSelection.customerId ||
        selection.projectId !== nextSelection.projectId
      ) {
        setFormResetKey((key) => key + 1);
      }

      setSelection(nextSelection);
    },
    [selection.customerId, selection.projectId],
  );

  return (
    <>
      <Meta
        title="Create Order"
        description="Create a new order for an active customer project."
      />
      <PageTitle
        title="Create Order"
        description="Follow the steps below to create your order. You can navigate between completed steps at any time."
      />
      <OrderForm
        isSubmitting={createMutation.isPending}
        availableProductsProjectId={selection.projectId}
        informationNextDisabled={isProjectDetailError}
        informationNextLoading={isProjectDetailLoading}
        shippingDefaults={shippingDefaults}
        selfCollectionMode={selfCollectionMode}
        resetKey={formResetKey}
        informationContext={{ CustomerId: selection.customerId, ProjectId: selection.projectId }}
        useProfileShippingDefaults={false}
        informationBefore={
          <CustomerProjectSection
            value={selection}
            onChange={handleSelectionChange}
            projectDetailError={
              isProjectDetailError
                ? "Failed to load project detail. Please retry or select another project."
                : undefined
            }
            projectDetailRetrying={projectDetailQuery.isFetching}
            onProjectDetailRetry={() => {
              projectDetailQuery.refetch();
            }}
          />
        }
        onSubmit={(values) => {
          if (!selection.projectId) {
            notification.error({
              message: "Project Required",
              description: "Please select a customer and project to continue.",
            });
            return;
          }

          createMutation.mutate(
            buildCreateOrderPayload(values, selection.projectId),
            {
              onSuccess: (response) => {
                const count = response.data.data?.orders?.length ?? 1;
                notification.success({
                  message: count === 1 ? "Order Created" : "Orders Created",
                  description: count === 1 ? "Your order has been created successfully" : `${count} orders have been created successfully`,
                });
                navigate(href("/orders/order-list-and-tracking"), {
                  replace: true,
                });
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

export default withPermission(
  InternalCreateOrderPage,
  "order.order.create_any",
);
