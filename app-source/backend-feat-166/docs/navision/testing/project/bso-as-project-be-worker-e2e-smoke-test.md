# BSO As Project BE/Worker E2E Smoke Test

Purpose: current backend/worker E2E smoke checklist for BSO-as-Project after the BC `projectcode` remap.

Companion manual FE smoke:
- `docs/navision/testing/project/bso-as-project-e2e-smoke-test.md`
- `docs/navision/testing/project/bso-as-project-manual-test-helper.sql.txt`

## Current Rules Under Test

- `Project.code = BC BSO projectcode`.
- `Project.bcBlanketOrderNo = BC BSO no`.
- `Project.externalKey = BC:BSO:{no}`.
- `Project.name = projectName || projectcode || no`.
- `siteAddress = shipToAddress2`, with `'-'` fallback when empty.
- `postalCode = shipToPostCode`.
- `shipToContact = shipToContact`.
- `siteAddress`, `postalCode`, and `shipToContact` are editable in E-Ordering but overwritten by BC import/sync for MVP.
- `notes` remains local-owned and must be preserved by import/sync.
- Existing self-collection settings remain local-owned.
- SO create must snapshot BSO No from `Project.bcBlanketOrderNo`, not from `Project.code`.

## Rules

- Stop on first unexpected error.
- Do not auto-fix during smoke execution.
- Do not print passwords, access tokens, or BC credentials.
- Use one selected `@BSO_NO` candidate at a time.
- Prefer a BSO/Project with `orderCount = 0` before running destructive fresh-import tests.
- Full sync all, fake missing-from-BC lifecycle, and fake extra line lifecycle are handled separately by the developer.

## Scope

Included:
- Backend health/readiness.
- Auth smoke.
- BC Project/BSO search.
- Selected Project import job.
- Worker import completion/status.
- DB consistency checks for BSO copy, Project, allowed product, and Project-BSO line bridge.
- Project partial update API.
- Deprecated Project create/delete/bulk-delete 503 checks.
- Controlled destructive fresh import for one safe BSO.
- Controlled targeted refresh mutation for one safe BSO.
- Optional SO create sanity without BC SO staging confirm.

Excluded:
- Full sync all.
- Fake missing-from-BC lifecycle that requires full sync.
- Fake extra line inactive lifecycle that requires full sync.
- SO staging push/process function.
- FE visual/UI checks.

## Test Data

Candidate selection:
- Use SQL helper Section `01. Find candidate BSO from local BC copy`.
- Pick a BSO with:
  - `orderCount = 0` for destructive tests.
  - At least one active mapped line.
  - Customer resolvable locally or auto-importable.
  - Non-empty BC `projectCode`.

Working variable:
- `@BSO_NO = BSO-CHANGE-ME`

Execution record:
- Date: 2026-08-11
- Environment: local BE `http://localhost:3000`, local DB from `akses.env`, BC UAT/Trail sales company.
- Selected BSO: `BSO-JGMPL18-00160` for Project import/refresh checks; `BSO-JGMPL25-00006` for optional draft SO sanity.
- Selected Project Code: `L014/05` for Project import/refresh checks; `W004/34` for optional draft SO sanity.
- Selected ProjectId before cleanup: `8414dba9-f466-4ad0-afad-478f002bfc9f`
- Selected ProjectId after fresh import: `c50a2586-8ae1-4c4e-8303-c22e7c87b3f0`
- Result: Passed, excluding full sync-all which was run separately by developer.
- Notes: Full sync-all latest run was already verified as `SUCCESS` before this smoke. A controlled dirty-idempotency mutation attempt was stopped and cleaned up; final C02 only dirtied BC-owned display fields (`code`, `name`) without breaking `externalKey`/`bcBlanketOrderNo`.

## A. Safe Non-Destructive E2E

### A01 Health And Readiness

Steps:
- [x] Call `GET /healthz`.
- [x] Call `GET /readyz`.

