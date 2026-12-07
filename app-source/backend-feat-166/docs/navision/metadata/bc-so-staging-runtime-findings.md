# BC SO Staging Runtime Findings

Last updated: 2026-08-04

Purpose:
- Capture live UAT behavior for `actJGPSOEntries` and `JGPIntegrationMgt_CreateSOFromStaging`.
- Use this as AI handoff and implementation guidance for E-Ordering SO staging.

Related smoke files:
- `../http/bc-so-end-to-end.http`: normal SO smoke flow.
- `../http/bc-so-serial-blocking-test.http`: edge cases for serial processing, partial success, carry-over, and qty failure.

## Known Rules

1. `entryNo`
   - Mandatory at runtime.
   - Type is `Int32`.
   - Must be unique.
   - Duplicate or missing `entryNo` fails at staging insert.
   - E-Ordering allocates `entryNo` in backend from local `tb_sequence` using sequence key `bc_so_staging_entry_no`.
   - Current local MVP starts from the high UAT-safe range `900000000`.
   - Range is environment-scoped with backend env:
     - `BC_SO_STAGING_ENTRY_NO_START`
     - `BC_SO_STAGING_ENTRY_NO_MAX`
   - Suggested shared BC Trail ranges:
     - local: `900000000-999999999`
     - development: `800000000-899999999`
     - staging SG: `700000000-799999999`
     - staging ID: `600000000-699999999`
   - One BC staging row uses one `entryNo`; one E-Ordering order item normally produces one BC staging row.

2. `customerPoNo`
   - Optional technically.
   - If provided, BC checks uniqueness when creating Sales Order, not when inserting staging.
   - Duplicate `customerPoNo` can leave the duplicate row `created=false`.
   - Duplicate `customerPoNo` does not always fail all rows. BC can create SO from other valid rows.

3. Quantity and UOM
   - Do not rely only on BSO `outstandingQuantity`.
   - Check `JGPIntegrationMgt_fnGetBSOLineLineAvailability` before staging.
   - Availability value follows the BSO line primary UOM, for example `M2`.
   - For panel, send primary UOM quantity in `quantity`; send pieces in `quantity2nd` only when BSO line has second UOM such as `PC`.

4. `CreateSOFromStaging`
   - Body is `{}`.
   - Response is HTTP 200 with text value.
   - Value can be Sales Order No, no-row message, or BC error message.
   - The function is not scoped by E-Ordering order, `entryNo`, `externalDocumentNo`, `customerPoNo`, or batch id.
   - Treat it as global per company / staging table.

## Smoke Findings

| Case | Result | Implementation Meaning |
|---|---|---|
| 1 valid staging row | SO created. | Basic happy flow works. |
| Multiple valid rows from same BSO/order context | SO created with multiple lines. | One E-Ordering SO can create one BC SO with multiple lines. |
| Missing `entryNo` | Staging insert fails. | E-Ordering must generate `entryNo`. |
| Duplicate `entryNo` | Staging insert fails. | Use local sequence/idempotency. |
| `customerPoNo` omitted | SO can be created. | Keep Customer PO optional in E-Ordering. |
| Duplicate `customerPoNo` in one row | Row can remain `created=false`. | Need review if duplicate row is part of the order. |
| Duplicate `customerPoNo` mixed with valid rows | BC can create SO from valid rows and leave duplicate row `created=false`. | Partial success is possible; never trust response text only. |
| Qty invalid mixed with valid row | Whole attempt failed; all rows stayed `created=false`. | Qty error can block the full attempt. |
| Add valid row after qty failure | Process still failed because old invalid row remained `created=false`. | Failed qty row can block next attempt until resolved. |
| Mixed BSO/customer contexts before one process call | Result can be misleading; staging and actual SO can mismatch. | Never mix different E-Ordering SO contexts in one process session. |

## Success Criteria

Treat SO sync as successful only when all are true:

- Every expected `entryNo` for the E-Ordering order has `created=true`.
- Every expected row has the same non-empty `createdDocumentNo`.
- `createdDocumentNo` starts with expected SO number format, for example `SO-...`.
- Actual Sales Order readback from standard BC API exists.
- Actual Sales Order lines match expected item, BSO line, quantity, and UOM.

