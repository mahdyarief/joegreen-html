# Production Planning And Stock Report LOCAL Verification

Scope clarification: this document covers the existing QR-based planning/Stock Report workflow and its dated evidence. It is not deprecated while that workflow remains supported. The separate new persisted Draft/Process and SO Monitor live checklist is [Real Production Planning And SO Monitor](real-production-planning-monitor-local-live-testing.md); do not inherit this document's PASS for that module.

## Status And Safety

Updated: 2026-10-23 (Asia/Jakarta). Existing migrations, build, focused unit and
integration tests, and Swagger are Owner-reported PASS for the latest BE source.
A separate `type-check` run is not reported; `yarn build` runs `tsc`. Source review
and fixes are complete. LOCAL live cases C01-C04, H01-H12 (including H04a/H06a),
W01-W02 and P01-P03 executed PASS on the small LOCAL dataset. Full SQL capture
was completed using owner-enabled application logging; FE/browser and
production-scale performance remain Pending. Owner command success is not production
acceptance or independent agent verification. Swagger/SDK generation was owner-run
and the affected contract was statically inspected.

Scope: BE API/DB only. Owner authorized execution and explicitly approved the
LOCAL fixture roles/accounts on 2026-10-23. Runtime is owner-confirmed; API-to-DB
linkage and permission enforcement were exercised with dedicated fixture accounts.
Owner permits task-owned LOCAL fixtures/deletion and retention without cleanup;
existing rows and other tasks' fixtures remain untouched. Build/test/migration/
generation/start/restart remain owner-run. Do not rerun completed commands routinely.

## Execution Gates

- [x] Obtain explicit approval to execute this checklist, including real stock/undo cases.
- [x] Parse only the bounded LOCAL block in `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\akses.env`; stop at the next section. Reject duplicate LOCAL keys or ambiguous boundaries. Never load the whole file with dotenv or expose secrets.
- [x] Verify API/DB listeners and identity, no remote redirect/proxy, Redis locality/namespace, and API-to-DB linkage. File values alone do not prove locality.
- [x] Latest backend-PL-300 runtime owner-confirmed; cwd/branch not independently exposed by process/version. Health/readiness and positive/negative API permission cases passed; fixture API writes read back in this LOCAL DB.
- [x] Inspect required schema/indexes, catalog rows and role assignments read-only. Missing catalog/schema blocks affected cases; no global sync/migration/reset automatically.
- [x] Confirm marker unused and reporting dates empty, or record complete independent baseline. Stock Report has no marker/ItemId filter; unknown query keys cannot isolate its totals.
- [x] Record fixture/event manifest and manual expectations before requests. Retain normal fixtures for FE; negative/legacy fixtures use separate dates/items. No shared data edits, FK disabling, global cleanup or Redis flush.

Side effects: GET/login may write auth/cache/rate-limit Redis state. Real stock/
undo writes stock, bundle status, ledger/details and movement-code sequences.
Use non-BC batches only; verify mapping fields null and zero task outboxes before/
after. No QR generation, real adjustment/export, BC retry/sync, worker, email or
global permission operation. Stop if isolation or unexpected effects are uncertain.

## Owner Command Checkpoint

Completed with Owner-reported PASS; commands remain here for reproducibility,
not a request to rerun them now. Use the same safety preflight for future reruns.

Run from the backend-PL-300 worktree. This preflight only reads config and prints
non-secret target metadata; it does not connect to DB. Stop on failure and verify
the target before any test execution.

```powershell
rtk proxy node -e "require('dotenv').config({path:'env/test.env',quiet:true}); const c=require('./config/config').test; const local=['localhost','127.0.0.1','::1'].includes(c.host); console.log(JSON.stringify({host:c.host,port:c.port,database:c.database,dialect:c.dialect,local},null,2)); if(!local || !c.database || !c.database.endsWith('_test')) process.exit(1)"
```

After owner confirms a prepared isolated LOCAL test DB:

```powershell
rtk yarn build
rtk yarn test:unit -- tests/unit/helpers/qrBatch/qrBatchProgressHelper.test.ts tests/unit/helpers/permission/stockReportPermission.test.ts tests/unit/usecases/qrBatch tests/unit/usecases/scanReport tests/unit/usecases/stockReport tests/unit/controllers/scanReportController.test.ts tests/unit/controllers/stockReportController.test.ts
rtk yarn test:integration -- tests/integration/usecases/qrBatch/listQrBatches.test.ts tests/integration/usecases/qrBatch/getQrBatch.test.ts tests/integration/usecases/qrBatch/qrBatchProgress.test.ts tests/integration/usecases/scanReport/scanReport.test.ts tests/integration/usecases/stockReport/stockReport.test.ts
```

