import { useMutation, useQuery } from "@tanstack/react-query";
import { Alert, App, Button } from "antd";
import dayjs from "dayjs";
import { useMemo } from "react";
import { href, Navigate, useNavigate, useParams } from "react-router";
import { apiClient } from "~/api/client";
import Breadcrumb from "~/components/breadcrumb";
import Loading from "~/components/loading";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { queries } from "~/queries";
import { normalizeOptionalShippingPhone } from "~/routes/_dashboard.projects.create-order/4-review-step";
import OrderForm, { type SelfCollectionMode } from "~/routes/_dashboard.projects.create-order/order-form";
import type { V1OrdersIdPutRequest } from "~/sdk";
import { useAuth } from "~/providers/auth-provider";
const EditOrderPage = () => {
  const { id = "" } = useParams<{ id: string }>();
  const { notification } = App.useApp();
  const navigate = useNavigate();
  const { user } = useAuth();

  const { data, isPending, isSuccess } = useQuery({
    ...queries.orders.detail(id),
    enabled: Boolean(id),
  });
  const projectIdForAvailableProducts = data?.ProjectId ?? "";
  const canEditBcRelevantFields =
    data?.permissions?.canEdit === true &&
    data.permissions.canEditBcRelevantFields === true;
  const canEditTruckFields =
    data?.permissions?.canEdit === true &&
    data.permissions.canEditTruckFields === true;
  const preserveSavedWeights = !canEditBcRelevantFields && !canEditTruckFields;
  const isInternalUser = user?.permissionType === "INTERNAL";
  const shouldLoadFulfillmentConfig = Boolean(
    isSuccess && canEditBcRelevantFields && projectIdForAvailableProducts,
  );
  const projectConfigQuery = useQuery({
    ...queries.projects.detail(projectIdForAvailableProducts),
    enabled: shouldLoadFulfillmentConfig && isInternalUser,
  });
  const profileConfigQuery = useQuery({
    ...queries.users.profile(),
    enabled: shouldLoadFulfillmentConfig && !isInternalUser,
  });
  const fulfillmentConfigQuery = isInternalUser ? projectConfigQuery : profileConfigQuery;
  const orderProjectConfig = isInternalUser
    ? projectConfigQuery.data
    : profileConfigQuery.data?.activeProject;
  const isFulfillmentConfigReady = Boolean(
    orderProjectConfig?.id === projectIdForAvailableProducts &&
    orderProjectConfig?.selfCollectionMode,
  );
  const fulfillmentConfigUnavailable = shouldLoadFulfillmentConfig && !isFulfillmentConfigReady;
  const orderSelfCollectionMode: SelfCollectionMode = isFulfillmentConfigReady
    ? orderProjectConfig!.selfCollectionMode!
    : data?.fulfillmentMethod === "SELF_COLLECTION" ? "BOTH" : "NONE";

  const updateMutation = useMutation({
    mutationFn: async (payload: V1OrdersIdPutRequest) => {
      await apiClient.order.v1OrdersIdPut({
        id,
        v1OrdersIdPutRequest: payload,
      });
    },
    meta: {
      invalidates: [
        queries.orders.list().queryKey,
        queries.orders.detail(id).queryKey,
      ],
    },
  });

  const isRevisionSubmit =
    data?.status === "order_rejected_by_admin" ||
    data?.status === "order_rejected_by_customer";
  const backUrl = isInternalUser
    ? "/orders/order-list-and-tracking"
    : "/projects/order-history";
  const initialValues = useMemo(
    () =>
      data
        ? {
            information: {
              selfCollection: data.fulfillmentMethod === "SELF_COLLECTION",
              TruckId: data.TruckId ?? "",
              deliveryEndDate: data?.deliveryEndDate
                ? dayjs(data.deliveryEndDate)
                : null,
              deliveryStartDate: data?.deliveryStartDate
                ? dayjs(data.deliveryStartDate)
                : null,
              isLorryCrane: data.lorryCrane ?? false,
              customerPO: data.customerPoBase ?? "",
              numberOfTrucks: data.truckCount ?? 1,
              truckMaxLoadTon: Number(data.truckMaxLoadTon ?? 0),
              truckBelowToleranceTon: Number(data.truckBelowToleranceTon ?? 0),
              truckAboveToleranceTon: Number(data.truckAboveToleranceTon ?? 0),
              truckSize: data.truckSize ?? "",
            },
            product: {
              items:
                data?.Items?.filter((item) => item.category === "PANEL").map(
                  (item) => {
                    return {
                      ...item,
                      key: item.id ?? "",
                      id: item.ProductMasterId!,
                      name: item.snapProductName,
                      code: item.itemCode ?? item.snapProductCode,
                      length: item.lengthMm ?? 0,
                      quantity: item.quantity ?? 0,
                      minLengthMm:
                        item.ProductMaster?.minLengthMm,
                      maxLengthMm:
                        item.ProductMaster?.maxLengthMm,
                      lengthStepMm:
                        item.ProductMaster?.lengthStepMm,
                      widthMm:
                        preserveSavedWeights
                          ? item.snapWidthMm ?? undefined
                          : item.ProductMaster?.widthMm,
                      displaySpecification:
                        item.snapDisplaySpecification ??
                        (preserveSavedWeights
                          ? undefined
                          : item.ProductMaster?.displaySpecification),
                      dryWeightPerM2: preserveSavedWeights
                        ? item.snapDryWeightPerM2 == null
                          ? null
                          : Number(item.snapDryWeightPerM2)
                        : Number(item.snapDryWeightPerM2 ?? item.ProductMaster?.dryWeightPerM2 ?? 0),
                      totalWeight: Number(item.totalWeightKg),
                      itemCodeRef:
                        item.snapProductCode ?? "",
                      ImageUpload:
                        item.ProductMaster?.ImageUpload,
                    };
                  },
                ) ?? [],
              totalWeight:
                data?.Items?.filter((item) => item.category === "PANEL").reduce(
                  (sum, item) => sum + (Number(item.totalWeightKg) ?? 0),
                  0,
                ) ?? 0,
            },
            accessories: {
              items:
                data?.Items?.filter(
                  (item) => item.category === "ACCESSORY",
                ).map((item) => ({
                  ...item,
                  name: item.snapProductName ?? "",
                  code: item.itemCode ?? item.snapProductCode ?? "",
                  id: item.ProductMasterId!,
                  quantity: item.quantity!,
                  displaySpecification:
                    item.snapDisplaySpecification ??
                    (preserveSavedWeights
                      ? undefined
                      : item.ProductMaster?.displaySpecification),
                  unitWeightKg: item.snapUnitWeightKg!,
                  totalWeight: Number(item.totalWeightKg)!,
                  ImageUpload: item.ProductMaster?.ImageUpload,
                })) ?? [],
              totalWeight:
                data?.Items?.filter(
                  (item) => item.category === "ACCESSORY",
                ).reduce(
                  (sum, item) => sum + (Number(item.totalWeightKg) ?? 0),
                  0,
                ) ?? 0,
            },
            shippingAddress: {
              shippingName: data?.shippingName ?? "",
              shippingCompany: data?.shippingCompany ?? "",
              shippingProjectName: data?.Project?.name ?? "",
              shippingPhone: data?.shippingPhone ?? "",
              shippingAddress: data?.shippingAddress ?? "",
              postalCode: data?.postalCode ?? "",
              shippingOtherDetails: data?.shippingOtherDetails ?? "",
            },
          }
        : undefined,
    [data, preserveSavedWeights],
  );

  if (isSuccess && !data?.permissions?.canEdit) {
    return <Navigate to="/403" replace />;
  }

  return (
    <>
      <Meta
        title="Edit Order"
        description="Update order with our multi-step form. Provide project information, select products, choose accessories, and review your order."
      />
      <PageTitle
        title="Edit Order"
        description="Follow the steps below to update your order. You can navigate between completed steps at any time."
      />
      <Breadcrumb
        items={[
          {
            title:
              user?.permissionType === "INTERNAL"
                ? "ORDER MANAGEMENT"
                : "ORDER HISTORY",
            href: href(backUrl),
          },
          { title: "EDIT ORDER" },
        ]}
      />
      {isPending && <Loading />}
      {fulfillmentConfigUnavailable && (
        <div className="section py-4">
          <Alert
            type={fulfillmentConfigQuery.isPending ? "info" : "warning"}
            showIcon
            message={fulfillmentConfigQuery.isPending
              ? "Loading project fulfillment settings"
              : "Project fulfillment settings are unavailable"}
            description="Fulfillment changes and continuing from Information are disabled until settings for this order's project are available. Your draft is retained."
            action={!fulfillmentConfigQuery.isPending && (
              <Button
                onClick={() => fulfillmentConfigQuery.refetch()}
                loading={fulfillmentConfigQuery.isFetching}
              >Retry</Button>
            )}
          />
        </div>
      )}
      {isSuccess && data && (
        <OrderForm
          selfCollectionMode={orderSelfCollectionMode}
          fulfillmentReadOnly={fulfillmentConfigUnavailable}
          informationNextDisabled={fulfillmentConfigUnavailable}
          canEditBcRelevantFields={canEditBcRelevantFields}
          canEditTruckFields={canEditTruckFields}
          savedTotalWeightKg={
            preserveSavedWeights && data.totalWeightKg != null
              ? Number(data.totalWeightKg)
              : undefined
          }
          customerPoSuffix={data.customerPoSuffix}
          customerPoNumber={data.customerPoNumber}
          isSubmitting={updateMutation.isPending}
          availableProductsProjectId={data.ProjectId}
          onSubmit={(values) => {
            if (fulfillmentConfigUnavailable) {
              notification.error({
                message: "Project fulfillment settings are unavailable",
                description: "Load settings for this order's project before saving. Your draft is retained.",
              });
              return;
            }
            const { deliveryStartDate, deliveryEndDate } = values.information;
            if (!deliveryStartDate?.isValid() || !deliveryEndDate?.isValid()) {
              notification.error({
                message: "Delivery dates are unavailable",
                description: "Return to Information and enter valid start and end dates.",
              });
              return;
            }
            const selfCollection = canEditBcRelevantFields
              ? values.information.selfCollection
              : data.fulfillmentMethod === "SELF_COLLECTION";
            const truckId = selfCollection ? null : values.information.TruckId;
            const truckCount = selfCollection ? null : values.information.numberOfTrucks;

            updateMutation.mutate(
              {
                fulfillmentMethod: selfCollection
                  ? "SELF_COLLECTION"
                  : "DELIVERY",
                TruckId: canEditTruckFields ? truckId : data.TruckId,
                deliveryEndDate: deliveryEndDate.format("YYYY-MM-DD"),
                deliveryStartDate: deliveryStartDate.format("YYYY-MM-DD"),
                lorryCrane: selfCollection
                  ? null
                  : values.information.isLorryCrane,
                ...(canEditBcRelevantFields && data.customerPoSuffix &&
                    (values.information.customerPO?.trim() ?? "") !== (data.customerPoBase ?? "")
                  ? { customerPoBase: values.information.customerPO?.trim() || null }
                  : {}),
                truckCount: canEditTruckFields ? truckCount : data.truckCount,
                items: canEditBcRelevantFields ? [
                  ...(values.product.items ?? []).map((item) => ({
                    ProductMasterId: item.id,
                    lengthMm: item.length,
                    quantity: item.quantity,
                  })),
                  ...(values.accessories.items ?? []).map((item) => ({
                    ProductMasterId: item.id,
                    quantity: item.quantity,
                  })),
                ].map((item, index) => ({ ...item, displayOrder: index + 1 })) :
                  [...(data.Items ?? [])]
                    .sort((left, right) => (left.displayOrder ?? 0) - (right.displayOrder ?? 0))
                    .map((item, index) => ({
                      ProductMasterId: item.ProductMasterId!,
                      ...(item.category === "PANEL" ? { lengthMm: item.lengthMm ?? undefined } : {}),
                      quantity: item.quantity!,
                      displayOrder: item.displayOrder ?? index + 1,
                    })),
                shippingName: selfCollection
                  ? null
                  : values.shippingAddress.shippingName,
                shippingCompany: selfCollection
                  ? null
                  : values.shippingAddress.shippingCompany,
                shippingPhone: selfCollection
                  ? null
                  : normalizeOptionalShippingPhone(
                      values.shippingAddress.shippingPhone,
                    ),
                shippingAddress: selfCollection
                  ? null
                  : values.shippingAddress.shippingAddress,
                postalCode: selfCollection
                  ? null
                  : values.shippingAddress.postalCode,
                shippingOtherDetails: selfCollection
                  ? null
                  : values.shippingAddress.shippingOtherDetails,
                isRevisionSubmit,
              },
              {
                onSuccess: () => {
                  notification.success({
                    message: "Order Updated",
                    description: "Your order has been updated successfully.",
                  });
                  navigate(href(backUrl), { replace: true });
                },
                onError: (error) => {
                  notification.error({
                    message: "Failed to create update",
                    description: error
                      ? (error.response?.data?.message ?? error.message)
                      : "Failed to create update",
                  });
                },
              },
            );
          }}
          initialValues={initialValues}
        />
      )}
    </>
  );
};

export default EditOrderPage;
