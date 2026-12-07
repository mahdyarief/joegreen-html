# Order Email Receiver Matrix

Source of truth for active order email events, receivers per event, receiver resolution basis, CTA path, and event-specific payload rules.

## Active Events

Current active events:

- `ORDER_CREATED`
- `ORDER_APPROVED_CREATOR`
- `ORDER_APPROVED_ADMIN`
- `ORDER_APPROVED_BY_ADMIN_CUSTOMER_COPY`
- `ORDER_EDITING_ALLOWED_BY_ADMIN`
- `ORDER_UPDATED`
- `ORDER_UPDATED_BY_ADMIN`
- `ORDER_UPDATED_BY_PROJECT_EDITOR`
- `ORDER_REJECTED_BY_CUSTOMER`
- `ORDER_REJECTED_BY_ADMIN`
- `REPLACEMENT_CLAIM_UNDER_REVIEW`
- `REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER`
- `REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER`

## Receiver Basis

Order email receivers are not resolved from raw role names. Receivers are resolved by:

- **relation-based**
  - example: order creator from `Order.CreatedByAccountId`
- **permission-based**
  - example: customer approver or admin reviewer from permissions assigned to the account role

## Permission Matrix

| Audience | How to become receiver | Permission code |
| --- | --- | --- |
| Customer Creator | Be the order creator (`CreatedByAccountId`) | No dedicated permission for receiving email |
| Customer Approver | Be an active project member whose role has customer approval permission | `order.order.approve_customer` |
| Admin Reviewer | Be an active internal account whose role has admin approval permission | `order.order.approve_admin` |
| Replacement Claim Approver | Be an active internal account whose role has replacement claim approval permission | `order.replacement_claim.approve` |

## Event Matrix

| Event | Description | Trigger | Receiver | CTA Path | Notes |
| --- | --- | --- | --- | --- | --- |
| `ORDER_CREATED` | New order has been created and is waiting for customer approval. | Customer creator creates an order (`null -> order_created`). | ProjectMember + ExternalRole.`order.order.approve_customer` | `/projects/order-history/{orderId}` | All active customer approvers in the related project. |
| `ORDER_APPROVED_CREATOR` | Order has been approved by customer approver and is pending admin confirmation. | Customer approver approves order (`order_created -> order_sent`). | OrderCreator | `/projects/order-history/{orderId}` | Informational email to order creator only. |
| `ORDER_APPROVED_ADMIN` | Customer-approved order is ready for internal admin review. | Customer approver approves order (`order_created -> order_sent`). | InternalRole.`order.order.approve_admin` | `/orders/order-list-and-tracking/{orderId}` | Internal admin review email. `Customer Approver` field uses actual approver actor when available. |
| `ORDER_APPROVED_BY_ADMIN_CUSTOMER_COPY` | Admin has confirmed/approved the order. | Admin approves order (`order_sent -> order_confirmed`). | OrderCreator + ProjectMember + ExternalRole.`order.order.approve_customer` | `/projects/order-history/{orderId}` | Customer copy after admin confirmation. Creator and approvers are merged and deduped by email. |
| `ORDER_EDITING_ALLOWED_BY_ADMIN` | Legacy template/preview event retained. | No current operational trigger: the Allow action rejects confirmed orders without sending an email. | OrderCreator in preview/event contract | `/projects/order-history/{orderId}` | Does not grant a current edit window; confirmed customer full edit remains rejected even with a saved allowance. |
| `ORDER_UPDATED` | Order has been updated and returned to customer approval. | Customer resubmits rejected order or update flow resets status to `order_created`. | ProjectMember + ExternalRole.`order.order.approve_customer` | `/projects/order-history/{orderId}` | Only for resubmission that returns order to customer approval. |
| `ORDER_UPDATED_BY_ADMIN` | Admin edits order without resetting approval. | Admin normal update where status remains unchanged. | OrderCreator + ProjectMember + ExternalRole.`order.order.approve_customer` | `/projects/order-history/{orderId}` | Includes persisted `what changed` section from `tb_order_change_log.summaryJson`. |
| `ORDER_UPDATED_BY_PROJECT_EDITOR` | External project editor edits order without resetting approval. | External user with `order.order.update_project` updates order and status remains unchanged. | OrderCreator | `/projects/order-history/{orderId}` | Includes persisted `what changed` section. Business copy says Customer Approver, but receiver is creator. |
| `ORDER_REJECTED_BY_CUSTOMER` | Customer approver rejects order. | Customer approver rejects order (`order_created -> order_rejected_by_customer`). | OrderCreator | `/projects/order-history/{orderId}` | Shows `Reject Reason` from `tb_order.rejectNote`. |
| `ORDER_REJECTED_BY_ADMIN` | Admin rejects order. | Admin rejects order (`order_sent -> order_rejected_by_admin`). | OrderCreator + ProjectMember + ExternalRole.`order.order.approve_customer` | `/projects/order-history/{orderId}` | Shows `Reject Reason` from `tb_order.rejectNote`. |
| `REPLACEMENT_CLAIM_UNDER_REVIEW` | Replacement claim is under review and may need further verification. | Admin marks replacement claim as under review (`SUBMITTED -> UNDER_REVIEW`). | OrderCreator + ProjectMember + ExternalRole.`order.order.approve_customer` | `/projects/order-history/{orderId}` | Customer-facing claim email. Timeline log persistence remains on PM hold. |
| `REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER` | Credit replacement claim has been approved and needs credit return process. | Admin approves `CREDIT` replacement claim (`SUBMITTED/UNDER_REVIEW -> APPROVED`). | InternalRole.`order.replacement_claim.approve` | `/orders/order-list-and-tracking/{orderId}` | Internal reminder. Internal accounts only. Claim item rows include `Approved Quantity`. |
| `REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER` | Physical replacement claim has been approved and needs replacement item preparation. | Admin approves `PHYSICAL_REPLACEMENT` replacement claim (`SUBMITTED/UNDER_REVIEW -> APPROVED`). | InternalRole.`order.replacement_claim.approve` | `/orders/order-list-and-tracking/{orderId}` | Internal reminder. Internal accounts only. Claim item rows include `Approved Quantity`. |

