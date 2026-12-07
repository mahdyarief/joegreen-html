# Stock Movement Undo: LOCAL Live Testing

Test date: **12 October 2026**.

Use PASS / FAIL / BLOCKED / NOT RUN / N/A. Check cases progressively; record initial failures and retests separately. Live API/DB, cancelled-job worker execution and query-plan follow-up are recorded below. Full capture of long API SQL remains unavailable; source-reconstructed plans are explicitly distinguished.

## Preconditions

- [x] API localhost:3000 and its live MySQL connections resolve to localhost:3306/db_joe_green. Feature routes and persistence verified; artifact contains PROCESSING guard. Version commit/branch remain unknown.
- [x] DB credentials selected from LOCAL block only; host localhost confirmed by owner. No STAGING DB keys used or credentials displayed.
- [x] API URL is loopback; new dedicated DB-only actors authenticated through that API, proving DB/API linkage. Redis/queue isolation is not established by successful login.
- [x] Dedicated scanner/undo/reader accounts and roles created; separate dummy Admin assigned the existing Admin role without editing its permissions.
- [x] Worker follow-up verified Redis belongs to the same LOCAL computer (LAN interface and local listener), matching jg-local prefix, one push consumer and no waiting/active/delayed/prioritized/paused/waiting-child work before enqueue. Worker write/read DB settings both point to the same LOCAL database; the completed fixture run proves persistence there. This authorizes only the cancelled fixture, not claimable BC work.
- [x] Owner authorized LOCAL API/DB fixtures and explicitly authorized global LOCAL code backfill.

Use task-owned dummy rows only; preserve existing data, shared roles, sequences and unrelated jobs. Baseline batches have no BC mapping; avoid setup endpoints that trigger exports/BC work. Auth may write Redis session/cache state. Global LOCAL backfill was explicitly approved and verified code-only. The worker follow-up consumed one already-cancelled fixture after LOCAL queue verification; no claimable BC job was created.

## Fixtures

Run marker: SMU-LIVE-20261012-<random>. Create dedicated master/item/batch/bundle rows using reviewed LOCAL DB inserts, no runner/framework. Keep BC mapping fields null; use separate fixtures for synthetic invalid states and BC evidence.

Actors: Admin, undo-capable internal actor, history-read-only actor, and an undo-capable actor without scan permission when available.

| Fixture | Initial state and use | Independent expectation |
| --- | --- | --- |
| F-IN | Dedicated Item stock 0; one batch, two QR_GENERATED bundles of 5 pcs each. API Stock In both. | One normal IN qty 10 with before 0 / after 10; both IN_STOCK. Undo creates OUT qty 10 with before 10 / after 0; both QR_GENERATED. Original unchanged. |
| F-OUT | Separate Item/batch, same two 5-piece bundles; API IN both then manual OUT both. | Before undo: stock 0, both STOCK_OUT. Undo OUT creates IN qty 10 with before 0 / after 10; both IN_STOCK. |
| F-CURRENT | Separate Item with target batch containing two 5-piece bundles and another batch of 7 pcs; stock in both batches. | Target IN stored after 10, current stock 17. Undo target subtracts 10, compensation before 17 / after 7; other batch stays IN_STOCK. |
| F-INTERVENING | Separate Item, B1/B2 = 5 each: IN both, OUT B1, IN B1, no BC mapping/outboxes. | Current stock 10; undo first IN is allowed, creates OUT 10 -> 0; both bundles QR_GENERATED. Later movement rows remain intact. |
| F-GROUP | Separate Item with five bundles spanning four batches, including two bundles in the same batch. | One Stock In request produces four movements with correct per-batch sums and detail membership, not one or five. Undo one movement affects only that batch. |
| F-BLOCK-* | Separate fixture per blocker. Use real scan transitions for status mismatch; use explicitly labeled synthetic DB state only for impossible/corrupt snapshots, insufficient aggregate stock or overflow. | Expected blockers come from documented rules and manually calculated balances; do not derive expectations from the endpoint being tested. Never present synthetic corruption as a normal operational state. |
| F-BC-* | Dedicated normal movements with synthetic LOCAL outboxes, one state per case. Workers must not consume these rows; no valid external BC identities are used. | Target whitelist and later-movement rules below. Snapshot outbox rows before each test; blocked calls must leave them unchanged. |
| F-LEGACY | Dedicated null-code movement/details created only for the missing-code and gated backfill cases. | Preview blocks missing code. Positive backfill requires a separate approved dataset boundary because endpoint has no fixture filter. |

For each write, compare fixture-only stock, bundles, original/compensation rows, details, outboxes and run counts. Verify creator, reason, normalized note and copied references. The original movement, including updatedAt, must remain unchanged.

## Feature Test Cases

All paths use /v1. Stop on an unexpected result, record evidence, discuss/fix, then retest before continuing. Record variants separately; a family is not PASS while required variants remain unrun. For stock-in/out, inspect per-bundle results as well as HTTP status.

## TC-01 Authentication

Result: PASS

Endpoints: GET /v1/stock-movements; GET /v1/stock-movements/:id/undo-preview; POST /v1/stock-movements/:id/undo; POST /v1/stock-movements/movement-codes/backfill.

Steps:
- [x] Call each endpoint without a token, then with an invalid token; ensure no valid auth cookie is present.

Expected:
- [x] HTTP 401, no movement data exposed and no inventory writes.

## TC-02 Permissions

Result: PASS

Endpoints: History, undo-preview, undo and backfill endpoints above.

Steps:
- [x] List/preview/submit as a history-read-only actor. Try backfill as non-Admin. Submit an eligible fixture as an undo-capable actor without scan permission.

Expected:
- [x] Read-only list works with canPreview=false and UNDO_PERMISSION_REQUIRED; preview/submit return 403. Non-Admin backfill returns 403. Undo permission works independently of scan permission.

## TC-03 Movement ID Validation

Result: PASS

Endpoints: GET /v1/stock-movements/:id/undo-preview; POST /v1/stock-movements/:id/undo.

Steps:
- [x] Use nonnumeric, zero, negative and fractional IDs, then a positive ID verified absent in LOCAL DB. Authenticate with undo permission and use a valid submit body.

Expected:
- [x] Invalid IDs return 422; absent ID returns 404. No business rows change.

## TC-04 Undo Body Validation

Result: PASS

Endpoints: POST /v1/stock-movements/:id/undo.

Steps:
- [x] Try missing/unknown reason, note >255 trimmed characters, wrong note type and injected qty/bundleIds/actor. Try malformed JSON/null. On separate eligible fixtures, test each reason and omitted/null/blank/padded notes, including OTHER without note.

Expected:
- [x] Schema failures return 422; parser failures return 400. Valid bodies return 201; notes are trimmed and omitted/null/blank notes persist as null. Rejected calls make no business writes.

## TC-05 Undo Stock In

Result: PASS

Endpoints: POST /v1/stock-movements/stock-in; GET /v1/stock-movements/:id/undo-preview; POST /v1/stock-movements/:id/undo.

Steps:
- [x] Use F-IN: stock in both 5-piece bundles, preview the resulting IN, then submit undo with reason and padded note.

Expected:
- [x] One IN moves stock 0 -> 10; preview projects OUT 10 -> 0. Submit returns 201, creates one OUT qty 10, returns both bundles to QR_GENERATED and stores the trimmed note. Original stays unchanged.

## TC-06 Undo Stock Out

Result: PASS

Endpoints: POST /v1/stock-movements/stock-out-manual; undo-preview and undo.

Steps:
- [x] Use F-OUT: stock in both bundles, manually stock out both, preview and undo the OUT.

Expected:
- [x] Before undo stock=0 and both bundles=STOCK_OUT. Submit returns 201 with IN qty 10, before 0 / after 10 and both bundles IN_STOCK. No compensation BC outbox/run.

## TC-07 Use Current Stock

Result: PASS

Endpoints: Stock-in, undo-preview and undo.

Steps:
- [x] Use F-CURRENT: stock in target batch of 10, then another batch of 7; undo the first IN.

Expected:
- [x] Projection and compensation use current 17 -> 7, not historical balance. Other batch remains IN_STOCK.

## TC-08 Movement Grouping

Result: PASS

Endpoints: POST /v1/stock-movements/stock-in; GET /v1/stock-movements; undo.

Steps:
- [x] Use F-GROUP: scan five bundles across four batches together, then undo one resulting movement.

Expected:
- [x] Four coded BATCH movements with exact per-batch sums/details; undo affects only the selected batch, not all scanned bundles.

## TC-09 Intervening Movements

Result: PASS

Endpoints: Stock-in, manual stock-out, undo-preview and undo.

