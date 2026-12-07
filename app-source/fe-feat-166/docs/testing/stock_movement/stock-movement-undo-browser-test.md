# Stock Movement Undo FE Manual Smoke Test

Test date: 2026-10-12

## Scope

- Debug UI: simulated states, layout, loading, validation and errors. No DB/BC writes.
- Real API integration: QA creates dummy data through UI, submits Undo and verifies requests and persisted results with Debug OFF.
- BE/worker transaction, locking, concurrency and BC retry safety are verified separately.

## Ownership And Status

FE implementation and documentation are ready for handoff to main and QA; this is not QA acceptance or release sign-off. QA owns the Debug/browser and real API cases below and records the results. Main/developer supplies the safe environment, accounts and master data, owns compiler/service commands and coordinates BE documentation sync. Agent test execution is not required before this handoff.

The owner confirmed on 18 October 2026 that typecheck and build were rerun after the four added debug edge cases and both passed. This is owner-reported compiler evidence, not agent execution. Remaining browser/debug and real API checks stay Pending in the separate QA scope, not Skipped or PASS; they do not prevent completion of the source/documentation handoff.

## QA Prerequisites

- [ ] Developer supplies a working FE URL and verified safe LOCAL API/database; BC writes are disabled/isolated. Required worker dependencies are running if the configured create/scan flow needs them.
- [ ] Approved test Product/Length, Item and Actual Resource dropdown data are available.
- [ ] Internal QA account can create QR, Stock In/Out, read stock history and Undo. Read-only account can read history but has no `inventory.stock_movement.undo`.
- [ ] Latest migrations, permissions and SDK are ready; QA does not run migrations, backfill, SQL or change worker/BC settings.
- [ ] Record test Item ID, batch/bundle codes, movement IDs/codes and initial stock. Use only approved dummy data.

Open DevTools (F12): use Network > Fetch/XHR > Preserve log and filter `stock-movements`. Inspect URL, Payload, Response and HTTP status. Use Elements/Computed and device toolbar for Debug layout checks; Console for runtime errors. No console scripts or request tampering are required.

If a required dropdown, permission or endpoint is unavailable, mark the case Pending/Blocked and report the missing dependency. Do not bypass a blocker or alter DB data. Do not publish credentials, authorization headers or private payloads.

## Developer Commands

Owner runs these after source changes, not QA before each case:

```powershell
rtk proxy yarn typecheck
rtk proxy yarn build
```

Start/restart FE only when needed using the project's environment workflow:

```powershell
rtk proxy yarn dev
```

QA uses the supplied running FE/API. No SDK regeneration is needed for documentation-only changes.

## Debug UI Without Backfill

Enable in the local FE env file, then restart FE:

```dotenv
VITE_STOCK_MOVEMENT_UNDO_DEBUG_ENABLED=true
```

Steps:

1. Open an accessible Item stock history; clear search/date filters.
2. Enable Debug above the table, then choose a scenario from that toolbar's dropdown, not from the Undo modal.
3. For modal scenarios, click Undo on a dummy row. Use the existing reason, note, Refresh Preview and Post Undo controls inside the modal.
4. Close the modal before switching scenarios. Toggle Debug off/on to reset the current scenario.