Selectors intentionally omit PDF rendering, unrelated permission suites, writer,
worker and broad integration regressions: no writer/shared infrastructure changed.
Generators were already owner-run; read implementation does not require another
generation. No migration is included. Owner starts/restarts the built server when
ready for authorized live checks. Report command results separately, including
failures, rather than treating test source or syntax checks as test success.

## Endpoint Keys

All paths start `/v1`. Contracts: [OpenAPI](../../public/api-docs.json).
Rules: [feature guide](../production-planning/README.md).

| Key | Method/path | Input |
| --- | --- | --- |
| QL | GET `/qr-batches` | page/pageSize, search/ItemId/ProjectId, optional stockInStatus |
| QD | GET `/qr-batches/:id` | batch ID |
| H | GET `/scan-reports/history` | dateFrom/dateTo, timezone/userId/page/pageSize |
| S | GET `/stock-reports/summary` | required dateFrom/dateTo, optional timezone |
| L | GET `/stock-reports/batches` | same as S, plus page/pageSize |
| WI/WO | POST `/stock-movements/stock-in` or `/stock-movements/stock-out-manual` | `{bundleIds:[...]}` |
| U | POST `/stock-movements/:stockMovementId/undo` | valid `{reasonCode,note?}` from existing schema |

## Fixture Manifest

Create only after execution gates pass. Marker `PL300-LIVE-<date>-<random>`;
record concrete dates/UTC timestamps, IDs and expected events before execution.
No existing fixture IDs or historical PASS evidence are assumed reusable.

| Set | Setup / independent oracle |
| --- | --- |
| Actors | Dedicated INTERNAL QR reader, report reader (plus implied Item Read), History All, History Own, no-access, and stock/undo operator. Persist exact permission sets before normal login; no shared role edits or forged tokens. |
| R: synthetic period | Four consecutive verified empty local dates D1-D4. A created D1: 5 bundles x5 PCS. B created D2: 4 bundles x5 PCS. D2 IN A1-A3 and B1-B3; D4 IN A4-A5 and B4. D3 no events. Latest D2 scans: A 10:00, B 11:00; D4: A 10:00, B 11:00 in selected timezone. No undo/invalidity in R. |
| X: synthetic edge sets | Separate items/dates per variant: empty/all-invalid; dated source/result repacking; repeats/compensation/legacy refs; mixed PCS 5/7/11; midnight creation/scan/undo/source events; missing invalidation evidence. Label synthetic, not writer E2E. Keep stock/ledger coherent except explicitly labeled corrupt variants. |
| X-PARTIAL | Separate verified empty day: create one batch with 3 valid bundles x5 PCS, normal IN exactly one. S=P3/S1/N2/33.33%; L=count1, stockIn1 bundle/5PCS Partial, valid3/15PCS, invalid0; Last Scan equals that IN timestamp. |
| X-ZERO | Separate verified empty day: create one truly empty batch and one batch of 2 bundles x5 PCS, both invalidated with dated source evidence before cutoff; no scans or result batches. S=P0/S0/N0/null; L=count2, empty0/0 Not Started and all-invalid0/0 N/A. Both Last Scan null; invalid batch original2/10PCS retained, valid0, invalid2/10PCS. |
| W: real transitions | Separate non-BC items per flow, stock0, two QR_GENERATED bundles x5 PCS. W1: IN then undo that IN. W2: IN -> manual OUT -> IN -> undo latest IN. Do not replay on retained finished fixtures; new marker for reruns. |

R expected summary uses P/S/N/%; table counters are bundles (PCS = bundles x5):

| Period | P / S / N / % | Expected rows / cumulative Stock In |
| --- | --- | --- |
| D1 | 5 / 0 / 5 / 0 | A 0/5; Last Scan null |
| D2 | 4 / 6 / 0 / 150 | A 3/5, B 3/4; Last Scan D2 10:00/11:00 respectively |
| D3 | 0 / 0 / 0 / null | No rows |
| D4 | 0 / 3 / 0 / null | A 5/5, B 4/4; Last Scan D4 10:00/11:00 |
| D1-D4 | 9 / 9 / 0 / 100 | A 5/5, B 4/4; order B then A; Last Scan from D4 |

Manifest: CREATED and retained; actual IDs/events are below. R dates are
2031-02-01..04; PART=Feb06; EMPTY/NA=Feb08; timezone Asia/Singapore.
Normal data stays for FE; BAD (Mar01) and HIST quantity-drift data are synthetic
negative datasets. Never record passwords/tokens.

## Test Cases

Order: gates -> baseline/fixtures -> C01-C04 -> H01-H12 -> W01-W02 -> P01-P03.
Status: NOT RUN / PASS / FAIL / BLOCKED / SKIPPED. A grouped case passes only when
all listed variants pass; append per-variant evidence. Stop unexpected failures;
do not change source/config to obtain PASS. Expected rejection is not a test failure.
Compare API fields/types/nullability/enums and DB evidence, not HTTP status alone.