Steps:
- [x] Use F-INTERVENING: IN B1/B2, OUT B1, IN B1; preview/undo the first IN with no BC exposure.

Expected:
- [x] First IN is eligible despite later movements; OUT compensation subtracts 10 -> 0 and both bundles become QR_GENERATED. Later history stays intact.

## TC-10 Duplicate Submission

Result: PASS

Endpoints: POST /v1/stock-movements/:id/undo.

Steps:
- [x] Repeat a successful undo. If parallel live calls are approved, submit twice against a fresh target and record each response.

Expected:
- [x] Replay returns 409 ALREADY_UNDONE. Parallel case has one 201 and one 409, exactly one compensation and one stock delta.

## TC-11 Unsupported Movements

Result: PASS

Endpoints: History, undo-preview and undo.

Steps:
- [x] Use separate compensation, REPACKING, ORDER_ITEM and MANUAL fixture rows; do not execute replacement/order workflows.

Expected:
- [x] Preview returns 200 with UNSUPPORTED_MOVEMENT; submit returns 400 with the same code. List action is disabled and no rows change.

## TC-12 Missing Movement Code

Result: PASS

Endpoints: Undo-preview and undo.

Steps:
- [x] Use F-LEGACY with a null movement code.

Expected:
- [x] Preview returns 200 blocked MOVEMENT_CODE_MISSING; submit returns 400. No compensation or undo sequence allocation.

## TC-13 Stock Bounds

Result: PASS

Endpoints: Undo-preview and undo.

Steps:
- [x] Use separately labeled synthetic shortage and overflow fixtures with otherwise valid bundles/details.

Expected:
- [x] Shortage returns signed negative preview with INSUFFICIENT_STOCK; overflow returns STOCK_LIMIT_EXCEEDED. Submit returns 400; no negative/overflow stock is persisted.

## TC-14 Bundle Consistency

Result: PASS

Endpoints: Undo-preview and undo.

Steps:
- [x] Use separate fixtures for invalid current status, missing/duplicate detail, detail sum/pieces mismatch and wrong batch/Item. Keep aggregate stock valid.

Expected:
- [x] Status mismatch returns BUNDLE_STATUS_MISMATCH; snapshot/ownership mismatch returns BUNDLE_DATA_MISMATCH. Preview is 200 blocked; submit is 400 with unchanged business rows.

## TC-15 Revalidate After Preview

Result: PASS

Endpoints: Undo-preview; manual stock-out; undo.

Steps:
- [x] Preview an eligible IN, manually stock out one target bundle, then submit the old preview target. Keep enough aggregate stock through another untouched batch.

Expected:
- [x] Submit returns 400 BUNDLE_STATUS_MISMATCH, not a successful stale undo. No compensation or partial restoration.

## TC-16 Safe Target BC States

Result: PASS

Endpoints: Undo-preview and undo.

Steps:
- [x] Use separate fixtures with absent, clean PENDING/0 and clean CANCELLED/0 target Production Entry outboxes.

Expected:
- [x] All can pass other rules. Undo cancels PENDING atomically, retains audit rows and does not touch unrelated outboxes or create a compensation outbox.

## TC-17 Unsafe Target BC States

Result: PASS

Endpoints: Undo-preview and undo.

Steps:
- [x] Test PROCESSING, SUCCESS, FAILED and RETRY_SCHEDULED, including failed/retry with zero attempts. Separately add attempt/result/error/processed/retry evidence to otherwise safe statuses.

Expected:
- [x] Preview returns 200 BC_UNDO_BLOCKED; submit returns 400. Inventory, outbox payload/status and run count remain unchanged. Record each evidence-field variant separately.

## TC-18 Subsequent BC Exposure

Result: PASS

Endpoints: Undo-preview and undo.

Steps:
- [x] Create a later IN touching one original bundle. Keep target without an outbox. Test later clean PENDING/0, absent outbox and clean CANCELLED/0.

Expected:
- [x] PENDING blocks SUBSEQUENT_BC_UNDO_BLOCKED even at zero attempts. Absent/clean CANCELLED can pass if local rules hold. Later outboxes are never cancelled by target undo.

## TC-19 Retry Rejection

Result: PASS

Endpoints: POST /v1/stock-movements/:id/bc-production-entry/retry; POST /v1/bc/integration-logs/:runId/retry; Log Center reads.

Steps:
- [x] With the required permissions, retry fixture sources that are undone, compensation, cancelled or PROCESSING. Use relevant PUSH/PRODUCTION_ENTRY runs.

Expected:
- [x] Source/status-specific HTTP 400; no run/job created or payload/status changed. Log Center actions.canRetry=false.

## TC-20 History Contract and Search

Result: PASS

Endpoints: GET /v1/stock-movements.

Steps:
- [x] Filter by fixture Item; inspect original/compensation relations, reason/note/creator/actions. Test same-timestamp ordering, pagination, MOV prefix, reference contains and escaped wildcard input on dummy references.

Expected:
- [x] Correct nullable metadata and numeric relation IDs; stable createdAt DESC/id DESC ordering and page IDs; literal search behavior. Do not require consecutive codes.

## TC-21 Read-Only Preview

Result: PASS

Endpoints: GET /v1/stock-movements/:id/undo-preview.

Steps:
- [x] Snapshot fixture inventory/details/outboxes and relevant sequences, then preview eligible and blocked movements.

Expected:
- [x] Business state and sequence values remain unchanged; auth/cache writes are not inventory mutation.

## TC-22 Backfill Rejections

Result: PASS

Endpoints: POST /v1/stock-movements/movement-codes/backfill.

Steps:
- [x] Try non-Admin access. As Admin, try limit 0/501/fraction/string and extra fields, then malformed JSON/null.

Expected:
- [x] Non-Admin returns 403; invalid schema returns 422; parser failures return 400. No codes change. Do not submit a valid Admin body against shared uncoded data.

## TC-23 Backfill Positive

Result: PASS

Endpoints: POST /v1/stock-movements/movement-codes/backfill.

Steps:
- [x] With owner approval for global LOCAL backfill, snapshot all null-code rows, run bounded batches and repeat to zero.

Expected:
- [x] 24 rows coded in batches 5/5/5/5/4/0; historical APP_TZ months verified. Only movementCode changed, including the owner-approved existing rows; all other fields/timestamps and previously populated codes stayed unchanged.

## TC-24 Cancelled Queued Job

Result: PASS

Endpoints: Existing worker consumption, not an additional HTTP endpoint.

Steps:
- [x] After LOCAL queue verification, enqueue one task-only job for outbox 23, already CANCELLED by undo of movement 44 (compensation 45), and consume it with the owner's already-running worker.

Expected:
- [x] Job completed with skipped/not_claimable; run 138 is CANCELLED/retryable=false with skippedCount=1. Outbox attemptCount stays 0; exact outbox, Item, bundle and ledger snapshots are unchanged. The observed skip branch returns before BC client construction; no independent network capture was performed.
- [x] Retain job SMU-LIVE-20261012-cancel-0d7520e5 for evidence using per-job removeOnComplete=false; no job was removed or queue paused. Final waiting/active/delayed counts are 0; three failed jobs were left untouched.

## TC-25 Database Constraints

Result: PASS

Target: LOCAL DB, task-owned fixture rows only.

Steps:
- [x] In separate explicit transactions, attempt a duplicate movementCode, a second compensation for the same original, and a compensation referencing a verified absent original ID. Keep all other fields valid so each attempt isolates one constraint; roll back every transaction in finally.
- [x] With FOREIGN_KEY_CHECKS enabled, attempt to delete or change the primary key of a task-owned original that has a compensation. Roll back; never disable constraints or commit these probes.

Expected:
- [x] Duplicate code and duplicate undo link fail with the corresponding unique constraint. An absent original fails with the undo foreign key; deleting/updating a referenced original is restricted.
- [x] No probe rows or business changes remain. Auto-increment gaps from failed/rolled-back inserts are acceptable and must not be reset.

## TC-26 Rejected Undo Atomicity

Result: PASS

Endpoints: POST /v1/stock-movements/:id/undo.

Steps:
- [x] Before representative stock, bundle and BC rejection cases, snapshot task-owned Item, bundles, original/details, compensation count, target/subsequent outboxes and integration runs; capture the relevant movement-code sequence value.
- [x] Submit the rejected undo, then compare the persisted rows and counts using exact fixture IDs. Reuse the existing rejection cases rather than repeating the entire suite.