## Resolver Mapping

| Event | Resolver call |
| --- | --- |
| `ORDER_CREATED` | `resolveCustomerApprovers(projectId)` |
| `ORDER_APPROVED_CREATOR` | `resolveCustomerCreator(context)` |
| `ORDER_APPROVED_ADMIN` | `resolveAdminApprovers()` |
| `ORDER_APPROVED_BY_ADMIN_CUSTOMER_COPY` | `resolveCustomerCreator(context)` + `resolveCustomerApprovers(projectId)` |
| `ORDER_EDITING_ALLOWED_BY_ADMIN` | `resolveCustomerCreator(context)` |
| `ORDER_UPDATED` | `resolveCustomerApprovers(projectId)` |
| `ORDER_UPDATED_BY_ADMIN` | `resolveCustomerCreator(context)` + `resolveCustomerApprovers(projectId)` |
| `ORDER_UPDATED_BY_PROJECT_EDITOR` | `resolveCustomerCreator(context)` |
| `ORDER_REJECTED_BY_CUSTOMER` | `resolveCustomerCreator(context)` |
| `ORDER_REJECTED_BY_ADMIN` | `resolveCustomerCreator(context)` + `resolveCustomerApprovers(projectId)` |
| `REPLACEMENT_CLAIM_UNDER_REVIEW` | `resolveCustomerCreator(context)` + `resolveCustomerApprovers(projectId)` |
| `REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER` | `resolveReplacementClaimApprovers()` |
| `REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER` | `resolveReplacementClaimApprovers()` |

## Payload Rules

Every event uses these 8 core summary rows:

1. `Order Code`
2. `Customer PO`
3. `Company Name`
4. `Project Name`
5. `Project Code`
6. `Order Date`
7. `Truck Capacity`
8. `Total Weight`

Additional rules:

- `ORDER_APPROVED_ADMIN`
  - adds `Customer Creator` row
  - adds `Customer Approver` row
  - `Customer Approver` uses the actual approver actor when `actorAccountId` is available
- `ORDER_REJECTED_BY_CUSTOMER`
  - adds `Reject Reason` row
- `ORDER_REJECTED_BY_ADMIN`
  - adds `Reject Reason` row
- `ORDER_UPDATED_BY_ADMIN`
  - adds `What's changed` section from persisted `tb_order_change_log.summaryJson`
  - includes order information diff table
  - includes `Items` notice when panel items changed
  - includes `Accessories` notice when accessory items changed
- `ORDER_UPDATED_BY_PROJECT_EDITOR`
  - adds `What's changed` section from persisted `tb_order_change_log.summaryJson`
  - includes order information diff table
  - includes `Items` notice when panel items changed
  - includes `Accessories` notice when accessory items changed
- `REPLACEMENT_CLAIM_UNDER_REVIEW`
  - uses claim summary rows:
    - `Replacement ID`
    - `Order ID`
    - `Customer PO`
    - `Company Name`
    - `Project Name`
    - `Project Code`
    - `Replacement Type`
    - `Replacement Request Date`
  - adds `Replacement Claim Items` table from order item snapshot rows
- `REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER`
  - uses the same claim summary rows as `REPLACEMENT_CLAIM_UNDER_REVIEW`
  - adds `Replacement Claim Items` table from order item snapshot rows
  - includes `Approved Quantity` for every claim item, including zero-approved rows
- `REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER`
  - uses the same claim summary rows as `REPLACEMENT_CLAIM_UNDER_REVIEW`
  - adds `Replacement Claim Items` table from order item snapshot rows
  - includes `Approved Quantity` for every claim item, including zero-approved rows

## Important Rules

- Admin CTA is used for `ORDER_APPROVED_ADMIN`, `REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER`, and `REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER`.
- Customer-facing events use customer CTA.
- `REPLACEMENT_CLAIM_UNDER_REVIEW` is active even while replacement claim timeline log persistence is on PM hold.
- PL-170 approved reminder emails are active even while replacement claim timeline log persistence is on PM hold.
- `ORDER_UPDATED` is sent only for resubmission that resets status to `order_created`, not normal `order_created -> order_created` edits.
- `ORDER_UPDATED_BY_ADMIN` and `ORDER_UPDATED_BY_PROJECT_EDITOR` are sent only for non-resubmission edits.
- External own-order edit via `order.order.update_own` does not trigger the new PL-163 edit emails.
- Reject reason is loaded from `tb_order.rejectNote`, not from status log.
- Receivers are always filtered by:
  - active account
  - valid/non-empty email
  - dedupe by final email
