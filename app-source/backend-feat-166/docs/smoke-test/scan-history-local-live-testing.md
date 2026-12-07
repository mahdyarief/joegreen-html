# Scan History: LOCAL Backend Live Testing

Prepared: 2026-10-18. Status: EXECUTED BE VARIANTS PASS / OWNER-REPORTED FE WALKTHROUGH PASS. C01-C12 listed feature variants passed; C13 ordinary EXPLAIN completed with small-volume limitations recorded below. Extended QA cases not explicitly covered by the supplied walkthrough are not implied passes. No feature source was changed to obtain passing results; all task-owned fixtures are retained.

Historical run: retain these results/fixture IDs as recorded. Current PL-300
snapshot quantity, real stock/undo and complete report SQL capture evidence lives
in the [PL-300 LOCAL checklist](production-planning-stock-report-local-testing.md).
Use its manifest for the newer retained dataset; do not replay completed stock writes
or treat this older walkthrough as current detailed FE QA acceptance.

Use PASS / FAIL / BLOCKED / NOT RUN / N/A. Mark individual variants progressively, preserve failure/retest evidence, and stop on unexpected results before further writes. This is the execution/evidence checklist, not a second feature specification. Contract, ownership and source map: [maintenance guide](../scan-report/README.md).

## Audit Findings

- Scope: GET `/v1/scan-reports/history` and GET `/v1/dropdown/scan-report-users`. No body. Both use cases read business tables only; middleware/login and permission lookup can write Redis sessions, contexts, rate-limit counters and caches.
- History entry allows Read All or Read Own; the use case independently resolves real role permissions, even if middleware enforcement is disabled. All takes precedence. Own cannot select another account.
- Dropdown caller requires Read All. Options require active/nondeleted accounts, nondeleted INTERNAL roles, and Stock In OR Stock Out permission. Report permission alone does not qualify an option; operators need no report access.
- Historical population does not depend on current actor permission, account status, soft deletion or current bundle status. Exclude compensation and non-BATCH references, not original scans later undone. Current name/role/Product Master references are displayed.
- Generated worktree OpenAPI was inspected: both paths exist, temporary 503 responses are absent, and dropdown description reflects Stock In/Out eligibility. Both compiled use-case files exist with corresponding query predicates. These are disk-artifact checks, not running-process proof.
- Owner reports latest unit/integration tests, build and Swagger generation pass; exact latest output is not independently captured here. No command is rerun by the agent.
- Initial access-block ambiguity was resolved by the owner's update. Only LOCAL keys were consumed; DB/API are loopback. Redis LAN address matches this computer's interface; owner confirmed it is local. API readiness subsequently reported DB/Redis connected. No credential/token values are copied into this document.

## Safety Gates Before Execution

- [x] Owner confirms DB host is localhost. Updated access file has explicit LOCAL DB/API/auth/Redis keys; read-only value checks confirm configured DB/API hostnames are loopback. This verifies configuration only, not the running services. Continue parsing only the bounded LOCAL block; never use last-key-wins across sections.
- [x] DB hostname matches this computer, DB port matches LOCAL access, and local listener is mysqld PID7000, not a forwarding process. DATABASE() matches LOCAL selection. API fixture writes were observed through this same connection.
- [x] Owner confirmed current API runtime uses latest backend-PL-300 build after process discovery showed only relative dist/app.js. This path linkage is owner-reported, not independently proven by process metadata.
- [x] Dedicated LOCAL identities authenticated through API; API-created fixture ledger/details and stock/bundle transitions were read back through the authorized LOCAL DB. Timestamps matched UTC response values. This proves observed API/DB linkage for tested flows.
- [x] Configured Redis hostname matches this computer's interface; owner confirmed locality. Worktree REDIS_HOST is local and namespaced; /readyz reported Redis connected. No global key deletion or configuration changes were performed.
- [x] Reviewed stock/BC classification before scan. Dedicated batches had all BC mapping fields null; no outboxes were created for any task movement. No worker/export/BC command or runtime restart was performed. Scheduler internals and unrelated jobs were not exercised.
- [x] Required catalog rows and two-level Scan Report paths inspected in LOCAL DB; no global permission sync or shared role edits performed.
- [x] Unique marker PL300-1018-5a7bb0 checked unused before inserts; task-owned IDs and expected results recorded below. Initial fixture roles/accounts and later fixture groups committed transactionally without touching unrelated rows.

The owner has explicitly authorized LOCAL live testing, fixture creation/retention and real task-only Stock In -> manual Out -> In. This authorization does not bypass target/runtime gates. Real Undo and external jobs remain excluded.

## Side Effects And Fixture Strategy

