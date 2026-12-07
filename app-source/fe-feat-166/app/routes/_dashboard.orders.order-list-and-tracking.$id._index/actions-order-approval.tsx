import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  App,
  Button,
  Form,
  Input,
  Modal,
  Select,
  Table,
  Tooltip,
  Typography,
} from "antd";
import type { TableProps } from "antd";
import { useEffect, useRef, useState } from "react";
import { apiClient } from "~/api/client";
import ShieldTickIcon from "~/assets/shield-tick-icon";
import { formatNumber } from "~/lib/utils";
import { useAuth } from "~/providers/auth-provider";
import { queries } from "~/queries";
import type {
  V1OrdersOrderIdApprovalPost400Response,
  V1OrdersOrderIdApprovalPost400ResponseDetailsInsufficientItemsInner,
  V1OrdersOrderIdApprovalPost503Response,
} from "~/sdk";
import {
  BC_SO_CONFIRM_DEBUG_ENABLED,
  BC_SO_CONFIRM_DEBUG_TIMEOUT_MS,
  BC_SO_CONFIRM_DEBUG_SCENARIO_LABEL,
  BC_SO_CONFIRM_DEBUG_SCENARIOS,
  type BcSoConfirmDebugScenario,
  getDebugBcSoConfirmStatus,
  getDebugBcSoAvailabilityCheckFailedError,
  getDebugBcSoQuantityShortageError,
  getDebugBcSoLineMappingRequiredError,
  isBcSoConfirmDebugScenarioActive,
} from "./bc-so-confirm-debug";

const BC_CONFIRM_POLL_INTERVAL_MS = 3_000;
const BC_CONFIRM_POLL_TIMEOUT_MS = 120_000;
const ORDER_BSO_QUANTITY_INSUFFICIENT = "ORDER_BSO_QUANTITY_INSUFFICIENT";
/** Mapping must be resolved before BC quantity availability can be checked. */
const ORDER_BSO_LINE_MAPPING_REQUIRED = "ORDER_BSO_LINE_MAPPING_REQUIRED";
const ORDER_BSO_AVAILABILITY_CHECK_FAILED =
  "ORDER_BSO_AVAILABILITY_CHECK_FAILED";

type ConfirmErrorResponse =
  | V1OrdersOrderIdApprovalPost400Response
  | V1OrdersOrderIdApprovalPost503Response;

const getApiErrorData = (error: unknown): ConfirmErrorResponse | undefined => {
  if (!error || typeof error !== "object" || !("response" in error)) {
    return undefined;
  }

  return (error as { response?: { data?: ConfirmErrorResponse } }).response
    ?.data;
};

const isQuantityShortageError = (
  errorData: ConfirmErrorResponse | undefined,
): errorData is V1OrdersOrderIdApprovalPost400Response =>
  errorData?.code === ORDER_BSO_QUANTITY_INSUFFICIENT &&
  Boolean(errorData.details);

/** Only classify the mapping contract; never interpret unmapped items as shortages. */
const isLineMappingRequiredError = (
  errorData: ConfirmErrorResponse | undefined,
): errorData is V1OrdersOrderIdApprovalPost400Response =>
  errorData?.code === ORDER_BSO_LINE_MAPPING_REQUIRED &&
  Boolean(errorData.details);

const isAvailabilityCheckFailedError = (
  errorData: ConfirmErrorResponse | undefined,
): errorData is V1OrdersOrderIdApprovalPost503Response =>
  errorData?.code === ORDER_BSO_AVAILABILITY_CHECK_FAILED;

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Failed to approve order";

const getConfirmErrorMessage = (
  errorData: ConfirmErrorResponse | undefined,
  error: unknown,
) => errorData?.message ?? getErrorMessage(error);