Expected:
- [x] `/healthz` returns `200`.
- [x] `/readyz` returns `200`.
- [x] Readiness reports DB connected.
- [x] Readiness reports Redis connected.

Actual:
- [x] Passed on 2026-08-11 against local BE `http://localhost:3000`.

### A02 Auth

Steps:
- [x] Login internal/admin from `akses.env`.

Expected:
- [x] Login returns `200`.
- [x] Token exists but is not printed.
- [x] Internal role can access BC Project import/search endpoints.

Actual:
- [x] Passed on 2026-08-11 using internal/admin credentials from `akses.env`; token was not printed.

### A03 Search BC Project/BSO

Steps:
- [x] Search by Project Code prefix through `codePrefix`.
- [x] Search by BSO No prefix through `bsoNoPrefix`.
- [x] Search by Project Name contains when a known value is available.
- [x] Search by Customer No prefix.

Expected:
- [x] `GET /v1/bc/projects/search` returns bounded results.
- [x] Each row contains `no`, `projectCode`, `projectName`, `displayName`, `sellToCustomerNo`, `status`, and `localStatus`.
- [x] Search response does not include ship-to fields.
- [x] Existing local Projects are annotated by `externalKey` or `bcBlanketOrderNo`.
- [x] Search does not write local DB rows.

Actual:
- [x] Passed on 2026-08-11 for `codePrefix`, `bsoNoPrefix`, and `customerNoPrefix`.
- [x] Passed on 2026-08-11 for `projectName` contains.
- [x] Search response did not expose ship-to fields.
- [x] Existing local Projects were annotated as imported.
- [x] Before/after row counts for Project, BSO header/line, allowed product, and bridge tables were unchanged.

### A04 Selected Import As Targeted Refresh

Steps:
- [x] Call `POST /v1/bc/projects/import` with one selected `bsoNo`.
- [x] Poll `GET /v1/bc/projects/import/:jobId/status`.
- [x] Wait until finished.

Expected:
- [x] Enqueue returns `jobId`, `runId`, `queueName = BC_PROJECT_IMPORT`.
- [x] Job finishes as `completed`.
- [x] Result summary has `found >= 1`.
- [x] For already synced Project, result summary should show `updated >= 1` and `created = 0`.
- [x] No duplicate Project is created.

Actual:
- [x] Passed on 2026-08-11 with `BSO-JGMPL18-00160`.
- [x] Job completed with `found = 1`, `created = 0`, `updated = 1`, `skippedUnmappedLines = 2`.

### A05 DB Consistency For Selected BSO

Steps:
- [x] Run SQL helper Section `02. Inspect selected BSO`.
- [x] Run SQL helper Section `04. Verify selected BSO materialized into Project`.

Expected:
- [x] One active BSO copy header maps to one local Project.
- [x] Project code equals BC BSO `projectcode`.
- [x] Project BSO No equals BC BSO `no`.
- [x] Project name equals `projectName || projectcode || no`.
- [x] Project Customer matches BSO `sellToCustomerNo`.
- [x] Active mapped BSO lines have active Project-BSO bridge rows.
- [x] Active bridge rows point to existing allowed products.
- [x] Mismatch query returns 0 critical rows.

Actual:
- [x] Passed on 2026-08-11 with `BSO-JGMPL18-00160`.
- [x] Project identity mismatch = 0.
- [x] Active bridge orphan/missing refs = 0.
- [x] Active mapping without allowed product = 0.

### A06 Project Read And Partial Update

Steps:
- [x] Call Project list and find selected Project.
- [x] Call Project detail.
- [x] Update only `siteAddress`, `postalCode`, `shipToContact`, `notes`, and optionally `status`.
- [x] Re-read detail.

Expected:
- [x] Detail does not expose legacy `BcBlanketSalesOrderId`.
- [x] Detail exposes `bcBlanketOrderNo` and `shipToContact`.
- [x] Update succeeds with editable Project fields only.
- [x] Project code, name, Customer, and BC identity are unchanged by partial update.
- [x] Allowed product and bridge rows are unchanged by partial update.