Expected:
- [x] Expected HTTP status/blocker and no partial stock, bundle, ledger, detail, outbox or run changes. Current business rejections occur before code allocation, so they must not allocate a movement code.
- [x] If unrelated writers advance the shared monthly sequence, record that observation separately; do not attribute it to this request or reset the counter. Auth/cache writes are outside inventory atomicity.

This checks rejection persistence, not injected mid-write failure rollback. Do not add triggers, alter production code or force infrastructure failures to manufacture a live rollback test; retain automated rollback coverage separately.

## TC-27 Fixture Reconciliation

Result: PASS

Target: LOCAL DB, successful task fixtures only.

Steps:
- [x] For isolated Items initialized at zero, compare stockPcs with the sum of their current IN_STOCK bundle pieces and the signed ledger total (IN minus OUT), including compensations.
- [x] For each successful undo, compare compensation qty with its detail sum and original qty; compare the exact BundleId/piecesCount set, inverse direction, copied references, creator, reason and normalized note.
- [x] Verify exactly one compensation per undone original, unchanged original scalar fields/timestamps, and matching history undoOf/undoneBy relations.

Expected:
- [x] Bundle balance, signed ledger balance and Item stock agree; qtyAfter equals qtyBefore plus the signed compensation quantity. Original and compensation details match completely.
- [x] No orphan undo links, duplicate compensations or compensation BC outboxes exist for these fixtures. Exclude intentionally corrupt F-BLOCK fixtures from healthy-balance assertions and keep them labeled for FE.

## Automated Coverage Note

Internal ensure has no public endpoint. Its PROCESSING guard is covered by owner-reported integration tests (unchanged outbox, createRun not called), not a live PASS. Historical skipped deprecated order-linked scan tests remain a coverage gap.

## Query-Plan Checks

Use ordinary EXPLAIN with recorded dummy parameters. Distinguish actual service SQL from source-reconstructed SQL, and capture key, access type, estimated rows and sort notes. No EXPLAIN ANALYZE or speculative indexes. The follow-up uses the current compiled models and installed Sequelize with query execution intercepted in a temporary process (no ORM connection); read options are transcribed from the use cases. Long history/preview statements match all 1021 captured characters after removing the server's trailing truncation marker. Their uncaptured suffixes and undo lookup queries are source-derived, not full API captures.

| Done | Query | Check | Status |
| --- | --- | --- | --- |
| [x] | Item history with createdAt DESC/id DESC | Reconstructed full SELECT: Item/date/id index, 6 estimated rows, backward index scan; creator eq_ref PRIMARY; no filesort | PASS for reconstructed query; 1021-character API prefix matched |
| [x] | Movement-code prefix LIKE/ESCAPE | Reconstructed Item+prefix SELECT chooses Item composite (6 estimated rows), backward index scan; code index is an alternative, no forced index | PASS for reconstructed query; 1021-character API prefix matched |
| [x] | Undo relations and candidate Item lookup | Actual SQL uses index_merge on unique undo-link/PRIMARY; Item const/PRIMARY | PASS on fixture queries; not a load benchmark |
| [x] | Preview joins and outbox lookup | Reconstructed summary uses const PRIMARY for movement/Item/creator and unique undo-link lookup; actual outbox source-index plans also captured | PASS; full join reconstructed with matching API prefix, not full capture |
| [x] | Bundle details and later-IN BC probe | Actual later-IN probe uses movement PRIMARY range, detail StockMovementId ref, outbox source ref; ASCII CAST preserved | PASS on captured fixture query |
| [x] | Undo outbox identification and PK lookup | Reconstructed source lookup: ref idx_bc_outbox_source (1 row); PK locking SELECT: const PRIMARY (1 row) | PASS for reconstructed SELECTs under ordinary EXPLAIN; no undo replay or lock-wait measurement |

Small fixtures and EXPLAIN estimates do not prove production-scale performance or lock-wait duration.

## Results and Retained Fixtures

| Target evidence | State |
| --- | --- |
| LOCAL API and connected DB identity | PASS: API port 3000 connections mapped to db_joe_green on localhost:3306; dummy login/read/write persistence matched |
| Test actors and effective permissions | PASS: dedicated reader/undo/scanner and dummy Admin boundaries verified |
| Safe BC configuration and LOCAL Redis/queue ownership | PASS for one cancelled-job test: same LOCAL host Redis, jg-local prefix, one active consumer and empty pending states before enqueue. No permission to run claimable BC jobs implied |
| Fixture setup and live execution | PASS for recorded API/DB cases; dummy retained. No build, migration, restart or source changes executed |

| Run marker | Fixture | Master / Item / batch / bundle IDs | Movement / compensation IDs and codes | Actor / role / outbox / run / job IDs | Final stock/status |
| --- | --- | --- | --- | --- | --- |
| SMU-LIVE-20261012-c4c498 through c4c49c | See registry below | Exact IDs below | Exact IDs/codes below | Dedicated actors and outboxes below | Healthy and synthetic states labeled |

| Test date | Case / variant | Target | Initial result / evidence | Retest | Gap |
| --- | --- | --- | --- | --- | --- |
| 2026-10-12 | LOCAL preflight | localhost API/DB | PASS: health/version 200, DB connection, schema/FK/permission checks and DB/API linkage | N/A | Version commit/branch unknown |
| 2026-10-12 | Fixture setup | Task dummy only | FAIL: one label exceeded batchCode VARCHAR(30); transaction rolled back | PASS after shortening labels; no application change | Initial VAL/NEG fixtures retained |
| 2026-10-12 | Log Center assertion | Dummy run 134 | FAIL in test client: read data.actions instead of existing data.run.actions | PASS with correct contract, then both retry routes for runs 134-137 | No application change |
| 2026-10-12 | SQL capture/EXPLAIN | LOCAL statement history | Old pool IDs expired; subsequent capture included truncated SQL and EXPLAIN returned ER_PARSE_ERROR | 12 complete captured statements explained; truncated statements excluded | Full joined SELECT/locking plans not captured |
| 2026-10-12 | Wrong-Item fixture housekeeping | Task-owned synthetic batch | Auto-review rejected persistent reassignment of batch ItemId | NOT RUN; no workaround or retry | Keep contaminated IN fixture excluded; approval required for later cleanup |
| 2026-10-12 | Owner-approved fixture restoration | LOCAL db_joe_green | PASS: exactly batch 796b2db4-5ce1-40fe-bb95-0f9591a3ae4d restored to movement 87's original Item; guarded transaction and snapshots verified | Stock/bundle/ledger totals 0/0/0 and 10/10/10 | Initial safety rejection retained above; no code change or fixture deletion |
| 2026-10-12 | Feature/API/DB cases | LOCAL | TC-01 through TC-23 and TC-25 through TC-27 PASS as scoped below | N/A | TC-24 BLOCKED; no production-readiness claim |
| 2026-10-12 | Worker follow-up TC-24 | LOCAL DB / jg-local:BC_PUSH_OUTBOX | PASS: job SMU-LIVE-20261012-cancel-0d7520e5 completed skipped/not_claimable; run 138 CANCELLED/non-retryable; outbox 23 and inventory unchanged | N/A | All 27 feature case families now passed as scoped; full query plans/FE and documented fixture housekeeping remain separate |

Retain fixture IDs for FE inspection. Label synthetic invalid fixtures separately. Keep credentials/tokens out of evidence and preserve initial failures when adding retest results.

## Retained Dummy Registry

Run markers: SMU-LIVE-20261012-c4c498, c4c499, c4c49a, c4c49b and c4c49c (the suffixes share the SMU-LIVE-20261012- prefix). No dummy passwords/tokens are stored here; FE can use an approved existing internal login.

Preferred healthy FE Items: OUT `5c9fe959-2156-4faf-9c59-37025fbc0ea3` (stock 10), CURR `43dc60d3-5dd4-4ab2-88ac-1d2b71070b7d` (stock 7), GRP `ebc464b5-bac8-4f77-89b6-1ba28b034bb3` (stock 25), READ `3a8ec652-2e95-46b7-bd40-a6356499f3b3` (stock 10, eligible undo).

Synthetic invalid fixtures (NEG, STATUS, QTY, MAX, miss, dupl, piec, batc) remain excluded from healthy-balance examples. After explicit owner approval, the wrong-Item batch `796b2db4-5ce1-40fe-bb95-0f9591a3ae4d` was restored from happy-path IN Item `1abdead8-f6e8-43f2-a148-6948c64fb873` to original Item `db251e22-4330-4595-bedf-806a89cfa54b`, verified against movement 87. Both Items now reconcile: stock/bundle/ledger totals 0 and 10 respectively. The previous wrong-Item negative state is no longer retained; its test evidence remains. Items, bundle rows, ledger rows, batch timestamps and all other fields were unchanged. No business-existing row was involved.