/** Share identity columns while keeping mapping counts and quantity diagnostics separate. */
const OrderItemValidationContent = ({
  error,
}: {
  error: V1OrdersOrderIdApprovalPost400Response;
}) => {
  const details = error.details;
  const summary = details?.summary;
  const isMappingError = error.code === ORDER_BSO_LINE_MAPPING_REQUIRED;
  const items = isMappingError
    ? details?.unmappedItems ?? []
    : details?.insufficientItems ?? [];
  const affectedCount = isMappingError
    ? summary?.unmappedItems ?? items.length
    : summary?.insufficientItems ?? items.length;
  const displayedCount = isMappingError
    ? summary?.displayedUnmappedItems ?? items.length
    : summary?.displayedInsufficientItems ?? items.length;

  const columns: TableProps<V1OrdersOrderIdApprovalPost400ResponseDetailsInsufficientItemsInner>["columns"] =
    [
      {
        title: "#",
        key: "rowNumber",
        width: 50,
        render: (_value, _record, index) => index + 1,
      },
      {
        title: "ITEM NAME",
        dataIndex: "productName",
        key: "item",
        render: (_, item) => (
          <div className="min-w-0">
            <Typography.Text className="block font-medium">
              {item.productName ?? "-"}
            </Typography.Text>
            {item.itemCode || item.productCode ? (
              <Typography.Text className="block text-xs text-primary break-all">
                {item.itemCode ?? item.productCode}
              </Typography.Text>
            ) : null}
          </div>
        ),
      },
      {
        title: "DESCRIPTION",
        dataIndex: "displaySpecification",
        key: "displaySpecification",
        width: 160,
        render: (value, item) =>
          value ?? formatNumber(item.lengthMm, { unit: "mm" }),
      },
      {
        title: "LENGTH",
        dataIndex: "lengthMm",
        key: "lengthMm",
        width: 112,
        render: (value) => formatNumber(value, { unit: "mm" }),
      },
      {
        title: "REQUESTED",
        dataIndex: "requestedPcs",
        key: "requestedPcs",
        align: "right",
        width: 112,
        render: (value, item) =>
          formatNumber(value, { unit: item.uom2ndCode ?? "PC" }),
      },
      {
        title: "AVAILABLE",
        dataIndex: "availablePcs",
        key: "availablePcs",
        align: "right",
        width: 112,
        render: (value, item) =>
          formatNumber(value, { unit: item.uom2ndCode ?? "PC" }),
      },
      {
        title: "SHORTAGE",
        dataIndex: "shortagePcs",
        key: "shortagePcs",
        align: "right",
        width: 112,
        render: (value, item) => (
          <Typography.Text type="danger" className="font-medium">
            {formatNumber(value, { unit: item.uom2ndCode ?? "PC" })}
          </Typography.Text>
        ),
      },
    ];

  return (
    <div className="py-4">
      <Typography.Text className="block text-subtitle-1">
        {isMappingError ? "BSO mapping is required for this order." : "Quantity is not available for this order."}
      </Typography.Text>
      {isMappingError && (
        <Typography.Text type="secondary" className="mt-2 block">
          {error.message ?? "Update the BSO if needed, synchronize the relevant Item/BSO data, and confirm again."}
        </Typography.Text>
      )}
      {isMappingError && (
        <Typography.Text type="secondary" className="mt-1 block">
          Quantity availability has not been checked.
        </Typography.Text>
      )}
      <Typography.Text type="secondary" className="mt-1 block">
        {formatNumber(summary?.totalItems)} item(s) checked,{" "}
        {isMappingError ? (
          <>{formatNumber(affectedCount)} require BSO mapping. Showing {formatNumber(displayedCount)} item(s).</>
        ) : (
          <>{formatNumber(summary?.fulfilledItems)} fulfilled, {formatNumber(affectedCount)} need adjustment.</>
        )}
      </Typography.Text>

      <Table<V1OrdersOrderIdApprovalPost400ResponseDetailsInsufficientItemsInner>
        className="mt-4"
        columns={isMappingError ? columns.slice(0, 4) : columns}
        dataSource={items}
        pagination={false}
        rowKey={(item, index) => String(item.orderItemId ?? index)}
        scroll={{ x: isMappingError ? 680 : 1_000, y: 360 }}
      />

      {summary?.truncated ? (
        <Typography.Text type="secondary" className="mt-3 block text-xs">
          Showing {formatNumber(displayedCount)} of{" "}
          {formatNumber(affectedCount)} {isMappingError ? "items requiring BSO mapping" : "unavailable items"}.
        </Typography.Text>
      ) : null}
    </div>
  );
};

const AvailabilityCheckFailedContent = ({
  error,
}: {
  error: V1OrdersOrderIdApprovalPost503Response;
}) => (
  <div className="py-4">
    <Typography.Text className="block text-subtitle-1">
      Unable to verify quantity availability.
    </Typography.Text>
    <Typography.Text type="secondary" className="mt-2 block">
      {error.message ??
        "Unable to verify BSO availability from Business Central. Please try again."}
    </Typography.Text>
  </div>
);