| ID | Scenario/input | Expected API + DB | Status |
| --- | --- | --- | --- |
| C01 | QL/QD/H/S/L without auth and invalid Bearer; no valid cookie | Each 401, no data or business writes. | PASS |
| C02 | Dedicated actors against QL/QD/H/S/L with valid inputs | QR reader only QL/QD; report reader S/L; History All/Own only H; no-access denied403. Verify persisted assignments and Item Read implication; no mutation grants. | PASS |
| C03 | H as Own with self/foreign userId; All with selected user; inject actor/permissions into H/S/L query | Own=self only, foreign403; All selects requested actor. Caller claims cannot elevate access; unauthorized S/L403. | PASS |
| C04 | Snapshot fixture stock/bundles/ledger/details/outboxes, perform successful and rejected reads, read back | Business snapshots unchanged, zero new task jobs/outboxes. Auth/cache writes distinguished. | PASS |
| H01 | QL All omitted and each NOT_STARTED/PARTIAL/FULL/NOT_APPLICABLE; pageSize1 and QD | Exact fixture membership/count before pagination; detail agrees. Empty=0/0 Not Started, all-invalid=N/A. List stockIn only; detail both directions; original totals/BC fields retained. | PASS |
| H02 | QL empty/unknown status, page0, pageSize101, unsafe offset; QD absent valid UUID | QL422 per variant; QD404; no business writes. | PASS |
| H03 | S/L/H missing dates, impossible/reversed dates, >3 calendar months, empty/invalid timezone; L unsafe page/size | 422 per variant. Valid exact month-clamped limit and one-day accepted; L defaults1/10, max100. H retains its existing schema bounds. | PASS |
| H04 | S/L on R: D1,D2,D3,D4,D1-D4; vary L pagination | Exact oracle table above, UTC Last Scan, stable B/A range order; cards unaffected by page. Whole range recomputes distinct bundles. | PASS |
| H04a | S/L on X-PARTIAL; repeat with L pageSize1 | S plannedBundles3, scannedInBundles1, notScannedBundles2, percentageScanned33.33 (numeric, two-decimal rounding). L matches X-PARTIAL oracle; pagination does not change S. | PASS |
| H05 | X with repeated IN, OUT/re-IN, compensation, REPACKING, ORDER_ITEM/MANUAL and mismatched batch reference | Normal milestones count bundle once/direction; OUT does not erase IN. Report PCS not multiplied; excluded references/compensation do not qualify. | PASS |
| H06 | X source5/5; invalidate one with dated evidence; separate unscanned result1 | Original5 retained, valid4/4 Full + invalid1; result0/1 Not Started. OUT-only/undo-only/source-only day excludes source row; result creation selects result. | PASS |
| H06a | S/L on X-ZERO; paginate pageSize1 over both creation rows | S zeros/null despite two matching rows. L retains both unique batches: empty=NOT_STARTED, all-invalid=NOT_APPLICABLE; original/invalid counts and null Last Scan match X-ZERO oracle. Actual empty period remains count0, not count2. | PASS |
| H07 | X later undo/source event; compare day before and on event; exact end-midnight variants | Earlier report unchanged. Events at exclusive end affect next day. Cumulative progress can exist with Last Scan null when only earlier scans qualify. | PASS |
| H08 | X parent created23:59:59, bundles inserted next day; Jakarta/SG day boundaries; timezone omitted | Planned/all-bundle denominator follows parent day. Scan/undo/source timestamps keep own cutoffs. Default=runtime APP_TZ, not account country; UTC response timestamps. | PASS |
| H09 | X PCS5/7/11, all scanned with duplicate7 scan, invalidate11 with source evidence | Original3/23PCS; valid2/12PCS; invalid1/11PCS; stockIn2/12PCS Full, not18PCS or scan-row count. | PASS |
| H10 | H snapshot5/7 differs from current bundle PCS; later undo/invalid; null actor; soft-deleted task display refs | Each activity keeps snapshot5/7; original retained; compensation/adjustment absent. Nullable actor and historical display refs do not drop counted rows. | PASS |
| H11 | QL/H/L empty, beyond-last, tied timestamps; S/L harmless unknown query fields | Exact count/page/pageNum retained; beyond-last records[]; stable ID tie-break, no duplicate page membership. Unknown S/L keys ignored, not filters. | PASS |
| H12 | X INVALID without source evidence in planned/scanned populations or selected L page | Existing500 fail-closed, never zero success. Unaffected page alone does not prove complete history. Keep negative fixture separate from R/W. | PASS |
| W01 | Fresh W1 via WI then U; inspect response and persistence after each | Every bundle success, stock0->10->0; IN_STOCK->QR_GENERATED; IN milestone Full->Not Started. Original unchanged, compensation OUT links original, H retains2 originals only. Zero BC outboxes. | PASS |
| W02 | Fresh W2 via WI/WO/WI/U(latest IN); read QL/QD/H after each | Stock0->10->0->10->0. IN milestone remains Full after OUT and latest-IN undo (first IN still qualifies); OUT remains Full. H6 originals, all5PCS, compensation absent. Zero BC outboxes. | PASS |
| P01 | Inspect app DB columns/FKs/indexes/version/UTC session; count and bounded sample INVALID lacking source evidence | Record deployed facts, not model assumptions. Separate known negative fixtures from pre-existing legacy gaps; no inferred/backfilled dates. Gaps block affected history acceptance. | PASS |
| P02 | Capture actual SQL/bound inputs for QR filtered/unfiltered page/count/aggregate and report summary/page/count/enrichment | Confirm bounded query budgets: QL3/QD2/S1/L3 data SELECTs, empty-page QL/L2; exclude auth/config reads. No per-record reads. Capture using existing safe instrumentation only; unavailable capture=BLOCKED, reconstruction explicitly labeled. | PASS (LOCAL) |
| P03 | Ordinary EXPLAIN actual captured SQL: one-day/max3-month, all QR status variants, page sizes10/100 | Record key/access type/estimated rows/temp/filesort and cardinality. No ANALYZE, instrumentation changes, indexes or rewrites without approval. Small fixtures do not establish production performance. | PASS (LOCAL evidence only) |

