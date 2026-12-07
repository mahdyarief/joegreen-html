import { useMutation } from "@tanstack/react-query";
import { App, Button, Modal } from "antd";
import type { ButtonProps } from "antd";
import { useState, type MouseEventHandler } from "react";
import { apiClient } from "~/api/client";
import { queries } from "~/queries";
import CloseCircleBoldIcon from "~/assets/close-circle-bold-icon";

type CancelOrderButtonProps = {
  orderId: string;
  onClick?: MouseEventHandler<HTMLElement>;
  showLabel?: boolean;
  size?: ButtonProps["size"];
  type?: ButtonProps["type"];
  variant?: ButtonProps["variant"];
  color?: ButtonProps["color"];
};

const CancelOrderButton = ({
  orderId,
  onClick,
  showLabel = true,
  size = "small",
  type,
  variant = "outlined",
  color = "danger",
}: CancelOrderButtonProps) => {
  const { notification } = App.useApp();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const cancelMutation = useMutation({
    mutationFn: async () => {
      await apiClient.order.v1OrdersIdCancelPost({
        id: orderId,
      });
    },
    meta: {
      invalidates: [
        queries.orders.list._def,
        queries.orders.detail(orderId).queryKey,
        queries.orders.detail(orderId)._ctx.replacementClaims._def,
      ],
    },
  });

  const handleCancelOrder = async () => {
    try {
      await cancelMutation.mutateAsync();
      notification.success({
        message: "Order Cancelled",
        description: "The order has been cancelled successfully.",
      });
      setIsModalOpen(false);
    } catch (error: any) {
      notification.error({
        message: "Failed to cancel order",
        description: error
          ? (error.response?.data?.message ?? error.message)
          : "Failed to cancel order",
      });
    }
  };

  return (
    <>
      <Button
        title="Cancel Order"
        size={size}
        type={type}
        variant={variant}
        color={color}
        icon={<CloseCircleBoldIcon className="size-4" />}
        loading={cancelMutation.isPending}
        onClick={(event) => {
          onClick?.(event);
          setIsModalOpen(true);
        }}
      >
        {showLabel ? "Cancel Order" : null}
      </Button>
      <Modal
        title="Cancel Order"
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={handleCancelOrder}
        okText="Cancel Order"
        cancelText="Back"
        okButtonProps={{
          danger: true,
          loading: cancelMutation.isPending,
        }}
        confirmLoading={cancelMutation.isPending}
      >
        <p className="text-subtitle-1 py-4">
          This action will cancel the order and cannot be undone. Are you sure
          you want to proceed?
        </p>
      </Modal>
    </>
  );
};

export default CancelOrderButton;
