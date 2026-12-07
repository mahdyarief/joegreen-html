# app/components/cancel-order-button.tsx

- CancelOrderButtonProps · type · L9-L17 — type CancelOrderButtonProps = { orderId: string; onClick?: MouseEventHandler<HTMLElement>; showLabel?: boolean; size?: ButtonProps["size"]; type?: ButtonProps["type"]; variant?: ButtonProps["variant"]; color?: ButtonProps["color"]; };
- CancelOrderButton · function · L19-L101 — CancelOrderButton = ({ orderId, onClick, showLabel = true, size = "small", type, variant = "outlined", color = "danger", }: CancelOrderButtonProps)
- handleCancelOrder · function · L46-L62 — handleCancelOrder = async ()