Existing support-case detail: [Scan History](scan-history-local-live-testing.md),
[Undo](stock-movement-undo-live-testing.md). Prior results do not pass this run.
Excluded: real adjustment/export, worker/BC, FE/browser, PDF, concurrency/load,
deliberate service outage and global sync/backfill. Record acceptance gaps, not fake PASS.

## Live Evidence

- [x] C01-C04: authentication, permissions, scope and read-side-effect checks.
- [x] H01-H12, including H04a/H06a: business rules, validation and historical cases.
- [x] W01-W02: real LOCAL stock IN/OUT/undo and persisted state.
- [x] P01: deployed schema/indexes and sampled historical evidence coverage.
- [x] P02: complete actual SQL capture and exact per-endpoint query budgets.
- [x] P03: ordinary EXPLAIN on captured SQL for the small LOCAL dataset.
- [ ] Representative-volume performance acceptance (not established by P03).
- [x] FE source/contract handoff accepted; permanent BE/FE documentation synchronized.
- [ ] Detailed browser/integrated runtime acceptance (QA track; not implied by source handoff).

Executed 2026-10-23 (Asia/Jakarta). 23 case groups PASS on LOCAL, including the
SQL follow-up below; production-volume performance remains unverified.
These are agent-executed checks, separate from owner-run build/automated tests.
No application source, schema/index, worker, global config or existing business
rows changed. Only this marker's data/roles were created or modified.

### Target And Results

LOCAL-only config and listeners verified; DB selection matches access file.
API healthz/readyz/version200; readiness DB/Redis connected. API node PID42048
uses relative dist/app.js, branch/commit unknown; latest worktree confirmed by
owner. Fixture login, permissions, timestamps and real stock persistence prove
observed API/DB linkage. Disk RBAC=true and APP_TZ=Asia/Singapore align with cases.
DB inspection session=SYSTEM/+420min; fixture timestamps were explicit UTC, and
API UTC values were checked, not inferred from DB NOW().