Standard SO readback:

```http
GET /api/v2.0/companies({companyId})/salesOrders?$filter=number eq '{createdDocumentNo}'&$expand=salesOrderLines
```

## Need Review Conditions

Mark sync as `NEED_REVIEW` and do not auto retry when:

- Any expected row remains `created=false`.
- Any expected row has empty `createdDocumentNo` after process.
- Rows for the same E-Ordering order have different `createdDocumentNo`.
- Process returns an error string.
- Process returns `SO-...` but actual SO lines do not match expected rows.
- A business validation error occurs, such as quantity availability or duplicate `customerPoNo`.

## Do Not Do

- Do not process multiple E-Ordering SOs in one BC process session.
- Do not rely only on `CreateSOFromStaging` returning `SO-...`.
- Do not rely only on `created=true` without actual SO readback.
- Do not auto retry by creating new staging rows while old rows for the same order are unresolved.
- Do not continue queue automatically when previous order has unresolved `created=false` rows.

## Current E-Ordering MVP Retry Behavior

This is the behavior implemented for the serial confirm MVP as of 2026-08-06:

- `BC_PUSH_OUTBOX` BullMQ auto retry is disabled by backend queue config (`attempts=1`).
- Worker SO staging failures are finalized as outbox `FAILED`, not `RETRY_SCHEDULED`.
- FE shows a generic confirmation failure and order status remains unchanged.
- Manual retry UI is held for MVP.
- If admin confirms the same order again after a failed attempt:
  - item logs already marked `SUCCESS` with a `bcStagingId` keep their previous `entryNo`;
  - worker skips those already-staged items instead of POSTing them again;
  - failed/not-posted item rows get newly allocated `entryNo` values before a new BC POST.

Reason:

- BC `entryNo` must remain globally unique.
- Reusing an `entryNo` for a new POST can fail if the old staging row already exists in BC.
- Reusing already-successful staging rows avoids duplicate BC staging entries for the same local order item.

Production-grade follow-up:

- Do not blindly confirm again while old BC rows for the same E-Ordering order remain `created=false`.
- `JGPIntegrationMgt_CreateSOFromStaging` is global per company; old unresolved rows can still block or pollute the next process call.
- A robust recovery path should read back `actJGPSOEntries` by expected `entryNo` / `externalDocumentNo`, classify unresolved rows, and require admin review or a vendor-supported cancel/cleanup flow before new staging rows are created.

## EntryNo Range Runbook

Do not bootstrap from BC during app startup. Runtime uses local DB sequence as source of truth and env only as initial fallback/range guard.

If local DB sequence row is missing:

- Backend initializes from `BC_SO_STAGING_ENTRY_NO_START - 1`.
- The first generated value is `BC_SO_STAGING_ENTRY_NO_START`.

If the DB is reset while the same BC Trail company still contains old staging rows:

1. Query latest BC `entryNo` already used inside this server's assigned range.
2. Set `BC_SO_STAGING_ENTRY_NO_START` to `latest + 1`.
3. Keep `BC_SO_STAGING_ENTRY_NO_MAX` at this server's range max.
4. Run migrations.
5. Do not confirm orders until the sequence is above the latest used BC value.

Never lower `tb_sequence.currentValue` for `bc_so_staging_entry_no` below a value already used in BC.

## Impact From BSO-as-Project Refactor

Client decision:

- BC BSO Header is now the source of Project.
- E-Ordering `Project.code` is BC BSO `projectcode`.
- E-Ordering `Project.bcBlanketOrderNo` is BC BSO `no`.
- E-Ordering `Project.name` is BC BSO `projectName`; when empty, use `projectcode`, then BSO `no`.
- E-Ordering Project customer comes from BSO `sellToCustomerNo`.
- Project `siteAddress`, `postalCode`, and `shipToContact` are editable in E-Ordering for MVP but remain BC-sourced and are overwritten by BC import/sync. `notes` remains local-owned and must be preserved.

SO staging impact:

- SO create/update UI should not ask users to select BSO header or BSO line.
- Order header should continue to reference `ProjectId`.
- SO staging should resolve `blanketOrderNo` from `Project.bcBlanketOrderNo`.
- SO staging should resolve `blanketOrderLineNo` from active `tb_project_bso_line_product` rows.
- `tb_project_bso_line_product` is the active resolver table for order items:
  - PANEL resolves by `ProjectId + ProductMasterId + lengthMm`.
  - ACCESSORY/non-panel resolves by `ProjectId + ProductMasterId`; local mapping `lengthMm` is canonical `NULL`.
- Product Master `lengthStepMm` is not the source of truth for BSO-backed order availability. It remains for item creation, adjustment, and non-order technical product flows.
- BC raw BSO accessory lines may contain `length = 0`; project import normalizes those rows into local mapping `lengthMm = NULL`.
- If multiple active BSO lines match the same product and length, MVP rule is to use the first active row ordered by BC line no.
- `tb_order_item` BSO snapshots should be kept for audit/reconcile even if the active Project-BSO mapping changes later.

Recommended cleanup candidates after SO resolver alignment:

- `tb_order.BcBlanketSalesOrderId`: redundant once SO staging reads through `ProjectId`.
- `tb_order.bcBlanketOrderNo`: redundant once SO staging reads `Project.bcBlanketOrderNo`.
- `tb_project_allowed_product.source`: redundant once BC-owned allowed products are identified by `tb_project_bso_line_product` existence.

Recommended columns to keep for SO audit/reconcile:

- `tb_project.BcBlanketSalesOrderId`: useful local FK/reference to the BC BSO header.
- `tb_project.bcBlanketOrderNo`: required because Project Code and BSO No are now separate BC fields.
- `tb_project_bso_line_product.BcBlanketSalesOrderId`.
- `tb_project_bso_line_product.BcBlanketSalesOrderLineId`.
- `tb_project_bso_line_product.bcBlanketOrderNo`.
- `tb_project_bso_line_product.bcBlanketOrderLineNo`.
- `tb_project_bso_line_product.bcBlanketOrderLineItemNo`.
- `tb_order_item.BcBlanketSalesOrderLineId`.
- `tb_order_item.bcBlanketOrderNo`.
- `tb_order_item.bcBlanketOrderLineNo`.
- `tb_order_item.bcBlanketOrderLineItemNo`.

Recommended SO2 table additions:

- Add locally generated `entryNo` (`Int32`) to `tb_bc_so_staging_entry_logs`.
- Add BC staging `created` flag to `tb_bc_so_staging_entry_logs`.
- Add BC `createdDocumentNo` to `tb_bc_so_staging_entry_logs`.
- Consider adding `lastCheckedAt` or compact response payload for reconciliation observability.

## BSO Reference Table Prune Candidates

Current recommendation: do not prune BSO reference tables before SO2 stabilizes. These tables are still useful as local BC cache, audit source, Project materialization source, and SO staging resolver support.

Safer prune candidates if storage becomes an issue:

- `tb_bc_blanket_sales_orders.billToCustomerNo`.
- `tb_bc_blanket_sales_orders.currencyCode`.
- `tb_bc_blanket_sales_order_lines.discountAmount`.
- `tb_bc_blanket_sales_order_lines.lineAmount`.
- `tb_bc_blanket_sales_order_lines.unitPrice`.
- `tb_bc_blanket_sales_order_lines.locationCode`.

Hold for now:

- `tb_bc_blanket_sales_order_lines.width`.
- `tb_bc_blanket_sales_order_lines.thickness`.
- `tb_bc_blanket_sales_order_lines.hollow`.
- `tb_bc_blanket_sales_order_lines.diameter`.
- `tb_bc_blanket_sales_order_lines.panel`.
- `tb_bc_blanket_sales_order_lines.wiredNonWired`.

Reason: dimension fields are still useful for debugging BSO line to local item/product mapping while BC item master and SO2 behavior are being stabilized.

## Open Questions for BC/CRT

The historical follow-up questions are summarized below; the standalone question file is no longer retained.

Main open topics:

- Is partial success / skipped row expected?
- Which API exposes row-level error message?
- How should E-Ordering clear/cancel failed staging rows?
- What is the official recovery flow when failed rows block the next SO?
- Is the success criteria above aligned with CRT's expected integration flow?
- Which SO API field exposes Customer PO No for readback?