| Actor | Account ID | Role ID |
| --- | --- | --- |
| Scanner | a106ae15-852f-4afc-91c8-12f3a14097b0 | 13ded960-769f-4673-96ff-ec752d886457 |
| Undo only | e6510719-cd2b-4b5a-a6f6-bb9109611a24 | f66fed65-ba29-4d64-962d-8fe10ac8a9a8 |
| Reader | 139c72a1-655f-4745-b6d1-e4725245dee5 | f987124c-6ec8-4620-9fbe-be8b989bd0c8 |
| Backfill Admin | 72118b50-31f8-4c28-9995-736e91da8cd2 | Existing Admin, unchanged |

Task ProductMasters: `a1817bee-97c4-49ea-916c-ee872fdad4de` and `5c6d12a9-4659-4398-afdf-247009688b72`.

<details>
<summary>Item, batch, bundle and movement identities (38 Items, 44 batches, 83 bundles)</summary>

| Item code / stock | Item ID | Batch IDs | Bundle IDs | Movement IDs |
| --- | --- | --- | --- | --- |
| SMU-LIVE-20261012-c4c498-IN / 0 | 1abdead8-f6e8-43f2-a148-6948c64fb873 | 86de3e73-c9de-4863-afb3-8c1bf32294a8 | 5dae050d-c2c1-4959-8d56-5a9ef6bde050 (QR_GENERATED)<br>cd49677e-a12e-4a5b-91a6-3d738a4a030f (QR_GENERATED) | 26, 27 |
| SMU-LIVE-20261012-c4c498-NEG / 5 | 1c9762be-d7a3-440c-91b8-245a40af16f4 | ae3086fa-0b46-4ccb-9fa9-40c15a6c7d23 | 0a46f3d1-6fff-42d4-87fe-1940d95c9831 (IN_STOCK)<br>f02a5c14-815a-4249-95a9-8ff6e4eec651 (IN_STOCK) | 32 |
| SMU-LIVE-20261012-c4c498-OUT / 10 | 5c9fe959-2156-4faf-9c59-37025fbc0ea3 | 228dce10-1b44-43a5-818f-21d817e9c4d2 | 678883dd-95cd-403b-ae15-3e49f83a25b3 (IN_STOCK)<br>c39976cf-eaa2-4d9f-b45f-f60902b149d2 (IN_STOCK) | 28, 29, 30 |
| SMU-LIVE-20261012-c4c498-VAL / 10 | 85873b4e-e862-4b2b-8850-70d4c8898d6e | 6a5954b8-42d7-46fd-a1f6-f9ca2925c8eb | 12a604d5-afb4-49d4-bec3-f14158adbe53 (IN_STOCK)<br>871af9c2-f292-4ec9-9826-3516da0fe799 (IN_STOCK) | 31 |
| SMU-LIVE-20261012-c4c499-CANC / 0 | fda0c7c5-71d1-470e-98b5-9b0d7dbeb74e | 177af731-7d4f-431f-a315-1e54d356f64e | 9adebf69-463d-4f8f-b6ce-195877de2c04 (QR_GENERATED)<br>f5029d55-fa26-4185-ac2a-0eeae54740a9 (QR_GENERATED) | 46, 47 |
| SMU-LIVE-20261012-c4c499-FAIL / 10 | e6c764f2-be28-4d39-8c71-18793f2df602 | ada5fa29-4941-4004-be21-d6fce38d1925 | 8bb92cdc-7ac9-422c-85e7-0b2972c0167c (IN_STOCK)<br>c6558c79-930b-49ce-b58a-66ab16bb60e4 (IN_STOCK) | 42 |
| SMU-LIVE-20261012-c4c499-MAX / 4294967295 | c97a3acc-b076-4795-99ba-b0f71b1fd3ba | c8eecc05-a6e6-410b-8152-46b33c1e6704 | 97952cb7-3746-48a2-900f-a7917782297c (STOCK_OUT)<br>fa2728b5-e902-414a-b1be-40289a4f67c7 (STOCK_OUT) | 38, 39 |
| SMU-LIVE-20261012-c4c499-NEG / 5 | f4d775a7-9c1a-4b4f-be39-406f1e08bb68 | 7cf7b78c-1bf1-4483-8bfb-681e80afd39e | 8ff047bb-5ded-459d-92e0-211196a1d58c (IN_STOCK)<br>f4085ea7-12da-492d-b88c-45ee0efeeeaf (IN_STOCK) | 34 |
| SMU-LIVE-20261012-c4c499-NULL / 10 | a7057dab-da40-4d18-b945-6b4ac412644c | fdc6fbda-7da5-4779-b76d-91ce01da7b6c | 6d050a18-898d-4b00-9b7f-5cb98923b05e (IN_STOCK)<br>8722cc64-53f8-4d4e-87af-43048d484ef6 (IN_STOCK) | 37 |
| SMU-LIVE-20261012-c4c499-PEND / 0 | fe96c7a9-69c3-4a9e-a607-d316c89294e6 | f88b8f10-4e96-4956-b1f9-b8d1ecc7e03a | 13eaa095-5cfc-41c0-9e16-ce77df8059fc (QR_GENERATED)<br>69f4d1bc-e625-4669-88d3-a6779fadd627 (QR_GENERATED) | 44, 45 |
| SMU-LIVE-20261012-c4c499-PROC / 10 | 3e237145-42c6-40cd-b871-d7f474ee63c4 | 6f831b30-1931-42d2-9271-394cb144c8df | c0fe0764-6a20-4882-9dbc-d686a89af8bc (IN_STOCK)<br>c41c462a-99a7-403c-aced-66e3ce888013 (IN_STOCK) | 40 |
| SMU-LIVE-20261012-c4c499-QTY / 10 | b8e03321-6834-4077-85d5-740b23177055 | 84c0e646-c19e-4ed8-9c68-093d1d4ebffe | 455d4ad4-e2dd-4d99-819d-bd5235188a45 (IN_STOCK)<br>a14d1720-0324-4360-aae8-aac4331d2fe0 (IN_STOCK) | 36 |
| SMU-LIVE-20261012-c4c499-RETR / 10 | 73fcc262-9c95-4c09-ac42-46b147090419 | bd1ce917-2079-41d0-be0a-581c5849f1ed | 83a50072-29a1-4ca2-86dd-a26167e4346b (IN_STOCK)<br>ca27fc26-f421-46af-9ca4-6d2eb5b89290 (IN_STOCK) | 43 |
| SMU-LIVE-20261012-c4c499-STATUS / 10 | 934b25b0-ab7c-4a71-8988-be852d0b1ae9 | 78f78def-e5b3-4e5e-a69b-7c107e6332c9 | 0dd416c4-1431-4314-b0ea-58253412b6bf (STOCK_OUT)<br>d0d9b32a-c116-4bc6-a715-bff9d7f6e9d4 (IN_STOCK) | 35 |
| SMU-LIVE-20261012-c4c499-SUCC / 10 | b2b98275-cea6-4835-aa5c-5a5d196274e9 | 47bc6a04-2937-4fc7-bdcb-e79bf25dd7f4 | 3f241047-bf39-4707-b9dc-7a6f9f25caaa (IN_STOCK)<br>c8e2d92a-7894-4c9b-96b6-3a6bcd0a2066 (IN_STOCK) | 41 |
| SMU-LIVE-20261012-c4c499-VAL / 10 | ccde2442-94b6-4402-ac85-12e32ba31647 | 7479b57f-104d-4c1c-963f-d449d67b8a66 | 48a0ccec-c520-49b8-a5a4-f19d6091a608 (IN_STOCK)<br>bc81ad44-1f37-4efc-8957-216ae08d1605 (IN_STOCK) | 33 |
| SMU-LIVE-20261012-c4c49a-CURR / 7 | 43dc60d3-5dd4-4ab2-88ac-1d2b71070b7d | 074b86e1-1661-43c3-9a7c-86d991ae3c93<br>53cfb3c5-160c-4a24-9a2b-20f2a764a3b1 | 5a534e2c-332a-43b8-b992-7e0ea8e3905f (QR_GENERATED)<br>da9f6a54-f255-4062-adcc-32414da85bf4 (QR_GENERATED)<br>ee670b5f-992b-438a-8327-53f8fc317c1b (IN_STOCK) | 48, 49, 50 |
| SMU-LIVE-20261012-c4c49a-LATE / 0 | 8734f98f-8452-4013-acac-49c13f90ff23 | 7abdc4eb-a139-4883-a2c2-c1d561ea8b3c | 0d0cff2c-60d4-4823-8e3d-2db3e9bda125 (QR_GENERATED)<br>d04d3331-3b1b-4cee-b5de-50d52e0a3c41 (QR_GENERATED) | 51, 52, 53, 54 |
| SMU-LIVE-20261012-c4c49a-RACE / 0 | 75413a31-16a9-4fc4-b2aa-1de3053c6f4a | 1e146129-194b-4055-a746-46198ab64be8 | 778523e1-f839-4633-8ce6-e794ac47e3df (QR_GENERATED)<br>89c188b4-27a7-4572-bf5e-7c201d3cac62 (QR_GENERATED) | 55, 56 |
| SMU-LIVE-20261012-c4c49b-BODY / 10 | 76c17ca5-c45e-49ef-a5eb-9fde5c8b315f | 81c4214b-2c4b-4003-b94b-aa051e8e83d5 | 38f134c0-fcbd-40e3-a74d-0e01958f2936 (IN_STOCK)<br>b1ce5fee-72b7-4396-ace4-c834f8cd1a49 (IN_STOCK) | 60 |
| SMU-LIVE-20261012-c4c49b-GRP / 25 | ebc464b5-bac8-4f77-89b6-1ba28b034bb3 | 3f204ab3-b5de-4438-aead-dc7bb490be7f<br>ecb76ad9-0785-433d-92c5-4c33714c097d<br>2de8b57e-c201-45cd-9845-8857e1fe94c2<br>b0725370-8641-45f2-bbd7-ab94c202d555<br>7fac03c0-6d07-4422-b68d-bb0740c390e8 | 361bfb0b-866c-4af3-b6d6-317be494efa8 (QR_GENERATED)<br>37ca6055-c8c8-474c-9207-bec9239cd722 (IN_STOCK)<br>48a39e77-655b-4878-b94b-cc23083da71f (IN_STOCK)<br>886e45ac-ba22-4cd2-96d4-f2da8a08ef9c (IN_STOCK)<br>ba7affce-8561-454a-b4f7-2f5cceb0b871 (QR_GENERATED)<br>d19d80d2-f115-454e-8012-796b43de379f (IN_STOCK)<br>f7aacb91-f68c-40fb-96ca-1311f4b93f4b (IN_STOCK) | 71, 72, 73, 74, 75, 76 |
| SMU-LIVE-20261012-c4c49b-MANU / 10 | 2bf76c3a-dff6-43df-aa17-446fd8d674bf | 6d698616-4d24-43fa-8bdf-a84da92c9aba | 07eaee72-aa9b-4477-b737-10fe1e45367e (IN_STOCK)<br>7dadec2f-0d01-4920-9b50-e89cc1bf21e4 (IN_STOCK) | 82 |
| SMU-LIVE-20261012-c4c49b-ORDE / 10 | 9ad38654-e717-434a-9bef-83eeaf000a2d | 518e9691-20e7-46b9-a7d3-d4d1ceea99fc | 4bdb9395-f98b-4cfe-be30-15f5688619a5 (IN_STOCK)<br>b1caf744-6b9f-43e0-94c3-2c115a3efdc1 (IN_STOCK) | 81 |
| SMU-LIVE-20261012-c4c49b-R0 / 0 | 5fa5637b-87c2-4995-98c7-6029f11a808b | 774d3e4a-5f81-42ea-a3fa-6c04284db0ac | 1c735c32-df69-4128-87e4-ce210fea68e2 (QR_GENERATED)<br>28f2c2bf-8be9-423d-8b9c-ab16a6090892 (QR_GENERATED) | 61, 62 |
| SMU-LIVE-20261012-c4c49b-R1 / 0 | 48e4504e-5ba5-496b-934d-32b8f51b2d5a | f2751aa0-8505-4e8b-9594-8f526aa0dd28 | 2f148a52-3c39-4bb8-be7c-053f4999b268 (QR_GENERATED)<br>c19db38b-ad14-4912-8dc7-a6935782e110 (QR_GENERATED) | 63, 64 |
| SMU-LIVE-20261012-c4c49b-R2 / 0 | a2415676-7aee-4c8a-a569-0fdf4b393264 | 280c5a5e-a31e-4152-9aaf-b8ba2633d526 | 0fe9eb0f-045c-484a-9e74-49e2eb2f69be (QR_GENERATED)<br>7fc995ff-ed56-4255-ab09-b2cc3e2383a5 (QR_GENERATED) | 65, 66 |
| SMU-LIVE-20261012-c4c49b-R3 / 0 | 07570116-60b5-4172-9fb0-3ca1a43ef872 | 75d71025-3cad-4164-8c0a-c1f56d9ab691 | 2dc31c72-a108-411b-a7c4-6778da80bc3b (QR_GENERATED)<br>f637e335-7524-4095-a0b2-a49fbeb3bd5e (QR_GENERATED) | 67, 68 |
| SMU-LIVE-20261012-c4c49b-R4 / 0 | ecd925fb-0f71-4cfb-b2fc-2fc81f5f2b60 | d9271a41-c57e-4529-a5f4-60fc828be584 | 1af117fb-eb92-49c4-a17d-5dcb9706b5fe (QR_GENERATED)<br>cb96e47a-1b7c-42b0-8f37-30e36db7ddaa (QR_GENERATED) | 69, 70 |
| SMU-LIVE-20261012-c4c49b-REPA / 10 | f0126b3c-cad8-48b7-a2bb-f0790d9d7119 | 2055bf2c-b471-4acf-83fd-934a58d28325 | 1504be93-ed69-4578-9b40-a886a25425b6 (IN_STOCK)<br>624f2767-821b-40cf-85c0-d62ce0e5afd2 (IN_STOCK) | 80 |
| SMU-LIVE-20261012-c4c49b-REVA / 12 | 4182b729-7e86-40fb-9feb-1b2cbb49cf9a | 49e942c7-0d2e-4c42-b0e9-5052af3221ac<br>d2b87fde-0235-4e02-954f-ab6bb51794e5 | 76f87b35-445e-4cf8-8fd5-e2a132cacd85 (IN_STOCK)<br>f2dcf29d-3ad4-4e95-b86c-895556781849 (STOCK_OUT)<br>f7694b91-3fff-4e60-bcfc-d96e3634d72b (IN_STOCK) | 77, 78, 79 |
| SMU-LIVE-20261012-c4c49c-ATOM / 5 | fe1dbbc0-8557-44e9-b32b-9817f79768ae | 1860d5a1-3f85-47a8-b270-be78e95ddd4f | a12be6ea-9747-4de2-a047-7ac432f88e41 (IN_STOCK)<br>e56fbbf1-822f-42a2-962a-4d8af8f9cbe9 (IN_STOCK) | 92 |
| SMU-LIVE-20261012-c4c49c-batc / 10 | 60d309eb-2f6f-4119-96d2-af5c90e8a963 | 803315a2-956c-4a9b-806c-b37be2fbe684 | 3860f71a-3dd9-4a1a-9791-1058855f2de1 (IN_STOCK)<br>a5cf32f6-956b-4a08-969b-12bad9214a0f (IN_STOCK) | 86 |
| SMU-LIVE-20261012-c4c49c-dupl / 10 | 1afa9e4a-765f-49af-958c-826adbf01ab0 | cc1b8e3a-f80c-435d-b642-79b789b4734e | 687a0bf6-8c64-473f-be09-92be2dd61ce7 (IN_STOCK)<br>9ca536df-4166-455b-8ac6-8e4f8be3f5af (IN_STOCK) | 84 |
| SMU-LIVE-20261012-c4c49c-item / 10 | db251e22-4330-4595-bedf-806a89cfa54b | 796b2db4-5ce1-40fe-bb95-0f9591a3ae4d | 2d9f1665-27c2-4a89-981d-689e908e96e4 (IN_STOCK)<br>8749fc17-9108-4d35-83a1-1dd955cc4372 (IN_STOCK) | 87 |
| SMU-LIVE-20261012-c4c49c-LAST / 0 | 1a877db6-0d1b-43c3-a899-2333930fdc90 | fa3280b3-0299-4949-b204-ede51768dea1 | 6f02f025-9cbe-4c71-aa7f-0c9dcc0906f9 (QR_GENERATED)<br>da03665c-c264-4b72-9463-afe59ed75d92 (QR_GENERATED) | 88, 89, 90, 91 |
| SMU-LIVE-20261012-c4c49c-miss / 10 | f68f691a-4876-4fb9-bad4-bf8a6c30f38f | 36336472-5326-4324-b96c-ebb08e0c243e | 3c2e1486-1802-4338-83fc-eb049ecb6039 (IN_STOCK)<br>b72853cc-1d13-4101-9739-6dd1c4d7830f (IN_STOCK) | 83 |
| SMU-LIVE-20261012-c4c49c-piec / 10 | dcc0a5c0-e907-4c0d-b78d-d651a7273aed | fb020279-7c7a-4479-8474-e8c6b794d2b2 | 798ffc0e-3f37-4571-bb18-97dfce6509cd (IN_STOCK)<br>e6018ff5-44c1-427d-8da4-4ccb07c664db (IN_STOCK) | 85 |
| SMU-LIVE-20261012-c4c49c-READ / 10 | 3a8ec652-2e95-46b7-bd40-a6356499f3b3 | 25eff174-ab6b-441a-b180-65d74275cc99 | 20229719-15d0-45a9-8e76-c1dc741b0344 (IN_STOCK)<br>4b92fa3f-a936-4bba-be6b-14f6d043b9d4 (IN_STOCK) | 93 |