| Action | Side effects and boundary |
| --- | --- |
| Report/dropdown GET | No stock/ledger/outbox writes in feature use cases; auth/rate limit/RBAC cache writes remain possible. |
| Login | Creates/refreshes Redis auth state and clears/sets project context. Prefer dedicated task identities, not changing an existing user's session. |
| Dedicated DB fixtures | Insert only task-owned roles, role-permission pivots, accounts, product/item/batch/bundles and ledger/details. Transactional writes; no schema changes, TRUNCATE, shared sequence reset or foreign-key disabling. Retain fixtures for FE. |
| Stock In | Mutates item stock, bundle state, movement/details and movement-code sequence. BC-complete mapping can create Production Entry outbox rows. Never use an existing batch or BC-mapped fixture. |
| Manual Stock Out | Mutates task item stock, bundle state, movement/details and movement-code sequence. Restrict to reviewed task-owned bundles. |
| Undo | Writes compensation, stock/bundle changes and sequence; can cancel target outboxes. Not a report endpoint. Default to a labeled synthetic compensation fixture; real Undo requires explicit scope approval. |
| Permission sync / QR generation / BC retry | Global catalog effects or async integration/export risks; excluded from routine setup. No sync-all, backfill, worker command or retry. |

Default: build a consistent synthetic read dataset directly in LOCAL DB, explicitly label it synthetic, and do not claim this proves the operational scan workflow. For real transition coverage, obtain owner approval for task-only Stock In -> manual Out -> In, verify all BC mapping fields null and outbox/worker behavior first. Never alter business configuration merely to make a test pass. Snapshot fixture stock/bundles/ledger/details/outboxes before and after each action. Synthetic corruption/legacy null actors are separate from normal workflow fixtures.

These are safety rules for a new authorized run, not instructions to recreate the completed dataset. Reuse the retained manifest below for FE checks; repeated scan operations change recorded counts and stock.

## Independent Dataset And Oracle

Precompute the expected ledger membership from these fixtures, before calling report APIs. Keep a fixture manifest with IDs, direction, UTC timestamp, actor, reference type, undo link and expected inclusion. The API response must not supply its own expected total.

| Dataset | Construction | Independent expectation |
| --- | --- | --- |
| F-A | Actor A, two 5-piece bundles, three normal BATCH movements: IN both, OUT both, IN both; equal timestamp for tie-order tests. | Six detail activities, two distinct bundles, three headers. Order by timestamp then movement ID then detail ID descending. Final stock 10; both IN_STOCK if modeled as a consistent synthetic flow. |
| F-B | Actor B, one separate 7-piece bundle, one normal BATCH IN. | One activity owned by B; stock 7 and bundle IN_STOCK. A scope cannot see it. |
| F-EXCLUDE | Separate reference fixtures for REPACKING, ORDER_ITEM, MANUAL and a compensation linked to its own normal BATCH original. | Excluded rows never count. Its original still counts normally. Record exact included total separately; do not assume all BATCH rows qualify. |
| F-HISTORY | Separate normal activities for null actor, inactive/deleted actor, deleted role and deleted Product Master; mutate only dedicated fixtures. | Retained history with current names/role; null actor maps to null. Dropdown excludes currently ineligible options. |
| F-BOUNDARY | Dedicated actor, one-detail activities one second before start, exactly start, just before end, exactly end. Set timestamps for Jakarta and KL/SG boundaries. | Only start and before-end entries included. Jakarta day is previous 17:00 UTC through current 17:00 UTC exclusive; KL/SG use 16:00 UTC. |
| F-OPTIONS | Dedicated eligible Stock-In-only, Stock-Out-only, both-operation operators; report-only, inactive/deleted, deleted-role and unpermitted users. Unique search marker plus one literal `%_!` name. | In/Out/both users qualify independently of report access; both appears once. Report-only and invalid status/role cases excluded. Same eligibility for exact lookup. |

Create All, Own, neither-report and operation-only reader identities with their required implication closure. Use new dedicated roles; do not broaden existing roles. A selected task actor's exact count can be asserted even if unrelated LOCAL traffic exists. For unfiltered All Users, discover a read-only baseline and compare fixture membership/deltas; if concurrent traffic makes an exact global total ambiguous, mark that assertion inconclusive rather than adjusting expectations to match output.

## Critical And High Cases

The following table defines cases and expectations. Executed variants/results and explicitly unrun extensions are recorded in Current Run Evidence below; a listed optional extension is not automatically PASS.

