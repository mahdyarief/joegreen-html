# Real Production Planning And SO Monitor: BE And Worker Live Testing

Prepared: 23 November 2026. Status: SELECTED SCOPE ACCEPTED — selected BE/worker live scope and FE handoff are accepted; residual variants remain explicit.

## Current Selected Verification Disposition — 23 November 2026

- BE selected functional scope: PASS; this is not a production-scale or full-matrix claim.
- Worker W02 normal SO confirmation/readback: PASS for SO106 within observed evidence.
- Worker W09 normal Resource publication/status: PASS for run174; full-mirror effects are recorded and synthetic MBS7F92 lanes are unavailable.
- FE selected LOCAL E2E: handoff accepted; build/typecheck owner-reported PASS and responsive checks SKIPPED by owner instruction.
- FE lost Process response recovery: DEFERRED because safe LOCAL network interception/proxy is unavailable.
- Worker W03-W08/W10 and other unlisted fault, overlap, load and uncertain-outcome variants remain NOT RUN or outside the selected safe method.
- No QR generation, printing, stock, adjustment/undo, planning BC posting, production cutover or fixture restoration is included.

Owner authorized preparing this checklist and permits creating isolated LOCAL data and using suitable existing data. This does not authorize starting live execution: the owner must explicitly approve the checklist/execution and the intended targets must be verified first. No credentials, access-file parsing, API/DB/Redis connection, fixture or live test was performed to prepare this document.

## SO Selection - 24 November 2026

