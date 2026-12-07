# Entity Implementation Handoff

Use this checklist for each BC integration track.

## General Rules

- Keep changes small and track-specific.
- Follow existing backend and worker patterns.
- Use BC API field names exactly as documented in `contracts/`.
- Use `mapping/` only for E-Ordering domain/storage decisions.
- Do not infer POST required fields from metadata nullable flags alone.
- Do not add direct BC writes from request handlers. Writes must go through outbox.
- Do not enable scheduled jobs until the real worker handler exists.
- Do not implement Location for MVP.
- Resource now uses standalone BC_RESOURCE_PULL_SYNC; use [the Yard guide](../../production-planning/yard-configuration.md) for the implemented flow. Do not recreate the retired combined full-PO pull or introduce BC Resource authoring.
- All new BC integration tables must use `tb_bc_...` naming.
- Route BC calls by domain:
  - Sales company: Customer, Item, Item UOM, BSO, BSO-as-Project, SO staging.
  - Production company: Resource, Released Production Order, Production Entry.
- Verify actual BC routing from `[BC_API_CALL]` logs when `BC_API_CALL_LOG_ENABLED=true`.

## Pull Track Standard Shape

Backend:

- Add reference migration.
- Add reference model.
- Register model in `AllModel` and `TModels`.
- Add indexes for:
  - BC key
  - display/search fields as needed
  - `lastSyncedAt`
- Add manual sync enqueue usecase/controller only when needed for the current track.
- Job data must stay small.

Worker:

- Replace placeholder branch for the current queue/domain.
- Fetch from BC with pagination.
- Upsert reference rows by BC key.
- Store raw BC payload in JSON.
- Keep DB writes chunked and idempotent.
- Log compact summary counts only.

Reference table MVP columns:

Use `tb_bc_...` table names, for example:

```text
tb_bc_customers
tb_bc_items
tb_bc_item_uoms
tb_bc_blanket_sales_orders
tb_bc_blanket_sales_order_lines
tb_bc_released_prod_orders
tb_bc_released_prod_order_lines
```

```text
id
bcKey / external key columns
display/search columns
status fields when available
lastSyncedAt
rawPayload JSON
createdAt
updatedAt
```

No `deletedAt` for MVP reference tables unless a track explicitly needs it.

## Push Track Standard Shape

Backend:

- Build request payload from local source.
- Upsert/create `tb_bc_integration_outbox` row using `flowType + idempotencyKey`.
- Enqueue `BC_PUSH_OUTBOX` after DB commit.
- Do not call BC directly.

Worker:

- Claim outbox row atomically.
- Send BC request.
- Store response/error summary.
- Update status:
  - `PENDING`
  - `PROCESSING`
  - `SUCCESS`
  - `FAILED`
  - `RETRY_SCHEDULED`
  - `CANCELLED`

Atomic claim rule:

```sql
UPDATE tb_bc_integration_outbox
SET status = 'PROCESSING',
    attemptCount = attemptCount + 1,
    updatedAt = NOW()
WHERE id = :id
  AND status IN ('PENDING', 'RETRY_SCHEDULED', 'FAILED')
```

Affected rows `0` means another worker already claimed or finalized it.

## Track Notes

### Customer

Current feature source:

- `../features/customer-bc-sync.md`

BC key:

- `no`

Recommended first track because endpoint and key are confirmed.

### Item + Item UOM

Current feature source:

- `../features/item-product-master-bc-sync.md`

BC keys:

- Item: `no`
- Item UOM: `itemNo + code`

Keep Item and Item UOM in the same track.

### Blanket Sales Order

Current feature source:

- `../features/bso-as-project.md`

Use `$expand=actJGPBSOLines`.

BSO Header is Project for the current MVP. Do not change Project or SO mapping rules without command-center review.

### Released Production Order

Contract:

- `../contracts/released-production-order.contract.md`

Use `$expand=actJGPReleasedProdOrderLines`.

This is a production reference track and can be heavier than master data.

### Sales Order Push

Source of truth:

- `../features/so-staging.md`

Must use outbox.

Current MVP keeps the order in `order_sent` while BC processing runs and moves it to `order_confirmed` only after SO staging and process succeed.

### Production Entry / Output Quantity

Current feature source:

- `../features/production-output.md`

Contract:

- `../contracts/production-entry.contract.md`

Must use outbox.

Requires `actualResourceCode`.

Actual Resource has no default. The user selects a synced Resource during Generate QR, QR Batch stores the snapshot, and Stock In reuses it without asking again.

Production Entry `entryNo` is allocated by the backend before outbox creation and reused for BC create/post. Do not allocate it in the worker or blindly retry an ambiguous BC write.