| ID | Priority | Steps | Independent expected result |
| --- | --- | --- | --- |
| C01 | Critical | Both GETs without token, malformed/invalid token; no auth cookie. | 401 and no business data; cookie precedence cannot hide a bad-token case. No business writes. |
| C02 | Critical | History as All: omitted userId, A, B, unknown valid UUID. | All includes A/B fixtures; A exactly 6 F-A rows, B exactly 1 F-B row; unknown UUID empty/count0/pageNum0. No sensitive fields. |
| C03 | Critical | History as Own A: omitted/own UUID/mixed-case own UUID/foreign UUID; query actor or permission claims. | Self only, A's six F-A rows; foreign 403; unknown query claims cannot broaden scope. Neither-report and operation-only callers get 403. |
| C04 | Critical | Dropdown as All, Own and neither; search/lookup as All. | All succeeds; Own/neither 403. Result eligibility uses Stock In OR Out, not report access. No role/email/password fields. |
| C05 | High | F-OPTIONS search with name, whitespace, literal `%_!`, pageSize1, exact eligible/ineligible/unknown UUID, combined mismatching search+UUID. | Trimmed literal contains matching, deterministic fullName/id order, bounded distinct options; lookup zero/one and no eligibility bypass. Blank search omitted. |
| C06 | Critical | History F-A, F-EXCLUDE and historical original after compensation. | Per-detail count, no unique-bundle/header counting; only normal BATCH rows included. Original remains visible without undo metadata. |
| C07 | High | Equal timestamps, pageSize1/10/100, adjacent pages, beyond-last page and empty period. | Stable membership/order, no duplicate/missing page IDs in stable data. Actual count retained beyond last; empty count/pageNum0. |
| C08 | Critical | F-BOUNDARY for Asia/Jakarta, Asia/Kuala_Lumpur and Asia/Singapore; omit timezone with verified APP_TZ. | Local calendar boundaries and UTC ISO outputs match the precomputed manifest; no server-local date dependence. |
| C09 | High | Missing/invalid/reversed dates; exact 3-month clamped range and one day beyond; invalid timezone/offset; malformed UUID; page0/fraction/unsafe offset; pageSize0/101; overlong search. | Invalid filters 422; valid boundary range accepted. No report/business writes. Auth/permission failures use an otherwise valid query. |
| C10 | High | Read historical actors after task-only rename/role change, inactivation, soft deletion, loss of scan permission; null actor; soft-deleted product. | Current identity fields, retained activity membership, null actor allowed; current dropdown eligibility does not filter history. Respect existing auth-cache TTL/refresh behavior; no global cache flush. |
| C11 | Critical | Snapshot fixture business rows; repeat successful/rejected report and dropdown reads; rediscover persisted fixture data. | Stock, bundle state, ledger/details and fixture outboxes unchanged by report reads. Fixtures persist for FE. |
| C12 | High / Gated | If approved, real task-only IN -> OUT -> IN and optional real Undo. | Verify per-bundle success, exact stock/status/ledger changes independently, then history counts 2 -> 4 -> 6 for two bundles. No external BC work; optional compensation excluded while original retained. Do not claim executed if synthetic only. |
| C13 | High | Ordinary EXPLAIN for actual page/count/selected-ID enrichment and dropdown list/search/lookup using real bound values. | SQL matches runtime predicates. Enrichment bounded to selected page IDs. Record chosen keys/access/rows/Extra and dataset size; no ANALYZE/index changes. Small-fixture plans do not establish production-scale performance. |

For deleted/inactive authenticated-account tests, audit auth session cache freshness first and record immediate versus refreshed behavior independently. Do not promise immediate revocation after direct DB edits: auth can retain cached state. Use fixture-only documented API invalidation or wait the existing TTL; never change shared auth configuration.

## EXPLAIN And Runtime Evidence

- [x] Runtime worktree/latest-build identity confirmed by owner before writes; process metadata alone was inconclusive. Source/build hashes recorded after execution below; these hashes are not independent proof of the process working directory.
- [x] Captured actual selected-actor page/count/enrichment and marker-search dropdown SQL from already-enabled performance_schema.events_statements_history. No logging/instrument configuration changed. history_long was disabled and yielded no rows; used existing per-thread history instead.
- [x] Source-reconstructed variants are explicitly distinguished from actual runtime capture. Parameters came from real request filters and task fixture IDs; see EXPLAIN Evidence below.
- [x] Ordinary EXPLAIN completed for All and Own page/count, one-day and three-calendar-month ranges, limit10/100 and offset0/100 (20 variants).
- [x] Ordinary EXPLAIN completed for page-bounded enrichment with actual six selected detail IDs and dropdown list/literal search/exact lookup (four variants). Additional plans obtained directly from captured runtime statements. No ANALYZE or index changes.
- [x] Small data volume and temporary/filesort risks recorded separately from functional PASS. Production-volume performance is not established.

## Fixture Manifest And Execution Log

| Marker | LOCAL target evidence | Actor/role/product/item/batch/bundle/movement/detail IDs | Retained for FE | Result |
| --- | --- | --- | --- | --- |
| PL300-1018-5a7bb0 | Owner runtime confirmation; loopback API/local mysqld; API-to-DB fixture linkage | Manifest below | Yes | Feature cases PASS; performance caveats |

