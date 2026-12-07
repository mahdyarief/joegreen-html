import { useMutation } from "@tanstack/react-query";
import { App, Button, Popconfirm } from "antd";
import type { ButtonProps } from "antd";
import type { MouseEventHandler } from "react";
import { apiClient } from "~/api/client";
import SecuritySafeIcon from "~/assets/security-safe-icon";
import { queries } from "~/queries";

type AllowCustomerEditButtonProps = {
  orderId: string;
  onClick?: MouseEventHandler<HTMLElement>;
  showLabel?: boolean;
  size?: ButtonProps["size"];
  type?: ButtonProps["type"];
  variant?: ButtonProps["variant"];
  color?: ButtonProps["color"];
};

const AllowCustomerEditButton = ({
  orderId,
  onClick,
  showLabel = true,
  size = "small",
  type,
  variant = "outlined",
  color = "primary",
}: AllowCustomerEditButtonProps) => {
  const { notification } = App.useApp();

  const allowMutation = useMutation({
    mutationFn: async () => {
      await apiClient.order.v1OrdersIdAllowCustomerEditPost({
        id: orderId,
      });
    },
    meta: {
      invalidates: [
        queries.orders.list().queryKey,
        queries.orders.detail(orderId).queryKey,
      ],
    },
  });

  return (
    <Popconfirm
      title="Allow customer to edit this order?"
      okText="Allow"
      cancelText="Cancel"
      placement="topRight"
      onConfirm={() => {
        allowMutation.mutate(undefined, {
          onSuccess: () => {
            notification.success({
              message: "Customer Edit Allowed",
              description:
                "The customer can now edit this confirmed order once.",
            });
          },
          onError: (error) => {
            notification.error({
              message: "Failed to allow customer edit",
              description: error
                ? (error.response?.data?.message ?? error.message)
                : "Failed to allow customer edit",
            });
          },
        });
      }}
    >
      <Button
        size={size}
        type={type}
        variant={variant}
        color={color}
        icon={<SecuritySafeIcon className="size-4" />}
        loading={allowMutation.isPending}
        onClick={onClick}
        title="Allow Customer Edit"
      >
        {showLabel ? "Allow Customer Edit" : null}
      </Button>
    </Popconfirm>
  );
};

export default AllowCustomerEditButton;