</details>

<details>
<summary>Movement codes and undo links</summary>

| ID | Code | Undo of | Direction / qty | Before / after |
| --- | --- | --- | --- | --- |
| 26 | MOV-2610-00003 | - | IN / 10 | 0 / 10 |
| 27 | MOV-2610-00004 | 26 | OUT / 10 | 10 / 0 |
| 28 | MOV-2610-00005 | - | IN / 10 | 0 / 10 |
| 29 | MOV-2610-00006 | - | OUT / 10 | 10 / 0 |
| 30 | MOV-2610-00007 | 29 | IN / 10 | 0 / 10 |
| 31 | MOV-2610-00008 | - | IN / 10 | 0 / 10 |
| 32 | MOV-2610-00009 | - | IN / 10 | 0 / 10 |
| 33 | MOV-2610-00010 | - | IN / 10 | 0 / 10 |
| 34 | MOV-2610-00011 | - | IN / 10 | 0 / 10 |
| 35 | MOV-2610-00012 | - | IN / 10 | 0 / 10 |
| 36 | MOV-2610-00013 | - | IN / 10 | 0 / 10 |
| 37 | MOV-2610-00034 | - | IN / 10 | 0 / 10 |
| 38 | MOV-2610-00015 | - | IN / 10 | 0 / 10 |
| 39 | MOV-2610-00016 | - | OUT / 10 | 10 / 0 |
| 40 | MOV-2610-00017 | - | IN / 10 | 0 / 10 |
| 41 | MOV-2610-00018 | - | IN / 10 | 0 / 10 |
| 42 | MOV-2610-00019 | - | IN / 10 | 0 / 10 |
| 43 | MOV-2610-00020 | - | IN / 10 | 0 / 10 |
| 44 | MOV-2610-00021 | - | IN / 10 | 0 / 10 |
| 45 | MOV-2610-00022 | 44 | OUT / 10 | 10 / 0 |
| 46 | MOV-2610-00023 | - | IN / 10 | 0 / 10 |
| 47 | MOV-2610-00024 | 46 | OUT / 10 | 10 / 0 |
| 48 | MOV-2610-00025 | - | IN / 10 | 0 / 10 |
| 49 | MOV-2610-00026 | - | IN / 7 | 10 / 17 |
| 50 | MOV-2610-00027 | 48 | OUT / 10 | 17 / 7 |
| 51 | MOV-2610-00028 | - | IN / 10 | 0 / 10 |
| 52 | MOV-2610-00029 | - | OUT / 5 | 10 / 5 |
| 53 | MOV-2610-00030 | - | IN / 5 | 5 / 10 |
| 54 | MOV-2610-00031 | 51 | OUT / 10 | 10 / 0 |
| 55 | MOV-2610-00032 | - | IN / 10 | 0 / 10 |
| 56 | MOV-2610-00033 | 55 | OUT / 10 | 10 / 0 |
| 60 | MOV-2610-00035 | - | IN / 10 | 0 / 10 |
| 61 | MOV-2610-00036 | - | IN / 10 | 0 / 10 |
| 62 | MOV-2610-00037 | 61 | OUT / 10 | 10 / 0 |
| 63 | MOV-2610-00038 | - | IN / 10 | 0 / 10 |
| 64 | MOV-2610-00039 | 63 | OUT / 10 | 10 / 0 |
| 65 | MOV-2610-00040 | - | IN / 10 | 0 / 10 |
| 66 | MOV-2610-00041 | 65 | OUT / 10 | 10 / 0 |
| 67 | MOV-2610-00042 | - | IN / 10 | 0 / 10 |
| 68 | MOV-2610-00043 | 67 | OUT / 10 | 10 / 0 |
| 69 | MOV-2610-00044 | - | IN / 10 | 0 / 10 |
| 70 | MOV-2610-00045 | 69 | OUT / 10 | 10 / 0 |
| 71 | MOV-2610-00046 | - | IN / 10 | 0 / 10 |
| 72 | MOV-2610-00047 | - | IN / 10 | 10 / 20 |
| 73 | MOV-2610-00048 | - | IN / 5 | 20 / 25 |
| 74 | MOV-2610-00049 | - | IN / 5 | 25 / 30 |
| 75 | MOV-2610-00050 | - | IN / 5 | 30 / 35 |
| 76 | MOV-2610-00051 | 72 | OUT / 10 | 35 / 25 |
| 77 | MOV-2610-00052 | - | IN / 10 | 0 / 10 |
| 78 | MOV-2610-00053 | - | IN / 7 | 10 / 17 |
| 79 | MOV-2610-00054 | - | OUT / 5 | 17 / 12 |
| 80 | MOV-2610-00055 | - | IN / 10 | 0 / 10 |
| 81 | MOV-2610-00056 | - | IN / 10 | 0 / 10 |
| 82 | MOV-2610-00057 | - | IN / 10 | 0 / 10 |
| 83 | MOV-2610-00058 | - | IN / 10 | 0 / 10 |
| 84 | MOV-2610-00059 | - | IN / 10 | 0 / 10 |
| 85 | MOV-2610-00060 | - | IN / 10 | 0 / 10 |
| 86 | MOV-2610-00061 | - | IN / 10 | 0 / 10 |
| 87 | MOV-2610-00062 | - | IN / 10 | 0 / 10 |
| 88 | MOV-2610-00063 | - | IN / 10 | 0 / 10 |
| 89 | MOV-2610-00064 | - | OUT / 5 | 10 / 5 |
| 90 | MOV-2610-00065 | - | IN / 5 | 5 / 10 |
| 91 | MOV-2610-00066 | 88 | OUT / 10 | 10 / 0 |
| 92 | MOV-2610-00067 | - | IN / 10 | 0 / 10 |
| 93 | MOV-2610-00068 | - | IN / 10 | 0 / 10 |