Actual:
- [x] Passed on 2026-08-11 with `BSO-JGMPL18-00160`.
- [x] Local fields were restored after the partial update check.

### A07 Deprecated Project Lifecycle Endpoints

Steps:
- [x] Call `POST /v1/projects` with a minimal legacy create payload.
- [x] Call Project delete endpoint against a disposable/nonexistent id.
- [x] Call Project bulk delete endpoint with a disposable/nonexistent id.

Expected:
- [x] Create returns `503`.
- [x] Delete returns `503`.
- [x] Bulk delete returns `503`.
- [x] Swagger may still describe previous response shape but endpoint is deprecated/temporarily unavailable.

Actual:
- [x] Passed on 2026-08-11.
- [x] Create, delete, and bulk-delete returned `503`.

## B. Controlled Destructive Fresh Import

Run only after explicit approval.

Preconditions:
- [x] Selected Project has `orderCount = 0`.
- [x] `@ALLOW_DELETE` is explicitly set to `1` for cleanup section only.
- [x] A before snapshot is captured.

### B01 Cleanup Local Project Rows

Steps:
- [x] Run SQL helper Section `03. Cleanup selected Project for import retest`.
- [x] Keep `@DELETE_BSO_COPY = 0` for normal fresh Project materialization.
- [x] Set `@DELETE_BSO_COPY = 1` only when forcing a fresh BSO copy from BC.

Expected:
- [x] Project row is removed only when `orderCount = 0`.
- [x] Allowed product rows for the Project are removed.
- [x] Project-BSO bridge rows for the Project are removed.
- [x] Customer/Product/Item master rows are not deleted.

Actual:
- [x] Passed on 2026-08-11 with `BSO-JGMPL18-00160`.
- [x] Local BSO copy was kept; Project, allowed product, and Project-BSO bridge rows were removed.

### B02 Import Selected BSO From Fresh Local Project State

Steps:
- [x] Call `POST /v1/bc/projects/import` with selected `bsoNo`.
- [x] Poll import status until finished.
- [x] Run SQL helper Section `04. Verify selected BSO materialized into Project`.

Expected:
- [x] Project is created from BSO.
- [x] `Project.code = BSO.projectcode`.
- [x] `Project.bcBlanketOrderNo = BSO.no`.
- [x] `Project.name = BSO.projectName || BSO.projectcode || BSO.no`.
- [x] `siteAddress` comes from BC `shipToAddress2`; `postalCode` and `shipToContact` come from BC ship-to fields.
- [x] `notes = null` for newly created row.
- [x] Allowed products are created from mapped active BSO lines.
- [x] Project-BSO line bridge rows are created.
- [x] Mismatch query returns 0 critical rows.

Actual:
- [x] Passed on 2026-08-11 with `BSO-JGMPL18-00160`.
- [x] Project recreated as `c50a2586-8ae1-4c4e-8303-c22e7c87b3f0`.
- [x] Allowed products recreated: `6`; active bridge rows recreated: `1012`.

## C. Controlled Targeted Refresh Mutation

Run only after explicit approval.

Preconditions:
- [x] Selected Project exists locally.
- [x] Selected BSO exists in BC.
- [x] `@ALLOW_MUTATION` is explicitly set to `1` only for the mutation section being executed.

### C01 BC-Sourced Editable Fields Are Overwritten, Notes Preserved

Steps:
- [x] Run SQL helper Section `07. Dirty editable Project fields`.
- [x] Call `POST /v1/bc/projects/import` for the same selected BSO.
- [x] Poll until finished.
- [x] Run SQL helper Section `02. Inspect selected BSO`.

Expected:
- [x] Dirty `siteAddress` is overwritten from BC.
- [x] Dirty `postalCode` is overwritten from BC.
- [x] Dirty `shipToContact` is overwritten from BC.
- [x] Dirty `notes` remains.
- [x] BC-owned fields still follow BC values.

