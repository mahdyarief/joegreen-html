# Notification Types (Current)

## ORDER_CREATED
- Purpose: Inform Customer Approver that a new order is waiting for approval.
- Trigger: Order created (status `order_created`).
- Receivers: All Customer Approver accounts assigned to the order's project.

## ORDER_SENT
- Purpose: Inform Admin that customer approval is complete and admin review is needed.
- Trigger: Customer Approver approves order (status `order_sent`).
- Receivers: All Admin accounts.

## ORDER_REJECTED_BY_CUSTOMER
- Purpose: Inform Order Creator to revise the rejected order.
- Trigger: Customer Approver rejects order (status `order_rejected_by_customer`).
- Receivers: Order creator only.
- Note: Rejection note is appended to the message when provided.

## ORDER_REJECTED_BY_ADMIN
- Purpose: Inform Order Creator to revise the rejected order.
- Trigger: Admin rejects order (status `order_rejected_by_admin`).
- Receivers: Order creator only.
- Note: Rejection note is appended to the message when provided.

## ORDER_REVISION_SUBMITTED
- Purpose: Inform Customer Approver that a revised order is resubmitted for approval.
- Trigger: Order revision submitted (status reset to `order_created`).
- Receivers: All Customer Approver accounts assigned to the order's project.

## Notes
- Templates are defined in `src/usecases/notification/helpers/NotificationTemplateHelper.ts`.
- Dispatch logic is centralized in `src/usecases/notification/NotifyOrderEventUseCase.ts`.
- All notifications store `ProjectId` (nullable); admin notifications are not filtered by project.
