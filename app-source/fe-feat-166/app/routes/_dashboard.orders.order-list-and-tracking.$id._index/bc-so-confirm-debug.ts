import {
  V1OrdersOrderIdBcSoStagingStatusGet200ResponseDataBcSoStagingStatusEnum,
  V1OrdersOrderIdBcSoStagingStatusGet200ResponseDataOrderStatusEnum,
  type V1OrdersOrderIdApprovalPost400Response,
  type V1OrdersOrderIdApprovalPost503Response,
  type V1OrdersOrderIdBcSoStagingStatusGet200ResponseData,
} from "~/sdk";

export const BC_SO_CONFIRM_DEBUG_ENABLED =
  import.meta.env.VITE_BC_SO_CONFIRM_DEBUG_ENABLED === "true";

export const BC_SO_CONFIRM_DEBUG_SCENARIOS = [
  "disabled",
  "pending",
  "success",
  "failed",
  "timeout",
  "quantity_shortage",
  "line_mapping_required",
  "line_mapping_required_truncated",
  "availability_check_failed",
] as const;

export type BcSoConfirmDebugScenario =
  (typeof BC_SO_CONFIRM_DEBUG_SCENARIOS)[number];

export const BC_SO_CONFIRM_DEBUG_SCENARIO_LABEL: Record<
  BcSoConfirmDebugScenario,
  string
> = {
  disabled: "Real API",
  pending: "Pending",
  success: "Success",
  failed: "Failed",
  timeout: "Timeout",
  quantity_shortage: "Quantity Shortage",
  line_mapping_required: "BSO Mapping Required",
  line_mapping_required_truncated: "BSO Mapping Required (Over 20)",
  availability_check_failed: "Quantity Check Failed",
};

export const BC_SO_CONFIRM_DEBUG_RESOLVE_DELAY_MS = 5_000;
export const BC_SO_CONFIRM_DEBUG_TIMEOUT_MS = 15_000;

const DEBUG_PENDING_STATUSES = new Set<BcSoConfirmDebugScenario>([
  "pending",
  "timeout",
]);

export const isBcSoConfirmDebugScenarioActive = (
  scenario: BcSoConfirmDebugScenario,
) => BC_SO_CONFIRM_DEBUG_ENABLED && scenario !== "disabled";

export const getDebugBcSoConfirmStatus = (
  orderId: string,
  orderStatus: string | undefined,
  scenario: BcSoConfirmDebugScenario,
  startedAtMs = Date.now(),
): V1OrdersOrderIdBcSoStagingStatusGet200ResponseData | null => {
  if (!isBcSoConfirmDebugScenarioActive(scenario)) return null;
  if (
    scenario === "quantity_shortage" ||
    scenario === "line_mapping_required" ||
    scenario === "line_mapping_required_truncated" ||
    scenario === "availability_check_failed"
  ) {
    return null;
  }

  const elapsedMs = Date.now() - startedAtMs;
  const shouldResolve =
    elapsedMs >= BC_SO_CONFIRM_DEBUG_RESOLVE_DELAY_MS &&
    (scenario === "success" || scenario === "failed");
  const isProcessing = DEBUG_PENDING_STATUSES.has(scenario) || !shouldResolve;
  const isSuccess = shouldResolve && scenario === "success";
  const isFailed = shouldResolve && scenario === "failed";

  return {
    orderId: Number(orderId),
    orderStatus: isSuccess
      ? V1OrdersOrderIdBcSoStagingStatusGet200ResponseDataOrderStatusEnum.OrderConfirmed
      : ((orderStatus ??
          V1OrdersOrderIdBcSoStagingStatusGet200ResponseDataOrderStatusEnum.OrderSent) as V1OrdersOrderIdBcSoStagingStatusGet200ResponseDataOrderStatusEnum),
    bcSoStagingStatus: isProcessing
      ? V1OrdersOrderIdBcSoStagingStatusGet200ResponseDataBcSoStagingStatusEnum.Processing
      : isSuccess
        ? V1OrdersOrderIdBcSoStagingStatusGet200ResponseDataBcSoStagingStatusEnum.Success
        : isFailed
          ? V1OrdersOrderIdBcSoStagingStatusGet200ResponseDataBcSoStagingStatusEnum.Failed
          : null,
    isProcessing,
    isSuccess,
    isFailed,
    bcDocumentNo: isSuccess ? "SO-DEBUG-00001" : null,
    processedAt: isSuccess ? new Date().toISOString() : null,
    updatedAt: new Date().toISOString(),
  };
};