Actual:
- [x] Passed on 2026-08-11 with `BSO-JGMPL18-00160`.
- [x] Import completed and notes were preserved.

### C02 BC-Owned Fields Are Restored

Steps:
- [x] Run SQL helper Section `08. Dirty BC-owned local fields`.
- [x] Call `POST /v1/bc/projects/import` for the same selected BSO.
- [x] Poll until finished.
- [x] Run SQL helper Section `04. Verify selected BSO materialized into Project`.

Expected:
- [x] Project code is restored from BC `projectcode`.
- [x] Project BSO No is restored from BC `no`.
- [x] Project name is restored from BC `projectName || projectcode || no`.
- [x] Local BSO copy header is restored from BC.
- [x] Local BSO copy line fields are restored from BC.
- [x] Notes remain preserved.
- [x] Mismatch query returns 0 critical rows.

Actual:
- [x] Passed on 2026-08-11 with `BSO-JGMPL18-00160`.
- [x] Final C02 dirtied Project `code` and `name`, then import restored them.
- [x] Final C02 dirtied local BSO copy header and one local BSO copy line, then import restored them from BC.
- [x] `externalKey` and `bcBlanketOrderNo` were kept stable during the final C02 check.

## D. Optional SO Create Sanity

Do not confirm/push SO to BC in this smoke unless explicitly requested.

Steps:
- [x] Login as a customer/internal user that can create orders for the selected Project.
- [x] Create an order with one active allowed product from the selected Project.
- [x] Inspect local `tb_order` and `tb_order_item` snapshots.

Expected:
- [x] Order create does not require FE/user-supplied BSO header or BSO line.
- [x] `tb_order.bcBlanketOrderNo = tb_project.bcBlanketOrderNo`.
- [x] `tb_order_item.bcBlanketOrderNo = tb_project.bcBlanketOrderNo`.
- [x] `tb_order_item.bcBlanketOrderLineNo` comes from `tb_project_bso_line_product`.
- [x] `tb_order_item.bcBlanketOrderLineItemNo` comes from `tb_project_bso_line_product`.
- [x] Order code still uses Project Code/display behavior and does not affect BC `blanketOrderNo`.

Actual:
- [x] Passed on 2026-08-11 with `BSO-JGMPL25-00006`, line `120000`.
- [x] Created draft/local order id `3`, order code `W004/34/2026/08/000002`.
- [x] Order/item BSO snapshot used `BSO-JGMPL25-00006`; item line snapshot used `120000` / `PC07500006002900N00`.

## Stop Criteria

Stop and report before continuing when:
- Any endpoint returns unexpected non-2xx/503 status.
- Import job fails or becomes unknown.
- DB mismatch query returns critical rows.
- Cleanup target has `orderCount > 0`.
- Notes are overwritten by import/refresh.
- Duplicate Project or bridge rows are found.
- SO sanity snapshots treat `Project.code` as BC BSO No. SO must use `Project.bcBlanketOrderNo` for BC `blanketOrderNo`.

## Completion

- [x] Safe non-destructive E2E completed.
- [x] Controlled destructive fresh import completed.
- [x] Controlled targeted refresh mutation completed.
- [x] Optional SO create sanity completed.
- [x] Findings reported.
- [x] No code auto-fix performed during smoke execution.

## Historical Execution Record

The previous run below is retained as evidence only. It was executed before the final `projectcode` remap and must not be treated as current pass evidence.

- Date: 2026-08-06
- Group: `A. Safe Non-Destructive E2E`, `B. Controlled Destructive Fresh Import`, `C. Controlled Targeted Refresh Mutation`
- Result: Passed for the pre-`projectcode` mapping.
- Selected BSO: `BSO-JGMPL24-00084`
- ProjectId after Group A: `e8f9b4c8-566c-4aae-a12e-bc5c944a0f44`
- ProjectId after Group B fresh import: `52d405dd-ed1d-4f93-b0e8-ae34bb975d86`
- Notes: candidate had 1 active mapped BSO line, 0 unmapped lines, and 0 SO.