</details>

Outboxes retained: 19 (movement 40, PROCESSING, attempts 0); 20 (movement 41, SUCCESS, attempts 0); 21 (movement 42, FAILED, attempts 0); 22 (movement 43, RETRY_SCHEDULED, attempts 0); 23 (movement 44, CANCELLED, attempts 0); 24 (movement 46, CANCELLED, attempts 0); 25 (movement 53, CANCELLED, attempts 0); 26 (movement 31, CANCELLED, attempts 0); 27 (movement 31, CANCELLED, attempts 0); 28 (movement 31, CANCELLED, attempts 0); 29 (movement 31, CANCELLED, attempts 0); 30 (movement 31, CANCELLED, attempts 0); 31 (movement 31, CANCELLED, attempts 0); 32 (movement 31, CANCELLED, attempts 0); 33 (movement 31, CANCELLED, attempts 0). Synthetic Log Center retry runs: 134-137. Worker follow-up run: 138; retained completed job: SMU-LIVE-20261012-cancel-0d7520e5 (outbox 23, queue jg-local:BC_PUSH_OUTBOX). No unrelated job was removed.

## Backfill Evidence

Owner-approved existing movement IDs 1-23 plus task fixture 37 received codes; processedCount batches were 5,5,5,5,4,0. IDs 1-19 map to MOV-2608-00001 through 00019, IDs 20-23 to MOV-2609-00001 through 00004, ID 37 to MOV-2610-00034. Historical APP_TZ months verified from UTC database timestamps. All original columns except movementCode were compared equal; already-coded rows were unchanged. Before snapshot SHA-256: `97590cf869ea22f59e6f6e45710f8f550d269594b2b460f494813365cb6aaf47`. Final null-code count: 0. No code reset/rollback was attempted.

## Persistence Evidence