| Case | Actual evidence |
| --- | --- |
| C01 | All10 no-token/invalid-token variants401; final envelopes contain message, no data. |
| C02-C03 | 30 role/endpoint combinations + report stock-in403; exact persisted permission sets verified. Own self10 events, foreign403; All selected user10. H/S/L query privilege injection403. |
| C04 | Fixture stock/batches/bundles/ledger/details/outbox snapshot unchanged across successful/denied GETs. Final task outboxes0; namespaced export queue complete SCAN (5 keys) found task jobs0; no queue writes/consumption. |
| H01-H03 | Initial7 batches: FULL2/PARTIAL1/NOT_STARTED3/N/A1; pageSize1 count before paging; all7 detail/list counters agree. Five bad QR queries422, absent UUID404. Period invalid21/page invalid3 all422; six valid boundary variants200; defaults1/10. |
| H04/H04a/H06a | R oracle exact for D1/D2/D3/D4/range; partial3/1/2/33.33; empty/all-invalid count2 with summary0/0/0/null. Explicit summary before/after pageSize1/100 identical. |
| H05-H06 | MIX repeat IN/OUT deduplicated; MISC ORDER_ITEM/MANUAL/REPACKING and mismatched refs excluded from milestones. REP original5/25PCS -> valid4/20PCS Full + invalid1/5PCS; RESULT0/1. Source-only/undo-only/OUT-only dates exclude source. |
| H07-H08 | UNDO exact midnight excluded from previous cutoff; NA source exact midnight tested using Etc/GMT+2. MID parent SG Feb18 23:59:59, bundles Feb19 00:00:01: Feb18 P2/S0 vs Jakarta P2/S1. Default matches SG. Second MID IN exactly Feb20 00:00:00 excluded Feb19 and included Feb20; older result stable. |
| H09-H10 | MIX original3/23PCS, valid2/12, invalid1/11, IN2/12, Last Scan04:00Z. HIST snapshots5/7 despite live99, original retained after undo/invalidation, null actor retained. Task product soft-delete preserved H/L rows; restored in finally and rechecked. |
| H11-H12 | QR/H/L empty and beyond-last totals correct; tied L IDs descending; unknown report filters ignored. BAD summary/list500 expected; normal Feb02 remains150%. |
| W01-W02 | Per-bundle SUCCESS, item balances and statuses verified each step; original rows unchanged; compensation detail membership/PCS/reason/note verified. W1 0->10->0, IN2->0. W2 0->10->0->10->0, IN/OUT2 remain after latest IN undo. H has8 originals at5PCS, no compensation; report W1 IN0/W2 IN2. |
| P01 | MySQL8.0.24; columns/FKs/indexes inspected. Pre-fixture INVALID16/missing source0; undo-before-original0/source-before-bundle0/undated source0. Final only missing-source row is known BAD fixture. This is sampled rule coverage, not proof of every legacy semantic. |
| P02-P03 | Follow-up completed:21 GET variants, exact query budgets,53 ordinary EXPLAINs on complete logged SQL. LOCAL evidence accepted; production-volume performance NOT established. |

### Interruptions And Retests

- Initial fixture command was rejected before execution by the security reviewer.
  Owner then explicitly approved exact LOCAL roles/accounts and dataset; insert
  committed. No workaround, shared role edits or pre-approval inserts.
- Initial writer preflight query joined outbox sourceId to CAST(movement.id AS CHAR)
  and failed on mixed collations. Both W items still stock0/movements0. This was
  inspection SQL, not an application failure. Replaced only inspection query with
  bound movement-ID strings; read check passed, then W01/W02 passed. No DB collation
  or application fix.
- Redis warned that its local default user did not require the supplied password.
  No credential value logged, ACL/config change or remote use.

### Retained Manifest

Marker: `PL300-LIVE-1023-08ddd6`. Product: `622273eb-66dc-4337-9609-214bbcfeaa6f`.
All role names/emails start with marker; email pattern `<marker>-<key>@example.com`.
Normal login uses private LOCAL internal password; never copy it here.
No Admin/shared role edits. Exact permissions (prefix `inventory.`):

| Key | Account ID | Role ID | Permission suffixes |
| --- | --- | --- | --- |
| qr | 16dbd148-534c-477a-93b5-b941596a08d3 | 230088be-cdf3-4dd3-a2be-0eee9f9d93f3 | qr_batch.read |
| report | a989ef92-bc8e-4368-87ce-c2bb28156fb3 | 5973b5dc-4654-4f99-ae59-1875428a952a | stock_report.read, item.read |
| all | 69a68c64-a6c4-4603-b88c-5d317e2f7429 | 75db00e1-7ddf-4408-8840-c0bee3b704fd | scan_report.read_all |
| own | 26edfef6-56c9-4ce8-a21c-7a498b5c9aea | 52f3f76d-aed3-4a65-8dd8-a2da003ab674 | scan_report.read_own |
| none | 48f1fdbb-064d-43cc-bb37-7676e39af1a1 | 000d5b66-138c-40e9-b119-f5ddff177fb3 | None |
| operator | 4f2420a7-849f-4a99-91b4-ccf49744f33e | 2d76362e-2d08-4adf-b256-7f336b1b2fc3 | qr_batch.read, item.read, qr_bundle.read, scan_report.read_own, stock_movement.read, stock_movement.stock_in, stock_movement.stock_out, stock_movement.undo |

Batch/item/bundle IDs (bundle order matches suffix1..N in bundleCode).
Batch codes are `<marker>-<key>`. Initial QL count7 was before edge inserts;
final marker count15, so do not replay the old count7 assertion on retained data.