This additive verification scope is separate from the accepted initial real Planning/Monitor
revision below. Owner-reported FE typecheck/build PASS and focused BE automation are recorded below.
They do not establish browser, live query-budget or full-matrix acceptance.
Browser scenarios/results remain in the [FE QA checklist](../../../fe/docs/testing/stock_movement/production-planning-stock-report-browser-test.md#real-so-selection---24-november-2026).

Owner authorized LOCAL fixture discovery and data preparation/mutation. Executed
so far: Windows runtime (win32) outside sandbox, loopback DB/API connection,
SELECT discovery and authenticated GETs. Actual DB identity: localhost:3306,
db_joe_green, server Zeref; API target http://localhost:3000. Earlier sandbox
attempts timed out; the same LOCAL checks succeeded outside sandbox. Credentials
and tokens were not printed or persisted. No fixture/business data was inserted,
updated or deleted; no Save/Process/Delete, worker, BC, QR or stock operation ran.
These statements describe initial discovery only; the subsequent T0 setup and
owner runtime confirmation are recorded below. Discovery is not B4 acceptance.


### SO Selection Automated Verification - 24 November 2026

Owner-reported: BE build PASS; three focused unit files 52/52 PASS; combined
integration 106/106 PASS (98 dropdown + 8 saved reads), two files, no skips.
Standalone BE typecheck was not separately reported. FE build/typecheck after
debug alignment and prototype-route cleanup are owner-reported PASS.
Swagger/SDK generation was owner-run; generated contracts were source-reviewed.

The first integration attempt failed setup on a duplicate truck size/load tuple;
eight saved-read cases were skipped, not passed. The suite was corrected to use
its existing SELF_COLLECTION fixture path with shared beforeAll setup instead of
an unnecessary truck/upload. Owner rerun at 14:24:45 (as printed in the output)
passed 106/106 in 85.07s. This supersedes the setup failure only for that run;
no exhaustive suite-order result or agent automated execution is claimed.

Retained targeted owner commands (not a request to repeat passing checks):

```powershell
yarn test:unit tests/unit/usecases/productionPlanning/planningSalesOrderCandidates.test.ts tests/unit/usecases/productionPlanning/planningCandidateHttp.test.ts tests/unit/middlewares/planningPermissionBoundary.test.ts
yarn test:integration tests/integration/usecases/dropdown/dropdown.test.ts tests/integration/usecases/productionPlanning/planningSavedReads.test.ts
yarn build
```

Run integration commands only against the verified isolated LOCAL test database;
setup cleans test tables. Owner runs builds/tests/generators/server lifecycle.
Historical owner command output was reviewed from worktrees/run_test.txt; the
counts above are the durable receipt, not a dependency on that temporary log.

### Selected API/DB Cases

All unexecuted variants remain NOT RUN. Follow the current OpenAPI rather than
copying its schemas here. Supporting reads require authenticated INTERNAL access,
without a new candidate or Monitor permission. Existing writer rules remain.

| ID | Priority | Scenario / expected result | Evidence status |
| --- | --- | --- | --- |
| LS01 | High | Candidate NORMAL deliveryStartDate <= productionDueDate; URGENT >, including equality. Current order_confirmed plus outstanding PANEL required; fully planned excluded. Monitor timestamp eligibility is distinct. | T1 selected PASS: normal17/urgent7, equality/start-not-end, legacy NULL included, sent/cancelled and exhausted fixtures excluded. See T1 receipt; not an exhaustive status matrix. |
| LS02 | High | Search Order ID/Customer PO, blank trim, defaults, deterministic page order, correct counts, empty/out-of-range pages; visible counts include all PANEL lines and exclude ACCESSORY. Missing Project/Customer returns nullable labels without dropping an otherwise eligible SO. | Selected PASS: T1 read/count/nullable cases and T4 live mixed PANEL/ACCESSORY exclusion; temporary line removed after check. Focused automated evidence remains separate. |
| LS03 | Critical | Missing/invalid auth and external denied; internal supporting read does not require Monitor grant. Invalid/missing dates/mode, search >150 and unsafe pagination follow existing 401/403/422 contracts without business writes. | T1 selected PASS: cookie-free401, external403, zero-grant INTERNAL candidate200 vs protected403;13 invalid-input groups422,150-char boundary200. No exhaustive permission/action matrix rerun. |
| LS04 | High | Edit current.salesOrders contains unique saved SO IDs/current nullable dates/code; WITHOUT_SO-only returns []. Saved sources/qty retained despite changed eligibility, no new header lookup. | T1 selected PASS:23 unique current facts match DB; WITHOUT_SO []; null Customer code; changed status/date retains saved qty and reports Reset. Both T0 Drafts restored ready/v1. Live query budget and FE hydration remain separate. |
| LS05 | High | Candidate <=3 data SELECTs, empty page2; aggregate visible IDs only. Edit remains5 data SELECTs. Generic/prototype dropdown and Monitor unchanged. | T4 selected PASS: emitted SQL3/2/5, aggregate IN matches visible10 IDs, ordinary candidate EXPLAIN and supporting dropdown/Monitor regression smoke. No production-scale claim or new index. |
| LS06 | Critical | Selected SOs pass existing Draft/Process validation; Draft reserves nothing; Process increments selected PCS once. Revalidate changed remaining/status; Processed immutable; no QR/stock/BC side effects. | T3/T4 selected PASS: browser legacy Save, journey Save/reload/Process, graph/counter/side-effect reconciliation; insufficient remaining409, unconfirmed400, Processed Edit/PUT/DELETE409. Uncertain-response/forced races not reopened. |

Execution scope: LS01-LS05 target the changed reads. LS06 is a selected writer
regression using the FE Save/reload/Edit/Process journey and its DB reconciliation,
not a duplicate full lifecycle run. Existing automated validation/query-budget
evidence need not be rerun solely for documentation cleanup. Keep live SQL capture
and ordinary EXPLAIN separate from functional results; if unavailable, record the
gap explicitly rather than making it an implied PASS. No new load/fault campaign
or automatic reopening of historical cases is required by this adjustment.

### LOCAL Fixture Manifest

Observed on 24 November 2026. At cutoff 2026-11-25, NORMAL count13 supports UI
pagination at pageSize10; URGENT count2. Discovery requested pageSize100 solely
for this bounded inventory, not as a change to the reviewed UI page size.

| Existing fixture | Current use / limit |
| --- | --- |
| SO103/104 BS7F92-TAIL-A/B; SO101/102 BS7F92-DETAIL-A/B | Confirmed, delivery start 2026-11-25, Partial; equality and metadata/selection reads. Preserve existing allocations. |
| SO99 BS7F92-MIXED | Confirmed, delivery start 2026-11-25; one Full and one Not Planned PANEL line. |
| SO97 BS7F92-LEGACY | Confirmed, delivery start 2026-11-25, Not Planned; firstConfirmedAt-null fixture, eligible for this selector. |
| SO95/96/98 and SO105 | Fully planned baseline; absent from candidate inventory. No counter mutation. |
| SO100 BS7F92-NULLVOL | Not Planned with intentionally invalid volume; negative fixture, not a successful Process source. |
| SO45 and SO106 | URGENT at this cutoff. Discovery used read-only references; SO106 has BC history and is not a mutable negative fixture. Never retry its outbox or synthetic QA SO67. |
| PP-2611-00023 / 01a207d8-ec7a-7248-8182-7f25b9826f4f | Edit-data GET200, requiresReset false, current.salesOrders length2; saved SO hydration baseline. |
| PP-2611-00013 / 01a206c2-03c2-7189-a461-b5cd7e93a72d | Edit-data GET200, requiresReset true, one saved SO. Do not silently restore unavailable synthetic Lanes. |
| PP-2611-00027 / 01a208d6-a1e5-75ab-b3f9-b49d4db9ceae | Edit-data GET200, requiresReset false, no saved SO; Without-SO-only baseline. |

Initial discovery found only15 eligible SOs across both modes. The20/>20 fixture
gap is now closed by the T0 receipt below; the original discovery inventory remains
historical baseline. Retain existing fixtures; no broad cleanup, sequence reset,
shared-role change or silent restoration is implied by fixture authorization.

### T0 Fixture Setup Receipt - 24 November 2026

Executed T0 setup under owner LOCAL fixture authorization. Owner confirmed the running
BE uses the latest checkout/build/restart after B1. Windows listener PID20020 runs
node dist/app.js; /version environment development, commit/branch unknown. Runtime
checkout identity is owner-reported, not proven by version metadata. /healthz and
/readyz returned200 (DB/Redis connected); seven planning/firstConfirmedAt migration
identities are present and repository RBAC_ENFORCEMENT is configured true. Actual
permission-denial behavior remains T1 verification, not an inferred authorization PASS.

Marker/search: **LNY24-052042**. Task SO headers/lines were inserted directly in one
LOCAL transaction using complete SO103 fixture relationships/snapshots; this is QA
fixture setup, not normal approval or BC-confirmation evidence. No approval, worker,
BC or outbox action was invoked. Templates and shared masters were not mutated.

At cutoff2026-11-25, marker-filtered candidate GET200 returned NORMAL17 and URGENT7.
Two negative-status fixtures were excluded. Main23 fixtures cover16 normal/7 urgent;
the additional confirmed legacy-null fixture is normal. Each line starts ordered8,
planned0, remaining8, length2250mm, width760mm, dry79, XS100/64, density2370.

| SO ID | Code | Status | Delivery start/end | Line UUID |
| --- | --- | --- | --- | --- |
| 107 | LNY24-052042-01 | order_confirmed | 2026-11-25 / 2026-11-25 | 2d2be378-66d8-4a2d-8b9a-295448e6f2b5 |
| 108 | LNY24-052042-02 | order_confirmed | 2026-11-25 / 2026-11-25 | 26058b2b-9172-417d-8dc1-fd513344253d |
| 109 | LNY24-052042-03 | order_confirmed | 2026-11-25 / 2026-11-25 | dc1045c6-9aba-42bc-9ff1-a19c1c426c14 |
| 110 | LNY24-052042-04 | order_confirmed | 2026-11-25 / 2026-11-25 | db703f96-9d98-4144-b30b-d6259c13dece |
| 111 | LNY24-052042-05 | order_confirmed | 2026-11-25 / 2026-11-25 | fb677597-1d13-4de1-b17e-7335a8602296 |
| 112 | LNY24-052042-06 | order_confirmed | 2026-11-25 / 2026-11-25 | 856b922e-8470-44e2-84b0-c9ce160fa202 |
| 113 | LNY24-052042-07 | order_confirmed | 2026-11-25 / 2026-11-25 | b041bf16-2cee-4a89-8627-968b0c43b5d3 |
| 114 | LNY24-052042-08 | order_confirmed | 2026-11-25 / 2026-11-25 | 959e9511-2a4d-4595-8333-7c2d1ed5ad51 |
| 115 | LNY24-052042-09 | order_confirmed | 2026-11-25 / 2026-11-25 | d31189a7-75ee-4ea8-863d-0f3061e4bb62 |
| 116 | LNY24-052042-10 | order_confirmed | 2026-11-25 / 2026-11-25 | 4323b3c4-db65-4732-ba92-ba14ec48a16e |
| 117 | LNY24-052042-11 | order_confirmed | 2026-11-25 / 2026-11-25 | 252357ae-80e6-4ee5-af59-7f21f693d881 |
| 118 | LNY24-052042-12 | order_confirmed | 2026-11-25 / 2026-11-25 | 28b29437-8cc5-4d6c-a53c-2087b1c74603 |
| 119 | LNY24-052042-13 | order_confirmed | 2026-11-25 / 2026-11-25 | 4effc989-aa6e-4a9b-a59e-002b32f7f07d |
| 120 | LNY24-052042-14 | order_confirmed | 2026-11-25 / 2026-11-25 | 06bbbbbd-1f75-496a-8078-5223a00ef869 |
| 121 | LNY24-052042-15 | order_confirmed | 2026-11-25 / 2026-11-25 | 5fd34feb-11e5-4849-897b-eb915d64e0ef |
| 122 | LNY24-052042-16 | order_confirmed | 2026-11-25 / 2026-11-25 | 24a0c650-3cad-4d35-a66e-ec5223db1ac1 |
| 123 | LNY24-052042-17 | order_confirmed | 2026-11-27 / 2026-11-30 | 70a5e131-00ed-40e4-95da-061e9ba17fdc |
| 124 | LNY24-052042-18 | order_confirmed | 2026-11-27 / 2026-11-30 | 42667954-6141-43a0-bdef-2cbe310af8b5 |
| 125 | LNY24-052042-19 | order_confirmed | 2026-11-27 / 2026-11-30 | 97823760-b123-4cf9-84d4-629665327204 |
| 126 | LNY24-052042-20 | order_confirmed | 2026-11-27 / 2026-11-30 | 70a5dc8b-a6b3-4016-9715-a0529b10dacf |
| 127 | LNY24-052042-21 | order_confirmed | 2026-11-27 / 2026-11-30 | 1d99e244-bf24-4235-8e24-1f1f0396b71d |
| 128 | LNY24-052042-22 | order_confirmed | 2026-11-27 / 2026-11-30 | c24c0174-baec-48f0-a385-759144027c3e |
| 129 | LNY24-052042-23 | order_confirmed | 2026-11-27 / 2026-11-30 | 2cee809c-2895-4471-8f28-10c7aabdf989 |
| 130 | LNY24-052042-24 | order_sent; firstConfirmedAt NULL | 2026-11-25 / 2026-11-25 | 906cbab5-2b57-42c6-bbbf-1aac61bd0462 |
| 131 | LNY24-052042-25 | order_cancelled; firstConfirmedAt NULL | 2026-11-25 / 2026-11-25 | 9d7f1518-7cb7-4f11-b818-d7aea4cc686f |
| 132 | LNY24-052042-26 | order_confirmed; firstConfirmedAt NULL | 2026-11-25 / 2026-11-25 | 9112998a-4e15-4e98-ab01-448a9c9b46a0 |

Shared read-only references: Project 18326e70-08b8-432a-af85-de1012a8602e, Product d329884f-4900-43a2-bf6f-9589a224e9ae (BS7F92TAIL), actor 019ff149-224e-7080-ab8f-e2a2a3dd2dbb.
Yard 01a1f885-e2f1-717f-81d1-c43ebd94cc68; configured lanes:

- M1-01 / 50d16c84-ca85-40d8-937f-9d5177a3778b / 100000mm.
- M1-02 / 132235e6-67db-4d76-8c25-b8f2a0dc0d48 / 100000mm.
- M1-03 / ec78dc3d-0420-4452-9a67-c109e75ccd5e / 100000mm.

Two DRAFTs were created by actual POST /v1/production-plannings (201), not by SQL
graph insertion. Subsequent Edit-data GET200: requiresReset false, counts23/2.

| Purpose | Planning ID/code | Saved baseline / independent oracle |
| --- | --- | --- |
| legacy23 | PP-2611-00028 / 01a20c98-ce08-7511-9bb2-a2b067d41681 | v1; 23 SO; 92PCS; 23 bundles; 207000mm; 5.244000m3 COMPLETE |
| journey2 | PP-2611-00029 / 01a20c98-ceee-7050-bd06-ad1f6c4257a1 | v1; 2 SO; 8PCS; 2 bundles; 18000mm; 0.456000m3 COMPLETE |

Legacy23 uses SO107-129, fourPCS each, allocated across M1-01/02/03 as11/11/1
bundles of4PCS. Journey2 uses SO107 and132, fourPCS each on M1-01. The overlap is
intentional: both Drafts reserve nothing; later Process of either consumes4/8 PCS
on SO107 and leaves4 for the other. Reconcile/recheck before testing the other Draft.
Do not run Process in preparation or assume these current facts survive later tests.

Executed DB reconciliation: source/bundle sums match both independent oracles; all
physical bundle codes and Process key/hash/processedAt remain NULL. All26 SO lines
still total208 ordered/0 planned. Item43531, QR batches115, QR bundles319, stock
movements156 and BC outbox36 were unchanged before/after setup. These global counts
support the observed quiet window; they are not causal proof under concurrent writers.
No existing SO counter, shared master or legacy fixture was modified by setup.

Fixtures remain retained for FE. T0 closes the20/>20 fixture gap only; it does not
establish FE/browser limit handling, Process acceptance, live query budgets or full B4
PASS. T1-T4 remain pending. No build/test/generator/migration or service lifecycle ran.

### T1 Read And Validation Receipt - 24 November 2026

Executed on Windows against the T0 loopback API/DB targets, following owner gas T1.
**33/33 selected live check groups PASS**; these are grouped HTTP/SQL probes, not
33 automated tests or33 total requests. No application defect was observed.

| Group | Observed result |
| --- | --- |
| Eligibility/date partitions | Marker normal17/urgent7 at Nov25; sent SO130/cancelled131 excluded, legacy-null SO132 included. Nov24 normal0/urgent24; Nov27 normal24/urgent0 although urgent end dates are Nov30. |
| Pagination/envelope | Default page1/size10/pageNum2, correct10 records; page2 seven; page3 empty with count17/pageNum2. Size1 and100 valid. IDs match createdAt DESC/id DESC; whole normal inventory count30 and IDs matched independent DB SELECT. |
| Search/counts | Exact Order ID and Customer-PO-only contains search return SO109; surrounding spaces trim. Blank search equals omitted. No-match returns records[]/count0/pageNum0. BS7F92 Full fixtures95/96/98 excluded; SO99 mixed counts2/1/0/1, visible fixture PANEL counters match independent DB aggregates. |
| Input validation | Missing date/mode, invalid mode/calendar/year0000/timestamp, page0/fraction/non-numeric, size0/101, unsafe page arithmetic and search151 all422 (13 groups). Search150 returns200/empty. |
| Authentication/audience | No token and invalid token each401 without cookies; ordinary customer login then candidate403. Real INTERNAL role with zero grants: candidate200, Planning List/Monitor/Edit-data403. This observes RBAC enforcement instead of inferring it from config. |
| Edit metadata | PP-2611-00028:23 unique SO entries exactly match DB current dates/code; saved qty4/reset false. PP-2611-00027 WITHOUT_SO returns[]. |
| Optional labels | On isolated T1 Customer/Project, temporary soft deletion produces candidate200 with nullable Customer/Project; SO remains present. Edit current customerRegistrationNumber is null. |
| Current status/date drift | Temporarily changed task-owned SO132 to cancelled with dates Dec1-2: candidate absent, Edit retains qty4 and reports Reset while exposing current dates. Restored original SO facts after case. |

Fixture setup retained for audit/reuse: INTERNAL no-grant account 6ecac3b2-1c5a-4555-b82a-60d2530c1116 / lny24-none-d8a44a@example.test on existing role 911a9ee8-9a3a-4f89-b75f-5ec3cd5ffc2e (BS7F92 NONE, zero grants). No role/grant was modified. Credentials/hashes/tokens are not included.
Isolated Customer 2c5ec3da-6bf2-4307-b02c-e03853a96b4b and Project 2618d523-ed6f-4990-9a35-9889a1ba0ede were inserted for nullable-label checks. They remain ACTIVE with deletedAt NULL; no shared master was soft-deleted. SO132 ProjectId was temporarily redirected to the isolated Project and restored to 18326e70-08b8-432a-af85-de1012a8602e.

Restoration verification: all26 T0 SO/line facts and both planning header baselines
match their pre-T1 values, including status/dates/ProjectId, quantities and versions.
Both PP-2611-00028/29 final Edit GET200: reset false, v1,23/2 SOs. Planning/source/
bundle, Item, QR batch/bundle, stock movement and outbox row counts match baseline.
Only the explicitly recorded QA identity/Customer/Project rows remain as new setup.
No Save/Process/Delete, BC, worker, QR or stock feature operation was invoked in T1.

Residuals: live ACCESSORY-mixed variant, emitted SQL budgets/EXPLAIN, full optional-
relation/validation/status permutations and race timing were not executed. Existing
focused automation remains separate evidence. T2 browser, T3 writer journey and T4
query/final reconciliation are pending. No new suite/build/generator/migration or
server lifecycle command was run. The earlier inventory SQL typo caused a read-only
parse error before setup; corrected scoped reads continued without business mutation.

### T3/T4 Journey And Query Receipt - 24 November 2026

Executed after owner instructed testing through completion. T2/T3 browser evidence
is in the existing FE checklist. All feature writer requests used localhost:3000;
DB reconciliation used db_joe_green on Zeref. No source fix was needed.

#### Writer Journey And Final Fixture State

- Legacy PP-2611-00028 was opened with23 SOs/qty4, reached Summary with Save/Process
  enabled, and was saved via browser PUT200 (request6565). It remains DRAFT/v2,
  92PCS/23 bundles/207000mm/5.244000m3. No SO increment from this Save.
- Journey PP-2611-00029 was edited in browser: SO107 keeps4PCS; SO132 changes4 to6.
  Auto Bundle/Lane were recalculated on M1-01. Save Draft PUT200 (11274), then
  reload restored4/6 without Reset; DB showed DRAFT/v2,10PCS/2 bundles/0.570000m3,
  null Process identity and both counters0. Slow4G browser observation showed
  form inert, date/entry controls disabled and saving status while pending.
- One browser Process PUT200 (12231) committed PROCESSED/v3:10PCS,2 bundles,
 22500mm,0.570000m3 COMPLETE. Processor/time and key/hash present in DB, without
  printing their values. Detail200 exposes canEdit=false/canDelete=false; browser
  hides mutations and retains QR Not Generated/Stock0 of2 display fallbacks.
- Exact ownership reconciliation: SO107 ordered8/planned4/remaining4; SO132
  ordered8/planned6/remaining2. All other24 T0 SO lines remain planned0. Committed
  Processed allocation sums match every one of the26 line counters.
- Source/PO-line/bundle quantities match4 and6 respectively on the same physical
  Lane. Saved bundle codes P-PC10064067602250N00-0274 (4PCS) and -0273 (6PCS)
  are distinct. These are planning bundle codes, not operational QR generation.
- Legacy Draft remains ready after Process because its shared SO107 still has4
  remaining, matching its saved4. Future tests must use these final baselines.

| Guard / reconciliation | Result |
| --- | --- |
| exact graph and26 SO counters | PASS |
| Processed permissions | PASS; HTTP200 |
| Processed Edit GET | PASS; HTTP409 |
| Processed PUT | PASS; HTTP409 |
| Processed DELETE | PASS; HTTP409 |
| insufficient remaining | PASS; HTTP409 |
| unconfirmed SO | PASS; HTTP400 |
| legacy Draft still ready after journey | PASS; HTTP200 |
| live mixed PANEL/ACCESSORY exclusion | PASS; HTTP200 |

Processed Edit GET/PUT/DELETE each returned409. Draft attempts with12PCS against
SO108 remaining8 returned409; unconfirmed SO130 returned400. These are valid
shape/placement requests, not validation422 substitutes. Planning header count
remained25 before/after; rejected calls did not change the accepted Processed
header/version or SO counters. Late rollback/lock-overlap was not forced.

The live ACCESSORY exclusion gap from T1 is now closed: one valid ACCESSORY row
was temporarily inserted on task SO108 using existing published-master snapshot
metadata; candidate count remained one PANEL/one Not Planned. Only that new line
35f955e1-0a71-43bb-ad6a-af95c0bf476e was deleted afterward. Baseline26 task SO lines
were restored; no shared Product or operational Item was changed.

#### Measured Read Queries And EXPLAIN

Used already-enabled performance_schema.events_statements_history. No consumer,
logging, server, index or schema configuration was changed. For each request,
captured new thread/event pairs between before/after snapshots and classified
the emitted planning data SQL. Auth/cache SQL is outside these data budgets;
measurements reflect this observed quiet LOCAL window, not production load.

| Request | Data SELECTs | Captured roles | Elapsed LOCAL ms |
| --- | --- | --- | --- |
| NORMAL marker page | 3 | candidate-count, candidate-page, candidate-aggregate | 18 |
| URGENT marker page | 3 | candidate-aggregate, candidate-count, candidate-page | 12 |
| NORMAL no-search page | 3 | candidate-count, candidate-page, candidate-aggregate | 12 |
| empty candidate page | 2 | candidate-count, candidate-page | 9 |
| legacy23 Edit | 5 | edit-header, edit-sources, edit-groups, edit-version, edit-lanes | 22 |

Additional captured aggregate IN IDs exactly matched the10 visible API page IDs:
132,122,121,120,119,118,117,116,115,114. No whole-SO catalog aggregation or per-row
enrichment was observed. Empty candidate read emits only count/page; Edit23 emits
header/source/group/lane/version reads, preserving its five-SELECT budget.

Supporting regression smoke GETs also PASS: real PRODUCTION_PLANNING dropdown
still returns exhausted SO95, prototype context returns unconfirmed SO130, and
no-context SO130 response retains its generic shape without Project. Monitor
Overview132 returns404 for firstConfirmedAt NULL, while the candidate selector
includes that confirmed SO. No permission or eligibility policy was broadened.

Ordinary EXPLAIN ran against the captured candidate count/page/aggregate SQL:
Order uses idx_order_status_created/ref (estimated43 qualifying index rows),
outstanding EXISTS uses idx_order_item_fulfillment/ref and FirstMatch; label joins
use PRIMARY/eq_ref. Page uses backward index scan. Aggregates use
idx_order_item_unique/range with estimated10/7 visible-row entries. No new index
or rewrite is justified by this small-data observation. Edit EXPLAIN and wider-load/
pool/lock-overlap measurements were not run; elapsed values are not an SLA.

Final observed unchanged side-effect counts: Item43531, QR batches115, QR bundles319,
stock movements156, BC outbox36. No worker/BC/QR/stock feature call was executed.
The two Draft Save operations advanced version normally; Process was clicked once.
No sequence rewind, global cleanup or restoration of consumed commitments occurred.

#### Remaining Verification Limits

Selected T0-T4 work is complete with the recorded limits, not full-matrix/release
acceptance. Forced uncertain Process response loss remains the earlier accepted
Deferred; no new fault campaign, actual lock-overlap, production-scale test or BC
posting was performed. FE error422/Retry/offline were exercised with safe LOCAL
read simulation; browser evidence owns the method and observations. Owner retains
build/test/generator/server lifecycle; none was rerun by the agent. Historical
unlisted variants remain NOT RUN rather than inheriting this selected PASS.

## Scope And Evidence Ownership

- Stage BE: new real Planning/Monitor HTTP APIs and LOCAL DB persistence. Use the actual API for feature operations, not direct usecase calls or hand-written SQL substitutes for Save/Process/Delete. Stage Worker is separately prepared below and runs only after its additional execution/target gates are approved.
- Decisions: [discussion checkpoint](../production-planning/production-planning-discussion-checkpoint.md). Contracts: [OpenAPI](../../public/api-docs.json). Source/status summary: [Production Planning README](../production-planning/README.md). Automated/live evidence remains in this checklist and the FE QA checklist. Do not copy full schemas here.
- Existing [QR/Stock Report verification](production-planning-stock-report-local-testing.md) and [Yard/Resource verification](yard-configuration-resource-sync-local-live-testing.md) remain valid for their own scopes/revisions; their PASS does not verify these real Planning endpoints.
- FE browser/E2E remains in the [existing FE checklist](../../../fe/docs/testing/stock_movement/production-planning-stock-report-browser-test.md), especially Real Planning B2-B5. This document owns BE API/DB evidence and the retained fixture manifest, not browser acceptance.
- Excluded from Stage BE: worker enqueue/sync/publication and BC reads/posts/retries. Stage Worker can include selected existing SO push/Resource publication actions only under its separate approval. Planning BC posting, operational QR generation/printing/export, stock/adjustment/undo, production release/cutover, new runner/framework and `.http` files remain excluded from both stages. Never retry/post synthetic QA outbox SO 67.
- Initial live scope excludes forced DB/connection failures, triggers, service/queue interruption and configuration changes. Managed rollback already has automated evidence; additional live fault injection or worker/Resource lock-overlap testing requires a separately agreed method and approval. Do not represent an excluded case as PASS.
- Owner runs build/typecheck, automated tests, migrations, generators and start/restart. No routine repeat of passing checks is required without new changes/failures.

## Gates Before Execution

- [ ] Record explicit owner approval for selected cases, target verification and fixture setup/retention. Preparation approval is not execution approval.
- [ ] Read only the unambiguous LOCAL block in `backend-166-crt-integration-mapping/akses.env`; stop at its environment boundary. Reject duplicate keys within that block or unclear boundaries. Never load the whole multi-environment file through dotenv, use last-key-wins resolution, fall back to STAGING or print secrets/tokens.
- [ ] Verify actual API listener/local address and DB host/schema identity; reject remote redirect/proxy/tunnel ambiguity. Access-file values alone do not prove locality. Document nonsecret target identity and the method used.
- [ ] Check `/healthz`, `/readyz`, `/version` and the running process/workdir/compiled revision where observable. Match source to this task. Health/readiness is not build identity; runtime build time may be a default timestamp. If commit/branch/process identity cannot be proven, obtain owner confirmation of the exact checkout/build/restart before business writes and record the limitation.
- [ ] Inspect migration identities and actual six planning tables, `tb_order.firstConfirmedAt`, `tb_order_item.qtyProductionPlanned`, expected PK/FK/unique/type/nullability and relevant permission catalog/assignments. No automatic migrate/sync/reset or FK disabling. Existing owner-reported migration PASS is a separate evidence category.
- [ ] Verify middleware RBAC enforcement is enabled for permission cases. Do not broaden shared roles or disable enforcement. Use dedicated task identities/roles. If enforcement is disabled, report the gate blocked and give the owner the required lifecycle action; do not claim authorization PASS.
- [ ] Establish runtime readiness for auth/session/cache infrastructure. Direct Redis access/mutation is outside this API/DB-only execution; owner supplies any required namespace/runtime confirmation. API readiness may probe Redis, and auth/GET traffic can change infrastructure state.
- [ ] Inspect/select task dependencies and establish a quiet enough test window. Resource publication can invalidate synthetic Resource availability and Product/SO/Yard edits can affect submission. Do not pause queues or stop services automatically. Record interference and rerun only affected cases after agreement.
- [ ] Confirm a new unique task marker and manifest; record independent baseline/expected results before each write. Use only task-owned mutable fixtures for negative/concurrency cases.

## Fixture Strategy And Side Effects

Use an unused marker such as `BLOODSEEKER-YYYYMMDD-<random>` in supported names/codes and a manifest of actual IDs. Planning codes are server-generated: associate them through returned IDs, not an invented marker filter or undocumented request fields.

Respect field lengths and formats: the full marker belongs in a supported name/description, not a short technical code. Synthetic Candidate/Resource and Product/SO item codes must fit their existing patterns, uniqueness and the Process itemCode ceiling of 33 characters. Use a short unique suffix plus the ID manifest where the full marker cannot fit.

Existing data may be inspected and referenced where suitable. Prefer isolated SOs/products/Yards for writes and lifecycle mutations so other tasks and FE demos remain stable. Record any intended mutation of a preexisting row before execution; do not treat LOCAL access as permission for broad cleanup. Retain useful fixtures for FE, without printing passwords/private customer data.

For Stage BE, dummy SOs may be prepared directly in the verified LOCAL DB with complete relationships, snapshots, itemCode and explicit status/firstConfirmedAt. Label this as fixture setup, not proof of BC confirmation. Do not invoke SO approval or an outbox to obtain confirmed BE test data. Prepare distinct confirmed eligible, legacy-null-timestamp, current-status-changed and invalid-source variants. Stage Worker requires a separate SO preparation method described below.

| Operation | Expected side effects and checks |
| --- | --- |
| Login/GET/denied requests | Session/cache/rate-limit/access logging may change. No planning/SO allocation business write. Invalid-token tests must carry no valid auth cookie: cookie takes precedence over Bearer. |
| Fixture setup | Only recorded task rows/relationships. Role assignments use actual registry policy; writes can imply Read. Record effective assignments instead of assuming create-only means no implied Read. |
| Save Draft | Header/code/sequence and complete owned graph, including creator identity. No SO reservation; physical bundle codes, processIdempotencyKey, processRequestHash, ProcessedByAccountId and processedAt remain null. Partial volume is allowed under the agreed exception. |
| Process | Commit graph/summaries, bundle numbers, matching SO increments and Process metadata atomically. Ordered SO quantity stays unchanged; custom/Extra consume no SO quantity. No Item/operational QR/stock/BC outbox creation by planning. |
| Edit Draft | Expected version, refresh authoritative facts, retain equivalent children or replace only owned detail. Do not silently adjust requested quantity or reset the client form. |
| Delete Draft | Hard-delete only its header and owned children; shared masters/SO remain. Never rewind committed planning/bundle sequence values. |
| Retention/cleanup | Keep FE fixtures unless later cleanup is approved. Record final state and ownership. No truncation, shared sequence reset, Redis flush, global permission sync or deletion of another task's fixture. |

## Independent Expected Dataset

Confirm fixture technical metadata matches these inputs before calling the writer. If suitable data differs, calculate and record a replacement oracle before execution rather than deriving expectations from the response.

| Dataset | Defined input | Independent expected result |
| --- | --- | --- |
| Quantity lifecycle | Confirmed SO line: ordered 8 PCS, initially planned 0; select 4 PCS | Draft: planned 0/remaining 8. Process: planned 4/remaining 4, ordered still 8. Same-key replay stays 4/4. |
| Standard volume | XS, thickness 100 mm, diameter 64 mm, width 760 mm, dry weight 79 kg/m2, density 2370 kg/m3, length 2250 mm, 8 PCS | Two physical bundles of 4 PCS; length 18000 mm; volume `0.456000` m3, COMPLETE. |
| Estimated volume | Same dimensions, missing confirmed density (for example an eligible panel type with no density mapping) | Density used 1000, estimated true, volume `1.080720` m3, PARTIAL; Draft allowed, Process rejected without mutation. |
| Two-Lane Extra | Two 10000 mm Lanes; regular 8 PCS of 2250 mm, one 4-PCS bundle per Lane; each Lane adds a separate Extra source of 1 PCS at 1000 mm | Each Lane 9000 regular + 1000 Extra; pre-Extra balance 10%. Two REGULAR POs + one shared EXTRA PO, two distinct Extra sources/lines retaining their physical origins; 10 PCS, 4 bundles, 20000 mm total. |
| Chunk boundary | One 4000000 mm Lane; 1506 PCS of 2250 mm in 251 bundles of 6 PCS | Length 3388500 mm; Draft has 251 null-code bundles; unchanged Process retains IDs and assigns 251 distinct correctly prefixed contiguous valid codes. |
| Remaining race | Isolated SO line ordered 8/planned 0; two distinct Process keys request 8 PCS each | Exactly one commit; other 409 insufficient remaining; final planned 8/remaining 0 with one allocation graph. |
| Monitor | Isolated eligible PANEL lines with independently recorded Process allocations | Per line: ordered = planned + remaining; planned = sum of Processed SO allocations. Draft/custom/Extra are excluded. Legacy firstConfirmedAt NULL is excluded; a once-confirmed fixture remains visible after a current-status change. |

Use source-level HALF_UP six-decimal normalization and sum normalized volumes. Do not compare exact DECIMAL values through binary float arithmetic. Capture an independent expected fixture graph (source/SO/lane/PO/line/bundle relationships) before requests.

## Endpoint Inventory

All feature routes are below `/v1`; health routes are root-level.

| API | Purpose |
| --- | --- |
| GET `/dropdown/yards`; GET `/dropdown/yards/:id/lanes` | Form Yard and current Lane options; no extra planning/master permission, INTERNAL only |
| GET `/dropdown/production-planning-yards` | Historical planning List filter, distinct from Yard Create candidates |
| GET/POST `/production-plannings` | List / complete Create Draft or direct Process |
| GET/PUT/DELETE `/production-plannings/:id` | Saved Detail / complete Draft Save or Process / Draft Delete |
| GET `/production-plannings/:id/bundles` | Paged physical bundles; required saved version |
| GET `/production-plannings/:id/edit-data` | Compact saved/current Draft projection, requires Update |
| GET `/sales-order-planning-monitors` | Eligible SO summary list, dedicated Monitor Read |
| GET `/sales-order-planning-monitors/:id`; GET `/sales-order-planning-monitors/:id/lines` | SO Overview and bounded paged PANEL lines with batch allocations |

Use current OpenAPI for names/types/enums and the existing SO/Product dropdowns with real `PRODUCTION_PLANNING` context. No-context/prototype projections are distinct and must not authorize real writer inputs. Process needs a retained UUID `Idempotency-Key`; it is not a body field. PUT carries the loaded version and full form; Delete carries the version query. Monitor ID is numeric; planning/Yard/Resource identities are distinct UUIDs.

## Critical And High Cases

Initial status of every row/variant: NOT RUN. Split PASS/FAIL/BLOCKED/NOT RUN/DEFERRED/N/A by variant during execution; no blanket row PASS for a partial subset. Stop on unexpected behavior, preserve evidence and discuss a fix/retest before changing source or expected outcomes.

| ID | Priority | Scenario | Expected API and DB evidence |
| --- | --- | --- | --- |
| G01 | Critical | Execution gates and schema/runtime identity | All selected gates verified before business writes; limitations stated rather than inferred from health. |
| A01 | Critical | Missing/invalid token without auth cookies; external identity; internal no-permission identity across protected operations | 401/403 as appropriate, no business writes or leaked graph. Dedicated Monitor Read does not grant Planning Detail; Planning Read does not grant Monitor. |
| A02 | Critical | Dedicated Read/Create/Update/Delete/Monitor roles, effective implied Read and action flags | Matching middleware action permits operations; other actions denied. No separate Process permission. Draft flags follow assigned update/delete; Processed flags false. Dropdowns need internal auth, no extra action permission. |
| D01 | High | Yard/form/history selectors and SO/Product supporting reads | ACTIVE form Yards with available lanes; invalid capacity/NEW/returning lanes disabled, Missing omitted. Historical filter can include referenced inactive/zero-available Yard. IDs are configuration/resource IDs, not candidate/planning-lane substitutes. |
| D02 | Critical | Create complete Draft, reload List/Detail/Edit-data/Bundles | 201/version1, persisted graph/summaries, bounded physical bundles, correct date/snapshots; no SO counter, bundle codes or Process metadata. No key/hash exposed through reader responses. |
| D03 | Critical | Estimated/missing volume Draft, then direct/Draft Process | Draft persists Partial with explicit estimate/null semantics; Process 400, Draft/version/counter/sequence effects unchanged by rejected request. |
| D04 | Critical | Save same Draft graph with date/alias change; then changed quantity/placement | 200/version increment; original planning code preserved; equivalent children retained, changed graph only replaces owned detail. Other plans/masters/SO counters unchanged. |
| D05 | High | Edit-data after task source/remaining/Lane changes | Saved graph preserved; current projection/issues accurate; requiresReset for invalid saved calculations, no silent PCS clamp. Compatible valid changes remain usable. Explicit Reset itself is FE-owned. Restore only recorded task setup when required. |
| P01 | Critical | Direct Process and Draft Process using quantity lifecycle dataset | Exact independent graph and final-only SO increments, correct status/actor/time; quantity unchanged. No operational Item/QR/stock/outbox write. |
| P02 | Critical | Same-key/body replay after successful POST/PUT; conflicting content/target/version | Original business result, no additional allocations/counters/codes. Changed operation returns 409 key conflict. Preserve original input/key after unknown outcomes; no automatic fresh-key retry. |
| P03 | Critical | Multi-SO across Projects/customers and mixed custom demand | Each SO line increments only its own selected PCS; matching products do not merge ownership. Source category/count/header totals correct; custom demand consumes no SO quantity. |
| P04 | High | Two-Lane Extra dataset and empty Lane omission | Exact independent oracle above; no PO for unused Lane. Each Extra line references its true physical Lane under one shared Extra PO. Capacity is validated per planning; this module does not book/reserve the physical Lane across other plans. |
| P05 | High | 251-bundle Draft -> unchanged Process | Both persistence/code-assignment chunk boundaries complete with correct totals/IDs/codes; no need to repeat stress beyond this bound without findings. |
| V01 | High | Malformed IDs/calendar dates/invalid scalar query values reaching Zod; missing Process key; sparse/unknown server-owned body fields; source reference/PCS conservation failures | 422 with localized useful field paths; no business mutation. Preserve existing global HPP normalization: repeated scalar URL keys use the last value before validation, so a valid normalized value may return200. Arrays/objects that actually reach the scalar schema remain invalid. Do not expect all unknown GET query keys to fail: follow each existing Zod schema's strip/strict policy. |
| V02 | Critical | Absent SO/product/Yard/Resource versus existing ineligible reference; missing itemCode; foreign/stale/unconfigured Lane; invalid division/group/capacity/Extra | Absent references 404; existing ineligible business conditions 400; insufficient remaining 409. Exact message/category follows source/locale; unchanged DB facts after rejection. Use isolated fixtures. |
| C01 | Critical | Two distinct Process requests race for the same isolated remaining | One commit/one remaining conflict with invariant-preserving final DB facts; no duplicate or negative remaining. Record request keys/timing/results without secrets. |
| C02 | Critical | Same-key concurrent Process; same-version concurrent Draft saves; Process versus Delete | One operation effect for duplicate Process; one winner for stale competing Draft mutations. No lost updates, deleted-record resurrection or deletion after Process. Query final graph/version/counters and record which outcomes won. |
| X01 | Critical | Delete invalid-but-Draft record; repeat/stale Delete; PUT/DELETE Processed | Valid-version Draft delete removes owned detail only; repeat404, stale/non-Draft409. Processed immutable even for privileged actors; no SO release. Committed sequence values remain advanced. |
| R01 | High | List filters/search/pagination, saved Detail and versioned Bundles | No duplicate headers; correct scoped count/page including empty/out-of-range. Bundle filter before count, required version; stale409/deleted404. Optional missing labels do not hide saved history; key/hash excluded. |
| R02 | High | Master/Lane changes after Process on isolated fixtures | Processed technical snapshots and allocations remain unchanged; current optional labels may change/null according to contract. No automatic replan or history refresh. |
| M01 | Critical | Monitor eligibility, legacy NULL and current-status variants | Only timestamp-eligible SOs with PANEL membership; no backfill/current-status-only inference. Missing/ineligible target404; optional missing labels do not remove an eligible SO. |
| M02 | Critical | Multi-plan allocations, mixed Full/Not Planned lines, Overview versus filtered Lines | Exact saved SO counters reconcile to Processed allocations; overall mixed Full/Not Planned is Partial. Overview remains whole-SO; filters apply before paging Lines; Draft/custom/Extra excluded. Numeric SO IDs, correct null BC PO numbers. |
| M03 | High | Monitor pagination default10/max20; valid empty filter/page; snapshot response coherence | Above20 ->422; valid empty pages remain empty with correct count. Lines use one short nonlocking read snapshot; no per-line API/SQL query fan-out. Overview/List are ordinary live reads, not a shared page-wide snapshot. |
| Q01 | High | Actual scoped List/Detail/Bundles/Edit/Monitor SQL and ordinary EXPLAIN | Check bounded batches, no N+1/fanout, expected predicates/index use and observed duration. Separate data queries from auth/cache overhead. Small-data result is not production-scale performance PASS. |
| H01 | High | Final DB reconciliation, side-effect baseline and FE manifest | Source/line/bundle quantities and ownership reconcile; retained IDs/final states recorded, unrelated fixtures preserved; feature operations produced no operational QR/stock/BC outbox. No automatic cleanup. |

Rollback fault injection, max sequence exhaustion, 1000/1001 allocation overflow, month-boundary clock manipulation, live Resource publication overlap and induced replica lag are not silently required runtime mutations. Map existing automated evidence and record remaining live limitations; add selected isolated variants only after method/scope agreement. Do not mark them DEFERRED without owner acceptance.

## SQL And Persistence Evidence

- Inspect authoritative actual tables, not only response fields: planning header/source/lane/PO/PO-line/bundle, Order/OrderItem counters and scoped sequence tuples. Use explicit recorded IDs and bounded SELECTs; no global table dumps.
- Record before/after quantity, code, status, version and allocation expectations. For negative cases, compare business snapshots/row counts by task IDs. For Delete, prove FK-safe owned removal and retained shared parents; absence of the header alone is insufficient.
- Process invariants: source planned PCS equals allocated line PCS equals physical bundle PCS; each bundle belongs to its source/PO/physical Lane; totals equal header summaries. Verify regular versus shared Extra ownership and one origin Lane per Extra source.
- Quantity equality is aggregated by source across all its PO lines and by line across its bundles, not a requirement that every individual line equal the entire source quantity. A regular source can legitimately span several Lanes. Confirmed SO itemCode and saved SO technical inputs must not be regenerated from a newly edited master during planning; distinguish those snapshots from the current master parameters the writer legitimately resolves.
- Capture actual emitted SQL using already available logs/telemetry. If capture requires enabling logging/restart, report the owner action; do not modify config/runtime. Sanitize values, tokens and private data in evidence.
- Expected data-read budgets from source: form Yard/history Yard selectors one SELECT each; selected Yard Lane options two (header plus bounded Lanes); planning List two; Detail five; Edit-data five; Bundles three unfiltered/four filtered; Monitor List three/Overview two/Lines up to three. Existing SO/Product supporting dropdowns have their own budgets, not these selector counts. Auth/RBAC/cache queries are separate; empty-path early returns may use fewer. Record measured queries instead of claiming budgets passed from source.
- Ordinary `EXPLAIN` only on selected captured LOCAL SELECTs with the same predicates/representative task binds. No `EXPLAIN ANALYZE`, index changes or speculative optimization. Log chosen key/access type/estimated rows and material concerns; explain estimates are not execution benchmarks.
- Measure request/transaction timing where available. Do not infer zero deadlocks, absent pool waits, guaranteed bounded production latency or uncertain-BC recovery from a small successful run.
- Concurrent requests may execute serially at the DB even when launched together. Record request start/end and observed outcomes; claim actual lock overlap/wait only with corresponding timing/log/DB evidence. A valid 400/409 rejection and unchanged DB prove that rejection's persistence behavior, not a forced late-write rollback. Preserve the separate automated rollback evidence and excluded live fault-injection status.

## Execution Order

1. Explicit execution approval, target/runtime/schema/RBAC gates and nonsecret baseline (G01).
2. Isolated fixture/identity setup; auth/permission and supporting selectors (A01-A02, D01).
3. Draft lifecycle and current-data validation (D02-D05, V01-V02); reserve dedicated fixture branches for destructive negative cases.
4. Direct/Draft Process, replay, multi-SO/multi-Lane and chunk boundary (P01-P05); inspect DB after each operation.
5. Concurrency and Delete/immutable checks on separate task records (C01-C02, X01), preserving clean retained FE examples.
6. Saved readers/Monitor and selected SQL capture/ordinary EXPLAIN (R01-R02, M01-M03, Q01).
7. Final BE reconciliation and fixture retention (H01); then independently assess the Stage Worker gate below. Failed/unexecuted variants remain explicit; worker/BC is not enabled by completing BE. Prepare the scoped FE handoff after recording which stages are verified and which remain unexecuted.

## Stage Worker — Separate Execution Gate

Prepared by owner request on 23 November 2026; all worker variants are NOT RUN. Adding these cases is not approval to enqueue jobs, access Redis/BC or inject failures. This section tests the changed existing SO/Resource flows, not a new planning worker: Planning Process remains synchronous BE work and does not enqueue production posting.

### Worker Prerequisites And Side Effects

- [ ] Obtain explicit approval for selected W cases after Stage BE. Record whether approval permits LOCAL-only observations/negative cases, BC GET for Resource publication, and/or SO staging POST/process in a specifically verified BC test environment/company. A LOCAL worker does not make its BC target LOCAL. If BC access is not allowed, success/publication cases remain BLOCKED/NOT RUN, not PASS.
- [ ] Verify worker process/build/checkout and the Hayo-corrected revision, actual primary/replica DB targets, UTC conventions, Redis host/database, queue names and matching BE/worker BULLMQ_PREFIX/REDIS_KEY_PREFIX. Use only the approved LOCAL access block; do not read another environment to fill missing credentials. Obtain nonsecret owner confirmation where a target cannot be independently proven.
- [ ] Verify `firstConfirmedAt` migration on the worker's actual primary database before activating confirmation. Read queue/scheduler/active-job state in the approved namespace with bounded operations. Do not use KEYS, flush, broad job removal, queue pause/resume or revive retired full PO Pull. Do not replay preexisting failed work merely to obtain a test case.
- [ ] Before a new SO confirm, verify BC tenant/environment/Sales company, customer/Project/BSO/item/UOM mappings, current BSO availability and the complete scope of the BC process function. It may process previously staged entries beyond the new task row: inspect the target's pending/dirty staging situation and obtain owner confirmation of a safe window. Stop if the external side effect cannot be isolated. Resource uses the configured Production company, which must be verified separately.
- [ ] Prepare a new dedicated SO through the normal existing API flow using valid mapped Customer/Project/Product data, a supported unique test reference and recorded IDs. Do not depend on finding a spare historical SO, inject fake BC-success markers or set confirmed status by SQL as evidence of successful worker execution. Existing shared mappings may be reused read-only; missing mappings/data block the case rather than trigger unrelated sync/import automatically.
- [ ] For negative cases, identify the exact new task-owned outbox/job and a method proven to stop before BC calls. A settled-outbox redelivery must use a separate correlated run rather than reusing the successful operation's runId. Additional enqueue/redelivery, payload changes, retained timestamp setup or fault injection require the selected variant/method to be approved before use. Do not modify running source, install a harness, create DB triggers or interrupt services to manufacture PASS.
- [ ] Establish side-effect baselines and retention: SO confirmation may create BC staging rows/a BC SO, allocate BSO demand, write Item/mapping prerequisites through existing flows, update LOCAL SO/audit/staging/outbox/run records, Redis jobs/token cache and logs. These are worker-flow effects, distinct from the Planning writer's no-QR/stock/outbox assertion. Approval errors before enqueue and worker errors after claim are separate outcomes.
- [ ] Resource publication is full-mirror: fetched resources absent from BC become unavailable in LOCAL, Candidate membership/count/version changes, and synthetic BE fixture lanes may be invalidated. Reconcile/retain BE fixtures before publication; do not promise only task rows change. Approval must include this whole-mirror effect. Never run it concurrently with synthetic Missing/returning edits unless that exact method is agreed.

Existing runtime SO UAT collision/failure hooks are not a BC-success simulator and may still make real BC calls. Their configuration and previous Yard/BC acceptance do not authorize this stage. No new automated MySQL integration harness is introduced.

### Worker Cases

W09 selected Resource live execution,23 November2026: owner reported FE testing complete and authorized continuation. Revalidated LOCAL DB/Redis and matching BE/worker Trail Production target/prefix. API status200 before enqueue: idle,waiting0/active0/delayed1,lastSuccess171. One POST /v1/bc/resource-sync/resources returned202/run174/job bc-resource-run-174/MANUAL/reusedActiveRun false. Subsequent LOCAL run174 SUCCESS,total87/success87/failed0/skipped0,no error; control snapshotVersion23/LastPublishedRunId174. Status GET200,idle,waiting0/active0/delayed1,lastSuccess174. This verifies selected normal publication/status/correlation, not live fault/replay/lock overlap or completeness against an independently fetched87-row BC baseline. No BC business POST,Resource retry,old-queue activation or configuration/index change occurred.

Recorded full-mirror effect: synthetic Candidate45de52dc-b975-4de2-a2db-91748dbcca32 now availableLaneCount0/membershipVersion4; Resources MBS7F92-01 through04 now isActiveFromBc0/availabilityVersion2. Admin Yard f68082e1-4b30-498d-b1a8-5f82f5e8493e remains ACTIVE/version2/name unchanged. The four baseline planning headers PP-2611-00009/16/17/18 retained status/version/PCS/bundle counts/volume unchanged. Processed PP-2611-00018 Detail200 retains saved capacities10000/10000/4000000mm and14PCS. Draft PP-2611-00009 Edit-data200 now requiresReset true with two unavailable-Lane issues, as expected. No fixture restoration was attempted.

IMPORTANT FE fixture-state update: earlier “ready” statements describe the pre-sync window. All synthetic MBS7F92 Lane availability is now invalid for new Save/Process, and Draft current-validation state changed. Four saved Details remain useful for read-only rendering; editing those Drafts now exercises Reset/unavailable-Lane behavior. Do not promise they remain submission-ready or reactivate them silently. Use actual available/configured Yards or agree fresh fixture setup before further mutation tests. W09 normal selected outcome PASS; W10 overlap and W03-W08 special live variants remain unexecuted unless separately evidenced.

W02 readback completion,23 November2026: owner authorized the read-only follow-up. LOCAL Log Center persistence shows run173,SO_STAGING/PUSH/SUCCESS,reference OUTBOX38,queue BC_PUSH_OUTBOX/job1,totalCount2/successCount2/failedCount0/skippedCount0,retryable false,no error. Raw DB startedAt14:22:00/finishedAt14:22:05; timestamps are reported as stored text, not inferred from the audit client's timezone. These two successful work units represent staging POST plus Process, not two SOs or two test cases. BC Trail standard API GET salesOrders filtered to SO-JGMPL26-00717 with expanded salesOrderLines returned200/one header: id74690448-49e7-f111-84e4-0022485a1b3e,externalDocumentNumber A013/01/2026/11/000001,orderDate2026-11-23,status Draft. One Item line YC15040166000100W45,quantity0.06,UOM M2 matches the independent local1PCS*600mm*100mm oracle and previous staging secondary quantity1PC. BC header Draft is an observed BC lifecycle state, distinct from local order_confirmed; no release/posting claim is made. Log Center correlation/header-line readback gaps in the earlier W02 note are now closed for this one operation. Log Center HTTP/UI presentation and actual atomic transaction overlap are not certified by the DB read. No new business writes,approval,retry,Resource Sync or stock/QR action occurred. Normal W02 success evidence is complete within these observation limits; remaining worker variants are not blanket PASS.

Owner-executed confirmation/read-only verification,23 November2026: owner independently reported confirming SO106. The agent did not invoke the previously rejected approval/process action or provide a bypass; subsequent checks were SELECT LOCAL and GET BC Trail only. Observed SO106 order_confirmed,firstConfirmedAt2026-11-23 14:22:05 as raw DB date text; one order_sent->order_confirmed status-log row; outbox38 SO_STAGING/ORDER106 SUCCESS,attemptCount1,no error,bcDocumentNo SO-JGMPL26-00717. Matching staging log13/outbox38/Order106/entryNo900000027 SUCCESS,bcStagingId73690448-49e7-f111-84e4-0022485a1b3e,processedAt matching that DB timestamp. Order line remains quantity1/qtyProductionPlanned0. GET BC Trail returned entry900000027 created=true,createdDocumentNo SO-JGMPL26-00717,quantity0.06M2,quantity2nd1PC: independent requested quantities match. The same GET returned old3910/8410 still created=false/blank createdDocumentNo. Those old rows were not observed to be processed in this operation; this does not prove the global function always excludes unrelated pending rows.

Disposition: W02 normal-success observed facts and BC staging readback PASS for this owner-triggered operation. Endpoint approval response and actual transaction/lock overlap were not observed by the agent; final facts alone do not prove atomicity. Do not retry SO106/outbox38 or touch QA SO67. W03-W08 and W10 retain their individual unexecuted status; W09 has separate selected Resource publication evidence below. No blanket worker PASS.

Worker restart/SO preparation,23 November2026: owner reported restart; Windows now shows node dist/index.js PID170056,CreationDate21:12:58 as displayed by the host, after the21:01:17 compiled handlers. The earlier old-process blocker is addressed within this timestamp/owner-confirmation limit, not a commit-attestation claim. Normal POST /v1/orders returned201 for a new1PCS DELIVERY order: SO106 /A013/01/2026/11/000001,customerPoBase BLOODSEEKER-W1-1123,line01a208c1-f331-754d-94f0-b428c6764c47,Product b1741797-2fa4-4591-b348-50e638f6ac1b,Project124b1a43-4d8f-41ab-a269-467646f4522c,length100mm,width600mm,itemCode YC15040166000100W45. The chosen mapping BSO-JGMPL26-00031/20000 previously returned realtime availability2000M2; planned request1PCS=0.06M2. Delivery date15 December2026,one existing active Truck; normal internal create-any flow leaves order_sent with firstConfirmedAt NULL. Normal order-create notifications/audit are existing effects, not worker confirmation evidence. Shared eligibility was not modified and no synthetic confirmed status was assigned.

Historical pre-confirmation note: an agent approval attempt was blocked because the global BC staging process could not be attributed only to SO106 while entries3910/8410 were pending. No bypass, cleanup or retry was performed. This note is superseded by the later owner-triggered SO106 confirmation and W02 readback evidence above; the pending old entries remained untouched.

Small-quantity worker preparation continuation,23 November2026: owner explicitly authorized proceeding with a small new SO despite pending Trail staging; assistant reiterated that the process function has no per-SO filter and old staging may be affected. No old entry cleanup/retry was authorized or performed. Bounded LOCAL mapping candidates were checked against BC's availability function (semantic read via OData POST). First candidate BSO-JGMPL25-00061/40000 had local outstanding2430 but realtime availability -3152.52 and was rejected for this test. BSO-JGMPL26-00031/20000 returned availability2000M2; Product b1741797-2fa4-4591-b348-50e638f6ac1b,Project124b1a43-4d8f-41ab-a269-467646f4522c,length100mm,width600mm needs0.06M2 for1PCS. This mapping has selfCollectionEnabled=false, so do not use SELF_COLLECTION or edit shared eligibility to force it; ordinary DELIVERY remains the candidate flow subject to its normal validations. One audit SELECT referenced nonexistent isEnabled and failed without writes; corrected SELECT verified the real field.

Historical runtime gate before W02 confirmation: Windows process15312,node dist/index.js,CreationDate23 November2026 10:12:37 as displayed by the host; on-disk dist/handlers/bc/soStagingPush/{handler,db}.js LastWriteTime23 November2026 21:01:17. Compiled handlers were newer than the active process at that point, so an owner restart was required before enqueue/approval. No new SO, outbox, staging row or business process was created in that preparation. Existing pending staging3910/8410 remained untouched. This gate is superseded by the later owner-triggered W02 SO106 confirmation/readback; the retained old entries remain outside that evidence.

BC GET preflight continuation,23 November2026: owner confirmed environment Trail and authorized proceeding; assistant explicitly scoped this phase to GET verification, with no business POST/process or Resource Sync. Microsoft Entra OAuth200 obtained an in-memory token (no credential/token output or Redis cache mutation by the audit). Standard BC company GETs200 verified configured Sales company c09f54b5-e656-ef11-bfe2-6045bd200afc and Production company865506fc-e656-ef11-bfe2-6045bd200afc. Sales actJGPSOEntries GET200 succeeded. A subsequent bounded GET with created eq false,top2,selected identity/status fields returned entryNo3910 and8410, both created=false with no createdDocumentNo. This proves at least two pending existing entries, not an exhaustive census or their ownership/error cause. No staging/customer/BSO business payloads were copied into evidence.

Historical W02 execution blocker before owner isolation: the existing SO process function is global per company/staging table (see docs/navision/features/so-staging.md), so creating/processing a new test SO could act on or be blocked by unrelated pending entries. The operator did not retry those entries, clean/modify external staging or touch synthetic QA outbox SO67. This blocker was superseded by the later owner-triggered SO106 operation and its bounded readback; it remains a limitation for unrelated pending entries and does not establish a blanket worker PASS.

Read-only worker gate observation,23 November2026: owner authorized runtime/target/queue inspection only. Windows node dist/index.js process observed; worker http://localhost:8001/ and /liveness both200, development/version1.0.1, MySQL/Redis ready. Endpoint omits commit/build identity; exact running build confirmation requested. On-disk dist contains firstConfirmedAt COALESCE, primary-read and Candidate id-ASC corrections, which does not alone establish the executing process loaded those files. Worker .env configuration: DB localhost:3306/db_joe_green,timezone+00:00,one configured replica; BE/worker DB and BULLMQ_PREFIX/REDIS_KEY_PREFIX jg-local match. Actual inspected primary and replica both resolve to Zeref:3306/db_joe_green, with firstConfirmedAt DATETIME nullable; there is no independently lagging replica topology here. Direct audit MySQL connection reports session time_zone SYSTEM; this is not proof of the Sequelize worker connection timezone. Redis127.0.0.1:6379/db0 returned PONG and maxmemory-policy noeviction. Point-in-time Redis inspection: BC_PUSH_OUTBOX waiting/active/delayed/failed all0; BC_RESOURCE_PULL_SYNC waiting0/active0/delayed1/failed1 with scheduler bc-resource-pull-daily; old BC_PROD_ORDER_PULL_SYNC waiting/active/delayed/failed0 and no scheduler in the bounded inspected range. No job was enqueued,retried,removed,paused or resumed. An existing Resource schedule can still execute later; these observations do not establish a quiet window for FE fixtures.

Historical pre-business-write environment note: configured BC environment was Trail with separate Sales/Production company identities. At that time the values did not establish sandbox safety or posting permission, and no worker success-flow fixture had been created. Later W02 SO106 and W09 run174 selected evidence is recorded above; W03-W08/W10 and other write/publication/fault variants remain NOT RUN or outside the selected safe method. Keep unrelated pending entries and synthetic QA SO67 untouched.

Every row and subvariant starts NOT RUN. Use separate recorded evidence per request/job/outbox/run; an accepted enqueue or a completed BullMQ job alone is not business success. Existing unit evidence is supplementary and does not close actual DB/BC behavior.

| ID | Priority | Flow / scenario | Independent expected result and evidence |
| --- | --- | --- | --- |
| W01 | Critical | Runtime, targets, permissions and new SO preparation | All worker gates verified. Map SO/lines -> outbox -> job -> Log Center run and exact BC target. Observability/status APIs enforce system-manage permission; normal SO confirm follows existing approval permission. No change to SO 67 or unrelated jobs. |
| W02 | Critical | New SO staging/Process success and BC business-response validation | With approved BC POST/process: eligible new SO moves from order_sent to order_confirmed only after the process response yields a valid SO number. Current parser accepts trimmed plain text or object.value matching /^SO[-A-Z0-9/]+$/i; HTTP 200 alone is insufficient. The returned number matches persisted outbox bcDocumentNo. LOCAL SO firstConfirmedAt, one new confirmation log, matching staging processedAt markers and exact outbox SUCCESS commit together; per-entry SUCCESS/bcStagingId markers were written earlier and are not part of that final transaction. BC staging identities and quantities match independently recorded demand. Unrelated LOCAL staging/outboxes remain unchanged; external staging scope follows the separately verified process-function gate. An eligible PANEL SO now appears in Monitor with its unchanged planning counter and no new planning allocation. Read through primary and API; do not infer atomicity solely from final values. |
| W03 | High | Preserve an existing firstConfirmedAt on successful finalization | Only if a separate task-owned, legitimately processable fixture can be prepared under an approved method: original timestamp remains exactly unchanged while matching operation completes. Do not reset a completed SO/repost a BC order to force this case. If no safe method exists, retain unit COALESCE coverage and mark live NOT RUN. |
| W04 | Critical | Settled outbox redelivery and wrong source identity before BC | Under approved targeted redelivery/negative-fixture method: SUCCESS/CANCELLED is not claimed again; business outbox and attemptCount stay unchanged, the redelivery run is CANCELLED/skipped, and no extra BC call/confirmation/counter effect occurs. Only PENDING/RETRY_SCHEDULED is claimable. For the mismatch variant, retain persisted flowType SO_STAGING so the dispatcher reaches this handler; sourceType must be ORDER and sourceId must match the positive numeric requestPayload.orderId, not an invented Redis payload field. The task outbox enters FAILED before staging/process; SO/timestamp unchanged, run/error correlated. Observe actual dispatcher/claim result; do not equate early API retry rejection with worker execution. |
| W05 | High | Authoritative outbox-flow/staging-log reads | Capture actual worker queries/connection evidence: bounded primary reads, correct matching committed identity/markers, no per-entry DB lookup. Reuse of known staging successes avoids repeated POST only on an approved processable operation. Without replica topology/lag evidence, claim primary routing observation only, not lag/recovery PASS. |
| W06 | Critical | Failure recording after claim but before BC, including run-processing reporting failure | Requires an approved narrow method to induce the selected failure. FAILED is attempted/persisted on the task outbox before final reporting where DB remains available; SO is not confirmed and BC is not called. Induced total DB outage cannot guarantee the FAILED write. No automatic retry added; unit evidence alone is not live execution. |
| W07 | Critical | Late local-finalization rollback after BC success | Requires separately approved external-side-effect and failure method. Prove partial local timestamp/status/log/staging/outbox-success writes roll back; handler may subsequently record FAILED outside that transaction. BC success may still exist: record it and stop without automatic replay or a new key/outbox. No claim of distributed rollback or solved unknown-outcome recovery. Without safe method/target, mark live NOT RUN and retain scoped automated evidence. |
| W08 | High | Post-commit Log Center/logger failure | Requires approved fault method. Committed SO/timestamp/outbox SUCCESS remains successful; reporting failure does not downgrade outbox or trigger another BC call. Record business facts separately from run/log repair status. No forced logging disruption by default. |
| W09 | High | Resource publication and supported status/Log Center observation | With approved BC GET and full-mirror effect: normal Resource worker publishes a consistent snapshot; Candidate locks use id ASC before Resource writes, admin Yard configuration remains owned by Yard, and availability changes follow the existing guide. GET `/v1/bc/resource-sync/resources/status` exposes counts/isQueuedOrRunning/nullable lastSuccess.runId and queueName. Counts are bounded job samples (indexes 0-100 per state), not full queue totals; a future SCHEDULED delayed job with zero attempts contributes to delayed count but is not busy, whereas waiting/active and manual/retry delayed work are busy. Reconcile the publication run/control row separately; lastSuccess identifies the last committed publication, not the latest attempt. Preserve old full PO Pull state. SQL/source ordering is not actual overlap evidence. |
| W10 | Critical | Planning Yard-change/Process versus Resource publication | Only under a separately agreed overlap window using BC-backed dependencies, not broad synthetic mirror edits. Exercise the bounded old/new Candidate case if feasible; verify valid serialized results/current revalidation, saved Processed snapshots and exact SO counters. Record measured waits/lock order and both transaction outcomes. Parallel HTTP/job timestamps alone do not prove overlapping locks or zero deadlocks. No pool/timeout/index/Redis-lock changes. |

W03 and W05-W08 may require conditions not reachable through safe normal API flow. Do not create a new endpoint, runner, worker-success mock or source toggle for this checklist. Select an existing safe method with the owner or leave the variant NOT RUN/BLOCKED. DEFERRED requires owner acceptance and a retained reason/next action. Do not hide worker gaps behind Stage BE PASS.

W02 covers normal processAfterPost=true confirmation. Existing staging-only processAfterPost=false must not be used to close W02: that branch can mark its outbox SUCCESS without confirming the SO, assigning firstConfirmedAt or marking staging processedAt. Its existing automated evidence remains separate unless a specific live variant is approved. Capture the W02 Monitor observation before any separately approved Planning Process changes its counters.

W02's BC business-rejection subvariant requires its own safe method and external-target approval. If an actual process response is HTTP 200 but contains an error message, no SO number or an invalid SO-number format, expect BC_SO_PROCESS_FAILED, outbox/run FAILED where failure reporting succeeds, unchanged SO status/firstConfirmedAt and no new confirmation log/processedAt. Earlier per-entry staging success markers and remote effects may remain; stop for reconciliation without automatic retry. Do not manufacture the response through source edits or a new mock; if no safe live method exists, record this subvariant NOT RUN/BLOCKED separately from happy-path PASS.

Worker execution order: W01 -> normal W02 and applicable W03/W04/W05 -> separately approved fault variants W06-W08 -> Resource W09 -> agreed overlap W10 -> final cross-stage reconciliation. Halt on any ambiguous BC result; inspect/reconcile under approval before deciding recovery. No automatic retry/cleanup of external BC staging or orders.

## Execution Ledger And Retained Manifest

Automated 214-unit/61-integration PASS belongs to the implementation plan; it is not this checklist's PASS. Owner explicitly approved LOCAL BE execution and isolated fixture creation on 23 November 2026, and confirmed that the entire current akses.env is LOCAL. The file contains one set of unique assignment keys without an explicit LOCAL header; duplicate keys are rejected and API/DB loopback targets are checked before connecting. This owner clarification supersedes the earlier multi-environment-file assumption for this revision only.

Initial live observations, 23 November 2026 (Asia/Jakarta): API localhost:3000; MySQL localhost:3306/db_joe_green, server identity Zeref. Health/readiness returned 200 with database/Redis connected; internal login returned 200 (token not retained in documentation). Initial sandbox connections timed out; the authorized connection outside the sandbox succeeded. API reports development, build commit/branch unknown; Windows listener is node dist/app.js. Exact checkout/build confirmation is pending before business writes. The local .env declares RBAC_ENFORCEMENT=true; runtime enforcement still needs a dedicated no-permission identity check.

| Run/variant | Approval/target/revision | Expected baseline | Actual HTTP + DB evidence | Result / gap / next action |
| --- | --- | --- | --- | --- |
| G01 selected access/schema observations | Owner-authorized LOCAL BE; runtime commit/branch endpoint remains unknown, latest checkout/build owner-confirmed | Seven additive 20261120 migrations; six planning tables and SO columns | All seven migration names present; all six tables and their FKs present; inspected unique/composite/FK indexes. firstConfirmedAt DATETIME nullable; qtyProductionPlanned INT UNSIGNED non-null; source-vs-metadata comparison matched all72 columns and15 FK rules after the documented source-enum comma normalization | Selected schema/access observations PASS. Runtime identity is owner-reported rather than endpoint-proven; full RBAC and remaining matrix variants remain separate |
| A01 missing/invalid-token subset | Same LOCAL API; no cookies sent | Unauthorized for Planning List and Monitor List | Four requests returned 401 Unauthorized | Subset PASS; external/no-permission and other protected operations NOT RUN |
| D01/R01/M01 initial GET smoke only | Admin login, no business writes | Existing readers remain accessible | Yard dropdown 200; Planning List 200 with one existing Draft; Monitor List 200 with count 0 | Reachability PASS only; business assertions/matrix NOT RUN. Existing Draft 01a2067a-1059-75e9-b736-0d64a9e6d577/version2 preserved |
| Runtime confirmation | Owner confirmed latest Production Planning/Hayo checkout/build in chat | Exact build confirmation before write | Owner-confirmed, endpoint still reports unknown commit/branch | OWNER-REPORTED runtime identity; not independently proven by endpoint |
| A01/A02 reader-role subset | Six isolated INTERNAL accounts; normal login and middleware | No-permission denied; Planning readers cannot Monitor; Monitor-only cannot Planning List | Twelve reader requests returned expected 200/403. Local .env RBAC true and no-permission runtime 403 observed | Selected subset PASS; complete action/external matrix still pending |
| V02 capacity rejection | First custom payload inadvertently placed 18000 mm in one 10000 mm Lane | 400, no partial planning | 400 capacity message; DB count by task Yard = 0 | PASS rejection; corrected valid test uses two 9000 mm placements. No application fix |
| D02/P01/P02 custom two-Lane subset | 8 PCS, two bundles of 4, total 18000 mm, independent volume 0.456000 | Draft null bundle codes; Process version2; unchanged replay | POST 201; Detail/Edit-data/Bundles 200, requiresReset=false; PUT Process by Update role 200; identical key/body replay 200/version2. DB 8 PCS/2 bundles/2 Lanes/0.456000 COMPLETE; retained bundle IDs with P-PC10064067602250N00-0001/0002 | Selected subset PASS; SO increments, other replay variants and full side-effect reconciliation pending |
| A01/A02 action/external extensions | Dedicated role logins; existing customer login | Deny unassigned actions; permit assigned boundary; correct Draft flags | 18 action-boundary requests: unauthorized 403, assigned malformed POST/PUT 422, assigned missing Delete404. Three external GETs403. READ/CREATE flags false/false, UPDATE true/false, DELETE false/true | Selected variants PASS; permitted writer happy paths separately verified. No shared role changes |
| P01/P02/M01/M02 SO lifecycle | SO95 ordered8/planned0, select4 | Draft0; Process4; replay4; Monitor Partial/remaining4 | All observed, including allocation4 and null bcProdOrderNo; subsequent multi-SO operation below brings SO95 to8 | PASS selected lifecycle; SO setup is not BC confirmation evidence |
| C01 remaining race | SO96 ordered8/planned0; two distinct keys each request8 | Exactly one201/one409; final8 | Expected statuses and PRODUCTION_PLANNING_REMAINING_INSUFFICIENT; DB8, allocation8 | PASS outcomes, actual overlapping lock waits not measured |
| D03/D04/X01/V01 selected variants | Estimated product, 4 PCS | Volume0.540360 PARTIAL, density1000/estimated; Process rejected; Save then Delete | Draft201; direct/Draft Process400; same-graph date Save200/version2; stale Delete409; valid Delete200; repeat404; owned sources0. Invalid date/missing Process key/max Monitor pageSize21 ->422 | Selected variants PASS. Partial Draft PP-2611-00005 deleted; no sequence rewind. Other malformed/reference variants not implied |
| X01/R01 immutable/version subset | Custom PP-2611-00002 Processed/version2 | Edit/Delete409; bundles version1 conflict | Expected409 codes NOT_DRAFT/CHANGED | PASS subset; no Processed mutation |
| P04 shared Extra | 2 regular four-PCS bundles plus 1 extra PCS of1000mm per Lane | 10PCS/4bundles/20000mm, 2 regular +1 shared Extra PO, distinct physical origins | Exact totals and four allocation lines observed; volume0.506666 | PASS normal selected Extra case; additional invalid group/split/threshold variants not run |
| P05 chunk boundary | 1506PCS in251 six-PCS bundles; synthetic4000m Lane | Null Draft codes; Process retains IDs, assigns251 unique contiguous codes | Draft201; Process200; all251 IDs retained,251 unique codes, PCS1506; paged bundle page26 returns1/count251 | PASS selected chunk and paging assertions; not stress/production-scale evidence |
| C02 duplicate key/edit races | Same-key two direct Process requests; two saves version1 | One graph/result for duplicate; one200/one409 for competing edit | Duplicate201 responses same PP-2611-00008 ID; edit200/409 for PP-2611-00009 | PASS outcomes; no actual lock-overlap claim |
| D05/R02 reset/snapshot | Task Lane capacity10m->8m; selected Draft uses9m | requiresReset true; Processed capacity snapshot remains10m | Expected issue/path and saved10000mm snapshot observed; task Lane restored10m, requiresReset false | PASS selected Lane-capacity variant; SO source-change variants not run |
| P03 multi-SO/custom | SO95 remaining4 + SO98 ordered8 select4 + custom4, two Projects | 12PCS, SALES_ORDER_CUSTOM, salesOrderCount2; counters95=8/98=4 | Exact summary, source ownership and DB counters observed | PASS cross-Project variant; distinct customers not independently asserted |
| M01/M03 history/empty pages | Legacy SO97 firstConfirmedAt NULL; SO96 temporarily cancelled; SO98 Partial | Legacy404; confirmed history survives status change; valid empty filtered/out-of-range pages | Expected404, cancelled FULL history200 (restored confirmed), FULL-filter empty count0; page100 empty/count1 | PASS selected variants; multi-line Full/Not Planned mixture not run |
| P02/V02/D04/C02 additional guards | Reused original PUT key with changed date; changed Draft graph; task Yard Inactive/stale Resource; Process versus Delete | Conflicts/revalidation prevent unintended writes; replacement retains code; no resurrection | Key409; graph Save200, PP-2611-00009/version3/8PCS; Inactive/stale400 (fixtures restored). Delete won concurrent race: Delete200/Process404, header absent | Selected variants PASS; opposite race outcome not forced |
| V02 missing/Extra guard subset | Unknown Product/Resource; Extra-only allocation | 404/404/400 with useful message | Expected statuses observed | PASS selected subset; complete negative matrix not inferred |
| H01 interim reconciliation | Task SO95-98 and preexisting Draft; scoped Item/outbox rows | Counters equal Processed allocations; shared existing Draft unchanged | SO95=8/8,96=8/8,97=0/8,98=4/8; matching allocation sums. Existing Draft still version2. No Item rows for task products; no ORDER outbox for SO95-98 | Selected checks PASS; full stock/QR/outbox/global side-effect proof absent without independent baseline |
| D01/R01/V02 continuation | Task NEW/Needs Configuration/Missing Lane; Inactive Yard; filters and SO guards | Missing omitted; invalid/unconfigured disabled; historical Yard retained; bounded unique pages | NEW disabled/null capacity, stale configured Lane NEEDS_CONFIGURATION disabled, Missing omitted; restored setup. Inactive form Yard absent/history selector present. List Yard/sourceCategory/status/search/item-no-match/out-of-range all200, expected counts/pages. SO97 unconfirmed/missing itemCode400, restored | Selected variants PASS; NEW Lane retained deliberately |
| Q01 existing telemetry and SELECT plans | No configuration change; general_log OFF, performance_schema ON, current/history consumers YES, history_long NO | Capture actual feature SQL and ordinary EXPLAIN | Captured selector2, List2, Detail5, Edit5 total SELECTs (4 mention planning tables,1 current-product read), Bundles3/filtered4, Monitor List3/Overview2/Lines3. Request durations21ms selector; List32,Detail60,Edit60,Bundles36,filtered27,MonitorList40,Overview22,Lines36ms | Selected observed budgets match source; one small LOCAL sample per reader, not a production benchmark or exhaustive concurrency observation |
| Q01 EXPLAIN limits/findings | Only complete captured SQL below1000 characters explained; no ANALYZE | Relevant existing indexes; record scan/temp/sort evidence honestly | Header PK/const, Yard and resource FK/ref, Lane configuration unique/eq_ref and planning parent FK indexes used. Monitor List count/page scans Order (estimated98 rows), child access via existing OrderItem index; small observed DB times. Some sorting/temp work on bounded graph/bundle reads. No index or optimization change | No schema change justified by this small sample. Some SQL_TEXT truncated at1024 bytes, so full SQL/EXPLAIN for those statements remains unverified |
| M02/D05 mixed lines and SO source change | New SO99: two8PCS lines2250/2500mm; Process first8 only | Full+Not Planned => overall Partial; filtered second line has no allocation. Invalid current length triggers Reset | Exact counts1Full/1NotPlanned/overallPARTIAL; second line ordered8/planned0/remaining8. Draft on second line saved. Temporary length3000mm makes allocation12000>10000mm: requiresReset true; restored2500mm gives false | PASS selected variants; itemCode-only change discussed below |
| G01 schema-column continuation | Read-only AST inspection of six migration createTable definitions, compared with actual metadata | Match all72 types/nullability and15 FK rules | All columns match after accounting for a JavaScript trailing comma in the sourceCategory ENUM declaration; initial parser emitted a spurious trailing-comma difference, manually resolved against source and DB values. All15 FKs DELETE RESTRICT/UPDATE CASCADE | Schema type/nullability/FK-rule matching PASS; no migration execution or schema change |
| V01/V02 further negative variants | Fresh normal login after rate-limit window; no bypass | Invalid/missing reference and malformed body errors | Malformed UUID422, missing Yard/SO404; unknown server-owned code422, sparse PUT422, PCS mismatch422, invalid division400, Extra exceeding capacity400 | Selected variants PASS; repeated query disposition resolved below |
| V01 repeated scalar query | GET /v1/production-plannings?page=1&page=2 | Initial checklist expected422; corrected to preserve existing HPP behavior after source audit and conditional owner approval | Actual200. src/app.ts installs hpp() before all v1 routes; installed HPP keeps the last array value. Yard/Product Master controllers also validate req.query after that middleware. Unit-level array rejection does not establish rejection of duplicate URL keys after HPP | CLOSED: existing behavior accepted on23 November2026. Observed200 is consistent with the existing pattern; no application change or new endpoint exception. Original mistaken expectation remains recorded here, not erased |
| H01 source/line/bundle reconciliation extension | All14 retained task sources; SO95-99 six lines | Source PCS equals allocated line PCS equals bundle PCS; SO counters equal Processed-only source sums | All14 sources reconcile; six SO lines counters8,8,0,4,8,0 respectively, matching allocations. SO99 second line remains0 despite retained Draft | Selected reconciliation PASS; no full global side-effect claim |
| D05/P01 remaining-change continuation | SO98 initially8/4; new Draft selects4, another planning Processes4 | Edit requiresReset; original Draft Process409; final counter8, Draft unchanged | PP-2611-00014 Draft201; PP-2611-00015 Process201; Edit issue remaining0/requiresReset=true; PUT409 REMAINING_INSUFFICIENT; DB ordered8/planned8, original Draft/version1 retained | PASS selected remaining-change variant; SO98 is now FULL, superseding earlier Partial observations |
| V02 Lane/Extra continuation | Existing Resource outside task Candidate referenced read-only; task NEW Lane; Extra on4000m Lane with regular9000mm | Foreign/unconfigured400; remaining ratio above10percent400 | All three400 with source/lane/Extra messages | PASS selected variants; no shared Resource mutation |
| H01 controlled before/after counts | Baseline immediately before task Draft/Process/rejection/Partial-fixture requests, then repeat counts | No operational record creation | Before=after: tb_qr_batch115, tb_qr_bundle319, tb_stock_movement156, tb_bc_integration_outbox35, tb_item43531 | PASS unchanged row-count observation for this window; not proof against same-count row updates or unrelated concurrent changes |
| D03 retained Partial example | Estimated product4PCS at2250mm | Draft, volume0.540360 PARTIAL, density1000 | PP-2611-00016 Draft201/version1; Detail reports expected fields | PASS retained FE volume-Partial example. Process rejection already verified on earlier Partial fixture; no rerun here |
| D03 retained null-volume Draft | Owner-authorized special LOCAL SO fixture with snapDryWeightPerM2 NULL; all other source/Lane inputs valid | Save201; volume NULL/PARTIAL; direct and Draft Process400 without reservation | PP-2611-00017 Draft201/version1. Detail volume null, PARTIAL; source width760/dry null/density2370/isDensityEstimated false. Both Process paths400 PlanningVolumeIncomplete. Afterward DB Draft/version1, null Process key/time, SO ordered8/planned0, bundleCode null/pieces4 | LIVE PASS. This closes the previously unexecuted null-volume Save/Process guard variant; fixture setup is not normal SO creation or BC confirmation evidence |

Execution notes and remaining coverage:

- Initial SO-fixture setup had a SQL placeholder-count error; its transaction was rolled back before inserts committed. Corrected fixture SQL then committed SO95-97. This was fixture preparation, not an application failure or an application-code change.
- No application failure has been observed in the executed variants. Do not promote these selected results to full-matrix PASS. All variants not explicitly evidenced above remain NOT RUN, including some missing/ineligible/reference/permission combinations, changed SO metadata/remaining edit variants, all List/filter/optional-label cases, mixed line-status aggregation, invalid Extra combinations and full side-effect reconciliation. The selected schema-column/FK comparison is recorded as PASS in G01 and is not part of this residual list.
- Q01 actual emitted-SQL capture, measured query budgets, ordinary EXPLAIN and timing evidence are NOT RUN. No runtime logging was enabled, no server was restarted, and no index/configuration change was made. Existing source/query review and automated tests do not replace this live evidence. Owner-provided existing sanitized SQL logs/telemetry, or an agreed owner-run logging lifecycle action, is needed to close that portion.
- The remaining worker variants are not blanket PASS. W02 normal SO confirmation/readback and W09 normal Resource publication have separate selected evidence above; no worker PASS is inferred from BE results. Forced faults, overlap, uncertain outcomes and other unlisted worker cases remain outside the selected method.
- Continuation supersedes the earlier blanket Q01 NOT RUN note: existing performance_schema history provided actual emitted SQL, SELECT budgets, selected ordinary EXPLAIN and timings without any logging/restart/configuration change. Per-thread history is bounded and SQL text can truncate at1024 bytes; no guarantee that all concurrent/background activity or every complete statement was captured. Wider-load timing/lock waits and truncated statement plans remain unverified.
- D05 oracle correction: an initial assertion expected any nonblank itemCode-only change to require Reset. Live returned false. Source/checkpoint review confirmed the agreed rule is to reset invalid calculations, not every compatible metadata change; this expectation was incorrect, not an application failure. The itemCode was restored in finally before continuing. A separate length change that invalidates capacity returned true as expected and was restored. No code was changed to satisfy an assertion.
- Subsequent negative-case batch stopped at login HTTP429 before any case request ran. Existing login rate limits remain enabled; no Redis clearing, identity/IP rotation or configuration bypass is allowed. Those requested variants remain NOT RUN until a normal post-window login permits the continuation.
- Rate-limit continuation: a later normal login returned200 and the independent negative variants above ran. Repeated query unexpectedly returned200 rather than checklist422, so that batch stopped; source review identified existing global HPP normalization. The owner subsequently authorized retaining it if confirmed as the existing pattern. Audit confirmed app.ts:125 applies HPP before v1 routes at179; installed HPP selects the last repeated value, and Yard/Product Master validate the resulting req.query. The repeated-query gap is therefore closed with an explicit checklist correction. No additional live request or test rerun was needed for this source/disposition review. Other independent negative cases completed without application changes.
- Remaining live limits after this continuation: optional-label disappearance scenarios that would require additional isolated Project/Customer setup rather than modifying reused shared masters; remaining individual negative/access combinations not explicitly evidenced; complete plans for truncated SQL and wider-scale/actual lock-overlap timing; full independent before/after global stock/QR/outbox baseline. These are not silently PASS or owner-accepted Deferred. Existing automated coverage remains separately classified. Worker and FE E2E are still unexecuted here.

| Fixture group | Marker / IDs / codes | Purpose and baseline | Final state | Retention / ownership |
| --- | --- | --- | --- | --- |
| Internal/External identities and roles | Pending | Record effective grants; secrets excluded | Not created | Task-owned or explicitly identified reused identity |
| Customer/Project/Product/SO/lines | Pending | Eligible and isolated negative variants; snapshot oracle | Not created | Retain usable fixtures for FE |
| Candidate/Yard/Resource/Lane config | Pending | Capacity/membership baseline and selected IDs | Not created | Identify synthetic versus reused rows |
| Planning graphs and sequence tuples | Pending | Source/PO/Lane ownership and expected PCS | Not created | No committed sequence reset |
| Worker SO/outbox/staging/job/run | Pending | New dedicated SO and correlated LOCAL/BC identities; pre-call baseline | Not created | Record external persistence and any unresolved recovery; no automatic retry |
| Resource publication run/control state | Pending | Verified BC target plus pre-publication mirror/configuration baseline | Not executed | Whole-mirror effects and affected retained BE fixtures reconciled |

Retained fixture manifest, marker BLOODSEEKER-20261123-7f92 (created directly in LOCAL DB as setup, not worker/BC evidence):

- Product XS: 33de3196-512b-4930-b511-0c0f9612be1a, code BS7F92P; estimated XS_WATERPROOF variant: b4b08305-07b6-4978-bfbf-39f5969fa514, code BS7F92E. Both 100/64/6/760 mm, NON_WIRE/00, dry weight 79, step50, lengths100-6000; task-owned.
- Candidate 45de52dc-b975-4de2-a2db-91748dbcca32, code MBS7F92; Yard f68082e1-4b30-498d-b1a8-5f82f5e8493e ACTIVE/version1; two synthetic Resources aac6fb3e-40b4-49fc-8264-4123e9c02dab (MBS7F92-01) and a40d02cb-5fe2-40cc-9679-5fa24e4d3e4b (MBS7F92-02), each 10.000 m/version1. Resource publication can invalidate these fixtures; worker has not run.
- Dedicated INTERNAL roles named BS7F92 NONE/READ/CREATE/UPDATE/DELETE/MONITOR; account emails bs7f92-{none,read,create,update,delete,monitor}@example.test. CREATE/UPDATE/DELETE include Planning Read; READ only Planning Read; MONITOR only Monitor Read; NONE no grants. Existing shared roles are unchanged. Passwords/hashes excluded from documentation.
- Planning 01a206b6-405d-73ca-815e-f8900f1264cf / PP-2611-00002, last observed PROCESSED/version2; custom-only, two REGULAR POs, retained for FE. Process replay key 50a01dd6-0d09-4d6e-9f79-168f57657eee belongs only to this exact PUT input/version1; no automatic reuse for edited operations.
- Added chunk Resource557aa04b-bc42-4b43-a886-708ceb6a365e / MBS7F92-03 with4000.000m capacity. Task Candidate availableLaneCount3/membershipVersion2 and Yard version2. Lane01 capacity and availabilityVersion were temporarily changed for validation and restored to10.000m/version1; Lane02 remains10.000m/version1.
- SO95 BS7F92-LIFE, line d74bd1c1-d1a4-42a2-b652-d759328d4064: ordered8/planned8, confirmed. SO96 BS7F92-RACE, line80d0de2e-e996-4330-b2e6-7945d728f624: ordered8/planned8, confirmed after status-history check. SO97 BS7F92-LEGACY, line dc6a4320-b25b-4dd2-9a56-4d52f2098bbb: ordered8/planned0, firstConfirmedAt NULL. These reference existing Project0009f830-1446-4e4c-b226-a912daff0dbf read-only.
- SO98 BS7F92-MULTI, line43a26f95-d306-4263-89f8-9f6f36697381: ordered8/planned4, confirmed; references existing Project0051980e-411a-4a5e-912d-71b16d5dd9f1 read-only. No existing Project or Customer was modified.
- Retained plans: PP-2611-00003 /01a206b7-af97-74dd-950a-a58925ca0370 Processed/v2 (SO95); PP-2611-00004 /01a206b7-b077-7167-afe4-2467071d4817 Processed/v1 (SO96); PP-2611-00006 /01a206b8-b400-7715-93c3-099b64b4f481 Processed/v1 (Extra); PP-2611-00007 /01a206b8-b489-76f5-be50-4808dedc7d55 Processed/v2 (251bundles); PP-2611-00008 /01a206b9-4446-735c-91de-6ff6c50b4628 Processed/v1 (same-key race); PP-2611-00009 /01a206b9-4488-73fc-a192-ccc6282397b4 Draft/v3/8PCS (editable FE example); PP-2611-00010 /01a206b9-d861-772a-b850-855572dfb7a4 Processed/v1 (multi-SO/custom).
- Deleted task-only plans: PP-2611-00005 /01a206b8-1842-71a3-b25e-689b67428cf0 (Partial/Delete checks); concurrent Process/Delete Draft01a206bb-3ebf-76ac-a72c-6eca72bb990b (Delete won). No shared data cleanup or sequence reset.
- Added synthetic Resource7a6c014b-80ad-4456-ab98-846d65211f9c / MBS7F92-04, available but intentionally NEW/unconfigured for selector/FE checks. Candidate now availableLaneCount4/membershipVersion3; Yard remains ACTIVE/version2. Temporary Lane missing/stale and Yard Inactive test setup was restored.
- SO99 BS7F92-MIXED: first line c44cd7ff-b454-4da6-8511-d846351f49f5 (2250mm,ordered8/planned8); second c3595a27-a8b8-44e5-9d14-0668d8004beb (2500mm,ordered8/planned0). Existing Project0009f830-1446-4e4c-b226-a912daff0dbf reused read-only. Processed plan PP-2611-00012 /01a206c2-035d-7628-86c3-9be91787dff6 version1; retained Draft PP-2611-00013 /01a206c2-03c2-7189-a461-b5cd7e93a72d version1 selects4 of the second line. Source itemCode/length restored after checks.
- Continuation retained PP-2611-00014 /01a20711-9247-775e-905b-25d885a5088e Draft/version1 referencing SO98: intentionally invalid remaining0, useful for FE Reset/error checks. PP-2611-00015 /01a20711-9291-71dc-853b-c3c1f18029e1 Processed/version1 consumes SO98's last4PCS. SO98 now ordered8/planned8/remaining0; earlier Partial values are historical.
- FE Partial examples verified on23 November2026: SO99 BS7F92-MIXED remains overall PARTIAL (first line8/8, second0/8); SO Draft PP-2611-00013 remains available. Separately, PP-2611-00016 /01a20711-933d-76a9-9220-8ba1f0806841 is a valid custom Draft/version1 with volumeState PARTIAL,4PCS/one bundle, volume0.540360m3, density1000 estimated. These represent different meanings of Partial; neither implies QR/stock/BC execution.

Update results progressively with timestamp, request identity, sanitized response, bounded persistence evidence, SQL provenance and limitations. A failure remains recorded after a corrected rerun. Do not attach raw credential files, bearer tokens, cookies or complete private payloads.

Additional retained FE fixture,23 November2026: PP-2611-00017 /01a2071e-c324-744d-a537-b37cc4914a66, DRAFT/version1,4PCS/one bundle, concreteVolumeM3 null and volumeState PARTIAL. Special task SO100 BS7F92-NULLVOL, line2f161144-8658-435d-b733-640e82caf7fb, marker BLOODSEEKER-20261123-NULLVOL, ordered8/planned0. Its snapshot dry weight is intentionally NULL; master BS7F92P stays valid and unchanged. Existing Project0009f830-1446-4e4c-b226-a912daff0dbf was referenced read-only. Fixture was inserted directly in verified LOCAL DB (localhost:3306/db_joe_green, server Zeref), then planning Save/Detail and both Process rejections used http://localhost:3000/v1 APIs. No worker, BC, QR or stock action. This null-volume fixture and PP-2611-00016 estimated-density fixture demonstrate different causes of PARTIAL. The full four-fixture FE package is not yet declared ready: a single Processed graph combining multi-SO/Without SO/Extra across multiple Lanes is still outstanding.

## Completion And FE Handoff

### Six Additional BE Variants —23 November2026

Owner authorized executing the six named remaining functional variations with independent LOCAL fixtures. All six groups below have matching live evidence; no application change, automated test/build/migration/generator or worker/BC operation was performed. This closes those named coverage gaps, not every theoretical permutation or the separate load/lock-overlap verification limits.

| Variation | Independent expected result | Actual evidence | Status |
| --- | --- | --- | --- |
| Reader RBAC | NONE/MONITOR cannot Detail/Edit-data/Bundles; READ/CREATE/DELETE can Detail/Bundles but not Edit-data; UPDATE can all three |18 GETs across six dedicated roles returned the expected200/403; valid owned Draft/version1 used | PASS |
| Cross-version/target/action idempotency | Original PUT replay200; same key with version2, another Draft ID or POST action409 key conflict; target Draft not mutated | PP-2611-00020 Process200/v2 then replay200/v2; three conflicts409 PRODUCTION_PLANNING_PROCESS_KEY_CONFLICT; PP-2611-00021 remains Draft/v1 | PASS |
| Processed master snapshot | Changing current Product name,width,dry weight,thickness,diameter must not refresh saved source snapshots | PP-2611-00019 Detail200 with identical sources after width760->600,dry79->90,name change; separately thickness100->150/diameter64->40. Saved100/64 retained. Task master restored and DB verified100/64/760/79 | PASS |
| Extra split/group | One Extra source split across physical Lanes invalid; a different thickness/diameter group on one Lane invalid | Split Extra422 with sources.1 path; mismatched150mm Extra on100mm regular Lane400 grouping message | PASS |
| Missing optional Project/Customer labels | Planning Detail and Monitor preserve eligible history; unavailable labels become null | Soft-deleting only task Project yielded Detail200 with source Project/Customer null and Monitor Overview200/Project null. Restored. Soft-deleting only task Customer yielded Detail200/Customer null, Monitor200/Project retained with Customer null. Restored and verified | PASS |
| Distinct-Customer multi-SO | Separate Customer identities and SO allocations; two orders8PCS each,Process4 each | PP-2611-00019 POST201; saved two distinct Customer IDs verified; SO103/104 both ordered8/planned4; DB sums of Processed source allocations both4 | PASS |

Retained tail fixtures, marker BLOODSEEKER-20261123-TAIL:

- Product d329884f-4900-43a2-bf6f-9589a224e9ae /BS7F92TAIL (XS100/64/6/760,NON_WIRE00,dry79) and group-negative Product c9d1796c-61e0-4070-9589-26e0e35269a6 /BS7F92TAIL150 (thickness150). Both newly inserted LOCAL setup; no FE master mutated.
- CustomerA3020e8c8-aa06-493c-8604-91c0246927c9 /BS7F92TAILA, ProjectA18326e70-08b8-432a-af85-de1012a8602e; CustomerB688d8c3b-4dd1-42c8-831c-9bb824237b90 /BS7F92TAILB, ProjectB1f0ec436-eea9-4f19-be6a-e562372267fb. All task-owned and restored deletedAt null.
- SO103 BS7F92-TAIL-A, line2fe59ffe-e092-46e3-8b6b-8634116a1c11; SO104 BS7F92-TAIL-B,line e33d7933-c44d-477d-a046-86267deca85a. Each ordered8/planned4. These are DB-prepared SO fixtures, not normal approval/BC-confirmation evidence.
- PP-2611-00019 /01a2072e-f0f6-7569-b988-b32eeea71b1d Processed/v1,cross-Customer; PP-2611-00020 /01a2072f-90b0-726b-8b21-47ec4d9d5155 Processed/v2,key cd8aef86-4cd8-4a96-a55c-ff4d820d2597 tied to exact original PUT/v1; PP-2611-00021 /01a2072f-90d2-7438-b2b8-64c5c30ecd2c Draft/v1. Retained; no cleanup or sequence reset.

Final scoped reconciliation verified task master restoration, Project/Customer deletedAt null and SO counters equal Processed allocations. Original FE package remained PP-2611-00009 Draft/v3,00016 Draft/v1,00017 Draft/v1 and00018 Processed/v1; no package fixture was written by this continuation. Earlier NOT RUN notes for these six specific variants are superseded by this section. Truncated SQL plans,wider-load/actual-lock-overlap timing and other unlisted permutations remain outside the executed evidence; no owner-accepted Deferred status is inferred. Worker/FE E2E and full initial real Planning/Monitor acceptance remain separate.

### Ready For FE Testing — Detail Fixture Package,23 November2026

Scope: ready for FE testing of the four requested Planning Detail fixture states only. This is not full initial real Planning/Monitor acceptance, FE E2E PASS or worker/BC/QR/stock verification. LOCAL API target http://localhost:3000/v1; DB localhost:3306/db_joe_green. Existing owner runtime/build confirmation applies. No API contract change or SDK regeneration was made for these fixtures.

| Detail state | Planning code / ID | Verified response |
| --- | --- | --- |
| Complete Draft | PP-2611-00009 /01a206b9-4488-73fc-a192-ccc6282397b4 | DRAFT/version3,8PCS/2bundles/2Lanes,0.456000m3/COMPLETE,confirmed density2370 |
| Estimated-density Draft | PP-2611-00016 /01a20711-933d-76a9-9220-8ba1f0806841 | DRAFT/version1,4PCS/1bundle,0.540360m3/PARTIAL,density1000/isDensityEstimated true |
| Unavailable-volume Draft | PP-2611-00017 /01a2071e-c324-744d-a537-b37cc4914a66 | DRAFT/version1,4PCS/1bundle,null volume/PARTIAL,density2370/not estimated; SO snapshot dry weight NULL |
| Combined Processed | PP-2611-00018 /01a20723-cf1c-773d-8c03-b659c23fe1a2 | PROCESSED/version1,SALES_ORDER_CUSTOM,2SO +1WithoutSO +2Extra sources,3Lanes,3REGULAR+1sharedEXTRA PO,14PCS/5bundles/29000mm,0.734666m3/COMPLETE |

Execution evidence: combined Process POST201; saved Detail/Bundles GET200 and exact independent quantities/volume/PO grouping verified. Each Extra retains its physical Lane through its PO line while the shared EXTRA PO has no single Lane. Five non-null bundle codes observed. Dedicated new SO101 BS7F92-DETAIL-A/line08338151-dcd1-4c88-8628-518043128627 and SO102 BS7F92-DETAIL-B/line9d1ef92c-5f7d-4fdc-a51a-3453375e2a7f each ordered8/planned4, confirmed via fixture setup only, not worker evidence. Existing Projects0009f830-1446-4e4c-b226-a912daff0dbf and0051980e-411a-4a5e-912d-71b16d5dd9f1 referenced read-only. Product BS7F92P and task Yard MBS7F92 reused. Custom demand uses the existing4000m chunk-test Lane; this synthetic capacity is deliberate, not operational capacity evidence. Existing Draft fixtures were freshly rechecked GET200 after creation; their states match the table. No existing FE SO example was consumed. Process operation key3c1201cb-a06e-4a1c-8876-01e47c797129 belongs only to the exact combined POST; do not reuse it for edited inputs or automatically retry an uncertain external operation.

Guard evidence: estimated-density Draft/direct Process400 was verified on the earlier D03 fixture. Null-volume Draft/direct Process400 was verified on PP-2611-00017, with Draft/version/counter/null bundle codes unchanged. Planning form API cannot directly set density or volume: BE derives them. Estimated density is selected by existing panel-type mapping; normal Product Master create/update requires positive width/dry weight, so the null snapshot uses expressly authorized isolated DB setup. Do not alter shared masters to reproduce it.

Contract/SDK references checked on this handoff: BE public/api-docs.json exposes getProductionPlanning, listProductionPlanningBundles and getProductionPlanningEditData; FE app/sdk/api/production-planning-api.ts contains these methods. FE app/sdk/model/real-planning-detail.ts declares concreteVolumeM3 string|null and volumeState COMPLETE/PARTIAL. Existing owner-generated SDK is reused; this scoped source inspection is not a new generator/build/full-SDK-parity run. FE uses saved Detail plus paged Bundles with the returned planning version. A later edit changes the version and can require refresh.

Accepted FE operational fallback: Draft operational status dash; Processed QR Not Generated, Stock In/Out Not Started0/totalBundles (for PP-2611-00018,0/5). These are display fallbacks and do not represent generated QR, stock transitions or BC posting. Remaining BE coverage/verification limits in this ledger remain open unless individually disposed; FE browser/runtime verification follows its existing checklist and owner-run lifecycle rules. This scoped readiness supersedes the earlier note that the combined Processed fixture was outstanding.

Fixture Detail recheck,23 November2026: owner requested a fresh check; five GET Detail calls returned200. PP-2611-00017 remains Draft/v1, null volume/PARTIAL, confirmed density2370/dry null; PP-2611-00016 Draft/v1,0.540360/PARTIAL,density1000 estimated; PP-2611-00009 Draft/v3,0.456000/COMPLETE,two Lanes. PP-2611-00010 remains Processed/v1 with two SO sources plus Without SO on one Lane; PP-2611-00006 remains Processed/v1 with Without SO/Extra across two Lanes. Neither existing Processed fixture alone covers the requested combined multi-SO/Without SO/Extra/multi-Lane case. No Process retry or business write occurred during this recheck; earlier guard evidence remains unchanged.

- [x] Selected critical/high variants have evidence; remaining NOT RUN/DEFERRED variants have reasons and next actions. The full matrix is not marked PASS.
- [x] Stage BE and Stage Worker have separate execution results. Unrun worker fault/overlap cases remain visible; no BC production or cutover permission is inferred.
- [ ] Record target/runtime/schema limitations and any owner lifecycle actions; final fixture values are verified or labeled as last observed.
- [x] FE handoff was received and accepted for its selected scope; the FE checklist remains the browser evidence home.
- [x] Main acceptance is recorded in the implementation plan for the selected BE/worker/FE scope. No production cutover, BC posting, destructive fixture cleanup or full-matrix PASS is authorized by this document.

## Historical Prototype Evidence

Transferred from the retired prototype guide. Outcomes and pending statements
below describe the named historical revisions, not current real Planning
readiness. The standalone demo route no longer exists; its unexecuted cases do
not become new closure blockers or required reruns. No test ran for this transfer.

Consolidated on 18 November 2026 from the separate prototype test-results document
for documentation cleanup. This is retained evidence, not new execution. Dated
prototype results do not establish current operational planning or foundation C1
coverage. The checkpoint foundation residual section and current QA own LOCAL coverage;
the SO67 synthetic outbox restriction remains active.

| Evidence period / scope | Provenance and retained outcome |
|---|---|
| 5 November baseline FE | FE handoff-reported executed PASS for multi-SO/PANEL filtering, source separation, thickness bundle division/remainders, insufficient-lane blocking, reset/summary and volume display. A+B+C showed 78 PCS / 19 bundles / 232.7 m / 14.56 m3; A+B+C+F showed incomplete volume, not zero. Full quantities, thickness-only grouping and the old allocation table were baseline behavior, not the current UI contract. |
| BE metadata/read checks | Agent-executed LOCAL checks and later explicitly authorized remote DEV tunnel reads compared selected snapshots/metadata/ranges/density/order with SQL/config, default projection, search/limits and auth/validation errors. Remote header lookup returned 39 unique SOs against EXISTS SQL; six SO samples and five available statuses were checked. No business/BC writes by main. These checks predate later filters/context changes; the former non-confirmed rejection is superseded by current real/prototype context separation. Accessory-only live exclusion was skipped because no fixture existed; diameter-null live sampling was unavailable. |
| 9 November revision | FE-executed desktop DEV checks passed Without SO, partial SO, mixed sources, Add Product validation, capacity blocking, navigation/reset and no-save Submit Simulation. The isolated harness blocked business-write requests. Stale/failed refresh, wrong step, mobile and independent volume reconciliation were not run for this revision. No deployed commit hash or release acceptance was established. |
| 10 November quantity autofill | FE-executed LOCAL retest passed check → fill remaining 5, edit to 2, uncheck → 0, recheck → 5. Deployed DEV still showed the earlier zero behavior; that deployment's latest autofill was not verified. No business mutation. |
| 12 November Lane Extra | FE agent-executed LOCAL browser checks passed real product reads and candidate filter forwarding including zero diameter, 10% boundary, invalid/over-capacity blocking, same-lane merge, full-lane hiding, delete, reset and extra PCS outside the regular bundle cap. Example: 46 regular PCS / 8 bundles / 92 m plus 4 extra PCS / 1 bundle / 8 m became 50 PCS / 9 bundles / 100 m. The displayed 5.91 m3 was not independently SQL-recomputed. Cross-lane identical-product separation and missing-density extras were not run. |
| Historical owner commands | Owner output for initial metadata recorded BE build, 9 schema unit tests and 82 dropdown integration tests passed; those counts predate later header/filter changes. Later header/filter integration and final BE/FE build/typecheck PASS were owner-reported without final counts/logs. Artifact/source cross-checks are separate agent evidence, not suite execution. |
| 18 November owner report | Owner-reported FE build/typecheck PASS and successful prototype operation after Yard/UI work, limited to scenarios tried. No raw output, named complete checklist or screenshots supplied. This supersedes older pending command notes only for the reported revisions; it does not establish exhaustive Yard/QR/mobile coverage. |
| Later 18 November Process volume guard | The owner report above predates the regular/Extra volume-completeness guard for Process Planning. This change has source/syntax/diff review only; build/typecheck and browser confirmation remain pending. Draft remains subject to its other form validations. No earlier PASS is inherited by this later change. |

The 12 November session used FE localhost:5173 and API localhost:3000. A DB probe
to localhost:3306 proved connectivity only, not an isolated disposable dataset or
business reconciliation. Earlier sessions also used API localhost:3000 backed by
remote DEV through an owner-configured tunnel on port 33060. Verify the actual
target; a loopback URL alone is not proof of local data. Historical contexts are
retained as evidence only; current endpoint semantics are in source/Swagger and the permanent feature guides.

### Retained Prototype Fixture References

These are historical DEV review identifiers, not a fresh DB inventory or reusable
production setup. FE separately created six SOs through the API; last recorded
status was `order_sent`. Do not approve/confirm or dispatch them. Creation could
trigger notifications/email; delivery was not verified. The 9 November read-only
checks and 12 November in-memory Extra session did not create business fixtures.

| Fixture | SO code | Purpose |
|---|---|---|
| A | `W004/36/2026/11/000001` | 100 mm quantities 6/8/10/7 plus ACCESSORY; historical OrderId 41 |
| B | `W004/36/2026/11/000002` | 100 mm quantity 20, same product/length as A3; historical OrderId 42 |
| C | `W004/36/2026/11/000003` | Thickness 75/90/150/200 mm |
| D | `C010/09/2026/11/000001` | Thickness 125 mm |
| E | `C003/03/2026/11/000001` | Thickness 70 mm without bundle range |
| F | `U004/01/2026/11/000001` | X2 Waterproof without confirmed density |

The FE `production-plan-demo-fixtures.ts` map simulates planned PCS by OrderItem ID;
it is not persisted commitment. Historical A/B map references are retained below.
Use latest API ordered quantity; unknown IDs default to simulated zero and an
over-total fixture must be flagged instead of silently clamped. A fully planned
line does not imply its entire SO is fulfilled. An attempted duplicate identity
inside one fixture SO returned 409 and rolled back; no uniqueness constraint was
relaxed to create these samples.

| Line | OrderItem ID | Historical ordered PCS | Simulated planned PCS |
|---|---|---:|---:|
| A1 | `01a1aa9a-52f1-779c-8aac-8ebb673716d2` | 6 | 0 |
| A2 | `01a1aa9a-52f1-779c-8aac-906b72f4e977` | 8 | 3 |
| A3 | `01a1aa9a-52f1-779c-8aac-97b15be0033a` | 10 | 10 |
| A4 | `01a1aa9a-52f1-779c-8aac-99dc16bb25fb` | 7 | 0 |
| B1 | `01a1aa9a-64ca-73b6-94a3-49d77c96a695` | 20 | 8 |

### Remaining Prototype Verification Limits

- Cross-lane identical extras, missing-density extras, the full invalid-number/step matrix, direct reprocessing with extras, all source/Yard/Lane invalidation paths and stale/refetch/offline/API-failure combinations remain unexecuted unless later evidence explicitly covers them.
- Detailed QR scanning/zoom/navigation, keyboard/touch/hover, long values, mobile layout and Yard zero-eligible-lane behavior retain their individual gaps. Screenshot-based visual acceptance is not established; desktop DOM overflow checks do not certify mobile layout.
- Historical/legacy SO completeness above the 50-line bound, synthetic missing/deleted masters or null snapshots, oversized bundles, stress/concurrency and maximum-volume performance are not established by the sampled live checks. EXPLAIN/source review does not prove production-scale performance or mathematical packing optimality.
- Foundation C1 closure does not close these prototype cases. No real Yard/planning persistence, SO allocation writer, stock, worker or BC operational flow is certified. Main accepted the earlier prototype handoff only within its dated scope/evidence; future PO/lane/Extra contracts remain design input.
- No build, automated suite, migration, generator, service lifecycle or live request was executed for this consolidation. Historical login/session/cache/rate-limit effects remain possible even in read-only business checks. Further live work still needs authorization and verified targets.

Main has accepted Executor BE's prototype handoff following the C5 source/contract cross-check. Build/test/typecheck and PM approval remain owner-reported; scoped browser checks are separately recorded agent-executed evidence. No actionable Critical/High/Medium source blocker was identified in that review, not a guarantee of exhaustive or operational acceptance. The verification summary, fixture references and remaining limits above retain the dated outcomes and their provenance.

Cross-lane and missing-density extra live cases, comprehensive mobile/visual and other unexecuted checks remain open. Screenshot-based visual acceptance is unestablished. Handoff acceptance and this documentation sync do not add runtime PASS evidence or require repeating commands/live tests.

Stress/concurrency, maximum-volume/mobile acceptance, API interruptions, full stale/refetch combinations, legacy SO completeness and real persisted/BC operations are not established. Mathematical packing optimality is not claimed.

Builds, automated tests, migrations, generators, installs and server lifecycle belong to the owner. Integration tests mutate/clean a separate isolated LOCAL test DB; never run them against the remote DEV DB through an SSH tunnel. A localhost API/DB port is not proof the underlying data is local. Main live smoke did not write business data; separate FE fixture preparation did. Login/session/cache/rate-limit Redis effects can occur even during read-only feature testing.