| Case/variant | Expected | Actual sanitized evidence | Status | Retest |
| --- | --- | --- | --- | --- |
| Audit and plan | No API/DB execution | Source/artifacts inspected; updated LOCAL required keys present, DB/API configured loopback, Redis locality pending | DONE (audit only) | N/A |
| LOCAL connectivity | API liveness and selected DB reachable | GET /healthz: 200/status=ok; SELECT 1: success; DATABASE() matched LOCAL selection. Initial sandbox EACCES resolved by approved escalation. No credentials logged; no business writes | PASS | N/A |
| Runtime identity gate | Listener runs the approved backend-PL-300 build | API /version 200, development, commit/branch unknown. Listener PID312620 uses relative dist/app.js. Initial discovery was inconclusive; owner subsequently explicitly confirmed correct worktree/latest build before writes | RESOLVED (owner confirmation) | No feature failure |
| Worktree disk target checks | Configured task DB/cache remain LOCAL | Worktree .env DB host/port/name match LOCAL access; DB_TIMEZONE is UTC, RBAC_ENFORCEMENT=true, APP_TZ=Asia/Singapore. Worktree Redis host is local and prefix configured. App uses REDIS_HOST/PORT/PASSWORD, not REDIS_URL. API-to-DB linkage subsequently proven by dedicated login and stock persistence; process cwd remains owner-confirmed | PASS | No retest required |
| Feature live cases | Independent fixture membership/status/stock and role-permission oracles | Executed variant evidence below; no functional assertion failed | PASS for listed variants | No feature retest required |

## Current Run Evidence And Retained FE Fixtures

Marker: `PL300-1018-5a7bb0`. Seven dedicated accounts/roles created; persisted role-permission sets compared exactly before login. Passwords reuse the private LOCAL internal-account password from akses.env; do not copy that value here or into chat. No existing account/role was changed.

| Account key | Login email | Account ID | Role ID |
| --- | --- | --- | --- |
| all | pl300-1018-5a7bb0-all@example.com | 7488f19c-fd87-4e8b-8220-bb316e02d8a8 | 360d9998-e802-407e-b465-d35e986804f5 |
| own | pl300-1018-5a7bb0-own@example.com | 7d193ac5-1f2b-474c-be9c-8345bd3220ea | dd739e2d-5b87-47fc-bd3b-551348b0bac6 |
| report | pl300-1018-5a7bb0-report@example.com | c534cfb2-3bc9-499d-aadd-ace8e16075a6 | 204d821c-5cda-4909-85a1-72209ebb3d9a |
| in | pl300-1018-5a7bb0-in@example.com | 1a2851ee-3b47-4a4c-8f5b-93950a0e5272 | ca5fe179-fc3e-4c96-8265-3b46a1c7e599 |
| out | pl300-1018-5a7bb0-out@example.com | 886a698b-91e1-4062-9b61-02e5480fac27 | 11ac27ce-db74-4597-9178-999af29b4799 |
| both | pl300-1018-5a7bb0-both@example.com | 799751d9-889c-490b-8ed9-d22f9b165ef4 | 9b8acdc9-caac-4561-85f5-67c7492224b4 |
| none | pl300-1018-5a7bb0-none@example.com | 01fd7ff0-c83a-43fa-a157-e450442a6e73 | 9294895c-da91-40ac-a4f5-af0c6a799524 |

| Fixture | Product ID | Item ID | Batch ID | Bundle IDs |
| --- | --- | --- | --- | --- |
| A | 82785e19-e80d-4e4a-82eb-89eb1d119590 | a8468e33-0480-4167-aba4-2503ba79b267 | 1d36ee76-7cbe-4c48-b5ba-14f8c1572897 | b72ade44-c940-4a42-bcad-37a26cd3d080, e8ea65c9-72e2-456a-b3e7-385a3c30a008 |
| B | c242f5c0-0511-46ba-af82-9abcfa31ebd1 | bf666e92-bd25-4a24-aad1-bdc024cb1161 | 62e5732a-405f-425c-b11a-75c6e28c18b4 | a14721e7-dbbb-4659-ae8f-abbeb3ff640b |