| Key | Batch ID | Item ID | Bundle IDs |
| --- | --- | --- | --- |
| A | c3eeafa4-7be1-44e9-8635-c5da26cea483 | bdff1125-c1bb-440f-b88f-2379ff617961 | 6a7aaf5b-b15a-4edd-a83c-ad7a2e787669, 41894a79-ccee-4ae1-99fa-22df4cf3447d, 96560625-779e-4ea6-a2bb-97281da17a31, 737636b7-212f-457d-81e4-1d485665c4dc, 449abc58-0495-44a6-bbb6-d260a2e53aeb |
| B | e51f4184-1444-4e9e-a776-1cee3af63a91 | b72a424e-1836-409c-bb0f-24842ef06fbd | 356c5220-5549-4de0-9d5d-9db024fe7f00, 65d22b92-e561-4b2f-beb6-f16b7e9453c7, 2fd414a8-9ba1-4ae0-9079-acfc36a04470, 585e6c35-4bf3-435b-84b9-23d58a17da8a |
| PART | 18ac996b-3094-452e-b11f-2a02b5212f4a | 7f87e6f0-922d-4363-aa5e-557fd8e3dea8 | c734fb91-3761-4c12-b133-85b1b3c9f8bf, b3421252-80cd-4b93-8c5d-cab6449e19f4, b9b1bd40-b93a-4cec-815f-e0b011e05406 |
| EMPTY | 8e944c81-bf01-415b-896c-33d94c1eb1e9 | 08c7a623-e995-417d-99c8-861bb8c95114 | None |
| NA | 810aeec9-aac1-409a-af79-035ed7fbcc70 | 22545136-f616-4e3b-8973-f0c6be0ea61f | bdad1897-bebb-4709-804e-27bfe54ab365, 7a5975dc-8d47-4244-a24e-ae4798039f09 |
| W1 | 49c535a7-e9b8-48bf-b93f-c99908ffe577 | 9b61e1d9-2d4e-441d-9c6b-f097737431f9 | 5aa41c50-fbde-44d2-b678-c4409bce25a7, 10926d83-0fd4-445c-b109-c6623e6d1d33 |
| W2 | 8ef04f16-7ece-4510-bcb5-5d1afc75a9da | d7926b20-94e9-4dda-801c-2a1b12298266 | ea662489-5e08-4946-bffe-31b9a000f51e, 3c4ebef5-6a87-46cd-83f9-d64d1ef50c0a |
| REP | ab2a2036-a225-44ae-b258-1d17821fac3d | bc63ddd0-5f12-4c43-8f56-4d920eccfd9a | faf2a321-1d17-45c3-b963-15fbaf0ebc79, db96188d-4ad7-45bc-9d62-17e840f86795, fc6ffc4a-ebef-4fc3-9ba6-1523df05144c, 094bf1e7-3026-46dc-91aa-89423cddbe60, f23e4f3e-96ee-4237-81e5-bc3b40aa8d60 |
| RESULT | 1f7eff49-8986-4a00-8109-6ce1d7c1a701 | cb30a0d9-c3bd-4a1d-883c-39d072a57530 | 4897dbed-e965-4e9b-a754-537b03ff305d |
| UNDO | 690994aa-2b63-4f83-be16-47b822734637 | a0c6af62-fd5e-49e4-843a-5cde1e813ab2 | b3d1a818-e7e6-4e2e-817a-3b578c737e23, 8042bff5-15b3-4708-ad86-ccb1e892d831 |
| MID | 167a3d7e-d5b6-455d-818e-50dd4c91a52a | 441aff52-4ca4-4fe0-bf00-7884ba2d47d9 | daaacca2-1a26-4090-8c8a-3c1be844f968, 7e855712-b396-436a-ad24-e48cc203a9df |
| MIX | 4fe5dbd3-3371-4656-8cc2-3b5fa58b2e89 | e4ae43cc-5f89-4fbc-9e5d-e6f083ab9813 | b99f21da-30a9-438f-85c6-b70cb16338de, fd6c81af-da61-43b3-a955-da92c6ebd933, 0a9f6cba-9dec-493a-9ff4-a95dd39165f6 |
| MISC | 1652a487-a80a-4d1b-bf34-87f83da76f49 | 0be8d2bc-f816-4ea3-95e3-0fe9969f2862 | 203e3793-7575-4292-a865-682ec622d16c |
| HIST | 7c331199-af7e-4ca8-84ad-bdb2b3a7fbae | f3a8ef25-256a-4204-82a7-00173cc3fa2e | 6494ad41-dc74-4492-8efc-f74da33bfd70, ed178d02-5372-494c-89f7-0ded2f1335cf |
| BAD | c9381bbc-58a0-44af-9c5a-248494e22b89 | 3add48dd-27cf-4f90-93c0-5df557236399 | 305c5620-220b-410e-9b7e-b6ff59693d9a |