- Undo IN 26 -> compensation 27: stock 10 -> 0, bundles QR_GENERATED, original unchanged. Undo OUT 29 -> compensation 30: stock 0 -> 10, bundles IN_STOCK, original unchanged.
- Current-stock fixture 48 used 17 -> 7; parallel fixture 55 produced one 201 and one 409 with one compensation.
- All target BC status/evidence blockers were checked against unchanged snapshots. Subsequent PENDING blocked movement 51; later clean CANCELLED and no-outbox variants permitted undo.
- Rejection snapshots for movements 92/35/40 compared Item/bundles/ledger/details/outboxes/runs/monthly sequence unchanged. Preview snapshots for 92/93 were also unchanged; movement 92 projected 5 -> -5.
- Five database constraint probes returned expected duplicate/FK/restrict errors and rolled back. Auto-increment gaps were retained.
- Final reconciliation: 6 explicitly healthy Items and all 14 task compensations passed quantity/detail/projection checks; no task orphan compensation or compensation outbox found. Synthetic corrupt fixtures were excluded.
- Both retry routes rejected undone/compensation/cancelled/PROCESSING sources; Log Center data.run.actions.canRetry=false, source payload/status and run count unchanged. Queue non-enqueue follows the rejection-before-enqueue source path; queue contents were not independently inspected.

## Captured Query Evidence

12 complete SELECT statements from the API's existing performance_schema history received ordinary EXPLAIN. History text limit is 1024 bytes; full list/preview joined SELECTs were truncated and are not reported as checked. No consumer settings, SQL logging or indexes were changed. Captures include retained statements from earlier fixture requests, so the exact SQL below, not the trigger-request label, identifies parameters.

<details>
<summary>Actual SQL and optimizer estimates</summary>

```sql
SELECT `id`, `movementCode`, `UndoOfStockMovementId` FROM `tb_stock_movement` AS `StockMovementModel` WHERE (`StockMovementModel`.`UndoOfStockMovementId` IN (76, 75) OR `StockMovementModel`.`id` IN (72))
```

StockMovementModel: index_merge, key=idx_stock_movement_undo_of_unique,PRIMARY, estimated rows=3, Using sort_union(idx_stock_movement_undo_of_unique,PRIMARY); Using where.

```sql
SELECT `id`, `stockPcs` FROM `tb_item` AS `ItemModel` WHERE `ItemModel`.`id` IN ('ebc464b5-bac8-4f77-89b6-1ba28b034bb3')
```

ItemModel: const, key=PRIMARY, estimated rows=1, no extra.

```sql
SELECT count(*) AS `count` FROM `tb_stock_movement` AS `StockMovementModel` WHERE `StockMovementModel`.`movementCode` LIKE 'MOV-2610-%' ESCAPE '!' AND `StockMovementModel`.`ItemId` = 'ebc464b5-bac8-4f77-89b6-1ba28b034bb3'
```

StockMovementModel: ref, key=idx_stock_movement_item_created_id, estimated rows=6, Using index condition; Using where.

```sql
SELECT `id`, `sourceId`, `status`, `attemptCount`, `lastErrorCode`, `lastErrorMessage`, `bcDocumentNo`, `bcEntryNo`, `processedAt`, `nextRetryAt`, IF(responsePayload IS NULL, NULL, 1) AS `responsePayload` FROM `tb_bc_integration_outbox` AS `BcIntegrationOutboxModel` WHERE `BcIntegrationOutboxModel`.`flowType` = 'PRODUCTION_ENTRY' AND `BcIntegrationOutboxModel`.`sourceType` = 'STOCK_MOVEMENT' AND `BcIntegrationOutboxModel`.`sourceId` IN ('76', '75') ORDER BY `BcIntegrationOutboxModel`.`id` ASC
```

BcIntegrationOutboxModel: range, key=idx_bc_outbox_source, estimated rows=2, Using index condition; Using where; Using filesort.

```sql
SELECT `BundleId`, `piecesCount` FROM `tb_stock_movement_bundle` AS `StockMovementBundleModel` WHERE `StockMovementBundleModel`.`StockMovementId` = 93
```

StockMovementBundleModel: ref, key=StockMovementId, estimated rows=2, no extra.

```sql
SELECT `id`, `QrBatchId`, `piecesCount`, `status` FROM `tb_qr_bundle` AS `QrBundleModel` WHERE `QrBundleModel`.`id` IN ('20229719-15d0-45a9-8e76-c1dc741b0344', '4b92fa3f-a936-4bba-be6b-14f6d043b9d4')
```

QrBundleModel: range, key=PRIMARY, estimated rows=2, Using where.

```sql
SELECT `id`, `ItemId` FROM `tb_qr_batch` AS `QrBatchModel` WHERE `QrBatchModel`.`id` IN ('25eff174-ab6b-441a-b180-65d74275cc99')
```

QrBatchModel: const, key=PRIMARY, estimated rows=1, no extra.

```sql
SELECT `status`, `attemptCount`, IF(responsePayload IS NULL, NULL, 1) AS `responsePayload`, `bcDocumentNo`, `bcEntryNo`, `processedAt`, `lastErrorCode`, `lastErrorMessage`, `nextRetryAt` FROM `tb_bc_integration_outbox` AS `BcIntegrationOutboxModel` WHERE `BcIntegrationOutboxModel`.`flowType` = 'PRODUCTION_ENTRY' AND `BcIntegrationOutboxModel`.`sourceType` = 'STOCK_MOVEMENT' AND `BcIntegrationOutboxModel`.`sourceId` = '93'
```

BcIntegrationOutboxModel: ref, key=idx_bc_outbox_source, estimated rows=1, Using index condition; Using where.

```sql
SELECT d.id FROM tb_stock_movement_bundle d
         INNER JOIN tb_stock_movement m ON m.id = d.StockMovementId
         WHERE d.BundleId IN ('20229719-15d0-45a9-8e76-c1dc741b0344', '4b92fa3f-a936-4bba-be6b-14f6d043b9d4') AND m.id > 93 AND m.movementType = 'IN'
           AND EXISTS (
               SELECT 1 FROM tb_bc_integration_outbox o
               WHERE o.flowType = 'PRODUCTION_ENTRY' AND o.sourceType = 'STOCK_MOVEMENT' AND o.sourceId = CAST(m.id AS CHAR CHARACTER SET ascii)
                 AND (o.status <> 'CANCELLED' OR o.attemptCount <> 0 OR o.responsePayload IS NOT NULL
                      OR o.bcDocumentNo IS NOT NULL OR o.bcEntryNo IS NOT NULL OR o.processedAt IS NOT NULL
                      OR o.lastErrorCode IS NOT NULL OR o.lastErrorMessage IS NOT NULL OR o.nextRetryAt IS NOT NULL)
           ) LIMIT 1
```

m: range, key=PRIMARY, estimated rows=1, Using where; d: ref, key=StockMovementId, estimated rows=1, Using where; o: ref, key=idx_bc_outbox_source, estimated rows=1, Using index condition; Using where; FirstMatch(d).

```sql
SELECT count(*) AS `count` FROM `tb_stock_movement` AS `StockMovementModel` WHERE `StockMovementModel`.`ItemId` = 'ebc464b5-bac8-4f77-89b6-1ba28b034bb3'
```

StockMovementModel: ref, key=idx_stock_movement_item_created_id, estimated rows=6, Using where; Using index.

```sql
SELECT `id`, `sourceId`, `status`, `attemptCount`, `lastErrorCode`, `lastErrorMessage`, `bcDocumentNo`, `bcEntryNo`, `processedAt`, `nextRetryAt`, IF(responsePayload IS NULL, NULL, 1) AS `responsePayload` FROM `tb_bc_integration_outbox` AS `BcIntegrationOutboxModel` WHERE `BcIntegrationOutboxModel`.`flowType` = 'PRODUCTION_ENTRY' AND `BcIntegrationOutboxModel`.`sourceType` = 'STOCK_MOVEMENT' AND `BcIntegrationOutboxModel`.`sourceId` IN ('76', '75', '74', '73', '72', '71') ORDER BY `BcIntegrationOutboxModel`.`id` ASC
```

BcIntegrationOutboxModel: ref, key=idx_bc_outbox_flow_idempotency_unique, estimated rows=20, Using index condition; Using where; Using filesort.

```sql
SELECT `id`, `movementCode`, `UndoOfStockMovementId` FROM `tb_stock_movement` AS `StockMovementModel` WHERE (`StockMovementModel`.`UndoOfStockMovementId` IN (76, 75, 74, 73, 72, 71) OR `StockMovementModel`.`id` IN (72))
```

StockMovementModel: index_merge, key=idx_stock_movement_undo_of_unique,PRIMARY, estimated rows=7, Using sort_union(idx_stock_movement_undo_of_unique,PRIMARY); Using where.