| Scenario in dropdown | Steps after selecting | Expected |
| --- | --- | --- |
| Mixed history | Inspect rows and hover/focus info icons and note tooltip. | IN/OUT badges, #FFFAF2 compensation row with reason, undone original, missing code, replacement and BC blockers render correctly. |
| Idle Stock In / success | Click Undo; inspect idle; choose a reason and submit. | Stock 19 to 6. Submit disabled before reason selection; simulated success closes modal, notifies and adds a local compensation. |
| Idle Stock Out / success | Click Undo; select Other, leave note empty and submit. | Stock 6 to 16; empty note accepted; local success feedback/history updates. |
| Negative projected stock | Click Undo and inspect the initial preview. | Stock 2 to -2 in red; reason, note and submit disabled immediately; blocker message shown. |
| Projected stock exactly zero | Click Undo; select a reason and submit. | Stock 13 to 0; zero is not treated as negative. Submit is allowed after selecting a reason, then local compensation and notification appear. |
| Submit server error (500) | Click Undo; select a reason, enter a note and submit. Then Refresh Preview. | Modal stays open; loading stops; error shown, input retained, no local compensation or automatic retry. Submit stays disabled until refresh completes. This simulation does not commit; real 500 outcomes still require confirmation. |
| Allowed preview becomes blocked on refresh | Open Undo; select a reason and note; click Refresh Preview before submitting. | First preview is allowed; refreshed preview shows BUNDLE_STATUS_MISMATCH. Existing reason does not bypass the new blocker: reason/note/submit disabled. Reopening stays blocked until scenario reset via Debug off/on. |
| Non-JSON submit error (HTML) | Open Undo; select reason/note and submit. | Modal stays open without crash; safe fallback `Unable to complete this request.` shown instead of raw HTML. Input retained, submit disabled until Refresh Preview; no compensation or automatic retry. |
| Long names, references, notes and BC error | Inspect both rows/tooltips; open Undo on the eligible row; inspect a narrow viewport. | Long names/codes/references wrap without overlap; reason/note truncates with full tooltip; BC error at most 5 lines. Retry BC remains disabled. |
| BC blocked preview | Click Undo. | BC blocker message/code shown; reason, note and submit disabled. |
| Bundle blocked preview | Click Undo. | Bundle status blocker message/code shown; reason, note and submit disabled. |
| Slow preview and submit (5s) | Click Undo; after loading, select reason and submit rapidly; try closing during submission. | Preview/submit loading visible; no duplicate compensation or dismissal during submit. |
| Preview error | Click Undo, then Refresh Preview. | Error shown without crash; refresh repeats simulated error; submit remains disabled. |
| Submit error | Click Undo, select reason/note and submit; then Refresh Preview. | Error shown, input retained, no compensation added; confirmation blocked until refresh completes. |
| Submit conflict (409) | Click Undo, select reason and submit; then Refresh Preview. | ALREADY_UNDONE error shown; input retained; no automatic retry or compensation. Refresh resets the simulated rejection; this is not real BE concurrency proof. |
| Empty history | Inspect table. | Empty state without crash; no Undo action. |

Expected:

- [ ] Debug is off initially; controls disappear when env is false or unset after restart.
- [ ] Dummy list/preview/submit do not call BE/BC. Retry BC and dummy reference navigation are disabled. Existing page/header/auth requests may still run.
- [ ] Dummy preview cache is separate; simulated submit does not invalidate real queries or change the live stock header. History changes exist only in memory.
- [ ] Mode/scenario changes reset dummy data; controls are disabled while a modal is open or real BC retry is pending.
- [ ] Debug results are recorded as UI-only simulation, not real API/business-rule verification. Disable Debug before live cases below.

Additional Debug checks (do not repeat as real-API error fixtures):

- [ ] In Idle IN/OUT, try all five reasons, keyboard selection and optional notes. A 255-character note is accepted; normal input cannot exceed 255 characters.
- [ ] Enter unsaved reason/note, cancel, then reopen: form/error reset. Except for the stateful refresh-blocked scenario, the preview starts in the selected scenario's initial state.
- [ ] In the slow scenario, repeated submit clicks produce one local compensation; Cancel, close, Escape and backdrop cannot dismiss during submission.
- [ ] Inspect long-text/error scenarios on desktop and narrow/short mobile viewports using DevTools device toolbar. Modal body scrolls; labels, alerts and footer stay usable.
- [ ] Turn Debug off: real history replaces dummy data. Turn it on again: dummy data resets.

## Pre-Backfill UI

Status: Pass (owner-reported). Retained as the completed legacy-data check; no rerun required for this documentation change.

