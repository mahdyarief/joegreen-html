import type { V1OrdersPostRequestOrderCreationModeEnum } from "~/sdk";
import { getOrderDeliveryEndDate } from "~/lib/order-delivery-period";
import type { InformationFields } from "~/routes/_dashboard.projects.create-order/1-information-step";

export const ORDER_FORM_LIMITS = {
  trucks: 20,
  itemRows: 50,
  poBaseLength: 25,
} as const;

export type OrderCreationMode = V1OrdersPostRequestOrderCreationModeEnum;

export const getEffectiveTruckCount = (
  truckCount: number | undefined,
  mode: OrderCreationMode | undefined,
  isEdit: boolean,
) => (!isEdit && (mode === "SPLIT" || mode === "REPEAT") ? 1 : (truckCount ?? 1));

export const normalizeCreateOrderInformation = (
  values: InformationFields,
): InformationFields => {
  const deliveryPeriod = values.selfCollection
    ? null
    : (values.deliveryPeriod ?? "DAY");

  return {
    ...values,
    orderCreationMode:
      values.selfCollection || values.numberOfTrucks === 1
        ? "COMBINE"
        : (values.orderCreationMode ?? "COMBINE"),
    deliveryPeriod,
    deliveryEndDate: deliveryPeriod
      ? getOrderDeliveryEndDate(values.deliveryStartDate, deliveryPeriod)
      : values.deliveryEndDate,
  };
};

export const resetOrderFulfillmentInformation = (
  values: InformationFields,
  selfCollection: boolean,
  isEdit: boolean,
): InformationFields => {
  const reset = {
    ...values,
    selfCollection,
    TruckId: "",
    truckMaxLoadTon: 0,
    truckBelowToleranceTon: 0,
    truckAboveToleranceTon: 0,
    truckSize: "",
    numberOfTrucks: 1,
    orderCreationMode: "COMBINE" as const,
  };

  return isEdit
    ? reset
    : normalizeCreateOrderInformation({
        ...reset,
        deliveryPeriod: selfCollection ? null : "DAY",
      });
};

export const getOrderQuantityMultiplier = (
  information: InformationFields,
  isEdit = false,
) =>
  !isEdit && !information.selfCollection && information.orderCreationMode === "REPEAT"
    ? information.numberOfTrucks
    : 1;

export const getOrderPoPreview = (
  base: string | undefined,
  suffix: string | null | undefined,
  storedFinal: string | null | undefined,
) => {
  if (!suffix) return storedFinal ?? null;
  const trimmedBase = base?.trim();
  return trimmedBase ? `${trimmedBase}-${suffix}` : null;
};