</details>

## Query-Plan Follow-Up

Result: PASS for five source-reconstructed query plans on the verified LOCAL database. This is not a full runtime capture or a performance/load benchmark. No data, logging settings, indexes or application files were changed. No build, generator command or restart was run.

The initial temporary ORM interception returned an array for a plain single-row lookup and raised TypeError before EXPLAIN; correcting that temporary return shape resolved it. Initial prefix comparison also included the server's literal trailing `...`; comparison of the actual 1021 SQL characters then matched all three long queries. These were verification-client issues, not application failures.

Full API SQL remains truncated at the server's existing 1024-byte history limit; general log is disabled and was not enabled. Short source-derived undo lookups were not captured from a new undo transaction. Plain EXPLAIN of the PK SELECT includes FOR UPDATE syntax without executing that SELECT or measuring lock acquisition.

<details>
<summary>Full reconstructed SQL, fixture parameters and optimizer estimates</summary>

### history ordered page

Provenance: current compiled models and installed Sequelize, read options transcribed from usecase. API prefix: 1021 matching characters; full capture: no.

```sql
SELECT `StockMovementModel`.`id`, `StockMovementModel`.`movementCode`, `StockMovementModel`.`UndoOfStockMovementId`, `StockMovementModel`.`undoReasonCode`, `StockMovementModel`.`undoNote`, `StockMovementModel`.`ItemId`, `StockMovementModel`.`CreatedByAccountId`, `StockMovementModel`.`movementType`, `StockMovementModel`.`qty`, `StockMovementModel`.`qtyBefore`, `StockMovementModel`.`qtyAfter`, `StockMovementModel`.`refType`, `StockMovementModel`.`refId`, `StockMovementModel`.`refCode`, `StockMovementModel`.`createdAt`, `StockMovementModel`.`updatedAt`, `CreatedByAccount`.`id` AS `CreatedByAccount.id`, `CreatedByAccount`.`fullName` AS `CreatedByAccount.fullName` FROM `tb_stock_movement` AS `StockMovementModel` LEFT OUTER JOIN `tb_account` AS `CreatedByAccount` ON `StockMovementModel`.`CreatedByAccountId` = `CreatedByAccount`.`id` AND (`CreatedByAccount`.`deletedAt` IS NULL) WHERE `StockMovementModel`.`ItemId` = 'ebc464b5-bac8-4f77-89b6-1ba28b034bb3' ORDER BY `StockMovementModel`.`createdAt` DESC, `StockMovementModel`.`id` DESC LIMIT 0, 2;
```

StockMovementModel: access=ref, key=idx_stock_movement_item_created_id, estimated rows=6, extra=Using where; Backward index scan; CreatedByAccount: access=eq_ref, key=PRIMARY, estimated rows=1, extra=Using where.

### history code prefix

Provenance: current compiled models and installed Sequelize, read options transcribed from usecase. API prefix: 1021 matching characters; full capture: no.

```sql
SELECT `StockMovementModel`.`id`, `StockMovementModel`.`movementCode`, `StockMovementModel`.`UndoOfStockMovementId`, `StockMovementModel`.`undoReasonCode`, `StockMovementModel`.`undoNote`, `StockMovementModel`.`ItemId`, `StockMovementModel`.`CreatedByAccountId`, `StockMovementModel`.`movementType`, `StockMovementModel`.`qty`, `StockMovementModel`.`qtyBefore`, `StockMovementModel`.`qtyAfter`, `StockMovementModel`.`refType`, `StockMovementModel`.`refId`, `StockMovementModel`.`refCode`, `StockMovementModel`.`createdAt`, `StockMovementModel`.`updatedAt`, `CreatedByAccount`.`id` AS `CreatedByAccount.id`, `CreatedByAccount`.`fullName` AS `CreatedByAccount.fullName` FROM `tb_stock_movement` AS `StockMovementModel` LEFT OUTER JOIN `tb_account` AS `CreatedByAccount` ON `StockMovementModel`.`CreatedByAccountId` = `CreatedByAccount`.`id` AND (`CreatedByAccount`.`deletedAt` IS NULL) WHERE `StockMovementModel`.`movementCode` LIKE 'MOV-2610-%' ESCAPE '!' AND `StockMovementModel`.`ItemId` = 'ebc464b5-bac8-4f77-89b6-1ba28b034bb3' ORDER BY `StockMovementModel`.`createdAt` DESC, `StockMovementModel`.`id` DESC LIMIT 0, 2;
```

StockMovementModel: access=ref, key=idx_stock_movement_item_created_id, estimated rows=6, extra=Using where; Backward index scan; CreatedByAccount: access=eq_ref, key=PRIMARY, estimated rows=1, extra=Using where.

### preview summary

Provenance: current compiled models and installed Sequelize, read options transcribed from usecase. API prefix: 1021 matching characters; full capture: no.

```sql
SELECT `StockMovementModel`.`id`, `StockMovementModel`.`ItemId`, `StockMovementModel`.`movementCode`, `StockMovementModel`.`movementType`, `StockMovementModel`.`qty`, `StockMovementModel`.`refType`, `StockMovementModel`.`refId`, `StockMovementModel`.`refCode`, `StockMovementModel`.`createdAt`, `StockMovementModel`.`CreatedByAccountId`, `StockMovementModel`.`UndoOfStockMovementId`, `Item`.`id` AS `Item.id`, `Item`.`stockPcs` AS `Item.stockPcs`, `CreatedByAccount`.`id` AS `CreatedByAccount.id`, `CreatedByAccount`.`fullName` AS `CreatedByAccount.fullName`, `UndoneBy`.`id` AS `UndoneBy.id` FROM `tb_stock_movement` AS `StockMovementModel` LEFT OUTER JOIN `tb_item` AS `Item` ON `StockMovementModel`.`ItemId` = `Item`.`id` LEFT OUTER JOIN `tb_account` AS `CreatedByAccount` ON `StockMovementModel`.`CreatedByAccountId` = `CreatedByAccount`.`id` AND (`CreatedByAccount`.`deletedAt` IS NULL) LEFT OUTER JOIN `tb_stock_movement` AS `UndoneBy` ON `StockMovementModel`.`id` = `UndoneBy`.`UndoOfStockMovementId` WHERE `StockMovementModel`.`id` = 93;
```

StockMovementModel: access=const, key=PRIMARY, estimated rows=1, extra=none; Item: access=const, key=PRIMARY, estimated rows=1, extra=none; CreatedByAccount: access=const, key=PRIMARY, estimated rows=1, extra=none; UndoneBy: access=const, key=idx_stock_movement_undo_of_unique, estimated rows=0, extra=unique row not found.

### undo outbox identify

Provenance: current compiled models and installed Sequelize, read options transcribed from usecase. No API capture; source-derived lookup using original 44/outbox 23.

```sql
SELECT `id` FROM `tb_bc_integration_outbox` AS `BcIntegrationOutboxModel` WHERE `BcIntegrationOutboxModel`.`flowType` = 'PRODUCTION_ENTRY' AND `BcIntegrationOutboxModel`.`sourceType` = 'STOCK_MOVEMENT' AND `BcIntegrationOutboxModel`.`sourceId` = '44';
```

BcIntegrationOutboxModel: access=ref, key=idx_bc_outbox_source, estimated rows=1, extra=Using index condition; Using where.

### undo outbox PK lock

Provenance: current compiled models and installed Sequelize, read options transcribed from usecase. No API capture; source-derived lookup using original 44/outbox 23.

```sql
SELECT `id`, `status`, `attemptCount`, IF(responsePayload IS NULL, NULL, 1) AS `responsePayload`, `bcDocumentNo`, `bcEntryNo`, `processedAt`, `lastErrorCode`, `lastErrorMessage`, `nextRetryAt` FROM `tb_bc_integration_outbox` AS `BcIntegrationOutboxModel` WHERE `BcIntegrationOutboxModel`.`id` IN (23) ORDER BY `BcIntegrationOutboxModel`.`id` ASC FOR UPDATE;
```

BcIntegrationOutboxModel: access=const, key=PRIMARY, estimated rows=1, extra=none.

</details>

Conclusion: tested Item-filtered history/preview and outbox lookups use the expected selective paths on these fixtures. No index/code adjustment is justified. Code-prefix search with an Item filter may correctly use the Item composite instead of the code index. Existing earlier outbox sorting remains documented; no claim of zero sorting/scans or production-scale efficiency is made.

## References

[BE maintenance guide](../stock_movement/undo.md): business rules, API summary, source map and current verification boundaries. Exact field schemas are in BE Swagger; FE maintenance/QA are linked from the guide.
