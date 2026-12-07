---
description: Transactional email implementation workflow for this repo
---

# Email Feature Workflow

Use this workflow when implementing or changing backend email features in this repo.

## Goal

Keep email features:
- consistent with existing email registry and service
- lightweight on DB
- previewable in browser
- safe for real email clients
- easy to wire into business flows

---

## Existing Building Blocks

Email infrastructure already available:
- `src/helpers/email/MailgunClient.ts`
- `src/helpers/email/EmailService.ts`
- `src/helpers/email/templates/`
- `views/emails/`

Order email pattern already exists in:
- `src/usecases/orderEmail/SendOrderEmailEventUseCase.ts`
- `src/usecases/orderEmail/PreviewOrderEmailTemplateUseCase.ts`
- `src/usecases/orderEmail/helpers/OrderEmailTemplateResolver.ts`
- `src/usecases/orderEmail/helpers/OrderEmailRecipientResolver.ts`
- `src/usecases/orderEmail/helpers/OrderEmailPayloadBuilder.ts`
- `src/schemas/OrderEmailSchema.ts`
- `views/emails/order/`

---

## When To Use

Use this workflow when the feature needs:
- transactional email on business events
- template preview
- recipient resolution by relation or permission
- event-specific email payloads

Examples:
- order approval email
- order rejection email
- event-driven notification email with CTA

---

## Recommended Design

Use this shape by default:

1. template registry entry
2. domain email event type
3. template resolver
4. recipient resolver
5. payload builder
6. send use case
7. preview use case or preview endpoint
8. wiring into business flow
9. automated tests

Do not put raw email composition directly inside business use cases unless it is a small legacy flow being phased out.

---

## Folder Placement

### Generic email infrastructure
- `src/helpers/email/`

### Domain-specific email flow
- `src/usecases/{domain}Email/`

### Domain-specific schemas
- `src/schemas/{Domain}EmailSchema.ts`

### EJS templates
- `views/emails/{domain}/`

### Domain partials
- `views/emails/{domain}/partials/`

### Static email assets
- `public/email-assets/`

Use domain-specific folders when the templates are not shared across all email domains.

For this repo's order email flow specifically:
- use `src/schemas/OrderEmailSchema.ts` for internal send/preview Zod schemas
- let controller-facing email test schemas re-export shared order email preview schema instead of redefining it inline

---

## Template Pattern

For templates with the same layout but different copy:

- keep one generic event body
- keep small wrapper templates per event
- keep reusable domain partials for header/footer/summary blocks

Example:
- `views/emails/order/order-event.ejs`
- `views/emails/order/order-created-customer-approver.ejs`
- `views/emails/order/order-approved-creator.ejs`

Avoid duplicating full HTML for every event if the layout is the same.

---

## Email-safe HTML Rules

Prefer conservative email HTML:
- table-based layout
- inline styles
- fixed image dimensions
- simple spacing rules

Avoid relying on:
- `position: absolute`
- advanced layout CSS
- complex styling logic in template
- inline SVG for critical icons if real inbox clients do not render them reliably

If inbox clients fail to render inline SVG, use PNG assets from `public/email-assets`.

---

## Asset and URL Rules

Use absolute URLs in email templates.

Current repo convention:
- CTA / button URL uses `FE_BASE_URL`
- email image/icon assets use `API_URL`
- order email CTA path is audience-aware:
  - `ORDER_APPROVED_ADMIN` -> `/orders/order-list-and-tracking/{orderId}`
  - all other active order email events -> `/projects/order-history/{orderId}`

Guidance:
- payload builder should build CTA links from frontend base URL
- template asset URLs should be built from backend public asset base URL
- do not use relative paths in email templates

---

## Recipient Resolution Pattern

Keep recipient logic outside the business use case.

Use strategies such as:
- by relation
- by project + permission
- by global permission
- mixed recipient set with dedupe

Rules:
- filter active accounts in query
- filter empty/null email in query
- dedupe in memory by email
- avoid query-per-recipient

---

## Payload Builder Pattern

Payload builder should:
- load only fields needed by email
- normalize display values
- build summary rows and CTA URL
- keep template logic dumb

For DB efficiency:
- use one primary context query when possible
- avoid N+1 lookups
- keep permission/recipient queries separate and focused