- A: real IN/OUT/IN by own, two bundles of 5 pcs. Movements 100/101/102 have qty/before/after 10/0/10, 10/10/0, 10/0/10; each contains two details and creator equals own account. UTC recording time 2026-10-18 11:37:35 (Jakarta 18:37:35, MY/SG 19:37:35). Final stock 10, bundles IN_STOCK. Today (2026-10-18) own/specific-own history count exactly 6.
- B: real Stock In by all, one 7-pc bundle; today specific-all count exactly 1. No BC outboxes for either fixture; mapping fields were null before scan.
- C01 PASS: both GETs return 401 with absent and invalid tokens (four variants).
- C02/C03 PASS: All omitted includes both actors; selected own count6, selected all count1, unknown UUID count0. Own omitted/explicit/uppercase-own count6; foreign UUID403; spoofed query actor/permission cannot broaden scope. Operation-only and neither-report roles receive history403.
- C04/C05 PASS: All/report-only callers retrieve eligible operators; own/operation-only/neither receive dropdown403. Initial seven-account fixture search returned exactly all, own, in, out, both once each; report/none excluded. Historical extensions below add four eligible operators. Exact keys id/fullName, whitespace/blank search, escaped literal %_!, exact UUID, missing/ineligible UUID, mismatching search+UUID and pageSize1 passed.
- C06 PASS: synthetic fixture X includes one normal BATCH original plus compensation and REPACKING/ORDER_ITEM/MANUAL rows. Only original activity173 is returned on 2026-10-16 for actor both; no undo metadata leaked.
- C07 PASS: six one-record pages match independent DB timestamp/movement/detail descending order (all A timestamps equal); pageSize10/100 return identical expected order. Page7/size1 returns count6/pageNum6/records[]; selected own on 2026-10-01 returns count0/pageNum0/records[].
- C08 PASS: precomputed Jakarta, Kuala Lumpur and Singapore midnight boundaries include start/end-minus-one-second and exclude start-minus-one-second/end exactly. UTC ISO strings match inserted instants. Omitted timezone uses configured Asia/Singapore.
- C09 PASS: 17 invalid history variants return422 (missing/invalid/reversed/overlong ranges, invalid/offset/empty/overlong timezone, malformed UUID, zero/fraction/unsafe page/offset, zero/101 pageSize, unsupported years). Exact 2026-01-31 through 2026-04-30 accepted; 2026-05-01 rejected. Four invalid dropdown variants return422. Valid supported edge days 1001-01-01 and 9998-12-31 return200/count0.
- C10 PASS: current persisted name/role, reassigned role without scan permission, null actor, inactive/deleted actor, deleted/external role and soft-deleted Product Master retain matching activities. Ineligible identities do not appear in dropdown. These are labeled synthetic historical fixtures, not successful normal scans by inactive users.
- C11 PASS: full snapshots of all owned products/items/batches/bundles/movements/details remain byte-equivalent across successful/invalid GETs. SHA256 d167acb88c699c8941e193ad2b78c4314b4a5c43c807238d1fd2e945225496af. No task movement has a BC outbox. Task-only updates used ID equality; no unrelated account, role, stock or job was changed.
- C12 PASS: actual per-bundle SUCCESS results plus independently checked stock/status/count transitions 2/4/6. Real Undo not run.


No additional build/test/generation/migration is needed solely for this completed run's documentation review. Before a future authorized run, reverify the current target/runtime; if stale, the owner starts/restarts the correct worktree after checking LOCAL scheduler/cache/DB targets. Do not start a second server blindly or treat old listener/PID evidence as current. No runner framework or .http file is required.

Keep credentials/tokens/connection strings out of this file and terminal output. Retain owned fixture IDs and decisions for FE; no cleanup without owner agreement. Final handoff separates executed, owner-reported, pending, skipped and blocked items, and links back to this checklist rather than duplicating it.

## Historical And Boundary Manifest

These additional fixtures are synthetic read datasets; their stock transitions must not be used as evidence of operational scan workflow correctness. They intentionally share/repeat bundles and represent retained historical/legacy states. The real operational evidence is A/B only.

| Account key | Login email (only active/internal operators are usable) | Account ID | Current role ID |
| --- | --- | --- | --- |
| historical | pl300-1018-5a7bb0-historical@example.com | f9727260-a231-4fd2-a490-fe0d486dbd39 | 525161b3-5151-42ca-b25f-e942c8f4f515 |
| inactive | pl300-1018-5a7bb0-inactive@example.com | 9613b179-bbd4-4987-9e25-48e3b88dcd14 | 0776c1c0-f994-4526-aa6f-727c9513f3ca |
| deleted | pl300-1018-5a7bb0-deleted@example.com | 046be658-7f84-4f06-a75a-090d6338ad5d | 779049a8-2a1e-4452-b69c-7c6470877445 |
| deletedrole | pl300-1018-5a7bb0-deletedrole@example.com | d545f6cf-3894-4272-a8b8-dbb629a10248 | b70f902e-cc43-4169-b91d-de5682efd04f |
| external | pl300-1018-5a7bb0-external@example.com | b5ac09da-7bc1-4ba9-88d6-7d59bc5ae456 | 72a0712d-f208-4fe4-a65c-a600a2087031 |
| lostscan | pl300-1018-5a7bb0-lostscan@example.com | fe859a32-dd21-47b0-8b06-aa8d74c832ab | 9294895c-da91-40ac-a4f5-af0c6a799524 |
| literal | pl300-1018-5a7bb0-literal@example.com | d8b9d8dd-be0c-4aa1-92e3-4efd51127d0a | 5c7f25b2-8b5f-4436-84d4-4d8b85cbddbe |
| boundaryJ | pl300-1018-5a7bb0-boundaryJ@example.com | 18a46bc4-a653-4a97-aeae-d5044f946257 | 9b8acdc9-caac-4561-85f5-67c7492224b4 |
| boundaryS | pl300-1018-5a7bb0-boundaryS@example.com | c5cf82ff-b6b7-428c-981e-86190cf0d44c | 9b8acdc9-caac-4561-85f5-67c7492224b4 |