export const getDebugBcSoQuantityShortageError =
  (): V1OrdersOrderIdApprovalPost400Response => ({
    message: "Some order quantities exceed available BSO quantity.",
    code: "ORDER_BSO_QUANTITY_INSUFFICIENT",
    details: {
      summary: {
        totalItems: 28,
        fulfilledItems: 4,
        insufficientItems: 24,
        displayedInsufficientItems: 20,
        truncated: true,
      },
      insufficientItems: Array.from({ length: 20 }, (_, index) => {
        const itemNumber = index + 1;
        const lengthMm = [3000, 3300, 5200, 6000][index % 4];
        const requestedPcs = 1_250 + itemNumber * 875;
        const availablePcs = Math.max(0, requestedPcs - (420 + index * 135));
        const shortagePcs = requestedPcs - availablePcs;
        const areaPerPcs =
          lengthMm === 5200 ? 2.86 : lengthMm === 6000 ? 3.3 : 1.65;

        return {
          orderItemId: `debug-order-item-${String(itemNumber).padStart(
            3,
            "0",
          )}`,
          productName: `JoeGreen Precast Wall Panel Fire Rated Acoustic Series ${String(
            itemNumber,
          ).padStart(2, "0")} - Long Item Name Layout Test`,
          productCode: `PANEL-${[75, 100, 125, 150][index % 4]}`,
          displaySpecification: `${[75, 100, 125, 150][index % 4]} x 64 x 7 x ${lengthMm} mm`,
          itemCode: `JGP-PANEL-FR-AC-${lengthMm}-THK${[75, 100, 125, 150][index % 4]}-PROJECT-SPECIAL-CODE-${String(
            itemNumber,
          ).padStart(3, "0")}`,
          lengthMm,
          requestedPcs,
          availablePcs,
          shortagePcs,
          uom2ndCode: "PC",
          requestedQuantity: Number((requestedPcs * areaPerPcs).toFixed(2)),
          availableQuantity: Number((availablePcs * areaPerPcs).toFixed(2)),
          shortageQuantity: Number((shortagePcs * areaPerPcs).toFixed(2)),
          uomCode: "M2",
        };
      }),
    },
  });

/** Exercise normal and capped mapping errors without creating BC staging rows. */
export const getDebugBcSoLineMappingRequiredError = (
  truncated = false,
): V1OrdersOrderIdApprovalPost400Response => ({
  message: "Some order items are not mapped to the project BSO. Update the BSO if needed, synchronize the relevant Item/BSO data, and confirm again.",
  code: "ORDER_BSO_LINE_MAPPING_REQUIRED",
  details: {
    summary: {
      totalItems: truncated ? 28 : 4,
      unmappedItems: truncated ? 24 : 2,
      displayedUnmappedItems: truncated ? 20 : 2,
      truncated,
    },
    unmappedItems: Array.from({ length: truncated ? 20 : 2 }, (_, index) => {
      const identity = String(index + 1).padStart(12, "0");
      const accessory = index === 1;
      return {
        orderItemId: `11111111-1111-4111-8111-${identity}`,
        productMasterId: `22222222-2222-4222-8222-${identity}`,
        productName: accessory ? "JoeGreen Panel Installation Accessory" :
          `JoeGreen Precast Wall Panel Fire Rated Acoustic Series ${index + 1} - Long Item Name Layout Test`,
        productCode: accessory ? "ACCESSORY-01" : `PANEL-${index + 1}`,
        displaySpecification: accessory ? null : `100 x 64 x 7 x ${3050 + index * 50} mm`,
        itemCode: index === 0 ? null : `JGP-PROJECT-SPECIAL-CODE-${identity}`,
        lengthMm: accessory ? null : 3050 + index * 50,
      };
    }),
  },
});

export const getDebugBcSoAvailabilityCheckFailedError =
  (): V1OrdersOrderIdApprovalPost503Response => ({
    message:
      "Unable to verify BSO availability from Business Central. Please try again.",
    code: "ORDER_BSO_AVAILABILITY_CHECK_FAILED",
    details: {
      retryable: true,
    },
  });