Do not let EJS templates do data shaping.

---

## Registry Pattern

Register templates in:
- `src/helpers/email/templates/{domain}.ts`
- `src/helpers/email/templates/index.ts`

Each template should define:
- `subject`
- `templatePath`

Keep registry keys stable because send and preview flow depend on them.

---

## Wiring Pattern

When wiring email into business flow:
- trigger email after the business action succeeds
- prefer non-blocking send
- email failure should not break the main transaction unless explicitly required

Recommended pattern:
- use `fireAndForget(...)`
- call the domain email send use case from the business use case

---

## Preview Pattern

Always provide preview path for non-trivial templates.

Preview should:
- render HTML without sending email
- use deterministic dummy payload by default
- be available from a non-production route if exposed by HTTP

Preview is useful for:
- layout QA
- asset verification
- copy review
- fast iteration before inbox testing

---

## Testing Pattern

Test email features in two layers:

### Unit
- template resolver
- payload builder
- preview use case

### Integration
- business flow wiring
- recipient resolution effect
- template key and payload selection

For send assertions:
- mock email service
- assert recipient list
- assert template key
- assert important payload fields

Do not rely only on browser preview; verify in real inbox clients too.

---

## Implementation Checklist

- [ ] Add or adjust email event type
- [ ] Add registry entry
- [ ] Add EJS wrapper or generic template config
- [ ] Add or update payload builder
- [ ] Add or update recipient resolver
- [ ] Add or update send use case
- [ ] Add or update preview flow
- [ ] Wire into business flow
- [ ] Add or update Swagger for preview/test endpoint if exposed
- [ ] Add or update automated tests
- [ ] Run real inbox QA

---

## Repo-specific Order Email Notes

Current order email design:
- domain module: `src/usecases/orderEmail/`
- shared schema: `src/schemas/OrderEmailSchema.ts`
- templates: `views/emails/order/`
- preview endpoint exists under email test flow
- asset URLs use backend public path
- CTA links use frontend base URL

Current active order email events:
- `ORDER_CREATED`
- `ORDER_APPROVED_CREATOR`
- `ORDER_APPROVED_ADMIN`
- `ORDER_APPROVED_BY_ADMIN_CUSTOMER_COPY`
- `ORDER_EDITING_ALLOWED_BY_ADMIN`
- `ORDER_UPDATED`
- `ORDER_REJECTED_BY_CUSTOMER`
- `ORDER_REJECTED_BY_ADMIN`

Current receiver mapping:
- `ORDER_CREATED` -> customer approvers
- `ORDER_APPROVED_CREATOR` -> customer creator
- `ORDER_APPROVED_ADMIN` -> admin reviewers
- `ORDER_APPROVED_BY_ADMIN_CUSTOMER_COPY` -> customer creator + customer approvers
- `ORDER_EDITING_ALLOWED_BY_ADMIN` -> customer creator only
- `ORDER_UPDATED` -> customer approvers only
- `ORDER_REJECTED_BY_CUSTOMER` -> customer creator only
- `ORDER_REJECTED_BY_ADMIN` -> customer creator + customer approvers

Current payload rules:
- every event uses the same 8 summary rows:
  - `Order Code`
  - `Customer PO`
  - `Company Name`
  - `Project Name`
  - `Project Code`
  - `Order Date`
  - `Truck Capacity`
  - `Total Weight`
- `ORDER_APPROVED_ADMIN` adds:
  - `Customer Creator`
  - `Customer Approver`
- `ORDER_REJECTED_BY_CUSTOMER` and `ORDER_REJECTED_BY_ADMIN` add:
  - `Reject Reason`

Current special behavior:
- `ORDER_APPROVED_ADMIN` should show the actual customer approver actor when available via `actorAccountId`
- `ORDER_UPDATED` is only for resubmission that resets status back to `order_created`
- normal `order_created -> order_created` edits must not send `ORDER_UPDATED`
- reject emails should load reject reason from `tb_order.rejectNote`

When extending order email:
- follow existing event resolver and payload builder pattern
- do not create one-off send logic directly inside order use cases unless migrating legacy code gradually
- prefer adding new order email events to the shared order email pipeline