const ActionsOrderApproval = ({
  orderId,
  orderStatus,
  isBcConfirmProcessingFromStatus = false,
}: {
  orderId: string;
  orderStatus?: string;
  isBcConfirmProcessingFromStatus?: boolean;
}) => {
  const { user } = useAuth();
  const isInternalUser = user?.permissionType === "INTERNAL";

  const { notification } = App.useApp();
  const queryClient = useQueryClient();
  const pollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollStartedAtRef = useRef<number>(Date.now());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isReviseModalOpen, setIsReviseModalOpen] = useState(false);
  const [isBcConfirmProcessing, setIsBcConfirmProcessing] = useState(false);
  const [debugScenario, setDebugScenario] =
    useState<BcSoConfirmDebugScenario>("disabled");
  const [itemValidationError, setItemValidationError] =
    useState<V1OrdersOrderIdApprovalPost400Response | null>(null);
  const [availabilityCheckError, setAvailabilityCheckError] =
    useState<V1OrdersOrderIdApprovalPost503Response | null>(null);

  const [form] = Form.useForm<{ reason: string }>();
  const isConfirmProcessing =
    isBcConfirmProcessing || isBcConfirmProcessingFromStatus;

  const stopBcConfirmPolling = () => {
    if (pollTimeoutRef.current) clearTimeout(pollTimeoutRef.current);
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    pollTimeoutRef.current = null;
    pollIntervalRef.current = null;
  };

  useEffect(() => {
    return () => {
      stopBcConfirmPolling();
    };
  }, []);

  const refreshOrderQueries = () => {
    queryClient.invalidateQueries({
      queryKey: queries.orders.detail(orderId).queryKey,
    });
    queryClient.invalidateQueries({
      queryKey: queries.orders.list().queryKey,
    });
  };

  const startBcConfirmPolling = () => {
    stopBcConfirmPolling();
    pollStartedAtRef.current = Date.now();
    setIsBcConfirmProcessing(true);

    const checkStatus = async () => {
      const status = isBcSoConfirmDebugScenarioActive(debugScenario)
        ? getDebugBcSoConfirmStatus(
            orderId,
            orderStatus,
            debugScenario,
            pollStartedAtRef.current,
          )
        : await queryClient.fetchQuery(
            queries.orders.bcSoStagingStatus({ orderId }),
          );

      if (!status || status.isProcessing) return;

      stopBcConfirmPolling();
      setIsBcConfirmProcessing(false);
      setIsModalOpen(false);
      setItemValidationError(null);
      setAvailabilityCheckError(null);
      refreshOrderQueries();

      if (status.isSuccess || status.orderStatus === "order_confirmed") {
        notification.success({
          message: "Order Confirmed",
          description: "Order has been confirmed successfully.",
        });
        return;
      }

      notification.error({
        message: "Failed to Confirm Order",
        description: "Failed to send order to Business Central.",
      });
    };

    pollIntervalRef.current = setInterval(() => {
      checkStatus().catch((error) => {
        stopBcConfirmPolling();
        setIsBcConfirmProcessing(false);
        setIsModalOpen(false);
        notification.error({
          message: "Unable to Check Confirmation Status",
          description:
            error.response?.data?.message ??
            error.message ??
            "Failed to check confirmation status.",
        });
      });
    }, BC_CONFIRM_POLL_INTERVAL_MS);

    const timeoutMs =
      isBcSoConfirmDebugScenarioActive(debugScenario) &&
      debugScenario === "timeout"
        ? BC_SO_CONFIRM_DEBUG_TIMEOUT_MS
        : BC_CONFIRM_POLL_TIMEOUT_MS;

    if (debugScenario !== "pending") {
      pollTimeoutRef.current = setTimeout(() => {
        stopBcConfirmPolling();
        setIsBcConfirmProcessing(false);
        setIsModalOpen(false);
        refreshOrderQueries();
        notification.warning({
          message: "Order Still Processing",
          description:
            "Order is still being processed. Please refresh this page for the latest status.",
        });
      }, timeoutMs);
    }

    checkStatus().catch(() => undefined);
  };

  const approvalMutation = useMutation({
    mutationFn: async (
      payload: { action: "approve" } | { action: "reject"; note: string },
    ) => {
      if (
        payload.action === "approve" &&
        isInternalUser &&
        isBcSoConfirmDebugScenarioActive(debugScenario)
      ) {
        return {
          isBcProcessing: true,
          bcSoStagingStatus: "PENDING",
          statusUrl: `/v1/orders/${orderId}/bc-so-staging/status`,
        };
      }

      const response = await apiClient.order.v1OrdersOrderIdApprovalPost({
        orderId,
        v1OrdersOrderIdApprovalPostRequest: payload,
      });

      return response.data.data;
    },
    meta: { invalidates: [] },
  });

  // Keep pending precheck results visible before processing metadata is available.
  const isConfirmModalBusy = approvalMutation.isPending || isConfirmProcessing;

  const handleConfirmOrder = () => {
    setItemValidationError(null);
    setAvailabilityCheckError(null);

    if (
      isInternalUser &&
      BC_SO_CONFIRM_DEBUG_ENABLED &&
      (debugScenario === "line_mapping_required" || debugScenario === "line_mapping_required_truncated")
    ) {
      setItemValidationError(getDebugBcSoLineMappingRequiredError(debugScenario === "line_mapping_required_truncated"));
      return;
    }

    if (
      isInternalUser &&
      BC_SO_CONFIRM_DEBUG_ENABLED &&
      debugScenario === "quantity_shortage"
    ) {
      setItemValidationError(getDebugBcSoQuantityShortageError());
      return;
    }

    if (
      isInternalUser &&
      BC_SO_CONFIRM_DEBUG_ENABLED &&
      debugScenario === "availability_check_failed"
    ) {
      setAvailabilityCheckError(getDebugBcSoAvailabilityCheckFailedError());
      return;
    }

    approvalMutation.mutate(
      { action: "approve" },
      {
        onSuccess: (data) => {
          if (isInternalUser && data?.isBcProcessing) {
            notification.info({
              message: "Confirming Order",
              description: "Order is being sent to Business Central.",
            });
            startBcConfirmPolling();
            return;
          }

          setItemValidationError(null);
          setAvailabilityCheckError(null);
          notification.success({
            message: "Order Approved",
            description: "Order has been approved successfully.",
          });
          setIsModalOpen(false);
          refreshOrderQueries();
        },
        onError: (error) => {
          const errorData = getApiErrorData(error);

          if (isLineMappingRequiredError(errorData) || isQuantityShortageError(errorData)) {
            setItemValidationError(errorData);
            return;
          }

          if (isAvailabilityCheckFailedError(errorData)) {
            setAvailabilityCheckError(errorData);
            return;
          }

          notification.error({
            message: "Failed to approve order",
            description: getConfirmErrorMessage(errorData, error),
          });
        },
      },
    );
  };

  return (
    <>
      <div className="flex justify-end gap-4 items-center">
        <Button
          className="min-w-[164px]"
          size="large"
          onClick={() => setIsReviseModalOpen(true)}
          loading={approvalMutation.isPending}
          disabled={isConfirmProcessing}
        >
          REVISE
        </Button>
        <Tooltip
          title={
            isBcConfirmProcessingFromStatus
              ? "Order is being sent to Business Central."
              : undefined
          }
        >
          <span>
            <Button
              className="min-w-[164px]"
              size="large"
              variant="solid"
              color="default"
              icon={<ShieldTickIcon className="size-5" />}
              onClick={() => {
                setItemValidationError(null);
                setAvailabilityCheckError(null);
                setIsModalOpen(true);
              }}
              loading={approvalMutation.isPending || isConfirmProcessing}
              disabled={isConfirmProcessing}
            >
              {isInternalUser ? "CONFIRM" : "APPROVE"}
            </Button>
          </span>
        </Tooltip>
      </div>

      <Modal
        title={
          itemValidationError
            ? itemValidationError.code === ORDER_BSO_LINE_MAPPING_REQUIRED
              ? "BSO MAPPING REQUIRED"
              : "QUANTITY NOT AVAILABLE"
            : availabilityCheckError
              ? "UNABLE TO VERIFY QUANTITY"
              : isInternalUser
                ? "CONFIRM ORDER"
                : "APPROVE ORDER"
        }
        open={isModalOpen}
        onCancel={() => {
          if (isConfirmModalBusy) return;
          setItemValidationError(null);
          setAvailabilityCheckError(null);
          setIsModalOpen(false);
        }}
        closable={!isConfirmModalBusy}
        maskClosable={!isConfirmModalBusy}
        keyboard={!isConfirmModalBusy}
        width={itemValidationError ? 1_020 : undefined}
        footer={
          itemValidationError && !isConfirmProcessing ? (
            <Button
              block
              className="rounded-full!"
              variant="solid"
              color="default"
              onClick={() => {
                setItemValidationError(null);
                setAvailabilityCheckError(null);
                setIsModalOpen(false);
              }}
            >
              Close
            </Button>
          ) : availabilityCheckError && !isConfirmProcessing ? (
            <div className="flex gap-3">
              <Button
                block
                className="rounded-full!"
                onClick={() => {
                  setAvailabilityCheckError(null);
                  setIsModalOpen(false);
                }}
              >
                Close
              </Button>
              {availabilityCheckError.details?.retryable ? (
                <Button
                  block
                  loading={approvalMutation.isPending}
                  className="rounded-full!"
                  variant="solid"
                  color="default"
                  onClick={handleConfirmOrder}
                >
                  Try Again
                </Button>
              ) : null}
            </div>
          ) : (
            <Button
              block
              loading={approvalMutation.isPending || isConfirmProcessing}
              disabled={isConfirmProcessing}
              className="rounded-full!"
              variant="solid"
              color="default"
              onClick={handleConfirmOrder}
            >
              {isInternalUser ? "Confirm" : "Approve"}
            </Button>
          )
        }
        confirmLoading={approvalMutation.isPending || isConfirmProcessing}
      >
        {BC_SO_CONFIRM_DEBUG_ENABLED && isInternalUser && !isBcConfirmProcessing && (
          <div className="mb-4">
            <Typography.Text type="secondary" className="mb-1 block text-xs">
              BC SO confirm debug
            </Typography.Text>
            <Select<BcSoConfirmDebugScenario>
              size="small"
              className="w-full"
              value={debugScenario}
              disabled={approvalMutation.isPending || isConfirmProcessing}
              options={BC_SO_CONFIRM_DEBUG_SCENARIOS.map((scenario) => ({
                value: scenario,
                label: BC_SO_CONFIRM_DEBUG_SCENARIO_LABEL[scenario],
              }))}
              onChange={setDebugScenario}
            />
          </div>
        )}
        {itemValidationError && !isBcConfirmProcessing ? (
          <OrderItemValidationContent error={itemValidationError} />
        ) : availabilityCheckError && !isBcConfirmProcessing ? (
          <AvailabilityCheckFailedContent error={availabilityCheckError} />
        ) : isBcConfirmProcessing ? (
          <div className="py-4">
            <Typography.Text className="block text-subtitle-1">
              Sending order to Business Central...
            </Typography.Text>
            <Typography.Text type="secondary" className="mt-2 block">
              This may take a moment. Please keep this dialog open.
            </Typography.Text>
          </div>
        ) : (
          <p className="text-subtitle-1 py-4">
            Are you sure you want to{" "}
            {isInternalUser ? "confirm" : "approve"} this order?
          </p>
        )}
      </Modal>
      <Modal
        style={{ maxWidth: 480 }}
        title="REVISE ORDER"
        centered
        open={isReviseModalOpen}
        onCancel={() => {
          form.resetFields();
          setIsReviseModalOpen(false);
        }}
        okText="Save"
        confirmLoading={approvalMutation.isPending || isConfirmProcessing}
        footer={
          <Button
            block
            loading={approvalMutation.isPending || isConfirmProcessing}
            disabled={isConfirmProcessing}
            className="rounded-full!"
            variant="solid"
            color="default"
            onClick={async () => {
              const values = await form.validateFields();
              approvalMutation.mutate(
                { action: "reject", note: values.reason },
                {
                  onSuccess: () => {
                    notification.success({
                      message: "Order Revised",
                      description: "Order has been revised successfully.",
                    });
                    form.resetFields();
                    setIsReviseModalOpen(false);
                    refreshOrderQueries();
                  },
                  onError: (error) => {
                    notification.error({
                      message: "Failed to revise order",
                      description: error
                        ? (error.response?.data?.message ?? error.message)
                        : "Failed to revise order",
                    });
                  },
                },
              );
            }}
          >
            Save
          </Button>
        }
      >
        <Form form={form} layout="vertical" requiredMark={false}>
          <Form.Item<{ reason: string }>
            name="reason"
            label="Reasons for rejection"
            style={{ marginBottom: 0 }}
            rules={[
              {
                required: true,
                message: "Please provide reasons for rejection",
              },
            ]}
          >
            <Input.TextArea
              rows={4}
              placeholder="Enter reasons for rejection"
              count={{ max: 1000, show: true }}
              maxLength={1000}
              className="[&:has(textarea)]:pt-0! [&:has(textarea)]:pl-0!"
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default ActionsOrderApproval;
