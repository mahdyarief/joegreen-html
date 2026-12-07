# SO Staging AI Handoff

Last updated: 2026-08-11

## Read First

Source of truth:

- `../features/so-staging.md`

Runtime BC behavior:

- `../metadata/bc-so-staging-runtime-findings.md`

BC HTTP smoke tools:

- `../http/bc-so-end-to-end.http`
- `../http/bc-so-serial-blocking-test.http`
- `../http/bc-so-confirm-allocation-readback.http`

Practical current test data:

- `../testing/so/so-multiline-test-candidate.txt`

## Current Rule

- BSO is Project source.
- Order create/update does not select BSO or BSO line manually.
- Order item resolves BSO line from active `tb_project_bso_line_product`.
- One E-Ordering SO must allocate only inside its Project/BSO. Candidate BSO lines are filtered by `ProjectId`, `bcBlanketOrderNo`, product, and panel length where applicable.
- Confirm order starts BC SO staging.
- Confirm order first checks BC BSO line availability through `JGPIntegrationMgt_fnGetBSOLineLineAvailability`.
- Requested panel quantity is allocated FIFO across matching active BSO lines.
- SO staging writes to the Sales company (`BC_SALES_COMPANY_ID`, JOE Green Marketing Pte Ltd).
- Order stays `order_sent` while BC staging is processing.
- Worker changes order to `order_confirmed` only after BC staging POST and `JGPIntegrationMgt_CreateSOFromStaging` succeed.
- Delivery dates are not sent in the SO staging runtime payload and are not BC-staging relevant edit fields.
- Customer-facing UI must not show BSO/BC technical details, retry controls, item staging flags, or detailed BC errors.

## Current MVP Payload

- One E-Ordering order item can become multiple final BC `actJGPSOEntry` rows if FIFO allocation splits it across BSO lines.
- Worker payload must contain at most one final row per `blanketOrderNo + blanketOrderLineNo`.
- Backend SO staging payload is allocation-only. The legacy direct order-item payload builder has been removed.
- `entryNo` is mandatory, `Int32`, unique, and generated in backend from local `tb_sequence`.
- Panel local qty is PC, but BC primary quantity is M2:
  - `quantity = pcs * widthM * lengthM`
  - `uomCode = M2`
  - `quantity2nd = pcs`
  - `uom2ndCode = PC`
- Accessory/non-panel sends local qty with BSO line primary UOM.
- `postingDate`, `orderDate`, and `documentDate` are accepted by BC metadata but not sent by E-Ordering MVP.
- `dueDate` is omitted for current MVP.
- `externalDocumentNo` is E-Ordering order code.
- `customerPoNo` is stored locally but not sent to BC for MVP because duplicate PO behavior is not confirmed and can leave dirty BC staging rows.

## Confirm-Time Quantity Contract

If requested quantity cannot be allocated, backend returns HTTP `400`:

```json
{
  "code": "ORDER_BSO_QUANTITY_INSUFFICIENT",
  "details": {
    "summary": {
      "totalItems": 12,
      "fulfilledItems": 10,
      "insufficientItems": 2,
      "displayedInsufficientItems": 2,
      "truncated": false
    },
    "insufficientItems": [
      {
        "orderItemId": "...",
        "productMasterId": "...",
        "productName": "...",
        "productCode": "...",
        "displaySpecification": "...",
        "itemCode": "...",
        "lengthMm": 3000,
        "requestedPcs": 40,
        "availablePcs": 25,
        "shortagePcs": 15,
        "uom2ndCode": "PC",
        "requestedQuantity": 80,
        "availableQuantity": 50,
        "shortageQuantity": 30,
        "uomCode": "M2"
      }
    ]
  }
}
```

Rules:

- User-facing shortage is displayed in PC using `requestedPcs`, `availablePcs`, and `shortagePcs`.
- Response rows are capped at 20 for MVP.
- Do not expose BSO line no, `entryNo`, staging id, raw BC payload, or technical logs in normal order UI.

If BC availability cannot be checked, backend returns HTTP `503`:

```json
{
  "code": "ORDER_BSO_AVAILABILITY_CHECK_FAILED",
  "details": {
    "retryable": true
  }
}
```

No outbox is created for shortage or availability-check failure.

## Worker / Retry Rule

- `BC_PUSH_OUTBOX` SO staging auto retry is disabled for MVP.
- Failed SO staging becomes `FAILED`.
- Manual retry UI is held.
- To verify routing, enable `BC_API_CALL_LOG_ENABLED=true` and check `[BC_API_CALL]` logs for `bcCompanyRole=SALES`.
- Successful item logs with BC staging id are skipped on confirm-again.
- Failed/not-posted rows get new `entryNo` values if confirm-again is allowed.
- Do not blindly retry while old BC `created=false` rows are unresolved.
- Worker rejects duplicate `entryNo` and duplicate `blanketOrderNo + blanketOrderLineNo` in one payload.
- Worker uses backend-generated `entryNo`; it must not generate its own SO staging sequence.
- Worker strips local-only `orderItemId` before POSTing to BC.

## Runtime Cautions

- `JGPIntegrationMgt_CreateSOFromStaging` is global per company/staging table.
- It has no order, batch, `entryNo`, or `externalDocumentNo` scope parameter.
- Duplicate `customerPoNo` can partially fail and leave rows `created=false`.
- Qty errors can block the whole process and poison later attempts while old rows remain `created=false`.
- Do not trust process response text alone as production-grade success.
- `BSO-JGMPL25-00031` has known dirty/stuck UAT rows; do not use it as clean happy-flow data.
- `BSO-JGMPL26-00028` is the clean recommended UAT candidate for happy/split retests.
- `BSO-JGMPL26-00030` has dirty UAT rows from earlier tests; avoid full retry/staging tests until BC cleanup.

## Removed Legacy Behavior

Do not use old docs or code paths that mention:

- SO BSO dropdown.
- SO BSO line dropdown.
- FE-provided BSO fields as source of truth.
- Order detail `BC Sync` section.
- Order detail `Retry BC Sync` button.
- Order detail `BSO LINE` display.
- Detailed BC errors in customer-facing UI.

Old SO implementation plans, old mapping/contract docs, old FE handoff prompts, and old BSO/SO thread summaries are historical only and should be removed by the docs cleanup plan.

## Production-Grade Refactor Expected

Future production work should add:

- BC staging row readback by expected `entryNo` / `externalDocumentNo`.
- Actual Sales Order readback and line verification.
- `NEED_REVIEW` handling for unresolved or partial BC rows.
- Vendor-confirmed cleanup/cancel flow for BC `created=false` rows.
- Safe retry/idempotency design.
- Optional `customerPoNo` validation if the business decides to send customer PO to BC later.
- Confirm-time quantity availability is now MVP behavior. Future work should focus on production-grade readback/reconcile, not moving the check back to FE or worker.