Precondition: an existing Item has history with null movement codes. Open `/inventories/stock-management/<ItemId>`.

Steps:

- [ ] Inspect table columns, quantities, badges and nullable fields.
- [ ] Hover or keyboard-focus the blocked Undo info icon.
- [ ] Inspect a long BC error and hover for its complete text.
- [ ] Search a known reference, clear search, select/clear a date and change page/page size where enough records exist.
- [ ] Open existing reference links and inspect a narrow viewport.

Expected:

- [ ] Missing movement code displays `-`, never literal `null` or `undefined`.
- [ ] Column order is selection, #, MOVEMENT ID, MOVEMENT DATE, MOVEMENT TIME, CREATED BY, TYPE, QTY BEFORE, QTY IN, QTY OUT, QTY AFTER, REFERENCE, BC OUTPUT STATUS, BC ENTRY NO., BC ERROR, ACTION.
- [ ] IN/OUT badges match the response. QTY IN is green with `+`; QTY OUT is red with `-`; the opposite direction shows `-`. Before/after values match BE.
- [ ] Normal rows without relations have no fabricated undo/reason information or compensation background.
- [ ] Uncoded movement has no Undo button. When BE supplies blocker code/message, the info icon shows that returned message, such as the permanent-code requirement. Hovering does not send preview or POST.
- [ ] Missing optional creator/reference/BC information renders safely as `-` where applicable.
- [ ] BC ERROR is red, configured width 200px, wraps up to 5 lines and truncates beyond that. Tooltip shows the complete error. Wide layouts may allocate additional column space.
- [ ] Search/date/clear/pagination match chosen filters and BE results. The request sends browser timezone for date boundaries; date/time render browser-local.
- [ ] Batch/adjustment reference links keep their destinations. Narrow tables scroll horizontally without overlapping text/actions.

Uncoded rows cannot verify the modal, reason selection, negative preview, actual Undo submit, compensation relations/reason or #FFFAF2 row styling. Leave those cases Pending until eligible fixtures or explicitly authorized UI mocks exist.

## Real API Integration - Debug OFF

Use cases below instead of repeating the Debug presentation/error checks. Cases depend on TC-00 test data and on each other as noted. Do not reuse the same movement for two successful Undos. The example quantities assume 5 pcs is allowed for the selected product; use the actual allowed bundle quantity `Q` otherwise.

### TC-00: Create Test Data Through UI

Steps:

1. Turn Debug OFF. Open QR Generator > Add (`/inventories/qr-generator/add`).
2. Choose an approved Product and Length. Complete required BC Production Due Date and Actual Resource fields. Add two bundles of Q pcs and submit.
3. Open the created batch detail and record separate bundle codes A and B, batch code and Item ID. If labels/images need an unavailable worker, use the visible bundle codes with the existing manual scan input; report missing codes rather than fabricating them.
4. In Stock Management, Stock In bundle A only by entering/scanning its code. Confirm success. Keep bundle B unused for TC-04.
5. Open Item history, record the original IN movement's numeric ID, permanent code, Q, stock before/after and refType from the list response.

Expected:

- [ ] QR/bundles and Stock In succeed through the existing UI. Codes and IDs come from responses, not guessed values.
- [ ] The new IN has a permanent code, refType BATCH, correct Item and quantity Q.
- [ ] Current stock increases by Q and list action metadata allows preview for the test IN. If BE blocks it, record the reason and pause the dependent case; do not force eligibility.
- [ ] No backfill, DB edits or BC retry action is needed to prepare this new test data.

### TC-01: Real History And Persisted Relations

Dependency: inspect normal history after TC-00; finish compensation assertions after TC-03/04.

Steps:

1. Open the test Item history and inspect the list response in Network.
2. After a successful real Undo, reload and compare original/compensation rows to the response.

Expected:

