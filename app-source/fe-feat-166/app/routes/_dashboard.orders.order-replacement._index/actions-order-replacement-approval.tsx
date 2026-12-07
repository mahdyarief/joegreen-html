import { useMutation, useQuery } from "@tanstack/react-query";
import type { ModalProps } from "antd";
import {
  App,
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Table,
  Tooltip,
} from "antd";
import React, { useEffect, useState } from "react";
import { apiClient } from "~/api/client";
import ClockIcon from "~/assets/clock-icon";
import CloseCircleBoldIcon from "~/assets/close-circle-bold-icon";
import ShieldTickIcon from "~/assets/shield-tick-icon";
import { Can } from "~/components/can";
import { formatNumber } from "~/lib/utils";
import { queries } from "~/queries";
import type {
  V1ReplacementClaimsGet200ResponseDataRecordsInner,
  V1ReplacementClaimsReplacementClaimIdApprovalPostRequest,
} from "~/sdk";

const REPLACEMENT_APPROVAL_MODAL = {
  underReview: "under_review",
  approve: "approve",
  reject: "reject",
} as const;

type ReplacementApprovalModal =
  | (typeof REPLACEMENT_APPROVAL_MODAL)[keyof typeof REPLACEMENT_APPROVAL_MODAL]
  | null;

