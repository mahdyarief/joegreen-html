import type { PopconfirmProps } from "antd";
import { Popconfirm } from "antd";

type ConfirmActionType = "delete" | "restore";

type ConfirmActionProps = Omit<
  PopconfirmProps,
  "title" | "description" | "children"
> & {
  action: ConfirmActionType;
  children: React.ReactElement;
  title?: React.ReactNode;
  description?: React.ReactNode;
};

const confirmActionCopy: Record<
  ConfirmActionType,
  { title: string; description: string }
> = {
  delete: {
    title: "Delete Confirmation",
    description:
      "Are you sure you want to delete this item? This action cannot be undone.",
  },
  restore: {
    title: "Restore Confirmation",
    description: "Are you sure you want to restore this item?",
  },
};

const ConfirmAction = ({
  action,
  children,
  title,
  description,
  okText = "Confirm",
  cancelText = "Cancel",
  okButtonProps,
  ...props
}: ConfirmActionProps) => {
  const actionCopy = confirmActionCopy[action];

  return (
    <Popconfirm
      title={title ?? actionCopy.title}
      description={description ?? actionCopy.description}
      okText={okText}
      cancelText={cancelText}
      placement="topRight"
      styles={{ body: { maxWidth: 300 } }}
      okButtonProps={{
        danger: true,
        ...okButtonProps,
      }}
      {...props}
    >
      {children}
    </Popconfirm>
  );
};

export default ConfirmAction;