Roles for these synthetic users have Stock In+Item Read except boundaryJ/boundaryS which reuse the both-operation role. lostscan was reassigned to none; inactive is INACTIVE, deleted is soft-deleted, deletedrole has a soft-deleted role, external has an EXTERNAL role deliberately modeling invalid legacy assignment. Do not use those negative identities as normal FE login accounts. Historical/literal and boundary identities are operation-only, not report readers.

| Fixture | Product ID | Item ID | Batch ID | Bundle IDs | Movement/detail ID pairs |
| --- | --- | --- | --- | --- | --- |
| Y | 9696d3d6-20db-4bee-b532-e309066fd7b5 | ce1a77ba-eab8-41ca-9907-0ebe7b7b0c66 | c0f4a9c0-ad3c-4a89-82b6-524ebb53f01e | a23f1f4b-077a-4810-b8be-7df5b459e359 | 104/172 |
| X | ded6750d-6511-46f0-a2d0-1c92c1c742fa | 4e64a6a4-a236-4d5a-8a36-4ec81fd1a787 | c0990534-50c5-4723-83aa-f1d69a13b71e | c2e93ba6-82c1-4ecb-be06-ccf978a15a75 | 105/173, 106/174, 107/175, 108/176, 109/177 |
| H | 641ecaa8-f283-45d5-82db-a8da488603ff | b7b4ef88-4467-4c17-a911-9ad862a35320 | 5c07faad-1d87-43a1-9a07-096955c0f49f | d56d5516-6d8e-4059-8422-c86a60b76f5b | 110/178, 111/179, 112/180, 113/181, 114/182, 115/183, 116/184, 117/185 |
| boundaryJ | 0b11e25b-1058-4126-9b44-6b805bf91810 | 6019e727-a755-4ab4-a7c6-342c1aa5d84e | e1ce52c5-569d-4174-bc3d-6dba2db14e0a | 1014fd36-8b26-43cc-b5b7-8d8a5f4f056a | 118/186, 119/187, 120/188, 121/189 |
| boundaryS | 5c39f5b1-01a0-416f-b699-797a396e2a8a | bad18316-14d9-409c-99d0-57236d17eb7c | 7385595a-0258-4395-b4f3-1b529bc85072 | 391f0327-f717-430d-a72f-8e534211cb78 | 122/190, 123/191, 124/192, 125/193 |

A movement/detail mapping: 100 -> 165/166; 101 -> 167/168; 102 -> 169/170. B: 103 -> 171. Historical group H has soft-deleted Product Master; deleted roles remain retained, so their current role names are still returned rather than null.

## FE Manual Acceptance Map

Backend API/DB expectations below were executed by the agent. The owner subsequently reported all supplied FE walkthrough groups pass: All/Own/report-only/operator/no-report access, actor/date counts, reload/search/pagination, account-switch stale-data prevention, loading/empty/error-retry and mobile/time display. This is owner-reported acceptance without screenshots, browser instrumentation or exact per-step logs; it is not agent-executed browser verification. Use fresh login after switching accounts.

| Login suffix (append to marker, then @example.com) | Persisted permission set | Expected FE access |
| --- | --- | --- |
| -all | Read All + Own + Stock In/Out + Item Read | Scan Report visible; user dropdown visible; all actors or selected actor |
| -own | Read Own + Stock In/Out + Item Read | Scan History visible; no user dropdown; server restricts to self |
| -report | Read All + Own + Item Read only | Report/dropdown accessible; this account itself is not an eligible dropdown option |
| -in | Stock In + Item Read | No Scan Report access; eligible dropdown option for an All reader |
| -out | Stock Out + Item Read | No Scan Report access; eligible dropdown option for an All reader |
| -both | Stock In/Out + Item Read | No Scan Report access; one dropdown option despite both operation permissions |
| -none | Item Read only | Stock Management access; no Scan Report action; direct report API403 |

Password for these dummy accounts is the existing private INTERNAL_APP password from the LOCAL access file (legacy key spelling ITNERNAL_APP_PASSWORD). No password/token values are recorded. Exact emails are listed above.