const ActionsOrderReplacementApproval = ({
  replacementClaimId,
  orderId,
  permissions,
}: {
  replacementClaimId: string;
  orderId: string;
  permissions: V1ReplacementClaimsGet200ResponseDataRecordsInner["permissions"];
}) => {
  const { notification } = App.useApp();
  const [openModal, setOpenModal] = useState<ReplacementApprovalModal>(null);

  const [form] = Form.useForm<{
    reason: string;
    items?: Array<{ id: string; approvedQty: number }>;
  }>();

  const { data, isPending } = useQuery({
    ...queries.orderReplacement.detail(replacementClaimId),
    enabled:
      Boolean(replacementClaimId) &&
      openModal === REPLACEMENT_APPROVAL_MODAL.approve,
  });

  const approvalMutation = useMutation({
    mutationFn: async (
      payload: V1ReplacementClaimsReplacementClaimIdApprovalPostRequest,
    ) => {
      await apiClient.replacementClaim.v1ReplacementClaimsReplacementClaimIdApprovalPost(
        {
          replacementClaimId,
          v1ReplacementClaimsReplacementClaimIdApprovalPostRequest: payload,
        },
      );
    },
    meta: {
      invalidates: [
        queries.orders.detail(orderId)._ctx.replacementClaims._def,
        queries.orderReplacement.list._def,
      ],
    },
  });

  const sharedModalProps = {
    destroyOnHidden: true,
    confirmLoading: approvalMutation.isPending,
    cancelText: "CANCEL",
    okText: "SUBMIT",
    okButtonProps: {
      block: true,
      variant: "solid",
      color: "default",
      shape: "round",
    },
    cancelButtonProps: { block: true, shape: "round" },
    styles: { footer: { display: "flex", gap: 12 } },
  } satisfies ModalProps;

  const dataSource = React.useMemo(() => {
    return (
      data?.items?.map((item) => ({
        key: item.id,
        productName: item.OrderItem?.snapProductName ?? "",
        productCode: item.OrderItem?.itemCode ?? "",
        claimQty: item.claimQty!,
      })) ?? []
    );
  }, [data]);

  useEffect(() => {
    if (
      openModal === REPLACEMENT_APPROVAL_MODAL.approve &&
      dataSource.length > 0
    ) {
      form.setFieldsValue({
        items: dataSource.map((item) => ({
          id: item.key,
          approvedQty: 0,
        })),
      });
    }
  }, [openModal, dataSource]);

  return (
    <>
      {permissions?.canMarkUnderReview && (
        <Tooltip title="Set as Under Review">
          <Button
            size="small"
            color="primary"
            variant="outlined"
            icon={<ClockIcon className="size-5" />}
            onClick={() => {
              setOpenModal(REPLACEMENT_APPROVAL_MODAL.underReview);
            }}
            loading={
              approvalMutation.isPending &&
              openModal === REPLACEMENT_APPROVAL_MODAL.underReview
            }
            aria-label="Set replacement claim status to under review"
          />
        </Tooltip>
      )}
      {permissions?.canApprove && (
        <Tooltip title="Approve replacement claim">
          <Button
            size="small"
            color="primary"
            variant="outlined"
            icon={<ShieldTickIcon className="size-5" />}
            onClick={() => setOpenModal(REPLACEMENT_APPROVAL_MODAL.approve)}
            loading={
              approvalMutation.isPending &&
              openModal === REPLACEMENT_APPROVAL_MODAL.approve
            }
            aria-label="Approve replacement claim"
          />
        </Tooltip>
      )}
      {permissions?.canReject && (
        <Tooltip title="Reject replacement claim">
          <Button
            size="small"
            variant="outlined"
            danger
            onClick={() => setOpenModal(REPLACEMENT_APPROVAL_MODAL.reject)}
            loading={
              approvalMutation.isPending &&
              openModal === REPLACEMENT_APPROVAL_MODAL.reject
            }
            icon={<CloseCircleBoldIcon className="size-5" />}
            aria-label="Reject replacement claim"
          />
        </Tooltip>
      )}
      <Modal
        {...sharedModalProps}
        style={{ maxWidth: 860 }}
        width="100%"
        title="APPROVE REPLACEMENT CLAIM"
        open={openModal === REPLACEMENT_APPROVAL_MODAL.approve}
        onCancel={() => {
          form.resetFields();
          setOpenModal(null);
        }}
        onOk={async () => {
          const values = await form.validateFields();
          approvalMutation.mutate(
            { action: "approve", items: values.items },
            {
              onSuccess: () => {
                notification.success({
                  message: "Order Replacement Approved",
                  description:
                    "Order replacement has been approved successfully.",
                });
                setOpenModal(null);
              },
              onError: (error) => {
                notification.error({
                  message: "Failed to approve order replacement",
                  description: error
                    ? (error.response?.data?.message ?? error.message)
                    : "Failed to approve order replacement",
                });
              },
            },
          );
        }}
      >
        <Form form={form} layout="vertical" requiredMark={false}>
          <p className="text-body-1 font-bold text-neutral-90 mb-2">
            Item List
          </p>
          <Form.List name="items">
            {() => (
              <Table
                loading={isPending}
                size="small"
                dataSource={dataSource}
                pagination={false}
                columns={[
                  {
                    title: "#",
                    key: "rowNumber",
                    width: 50,
                    align: "center",
                    render: (_value, _record, index) => index + 1,
                  },
                  {
                    title: "ITEM NAME",
                    dataIndex: "productName",
                    render(value, record) {
                      return (
                        <div>
                          <div>{value}</div>
                          <div className="text-primary">
                            {record.productCode}
                          </div>
                        </div>
                      );
                    },
                  },
                  {
                    title: "CLAIM QUANTITY",
                    dataIndex: "claimQty",
                    render: (value) => `${formatNumber(value)}`,
                  },
                  {
                    title: "TOTAL APPROVED QUANTITY",
                    key: "approvedQty",
                    render: (_value, record, index) => (
                      <>
                        <Form.Item name={[index, "id"]} hidden noStyle>
                          <Input type="hidden" disabled />
                        </Form.Item>
                        <Form.Item
                          name={[index, "approvedQty"]}
                          style={{ marginBottom: 0, marginRight: "1rem" }}
                          rules={[
                            {
                              required: true,
                              message: "Please enter approved quantity",
                            },
                            {
                              validator: (_, value) => {
                                if (value && value > record.claimQty) {
                                  return Promise.reject(
                                    new Error(
                                      `Approved quantity cannot exceed claimed quantity (${record.claimQty})`,
                                    ),
                                  );
                                }
                                return Promise.resolve();
                              },
                            },
                          ]}
                        >
                          <InputNumber
                            min={0}
                            size="middle"
                            style={{ width: "100%" }}
                          />
                        </Form.Item>
                      </>
                    ),
                  },
                ]}
                scroll={{ y: 500 }}
              />
            )}
          </Form.List>
        </Form>
      </Modal>
      <Modal
        {...sharedModalProps}
        style={{ maxWidth: 480 }}
        title="REJECT REPLACEMENT CLAIM"
        centered
        open={openModal === REPLACEMENT_APPROVAL_MODAL.reject}
        onCancel={() => {
          form.resetFields();
          setOpenModal(null);
        }}
        okText="SAVE"
        onOk={async () => {
          const values = await form.validateFields();
          approvalMutation.mutate(
            { action: "reject", note: values.reason },
            {
              onSuccess: () => {
                notification.success({
                  message: "Order Replacement Rejected",
                  description:
                    "Order replacement has been rejected successfully.",
                });
                form.resetFields();
                setOpenModal(null);
              },
              onError: (error) => {
                notification.error({
                  message: "Failed to reject order replacement",
                  description: error
                    ? (error.response?.data?.message ?? error.message)
                    : "Failed to reject order replacement",
                });
              },
            },
          );
        }}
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
      <Modal
        {...sharedModalProps}
        style={{ maxWidth: 480 }}
        title="UNDER REVIEW REPLACEMENT CLAIM "
        centered
        open={openModal === REPLACEMENT_APPROVAL_MODAL.underReview}
        onCancel={() => {
          setOpenModal(null);
        }}
        onOk={() => {
          approvalMutation.mutate(
            { action: "under_review" },
            {
              onSuccess: () => {
                notification.success({
                  message: "Replacement Claim Under Review",
                  description:
                    "The replacement claim is now under review for further verification.",
                });
                setOpenModal(null);
              },
              onError: (error) => {
                notification.error({
                  message: "Failed to Mark Claim for Review",
                  description:
                    error.response?.data?.message ??
                    error.message ??
                    "Unable to mark the replacement claim as under review. Please try again.",
                });
              },
            },
          );
        }}
      >
        <div className="flex items-center justify-center gap-6 flex-col">
          <img
            src="/replacement-claim-under-review.png"
            alt="Replacement Claim Under Review"
            className="w-[120px] h-[120px]"
          />
          <p className="text-neutral-80 text-body-1 text-center px-[70px]">
            Are you sure you want to change the replacement claim status to{" "}
            <strong>Under Review?</strong>
          </p>
        </div>
      </Modal>
    </>
  );
};

export default ActionsOrderReplacementApproval;