- [ ] Movement codes, IDs, type, quantity, reference and creator shown by FE match the API response.
- [ ] Original `undoneBy` and compensation `undoOf` reference the correct related movements, not an unrelated record.
- [ ] Compensation reason/note shown by FE match persisted response values after reload.
- [ ] Existing batch/adjustment reference links keep their correct destinations. No special replacement fixture is required.

### TC-02: Permission And Undo Action

Steps:

1. Use the Undo-enabled account on an eligible test movement and inspect `actions.undo` in the list response.
2. After TC-03/04, inspect the undone original and compensation after reload.
3. Login using the supplied read-only account and open the same history.

Expected:

- [ ] Undo appears on eligible rows only when the API returns `actions.undo.canPreview === true`.
- [ ] Already-undone originals and compensations have no Undo action after reload.
- [ ] The read-only account can read authorized history but sees no Undo action. No Undo POST is issued by merely opening history.
- [ ] If BE returns a blocker message, FE displays that returned reason. QA need not create unsafe BC/bundle fixtures or send unauthorized requests manually.

### TC-03: Undo Stock In

Dependency: eligible IN for bundle A from TC-00.

Steps:

1. Record current stock S. Click Undo on the IN; inspect `GET /v1/stock-movements/<ID>/undo-preview`.
2. Compare preview movement ID/Item/code/ref, qty Q, current stock and projected stock to the response.
3. Select Wrong quantity; enter `  QA undo IN  ` as note. Submit once and inspect `POST /v1/stock-movements/<ID>/undo`.
4. Record HTTP status and the returned compensation code/ID and actual before/after quantities. Reload history.

Expected:

- [ ] Preview URL uses the original numeric movement ID, has no request body and returns HTTP 200 for this eligible case.
- [ ] Preview inverse direction is OUT; projected stock is S - Q. The entire movement is undone, not a partial bundle quantity.
- [ ] POST returns HTTP 201. Notification uses returned compensation code/actual quantities; modal closes.
- [ ] Stock/history refresh without a manual reload first; reload then confirms persistence.
- [ ] Original and compensation are related correctly; note/reason persist. No second POST is sent as part of refreshing data.

### TC-04: Undo Stock Out

Dependency: unused bundle B from TC-00, with the same allowed quantity Q.

Steps:

1. Stock In bundle B through UI, then Stock Out that bundle through the existing code scan/manual entry flow. Complete any required UI context using approved test data.
2. Open history and identify its new OUT by Item, batch, qty, timestamp and ID. Confirm the returned refType is BATCH and preview is allowed.
3. Record stock S, open Undo and inspect preview. Select Other, leave the note empty or space-only, then submit once.
4. Reload and inspect history and actual stock.

Expected:

- [ ] Stock Out succeeds through UI. If the selected flow produces an unsupported reference or blocked movement, record the response and report the setup dependency; do not use SQL or force Undo.
- [ ] Preview inverse direction is IN with projected stock S + Q.
- [ ] POST returns HTTP 201; note is null, Other is accepted without requiring text.
- [ ] Notification/modal dismissal, updated stock and persisted compensation/original relation match the successful IN Undo flow.

### TC-05: Request Payload

Run during TC-03/04; no extra successful Undo is required.

Steps:

1. In Network, open each Undo POST's Payload and compare Request URL with the preview target.
2. Compare actual stored reason/note using the reloaded list response.

Expected:

- [ ] POST URL contains the original numeric movement ID from the selected row.
- [ ] Body contains only `reasonCode` and `note`; no qty, bundles, actor, generated code, status or preview stock values.
- [ ] TC-03 sends `WRONG_QUANTITY` with `QA undo IN` (trimmed); TC-04 sends `OTHER` with null note.
- [ ] Displayed values match response data after reload, not merely the form's previous local values.

### TC-06: Refresh And Persistence

Run during/after TC-03/04.

Steps:

1. Observe Item header/history immediately after success, before manually reloading.
2. Navigate to stock list, current Item detail and referenced QR batch/bundle views available to the account.
3. Reload those pages and compare visible data to their GET responses.