- Task movement IDs126..159; task detail IDs194..246, no other IDs touched.
- Initial R movements: A126/128, B127/129; PART130. NA source c760b100-aa16-44b4-969c-01b8b7ea31f0.
- REP IN131, adjustment OUT132; source e07d77ba-49aa-4eb3-ae21-01aad6a77a33; separate RESULT created Feb12 (synthetic read fixture, not adjustment writer proof).
- UNDO original133/compensation134; MID135/159 (second exact-midnight IN).
- MIX IN136/OUT137/re-IN138, adjustment OUT139; source 6bcf1c73-5fab-4c07-9d6c-458d7ecfdda1.
- MISC140..147 are excluded-reference/mismatched-batch variants.
- HIST148/null actor,149/original7PCS,150/undo,151/adjustment;
  source 92bf23d5-4660-44d0-aa56-91966b8093f8. Live PCS99 is intentional drift: use H snapshots,
  not this dataset as a normal PCS/report oracle.
- BAD152 has INVALID without source evidence: Mar01 report500 is expected.
  Reruns spanning Mar01 must account for this retained negative fixture.
- W1 IN153/undo154; W2 IN155/OUT156/re-IN157/undo158. Codes MOV-2610-00079..00084.
  Both final stock0/QR_GENERATED; W1 milestones IN0/OUT0, W2 IN2/OUT2.
- Final total DB rows: batches115/bundles319/movements156/details245;
  task rows15 batches/35 bundles/34 movements/53 details; task BC outboxes0,
  task export jobs0. Product restored, no cleanup; normal fixture data retained for FE.

### SQL Follow-Up: Capture Gate Resolved

Owner enabled existing DB_LOGGING=true, DB_SLOW_QUERY_LOGGING=false,
LOGGER_LEVEL=debug, console output, and restarted BE with Tee-Object into
tmp/pl300-sql.log (UTF-16LE). Readiness200 confirmed DB/Redis connected.
No agent config change or MySQL instrumentation change. Keep the raw log private
and uncommitted; restore normal owner logging after capture.

Executed 21 sequential GET variants with dedicated QR/report actors:
QL All + four statuses, each size10/100; QL empty; QD A; S day/max/empty;
L day/max/empty each size10/100. Day=2031-02-02; max=2030-11-01..2031-02-01;
empty=2031-02-03; timezone defaults Asia/Singapore. QL search uses the retained
marker (empty uses PL300-LIVE-NONEXISTENT). All21 returned200 and exact query
budgets matched: QL3, QD2, S1, L3, empty QL/L2. Auth/config SELECTs excluded.
Captured SQL has rendered inputs, not reconstructed placeholders. Ordinary
EXPLAIN succeeded for all53 business SELECT occurrences (499..3478 characters).
The log contains54 complete business statements including the initial summary probe.

Observed plans: QL page uses filesort; batch ALL estimate114. Report candidate
page/count uses UNION temporary, page filesort, batch ALL estimate114 and movement
ALL estimate149. Enrichment uses bundle batch_bundle_code range/ref (day9/max5),
detail bundle_movement ref, movement PRIMARY eq_ref, undo unique eq_ref,
source/evidence QrBundleId ref; derived grouping also uses temporary. Report
summary likewise scans batch/movement with indexed bundle/detail/evidence joins.
These supersede the earlier four-plan-only observations below. Actual stored
cardinality remains115 batches/319 bundles/156 movements, not optimizer estimates.
No ANALYZE, load test, index or rewrite. Small-data scans/filesort are evidence to
revisit with representative volume, not proof of a defect or production readiness.

Summary day remained4/6/0/150; max5/0/5/0; empty0/0/0/null. L day count2,
max count1, empty count0; page sizes did not change query budgets.
Example complete actual enrichment SQL SHA256:
e4caa4746ab4c45879768718ae8b3ad52d3c5f1a47914c46b1f6d2dad4f4453e
(3398 characters, max-period size10/100). No business writes in this follow-up.

### Initial SQL Evidence (Superseded Capture Limitation)

Capture used existing performance_schema.events_statements_history; current/history
enabled, history_long disabled. SQL_TEXT and digest limits are1024. No setting
changed. QL page and QD statements were not fully classifiable/captured; do not
infer missing statements mean zero reads or certify live query budgets.

Actual request variants: QL All and all4 status filters (size10; Partial size100),
QD A, S/L Feb02 (L size10), S/L max calendar range2030-11-01..2031-02-01
(L size100). S captures1 statement, L3; most SQL_TEXT truncated. Rows examined:
S day265/max251; L day page4/count2/enrichment8, max2/1/1. These are tiny LOCAL
samples, not production performance. No full SQL reconstructed or mislabeled actual.

Ordinary EXPLAIN executed only on these4 complete actual statements:

