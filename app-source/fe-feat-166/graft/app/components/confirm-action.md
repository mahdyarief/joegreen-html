# app/components/confirm-action.tsx

- ConfirmActionType · type · L4-L4 — type ConfirmActionType = "delete" | "restore";
- ConfirmActionProps · type · L6-L14 — type ConfirmActionProps = Omit< PopconfirmProps, "title" | "description" | "children" > & { action: ConfirmActionType; children: React.ReactElement; title?: React.ReactNode; description?: React.ReactNode; };
- ConfirmAction · function · L31-L60 — ConfirmAction = ({ action, children, title, description, okText = "Confirm", cancelText = "Cancel", okButtonProps, ...props }: ConfirmActionProps)