Expected:

- [ ] Item header/history update after success; stock list/detail remain consistent after navigation and reload.
- [ ] History contains one compensation for each successful Undo and retains the original records.
- [ ] If bundle status is exposed in the existing UI/response, Undo IN results in QR_GENERATED and Undo OUT in IN_STOCK for the affected bundle. Report unavailable status visibility; no DB inspection is required.
- [ ] No unrelated provider-wide refresh is caused by Undo. Existing page-specific requests are not mistaken for Undo POSTs.
- [ ] Values remain persisted after reload. No dummy row or simulated result appears with Debug OFF.

### TC-07: Search, Date And Pagination

Steps:

1. Search using a recorded batch/reference; clear search.
2. Select the test movement's browser-local date, inspect list parameters and clear the date.
3. Change page/page size when enough real records exist.

Expected:

- [ ] Request filters match UI selections and result rows match the API response.
- [ ] Date requests include browser timezone; displayed dates/times use browser-local rendering.
- [ ] Clearing filters restores the unfiltered result. Page/pageSize and numbering follow the selected pagination.
- [ ] With insufficient records, pagination execution remains Pending with the missing data noted; QA does not fabricate database rows.

## Debug-Only And BE-Owned Coverage

QA does not need real fixtures for negative/zero stock UI, BC/bundle blocker presentation, 400/409/500/HTML errors, slow requests, changed eligibility, duplicate-click loading guards, long text or mobile layout: use Debug above. These are UI simulation results, not BE business-rule sign-off.

Deliberately disconnecting real writes, forcing concurrent stock/status changes, malformed responses, holding a GET indefinitely and BC retry execution are not required in this routine FE integration checklist. Real API permission enforcement, atomicity, duplicate protection, locking and BC/worker retry safety remain BE-owned checks.

If an unexpected real write returns 500 or loses its response, record the movement ID/status/message and stop before retrying. A failed response does not establish that nothing was committed.

## Evidence And Handoff

| Check | Evidence status | Result |
| --- | --- | --- |
| Pre-Backfill UI | Owner-reported | Pass; owner confirmed existing legacy UI checks |
| Latest typecheck/build, including all four additional debug scenarios (2026-10-18) | Owner-reported | PASS; owner confirmed both reruns. Exact command output/counts not supplied; no agent compiler execution. |
| Main BE/FE source and contract reconciliation (2026-10-18) | Executed; static review | Accepted against current BE runtime/Swagger and generated SDK: nested action/eligibility, payload/nullability, errors and committed response. No compiler/browser/live execution in this reconciliation; remaining checks below stay Pending. |
| Debug scenarios and additional UI checks | Pending | QA to execute and record results |
| Real API TC-00 through TC-07 | Pending | QA to execute on the supplied safe environment |

Record each result below without credentials. Use Executed / Owner-reported / Pending / Skipped and Pass/Fail; unavailable data/environment is not Pass. Keep Debug simulation separate from real API evidence. Skipping a critical/high check needs explicit risk acceptance.

| Case / debug scenario | Test date / safe target / Item and movement IDs | Evidence status | Result | Observed / next action |
| --- | --- | --- | --- | --- |
| To be filled by QA | 2026-10-12 / not recorded | Pending | Not run | Record actual observations |

## References

- FE maintenance: [Stock Movement Undo](../../features/stock_movement/undo.md).
- BE rules, API summary, source map and verification boundaries: [Maintenance guide](../../../../backend-166-crt-integration-mapping/docs/stock_movement/undo.md). Exact endpoint schemas remain in BE Swagger.
- BE-owned API/DB/worker live evidence: [LOCAL testing](../../../../backend-166-crt-integration-mapping/docs/smoke-test/stock-movement-undo-live-testing.md). Those results do not mark the FE Debug/browser or real API UI cases above as passed.