| Date From / To | Timezone | Login/filter | Expected API result and FE display |
| --- | --- | --- | --- |
| 2026-10-18 / same | Asia/Jakarta (MY/SG same membership) | own login | 6 activities: 4 Stock In, 2 Stock Out; two bundles repeated; no user dropdown |
| 2026-10-18 / same | Asia/Jakarta | all or report login, All Users | 7 activities at the end of this run: own6 + all1; count may grow if someone performs more LOCAL scans |
| 2026-10-18 / same | Asia/Jakarta | All reader selects own | Exactly6; stable detail order 170,169,168,167,166,165 |
| 2026-10-18 / same | Asia/Jakarta | All reader selects all | Exactly1 (activity171) |
| 2026-10-17 / same | Asia/Jakarta | All reader selects all | Exactly1 synthetic prior-day activity172; this is not a real prior-day scan |
| 2026-10-17 / same | Asia/Jakarta | own login | Empty/count0; no fabricated cross-user rows |
| 2026-10-01 / same | Asia/Jakarta | own login | Empty/count0/pageNum0 |
| 2026-10-16 / same | Asia/Jakarta | All reader selects both | Exactly1 original activity173; compensation174 and non-BATCH175-177 excluded |
| 2026-10-15 / same | Asia/Jakarta | All reader selects historical | Exactly1, current name and current role; soft-deleted product retained |
| 2026-10-15 / same | Asia/Jakarta | All Users | Includes eight owned H activities178-185, one Unknown user. Inactive/deleted/no-longer-eligible actors remain historical rows even when absent from options |
| 2026-10-14 / same | Asia/Jakarta | All reader selects boundaryJ | Exactly2 IDs188,187; UTC 2026-10-14 16:59:59 and 2026-10-13 17:00:00 |
| 2026-10-14 / same | Asia/Kuala_Lumpur or Asia/Singapore | All reader selects boundaryS | Exactly2 IDs192,191; UTC 2026-10-14 15:59:59 and 2026-10-13 16:00:00 |

For an ineligible historical user, use a saved/direct userId filter and preserve Selected user fallback; do not expect that actor to appear in the current dropdown. Search marker PL300-1018-5a7bb0 now yields nine eligible identities: all/own/in/out/both/historical/literal/boundaryJ/boundaryS. report/none/inactive/deleted/deletedrole/external/lostscan are excluded.

## EXPLAIN Evidence And Limits

Executed ordinary EXPLAIN on 24 source-reconstructed variants with actual fixture parameters, then additional actual captured runtime SQL. No EXPLAIN ANALYZE, index, server restart, logging or performance_schema consumer change.

- Snapshot cardinalities: movement122, detail192, account25, role21, role-permission144. These are tiny LOCAL tables, not a load test.
- Source-reconstructed day bounds: BATCH, 2026-10-17 17:00:00.000 <= createdAt < 2026-10-18 17:00:00.000; actor omitted or 7d193ac5-1f2b-474c-be9c-8345bd3220ea; limit10/100, offset0/100.
- Source-reconstructed three-month bounds: 2026-07-17 17:00:00.000 <= createdAt < 2026-10-18 17:00:00.000, corresponding to inclusive Jakarta dates 2026-07-18 through 2026-10-18. Same actor/page variants.
- Enrichment uses exactly [170,169,168,167,166,165], never all history IDs. Only six actual selected rows exist for this actor; 100-ID enrichment was not fabricated.
- Dropdown variants: ACTIVE, INTERNAL, operation permission array [inventory.stock_movement.stock_in, inventory.stock_movement.stock_out], limit100; literal pattern %PL300-1018-5a7bb0 literal !%!_!!%; exact actor 7d193ac5-1f2b-474c-be9c-8345bd3220ea.
- Actual capture: page thread806/event255, count thread812/event110, enrichment thread806/event257, marker-search dropdown thread806/event251. These were queried from existing events_statements_history; history_long was disabled and unavailable. Captured statements below contain real request/fixture parameter literals.
- All Users and wide-range/page-size variants are source-reconstructed, not claimed as captured runtime statements.

| Query | Observed access / estimated rows | Important Extra |
| --- | --- | --- |
| All page (day / three months) | movement ref idx_stock_movement_undo_of_unique, ~101 rows; detail ref StockMovementId | Using temporary; Using filesort |
| All count | same movement/detail keys, no display joins | Using index condition; Using where; detail Using index |
| Own page | movement ref idx_stock_movement_created_by_account, ~3 rows; detail ref StockMovementId | Using temporary; Using filesort |
| Own count | actor index, ~3 rows; detail FK index | No display joins/sort |
| Enrichment | detail PRIMARY range, 6 rows; remaining joins PRIMARY eq_ref, 1 row | Page-bounded, no N+1 |
| Dropdown list / contains | permission unique-code index range2; role-permission/role/account keyed joins | Temporary/filesort and semijoin dedup |
| Dropdown exact actor | account/role PRIMARY const, one row; pivot PRIMARY | FirstMatch |

Assessment: selected-actor and page enrichment use useful existing keys. All Users still examines a broad non-compensation population and sorts; a selective global date-range path is not demonstrated. Performance at production volume remains unverified. No migration/index decision is justified solely by this small dataset; discuss realistic cardinalities/plans before changing indexes.

### Actual Captured Runtime SQL

