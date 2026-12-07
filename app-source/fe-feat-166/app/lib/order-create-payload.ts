import {
  getOrderQuantityMultiplier,
  normalizeCreateOrderInformation,
} from "~/lib/order-creation";
import type { SubmittedFormData } from "~/routes/_dashboard.projects.create-order/order-form";
import type { V1OrdersPostRequest } from "~/sdk";

export const buildCreateOrderPayload = (
  values: SubmittedFormData,
  projectId?: string,
): V1OrdersPostRequest => {
  const information = normalizeCreateOrderInformation(values.information);
  const selfCollection = information.selfCollection;
  const multiplier = getOrderQuantityMultiplier(information);

  return {
    ...(projectId ? { ProjectId: projectId } : {}),
    fulfillmentMethod: selfCollection ? "SELF_COLLECTION" : "DELIVERY",
    TruckId: selfCollection ? null : information.TruckId,
    deliveryStartDate: information.deliveryStartDate!.format("YYYY-MM-DD"),
    deliveryEndDate: information.deliveryEndDate!.format("YYYY-MM-DD"),
    lorryCrane: selfCollection ? null : information.isLorryCrane,
    customerPoBase: information.customerPO?.trim() || null,
    ...(!selfCollection
      ? {
          orderCreationMode: information.orderCreationMode,
          deliveryPeriod: information.deliveryPeriod,
        }
      : {}),
    truckCount: selfCollection ? null : information.numberOfTrucks,
    // Project final quantities without mutating the per-load wizard draft.
    items: [
      ...values.product.items.map((item) => ({
        ProductMasterId: item.id,
        lengthMm: item.length,
        quantity: item.quantity * multiplier,
      })),
      ...values.accessories.items.map((item) => ({
        ProductMasterId: item.id,
        quantity: item.quantity * multiplier,
      })),
    ].map((item, index) => ({ ...item, displayOrder: index + 1 })),
    shippingName: selfCollection ? null : values.shippingAddress.shippingName,
    shippingCompany: selfCollection ? null : values.shippingAddress.shippingCompany,
    shippingPhone: selfCollection ? null : (values.shippingAddress.shippingPhone || null),
    shippingAddress: selfCollection ? null : values.shippingAddress.shippingAddress,
    postalCode: selfCollection ? null : values.shippingAddress.postalCode,
    shippingOtherDetails: selfCollection ? null : values.shippingAddress.shippingOtherDetails,
  };
};