| Actual statement | SQL SHA256 | Plan summary |
| --- | --- | --- |
| QL All count,498chars | 40cbe11ac623c37dca71532c489982147b3604a59574f2229243d655d1db2822 | batch ALL est115; Item/Product PK eq_ref |
| QL N/A count,769chars | 46151f487f3365a54521ab0bbc8dee5c06481ac3e5464dc0f98dc83dd5427385 | batch ALL est115; bundle ref + materialized ALL est319; PK display joins |
| Partial page aggregate,1011chars | a4ebe650316f8ee7008782aa9971d5f4fe79bfd38aa9661a61e6789084190b34 | batch_bundle_code range est5; detail bundle_movement ref; movement PK; undo unique eq_ref |
| N/A page aggregate,1011chars | 59cbba3ceefb9f94c6cffd2ff81323c142b57571ec621b5221305ab58bd8b5b1 | same existing keys; bundle range est3 |

At this initial capture stage, no temporary/filesort was reported in these4
plans; full page/sort/report plans were unknown. The completed SQL follow-up
above supersedes this limitation and records temporary/filesort observations.
No ANALYZE, index proposal or structural rewrite. FE/browser acceptance is separate.

Disk provenance (SHA256; running cwd remains owner-confirmed):
- Summary TS: cdf85ea7a057613fc1532782c5918c28e9b27be859e0204dd2d4e12e0c4a2b46
- List TS: d979eac7bc5345ebc2afc7ff79eff37c12d3e871cc342f439eff83679ec83164
- Summary dist: 735f087aebc49c28766cddb9a9acdb31a5376fec6d3b3ef6399359c5cfc855ac
- List dist: 475cf575b0d4860f967d40ddc0e2547b47859e090b26d22b1165b5a9aba5955d

## Evidence And Handoff

### BE Command Results, 2026-10-23

Target: `worktrees/backend-PL-300`, branch
`feat/0-production-planning-stock-report`, base HEAD `027011c` plus the working
tree changes. This identifies source context, not a verified running process or
database endpoint. No credentials or unverified host/database names are recorded.

| Check | Status and evidence |
| --- | --- |
| Existing migrations/test DB setup | Owner-reported PASS. Initial supplied log shows test:setup completed existing migrations; no PL-300 schema migration was added. |
| Build | Owner-reported PASS for latest source. Separate no-emit typecheck not reported. |
| Focused unit tests | Owner-reported PASS after fixes. Initial supplied log had 11 files / 240 passing tests; those are historical counts, not asserted totals for the final rerun. |
| Focused integration tests | Owner-reported PASS after fixes. Initial supplied log had 12 passed / 31 failed due to SQL alias syntax; that failure is superseded by the owner's later PASS confirmation. Final rerun counts/log not supplied. |
| Swagger | Owner-reported PASS; static inspection confirmed six shared schemas match generated OpenAPI. Internal query fixes do not require regeneration. |
| Scoped source review | Executed: read-only code/contract/diff inspection. Query typing, SQL alias, midnight creation and candidate simplifications fixed; no open Critical/High/Medium finding from that review. |
| Agent build/test/migration/generator execution | Not performed; commands are owner-run. |
| Live API, app DB schema/history/indexes and EXPLAIN | Agent-executed LOCAL cases and persistence PASS as detailed above. P02-P03 capture/ordinary EXPLAIN completed on small LOCAL data; representative production performance not established. |
| FE source/contract handoff | Accepted by main/BE, 2026-10-23: static BE/OpenAPI/generated SDK/FE mapping, permission, timezone, debug and cache review; no application code change required. Source acceptance, not browser execution. |
| FE build/typecheck/general manual test | Owner-reported PASS, 2026-10-23; no final per-case browser logs supplied. |
| Detailed browser/integrated runtime acceptance | NOT RUN; use the separate FE browser checklists. Deferred recovery/revocation variants remain deferred. |

The latest PASS confirmations cover the updated source including midnight and
candidate-equivalence regressions. Source changes preserve stock writers, query
budgets, HTTP contracts and legacy invalidation guards. Performance gains are not
measured at production scale. Source handoff/docs integration is complete; next:
separately authorized detailed browser acceptance and representative-volume
performance review. No rerun of already-passed owner commands requested.

Record each result as Executed, Owner-reported, Pending or Skipped, with target,
revision, command/case, expected/actual result and relevant query provenance.
Retained app fixture IDs belong here after authorization; never copy credentials.
Keep this permanent checklist and its fixture/evidence sections. Main/BE accepted
the FE handoff and transferred remaining decisions/gaps to the permanent
[feature guide](../production-planning/README.md#fe-integration-and-maintenance);
the temporary implementation plan is removed. FE browser cases/results remain in
the separate FE repository's two `docs/testing/stock_movement/` checklists; do not
duplicate them here or treat source acceptance as their PASS.