```sql
SELECT CAST(d.id AS CHAR) AS activityId,
                    CAST(m.id AS CHAR) AS movementId, m.createdAt, m.movementType
                FROM tb_stock_movement m
                JOIN tb_stock_movement_bundle d ON d.StockMovementId = m.id
                WHERE m.refType = 'BATCH'
            AND m.UndoOfStockMovementId IS NULL
            AND m.createdAt >= '2026-10-17 17:00:00.000' AND m.createdAt < '2026-10-18 17:00:00.000'
            AND m.CreatedByAccountId = '7d193ac5-1f2b-474c-be9c-8345bd3220ea'
                ORDER BY m.createdAt DESC, m.id DESC, d.id DESC
                LIMIT 10 OFFSET 0;

SELECT CAST(COUNT(*) AS CHAR) AS count
                FROM tb_stock_movement m
                JOIN tb_stock_movement_bundle d ON d.StockMovementId = m.id
                WHERE m.refType = 'BATCH'
            AND m.UndoOfStockMovementId IS NULL
            AND m.createdAt >= '2026-10-17 17:00:00.000' AND m.createdAt < '2026-10-18 17:00:00.000'
            AND m.CreatedByAccountId = '7d193ac5-1f2b-474c-be9c-8345bd3220ea';

SELECT CAST(d.id AS CHAR) AS activityId,
                a.id AS userId, a.fullName, r.name AS roleName,
                b.id AS bundleId, b.bundleCode, batch.id AS batchId, batch.batchCode,
                i.id AS itemId, i.itemCode, p.name AS itemName
            FROM tb_stock_movement_bundle d
            JOIN tb_stock_movement m ON m.id = d.StockMovementId
            JOIN tb_qr_bundle b ON b.id = d.BundleId
            JOIN tb_qr_batch batch ON batch.id = b.QrBatchId
            JOIN tb_item i ON i.id = m.ItemId
            JOIN tb_product_master p ON p.id = i.ProductMasterId
            LEFT JOIN tb_account a ON a.id = m.CreatedByAccountId
            LEFT JOIN tb_role r ON r.id = a.RoleId
            WHERE d.id IN (170, 169, 168, 167, 166, 165);

SELECT a.id, a.fullName
            FROM tb_account a
            JOIN tb_role r ON r.id = a.RoleId
            WHERE a.status = 'ACTIVE' AND a.deletedAt IS NULL
                AND r.roleType = 'INTERNAL' AND r.deletedAt IS NULL
                AND EXISTS (
                    SELECT 1 FROM tb_role_permission rp
                    JOIN tb_permission p ON p.id = rp.PermissionId
                    WHERE rp.RoleId = r.id AND p.code IN ('inventory.stock_movement.stock_in', 'inventory.stock_movement.stock_out')
                )

                AND a.fullName LIKE '%PL300-1018-5a7bb0%' ESCAPE '!'
            ORDER BY a.fullName ASC, a.id ASC
            LIMIT 100;
```

### Source And Build Identity

The owner confirmed latest worktree runtime. The process itself exposed only relative dist/app.js and unknown branch/commit; hashes below were recorded from disk after testing, not obtained from process memory.

| File | SHA256 |
| --- | --- |
| src/usecases/scanReport/ListScanHistoryUseCase.ts | a08b84308ffa7efcbd956fadb2dbe381f68ab4df313762404336a7fc973e7ef5 |
| src/usecases/dropdown/ListScanReportUsersDropdownUseCase.ts | dc11aae8e2e3aba1c73222105029536c970644993f8f523f76bbb8ae507eebd5 |
| dist/usecases/scanReport/ListScanHistoryUseCase.js | feafd616e8e4a6f95105de1fa54329c8d14e5c5b9c5bd44259f858316b2f1b91 |
| dist/usecases/dropdown/ListScanReportUsersDropdownUseCase.js | ea15708dfdbecd3c1aa5d69e624ddca38bf05adbfef54a4e8ce95e648129991a |

## Residual Coverage And Owner Handoff

- No executed functional assertion failed. Session/role cache freshness immediately after revocation is NOT claimed: historical task identities were changed before report reads; no global cache flush or configuration toggle was used.
- Live RBAC-disabled configuration variant was not executed because changing the running shared configuration is outside this run; unit coverage and source enforce scope independently of bypass.
- Missing-role null cannot be created safely under current valid foreign-key constraints; no FK disabling/hard-delete corruption was performed. Null actor and soft-deleted role/product were tested.
- Real Undo endpoint, BC integration/export/worker paths, and concurrent scan snapshot consistency are outside this report run. Compensation exclusion used a labeled synthetic ledger fixture.
- No production-volume benchmark or 100-record real page/enrichment fixture was executed. Limit100 request/pagination was tested with actual six-row actor data. FE walkthrough passed according to the owner, not an agent browser execution.
- Owner explicitly deferred live permission revocation during an active session and realistic-volume performance testing. These remain DEFERRED / NOT TESTED, not PASS, and limit security freshness/performance claims.
- Existing global sequence allocation advanced only through authorized real stock requests; no sequence was reset or manually overwritten.
- Retain all marker-owned rows for FE. Do not clean up or reuse another task's dummy data.
- Durable rules and source map now live in the [maintenance guide](../scan-report/README.md); this checklist remains the verification/fixture authority. Temporary implementation planning is retired after documentation transfer. Retain the deferred checks and fixture IDs above; no additional backend build/test/migration/generator command is required by this handoff.
