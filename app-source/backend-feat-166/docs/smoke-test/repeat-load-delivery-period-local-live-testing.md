# Repeat Load And Delivery Period: LOCAL Backend Live Testing

Prepared: 2026-10-20. Status: EXECUTED BE CASES PASS WITH EXPLICIT SAFETY GAPS. Initial C02 stale assertion corrected against existing source and retested; no application fix. Resumed run97 HTTP checks plus blackout follow-up23 checks matched with scoped DB assertions. Blackout setting restored exactly; active-processing BC guard remains NOT RUN.

This is an execution/evidence checklist, not a second implementation plan or
feature specification. See [implementation plan](../order/repeat-load-delivery-period-implementation-plan.md),
[order contract](../order/order_flow_specification.md), [schedule rules](../order/leadtime_blackout.md)
and [edit rules](../order/cancel-edit/edit-order-flow.md). Follow repo testing rules.

## Audit And Scope

- POST `/v1/orders`: customer creates `order_created`; internal creates one or
  more orders with `order_sent` and two audit transitions per result. REPEAT uses
  submitted final quantities unchanged; only SPLIT produces siblings.
- PUT `/v1/orders/:id`: existing RBAC/status/BC/claim guards; metadata reconciled
  from the locked header in the same transaction as items. Date validation runs
  only when start/end changes. Never replay Repeat/Split during edit.
- GET detail returns nullable metadata; list/config contracts remain unchanged.
- Audit source: OrderRouter/OrderController, OrderSchema, Create/Update/Get/List
  usecases, OrderDeliveryPeriodHelper, validation/snapshot/weight/PO/BC guards,
  customer/admin approval, AllowCustomerEdit and email recipient/sending helpers.
- References reviewed: existing LOCAL scan-history/stock-undo smoke checklists,
  BSO-status BE API and BSO-as-Project BE/worker checklist safety conventions.
  Historical fixture IDs/results are not reused and FE cases are excluded here.
- Owner reports migrations, 251 unit tests, 142 integration tests and build passed.
  This is owner-reported automated verification, not live runtime/target proof.
- Access file structure inspected without emitting values: a LOCAL marker and
  expected DB/auth/cache/API keys are present. No API/DB connection attempted.

## Mandatory Safety Gates

- [x] Owner authorizes live execution after reviewing this checklist and side effects.
- [x] Read only the bounded LOCAL block in the access file at the original BE
  checkout. Stop at the next section marker (case-insensitive LOCAL/STAGING).
  Reject duplicate keys inside the chosen block and missing/ambiguous boundaries;
  never use whole-file dotenv/last-value-wins. Do not log values, tokens or URLs
  containing credentials. Access credentials are bootstrap-only, not test fixtures.
- [x] Verify API loopback/local listener, no redirect/proxy to remote; DB host,
  listener/process and DATABASE()/server identity match the intended LOCAL DB.
  Check app runtime DB selection against access selection, not just disk config.
  Redis must also be this computer (loopback or verified local interface), with
  intended task namespace; no global flush/session deletion. Stop if uncertain.
- [x] Owner confirms active server started/restarted from the latest build of
  `worktrees/backend-PL-300`. Inspect /version, listener/process and dist artifacts;
  record limitations if relative dist/app.js prevents independent cwd proof.
  Check /healthz and /readyz only after execution authorization.
- [x] Confirm runtime RBAC_ENFORCEMENT=true and real fixture role permissions.
  Do not claim middleware denial coverage with enforcement disabled.
- [x] Verify both nullable enum columns/migration in this exact LOCAL database.
- [x] Review email/network isolation and global notification audience below.
  Do not send any write request until applicable side effects are approved/safe.
- [x] Discover active LOCAL BSO/product eligibility and relevant config read-only.
  Do not sync/import/refresh BSO, modify existing allowed products or global settings.
- [x] Check the fresh run marker is unused, then prepare task-only fixture manifest
  and independent expectations BEFORE HTTP writes. Keep fixtures for FE checks.

Build/test/migration/generation/start/restart remain owner-only. Build is already
reported passing; if runtime is stale, request owner restart, not another automatic
build. No server, worker, scheduler, credential or global configuration changes by agent.

## Side Effects And Execution Boundaries

| Action | Side effect / required boundary |
| --- | --- |
| Login/context/GET | Auth, context, rate-limit and permission Redis/cache writes may occur. Use dedicated identities and normal login/context selection; no forged tokens or shared-user session changes. Feature GETs do not mutate orders. |
| Customer create | Order headers/items/status logs and project/month sequence; generated PO suffix; post-commit project approver notifications and Mailgun email. Limit project membership to task accounts. Sequence allocation is normal API behavior; never reset counters. |
| Internal create | Same writes; auto-customer-approval creates two logs. Notifications and email target global admin-approval recipients, potentially existing LOCAL accounts. Dummy project isolation alone does NOT isolate this audience. Separate owner approval required for these LOCAL notification inserts and email isolation. |
| Customer edit/revision | Header/item reconciliation and audit logs; revision/confirmed resubmit can notify/email approvers. Normal own-order edit differs from resubmission. Preserve links/claims and quantities. |
| Admin edit / allow edit | Admin edits can email creator/project approvers; allow-edit emails creator. Use task-only target orders and audited local delivery isolation. |
| Customer approval | Approve -> order_sent; reject -> order_rejected_by_customer. Writes status/log/notifications; approve also emails creator AND global admin approvers. Global audience requires explicit approval even without BC. |
| Admin approve / retry / unified approval as admin | Can allocate item bindings, persist BC staging outbox and trigger integration processing. EXCLUDED. Do not approve/confirm or retry, even with dummy BSO references. |
| Direct fixture setup | Transactional task-owned customer/project/accounts/roles/pivots/truck/products/LOCAL BSO header/lines/bridges as required. No shared role edits, global catalog sync, schema alteration, FK disabling, TRUNCATE, sequence reset or edits to other tasks' dummies. Label synthetic fixtures explicitly. |
| Synthetic confirmed/history fixtures | Optional, separately gated: only task-owned rows, no claimable outbox/jobs. Confirmed status set directly is synthetic setup, NOT proof of real BC confirmation. PROCESSING/PENDING fixtures must not be consumed by existing workers/schedulers. Default skip if containment cannot be proved. |

Mailgun uses its configured base URL and sends whenever recipients exist; LOCAL
NODE_ENV does not automatically suppress email. No existing send-disable switch was
found in the audited sending path. Dummy email addresses or expected provider errors
do NOT prevent external requests. Prefer an owner-configured LOCAL mail capture or
verified outbound isolation. Do not change source to bypass side effects. Without
containment/approval, mark affected cases BLOCKED rather than claiming full coverage.

After writes, observe task-scoped notifications/logs and outbox absence with bounded
polling; HTTP success does not prove post-commit effects completed. Any unexpected
outbox/external activity stops the run. Do not cancel or delete unrelated jobs.

## Fixture Manifest And Independent Oracle

Run marker: `RLP-1020-<8 hex>` (generate once, check unused). Keep the marker in
task-owned names, project code and PO base within existing field limits. Do not reuse
`PL300` scan/stock fixtures or historical smoke data merely because names resemble this task.

Create dedicated external Creator A, Creator B (same project, no update_project),
Approver, foreign-project creator, no-order-permission actor and internal create/edit
actor. Reuse existing permission definitions read-only; new role/pivots include the
real required permission implication closure. No global permission sync. Use fresh
sessions after fixture setup; do not flush shared RBAC cache.

Fixture projects must be active and BSO-orderable with LOCAL active mappings for
every chosen panel length/accessory. Prefer isolated synthetic LOCAL mapping rows;
do not assign task accounts to real business projects or call BC to create mappings.
Choose deterministic allowed product dimensions/truck tolerances, recording actual
values before requests. Keep inventory untouched; create/edit do not require BC confirm.

Example oracle, use only if fixture values exactly match:

| Basis | Independent expectation |
| --- | --- |
| Panel 44.2 kg/m2, width 600 mm, length 3000 mm | 79.56 kg/piece; 5 pieces = 397.80 kg |
| Accessory 0.50 kg/unit; per-load qty10 | 5.00 kg; mixed per-load total = 402.80 kg |
| Repeat N=3, input concept 5 panels + 10 accessories/load | Submit FINAL qty15 + qty30; one order, truckCount3, weight 1208.40 kg |
| Individual N=3, submitted qty15 + qty30 | One order, same total 1208.40 kg; no multiplication |
| Split N=3, submitted qty5 + qty10 | Three orders, truckCount1 each, 402.80 kg each, distinct codes/PO suffixes/items |
| Truck max10 tons + above tolerance2 | Upper bound12000 kg/load, 36000 kg/3 loads. Accessory qty72000 = exact aggregate bound; qty72001 = 36000.50 kg and rejected. Split single-load equivalents qty24000 / qty24001. |

Use documented two-decimal item rounding and sum rounded item weights. Do not use
the endpoint response or the implementation helper itself to supply expected values.
For real catalog choices calculate and freeze a replacement oracle before execution.
Below-capacity creates are valid BE behavior; FE underload confirmation is not a new BE rule.

Select future dates from SG today/config earliest date and active blackouts, without
altering config. Freeze literal dates per case. Include DAY, WEEK +6, MONTH +1
clamped (e.g. 31 Jan2027 -> 28 Feb2027), leap clamp (31 Jan2028 -> 29 Feb2028),
and year rollover if valid under current lead time. Dates are inclusive, loads are
total for the window, not a recurring or daily multiplier.

| Entity / purpose | Task-owned IDs | Synthetic? | Retained for FE |
| --- | --- | --- | --- |
| Marker, customers/projects and BSO mappings | RLP-1020-e21a841d; customer ce1210d9-4641-45d4-8d54-43ec5ff01ea9; project A 53d8fc5e-c3fc-4f9d-b851-79125312c52a, B 0bf58f12-9eac-43c5-bc02-0ca36c87ecc6; synthetic BSO numbers marker+A/B | Yes | Yes |
| Accounts/roles and permission pivots (no credentials) | Creator A 24aa6448-7850-4d53-aeba-bab6b72bad3c; B 883f059f-c85b-4e7e-9e1d-d4b0ca3d3940; approver 1bd6fda1-7bcd-4a4a-9d6e-553c9960c187; foreign 1fe954da-e690-409f-9fb9-aab27d5507a1; no-permission 34bf23e1-503d-4c60-85c1-91b6cb737dc2; internal a16d6782-bd25-446d-8565-729d402aba65 | Yes | Yes |
| Truck, panel/accessory and allowed-product rows | Truck 5c62b433-ac53-4df4-aaee-b9192efbc40b; panel c3a3c4a9-ad8b-4ec1-8a0d-da88a1236ff6; accessory 9a5a788c-c2ad-42aa-9fe2-a1cbad11e9e4; both projects allow both products and self collection, mappings panel3000/4000 and accessoryNULL | Yes | Yes |
| Original Individual/Repeat/Split orders and items | Repeat customer56, internal57; Individual58, omitted/default mode59; Split60/61/62. Originals retained; complete run35 orders56..90 /64 item rows | API-created | Yes |
| Revision/legacy/BC-lock fixture rows | Final manifest below; synthetic legacy82, historical84, cancelled87, confirmed setup/resubmitted88; terminal synthetic CANCELLED outbox34 for order90 | Synthetic states explicitly labeled | Yes |

## Critical And High Cases

Use PASS / FAIL / BLOCKED / NOT RUN / N/A with a reason. Every variant remains
unchecked until evidence exists. Stop at the first unexpected result; record and
discuss before further writes. No fixes or source changes just to make a case pass.

| Done | ID | Priority | Request / case | Independent expected result |
| --- | --- | --- | --- | --- |
| [x] | C01 | Critical | POST/PUT/detail/config without token and invalid token; no valid cookie | 401; no order/item/log/outbox mutations or exposed order data. |
| [x] | C02 | Critical | Valid payload as no-permission caller; foreign project selection/read/edit; Creator B edits A with update_own only | Missing endpoint permission403; forged external ProjectId403. With a valid assigned active-project context, cross-project GET detail returns404 (project-scoped lookup hides the order), while cross-project PUT edit returns403. Same-project non-owner with update_own is400 OrderNotEditable per existing usecase, not assumed403. No mutation. |
| [x] | C03 | Critical | Customer Repeat, WEEK, N=3; GET detail + DB | 201 one identity; final qty15/30 unchanged; weight1208.40 with example oracle; truckCount3, REPEAT/WEEK; order_created, creator/project identity and initial log correct; reload persists. |
| [x] | C04 | Critical / gated | Internal Repeat for same isolated project | 201 one order, same quantities/weight/metadata; order_sent and distinct null->created->sent audit rows. Global admin audience explicitly approved; no BC outbox. |
| [x] | C05 | Critical | Individual explicit COMBINE and omitted mode; period null/omitted | One order, submitted quantities unchanged; saved COMBINE and periodNULL for legacy request. Arbitrary otherwise-valid range is not limited to one month. |
| [x] | C06 | Critical | Split N=3 with periodWEEK | Exactly3 orders, each truckCount1, SPLIT/WEEK, full input qty5/10, weight402.80, unique item IDs/codes/PO suffixes; no sibling grouping implied. |
| [x] | C07 | High | DAY/WEEK/MONTH exact dates, month clamp/leap/year rollover; valid enum but wrong end; malformed dates/enum | Valid dates201 with literal strings unchanged; mismatch422 on deliveryEndDate; enum422 on deliveryPeriod; invalid calendar date422, not500. Month must not subtract a day. |
| [x] | C08 | Critical | Repeat and Individual exact upper bound / +0.5kg; Split one-load bound/+0.5kg | Exact bound accepted; excess400 and no extra order/header/item/log. BE Repeat validates submitted aggregate, not a fabricated per-load input. No extra BE underload rejection. |
| [x] | C09 | High | truckCount missing/0/21; 51 combined rows; invalid display sequence; valid Repeat count1 | Invalid DTO422 with appropriate field; Repeat1 remains API-compatible, creates one order. UI hides selection at1 but BE has no new min2 restriction. |
| [x] | C10 | Critical | Self Collection create with omitted/COMBINE and valid stale period; explicit REPEAT/SPLIT | Eligible collection201: both metadataNULL, all truck/shipping fieldsNULL, dates not reinterpreted. REPEAT/SPLIT422 on mode. Invalid period enum still422. |
| [x] | C11 | Critical | PUT Repeat/Individual/Split result as authorized owner: quantities/count change; internal edit | One existing order only, submitted quantity unchanged; mode retained descriptively, period retained for exact new dates or cleared otherwise; no siblings/re-multiplication. Internal edit preserves order_sent and adds action-only audit. |
| [x] | C12 | Critical | PUT Delivery -> Self Collection -> Delivery; legacy null metadata | Both metadata and truck fieldsNULL on collection; returning Delivery does not restore/infer mode/period. Legacy NULL staysNULL even with DAY dates. Changes confined to fixture. |
| [x] | C13 | High | PUT supplies either metadata (including null); otherwise valid payload | 422 create-only field path. Header/items/logs unchanged. |
| [x] | C14 | High | Full-window blackout/lead time | Enabled start/end/interior inclusive overlap400; before earliest400; clean range succeeds. Owner separately authorized temporary enable/restore; existing blackout rows unchanged. Disabled and enabled behavior independently verified. |
| [x] | C15 | High | Unchanged fixture historical dates before lead time or overlapping blackout | Authorized other-field edit succeeds under existing schedule rule; incompatible period clears, mode preserved. Enabled-blackout unchanged overlap verified separately on83 with exact WEEK retained. |
| [x] | C16 | Critical / gated | Customer rejection -> revision resubmit and invalid repeated transition | On separate Repeat fixture: rejected_by_customer with note/log; revision PUT resets to order_created, retains/clears metadata by dates, quantities unchanged. Stale transition400; no extra writes. Owner allowed automatic emails; delivery assertions skipped. |
| [x] | C17 | High / gated | Customer approve and attempt external edit while order_sent | Approve -> sent with correct audit; external edit400 and metadata unchanged. No admin confirm. Global recipients explicitly approved. |
| [ ] | C18 | High / gated synthetic | Cancelled/confirmed one-time-edit and historical/processing BC guards | Use only isolated reviewed synthetic fixtures if needed. Cancelled denied; confirmed without allowance denied; permitted resubmit consumes allowance/reset approval. Staging-history relevant edit400, no metadata mutation; PROCESSING prevents edit. No actual BC confirmation/job consumption; otherwise mark BLOCKED. |
| [x] | C19 | Critical | Snapshot task header/items/PO/status/logs/outboxes before rejected request and after successful reload | Rejected calls have zero task business deltas; successful creates/edits match expected deltas, stable item IDs and weights. No API-created BC outbox/run; the one explicitly synthetic terminal outbox is unchanged. |
| [x] | C20 | High | GET detail as authorized customer/internal; GET list and config; invalid/absent IDs | Detail exposes both nullable fields; list shape unchanged without metadata; config sufficient. Literal SG date strings roundtrip unchanged. Browser timezone matrix remains separate FE QA, not claimed here. No order mutation from reads. |
| [x] | C21 | High | Ordinary EXPLAIN on actual bounded SQL and labeled source equivalents/parameters | See final SQL evidence; no EXPLAIN ANALYZE, configuration/index changes or performance pass inferred from small data. |

Auth/permission negative cases use otherwise-valid bodies and a known fixture ID so
schema/not-found cannot mask the intended guard. No retries of successful create:
POST has no request idempotency; ambiguous timeout requires lookup by fixture marker
and captured IDs before deciding whether a new request is safe.

## SQL And Persistence Evidence

- Capture actual SQL and its parameter values using already-available safe local
  instrumentation/history, without enabling global logging or leaking auth data.
  If unavailable, distinguish source-reconstructed SQL from actual runtime SQL;
  request owner-provided sanitized trace rather than claiming it was captured.
- Relevant queries: create header lookup by bounded orderCode IN list; edit PK
  header read/lock and order-item read by OrderId; task metadata detail PK read;
  active mapping lookup when selected products/lengths require it. Do not profile
  unrelated worker/report SQL just because an old checklist included it.
- Ordinary EXPLAIN SELECT equivalents only; never execute another modifying query
  or lock transaction for profiling. Record exact actual predicates/IDs, chosen key,
  access type, estimated rows/Extra and table/cardinality context in sanitized form.
- A2 adds two columns to existing INSERT/UPDATE, no extra queries or indexes.
  Check relevant actual plans if available; tiny fixtures cannot prove scale.
  Query-plan limitations are separate from functional PASS; no speculative index.

## Execution Evidence

Execution authorized by owner on 2026-10-20. Automatic emails and global LOCAL
admin notifications explicitly allowed; email delivery assertions SKIPPED. Runtime
restart/latest worktree owner-confirmed. Listener API PID431556, MySQL PID7000;
MySQL server hostname/database match this computer/LOCAL selection. /healthz and
/readyz200 (DB/Redis connected); /version development build time2026-10-19T18:51:54.893Z,
commit/branch unknown, relative process command dist/app.js. Disk compiled create/edit
contain metadata; their filesystem build times precede that runtime build time.
Column enums/nullability and SequelizeMeta migration independently checked in LOCAL.

Fixture setup committed transactionally with the exact oracle values above.
Initial setup attempt rolled back completely because the synthetic line reference
exceeded varchar20; only fixture reference shortened before setup retry (no source
change). This was setup discovery, not an API feature test failure. Task fixture
upload is metadata-only placeholder (no storage upload/media claim). Credentials
are random and held in memory only; fixture access for FE is arranged separately.

### Initial Run Evidence (Historical Stop)

The following table preserves the first-run stop; the resumed evidence below
supersedes its NOT RUN entries, without erasing the original assertion mismatch.

| Case / variant | Frozen expected | Actual sanitized evidence | Status / retest |
| --- | --- | --- | --- |
| Audit/plan | Source/access structure only; no live calls | Source/reference audit complete; LOCAL values not exposed | COMPLETE (audit only) |
| LOCAL runtime and dependencies | Correct checkout/build and LOCAL API/DB/Redis | Listener/server identity and readiness passed; worktree/process linkage owner-confirmed, disk build inspected; API-written orders read in this LOCAL DB | PASS with stated runtime-proof limitation |
| Side effect authorization | No unapproved external calls/global audience | Owner explicitly permits automatic email sending and LOCAL global-admin notifications; email delivery assertions SKIPPED. BC approval/retry remains excluded | OWNER-APPROVED |
| C01 | Eight unauthenticated/invalid-token endpoint variants401, no business writes | All eight401; task order count0 before happy-path requests | PASS |
| C02 executed create/PUT variants | No-permission create403; foreign ProjectId403; same-project non-owner PUT400; foreign-project PUT403 | All four matched; task header/item/status-log/change-log snapshot unchanged | PASS for these variants only |
| C02 foreign-project GET | This run's assertion incorrectly expected403 | Actual404 Order not found; run stopped immediately. Source GetOrderUseCase lines49-58 scopes by ProjectId, lines96-98 throws not-found. Existing non-disclosure behavior, not a Repeat/period regression. Current checklist already specifies404; do not alter the application to satisfy the stale assertion | ORIGINAL ORACLE FAIL; SOURCE EXPLANATION CONFIRMED; no retest |
| C02 no-permission PUT/GET |403 | Not reached after stop | NOT RUN |
| C03 POST and DB variants | One Repeat order, qty15/30,1208.40kg,REPEAT/WEEK,count3,created | Order56 and items exact; null->created audit; creator/project correct | PASS for POST/DB; authorized GET detail NOT RUN |
| C04 | Same totals, internal sent and two logs | Order57 qty15/30,1208.40kg,REPEAT/WEEK,count3,sent; null->created->sent logs | PASS |
| C05 | Explicit/default COMBINE, periodNULL, no multiplication, legacy range | Orders58/59 qty15/30,1208.40kg,count3,COMBINE,NULL; range2026-11-02..2026-12-15 accepted | PASS |
| C06 | Three orders and distinct identities | Orders60/61/62 each qty5/10,402.80kg,count1,SPLIT/WEEK; six unique item IDs and distinct codes/suffixes | PASS |
| C19 observed safety subset | Denials make no business delta; no BC work | Snapshot unchanged through negative PUT/GET group; zero fixture outboxes. One ORDER_CREATED notification per customer result; two ORDER_SENT notifications for internal57 | PASS subset; successful edit cases NOT RUN |
| C07-C18, C20-C21 and remaining variants | Independent oracle above | Not attempted after C02 mismatch; no EXPLAIN or positive edit/status/date-boundary tests | NOT RUN |

### Initial Retained Run And Former Resume Boundary

- Marker `RLP-1020-e21a841d`; Repeat/Split dates `2026-11-02..2026-11-08`.
  SG config: earliest delivery2026-10-27, collection2026-10-20, delivery lead7,
  collection lead0, BlackoutDates empty. No settings/blackouts changed.
- Project A maps1002554..1002556; project B maps1002557..1002559. Synthetic BSO
  headers3b98aac5-10c6-4fc2-b76b-a5317ec913c4 / 3d4cb0e7-968a-4293-8bab-7456293c1c8d.
- Creator role dd33b120-aa63-4ac3-8f7c-eeaa60fe7409; approver role
  50b4f67a-1b20-461e-8499-cf60e5ae4afb; no-permission role
  5f94e967-797b-42b4-8d8a-442bf577db8e; internal role
  9a13c5f0-cd5a-4179-a9fd-532356950321. Only dedicated role pivots inserted.
- LOCAL PO prefix DSG differs from automated-test DID. Orders56..62 have suffixes
  DSG00001K..DSG00001Q and final PO marker + '-' + suffix.
- No existing business row/shared role/setting or other task fixture edited.
  Normal API allocation changed only this fixture project's sequence; numeric IDs
  advanced normally. No sequence resets, real BC confirm/retry or integration run.
- Read-only discovery initially used singular BSO table names; corrected to plural
  model table names. Post-stop diagnostic CAST subquery hit a collation mismatch;
  replaced with bound task ID list. Neither was application SQL or feature mutation.
- Happy paths executed before the edit/read denial group. Preserve all seven orders;
  never replay POSTs as though idempotent. Resume remaining C02 and positive detail,
  then C07 onward only after owner continuation. Fixture passwords/tokens were not
  exposed/persisted; future session needs an owner/task-only credential arrangement.
- Temporary local Node session and DB connection closed after safety reads.
  No application code, build, migration, generator or worker command changed/run.

### Connectivity And Login Only, 2026-10-20

- Owner authorized only DB access/login and instructed waiting before further tests.
- Bounded LOCAL access block parsed; duplicate LOCAL keys rejected. Worktree disk
  DB host/name/port agree with LOCAL access. Configured API/DB are loopback and
  Redis host is a local interface. No secret values or tokens were emitted/saved.
- Initial sandbox network/CIM checks were blocked; approved local network execution
  then connected successfully. SELECT 1 passed, DATABASE() matched configured LOCAL
  selection, and DB server hostname matched this computer. Only this read query ran.
- POST `/v1/auth/login`: internal HTTP200/token present; customer HTTP200/token
  present and projectContextRequired=true. No project context was manually selected.
  Tokens discarded; login may update normal auth/context/rate-limit Redis state.
- No fixture creation, order request, business data write, feature test, worker,
  email test or EXPLAIN performed. Feature-case table remains NOT RUN. Stop here
  pending the owner's next instruction; runtime proof is owner-reported at this stage.

Before execution, record run marker, actor/project/product/truck/order IDs, literal
dates, expected quantities/weights/statuses, scoped baseline counts and approved
side effects here. After each case, add HTTP status/error path, GET/DB persisted
values and scoped deltas. Do not paste credentials, tokens, connection strings or
unpublished customer payloads. Retain fixtures; cleanup is a separate explicit request.

## Resumed Run Evidence, 2026-10-20

Owner authorized continuation after the scoped404 behavior was explained. LOCAL
identity, health/readiness and unchanged build version were rechecked. Only the six
task accounts had passwords rotated to fresh random in-memory values to reauthenticate;
no shared account/password/role was changed. No secret/token was emitted or saved.

97 HTTP request checks (including explicit fixture-creation requests) matched their
expected statuses in this resumed run. DB assertions independently checked dates,
weights, metadata, identity stability, audit logs and rejection snapshots. This is
not a claim that every optional/gated variant passed or a substitute for FE QA.

| Case | Executed variants / independent persistence evidence | Result |
| --- | --- | --- |
| C02/C03 | Foreign project GET404 retested; missing-permission GET/PUT403; negative snapshots unchanged. Repeat56 detail read by customer/internal: qty15/30,1208.40kg,REPEAT/WEEK, date strings and creator/project match | PASS; original stale403 assertion resolved |
| C07 | Orders63..68: DAY2026-11-02; WEEK2026-12-29..2027-01-04; MONTH2026-11-02..12-02,2027-01-31..02-28,2028-01-31..02-29,2026-12-31..2027-01-31. Exact persisted dates. Wrong DAY/WEEK/end-month-minus1, invalid enum/mode/calendar/start/end all422 on expected paths; no mutation | PASS |
| C08 | COMBINE69/REPEAT70: accessoryqty72000,36000kg,count3; SPLIT71..73 each qty24000,12000kg,count1. Adding one accessory unit (+0.50kg) rejects400 without header/item/log delta | PASS |
| C09 | Missing/zero/21 truckCount,51 rows and duplicate display order422 on expected paths; Repeat count1 order74 accepts unchangedqty15/30,1208.40kg | PASS |
| C10 | Self Collection75/76 (default/COMBINE with stale MONTH): all metadata/truck/shipping fields NULL. Explicit Repeat/Split and invalid period enum422; rejected snapshots unchanged | PASS |
| C11 | Dedicated edit fixtures77/78/79 change to qty9/12,722.04kg,count2: preserve stored mode and exact WEEK; same item IDs, no new siblings. Unedited split80/81 remainqty15/30. Repeat77 end changed to11-09 clears period only. Internal edit57 keeps sent,REPEAT/WEEK, quantities/item IDs and adds sent->sent action log | PASS |
| C12 | Repeat77 -> collection -> delivery: metadataNULL staysNULL on return; truck fields clear then restore from submitted Delivery fields. Synthetic legacy82 metadataNULL remainsNULL even with exact DAY dates | PASS |
| C13 | PUT modes COMBINE/REPEAT/SPLIT/null and periodDAY/null all422 on create-only field; complete scoped business snapshot unchanged | PASS |
| C14 | Before earliest2026-10-27 rejected400 for create/edit. Existing active blackout dates10-28 and10-29 lie inside order83's10-27..11-02 range; accepted201 because active blackoutValidationEnabled=false | PASS for lead-time/disabled behavior; enabled rejection NOT RUN |
| C15 | Synthetic historical84 dates2025-01-01..01-02 retained on authorized other-header edit200; incompatible WEEK cleared while REPEAT retained | PASS for historical lead-time compatibility; enabled-blackout counterpart NOT RUN |
| C16 | Repeat85 created->rejected_by_customer (note/log)->revision PUT->created. Repeated stale rejection400; no delta. Metadata staysREPEAT/WEEK | PASS |
| C17 | Repeat86 customer approve->sent with exact status logs; subsequent own edit and repeated approval400, no delta. No admin confirmation | PASS |
| C18 | Synthetic cancelled87: customer edit400/internal403. Synthetic accessory-only confirmed88: no-allowance400; allow200 keeps confirmed; double-allow400; customer resubmit200 resets created and consumes allowance; REPEAT/WEEK/qty30 retained. Synthetic terminal history90/outbox34CANCELLED blocks internal collection switch400 with BC-history message; header/items/logs/outbox unchanged | PASS executed variants; active-processing variant NOT RUN |
| C19 | Final35 task orders/64 item rows, every header weight equals sum of rounded item weights;42 status logs/10 change logs. All negative groups and read groups matched scoped pre/post snapshots. Zero task BC runs, zero staging entry logs and zero inventory items for task products | PASS; no claim of live injected mid-transaction failure (automated tests cover rollback) |
| C20 | Twelve detail variants across customer/internal: Repeat56,Split60,leap-Month67,collection75,roundtrip77,legacy82. Required nullable fields and date strings correct. Both audiences' list excludes new metadata; config timezone/earliest/empty-disabled-blackout correct. GET/PUT invalid IDs422 and verified-absent IDs404; no business mutation | PASS BE; browser timezone variants remain FE QA |
| C21 | One actual runtime SQL capture + three explicitly reconstructed/equivalent SELECTs explained with actual fixture params; existing indexes used | EXECUTED, limited-scale evidence below |

### Final Fixture Manifest

All rows belong to project A `53d8fc5e-c3fc-4f9d-b851-79125312c52a`, with marker
`RLP-1020-e21a841d`. Project B remains the isolated foreign-scope fixture.
Order codes have prefix `RLP-1020-e21a841dA/2026/10/`; suffixes000001..000035
correspond to IDs56..90 for this captured run only (not an ID-allocation assumption).

| Orders | Purpose / retained final state |
| --- | --- |
| 56/57 | Original customer/internal Repeat;1208.40kg,count3,WEEK. Customer created/internal sent;57 shipping name changed by authorized internal edit only |
| 58/59 | Individual explicit/default, periodNULL, legacy11-02..12-15 range |
| 60/61/62 | Original Split, each402.80kg,count1,WEEK,qty5/10 |
| 63..68 | DAY/WEEK/year-rollover/MONTH/clamp/leap examples in C07 |
| 69/70 | Exact aggregate capacity COMBINE/REPEAT,36000kg,count3,DAY |
| 71/72/73 | Exact split single-load capacity,12000kg/count1/qty24000 each |
| 74 | API-compatible Repeat with count1 |
| 75/76 | Self Collection, metadata/truck/shippingNULL;1208.40kg |
| 77 | Delivery round trip; now metadataNULL,count3,1208.40kg |
| 78/79 | Edited COMBINE/SPLIT respectively; count2,722.04kg,WEEK; metadata is descriptive, not a replay command |
| 80/81 | Unedited siblings of79, count1,1208.40kg,qty15/30 |
| 82 | Synthetic legacyNULL metadata; Delivery DAY-shaped dates11-02..11-02 with no inferred period |
| 83 | Blackout-disabled overlap10-27..11-02 accepted |
| 84 | Synthetic past dates2025-01-01..01-02, REPEAT/periodNULL |
| 85 | Reject/revision flow completed; now created,REPEAT/WEEK |
| 86 | Customer approval completed; now sent,REPEAT/WEEK |
| 87 | Synthetic cancelled order (direct fixture state, not cancellation API workflow proof) |
| 88 | Synthetic confirmed accessory-only then real allow/resubmit; now created,allowancefalse,qty30,15kg,REPEAT/WEEK |
| 89 | Actual SQL-capture fixture; created,REPEAT/WEEK; shipping header edited for query inspection |
| 90 | BC history negative fixture; created,REPEAT/WEEK; deliberately synthetic terminal CANCELLED outbox34 |

The only task outbox is explicit synthetic34, never claimable/enqueued by this run.
No INSERT trigger exists on its table. Worker source inspection showed claimable
statuses PENDING/RETRY_SCHEDULED, not CANCELLED (`soStagingPush/db.ts`, lines50,200).
No worker/queue call was made. It remains unchanged with zero task integration runs
or staging entries. Do not retry or confirm this synthetic BSO/order from FE.

Observed task notifications after settling:34 ORDER_CREATED,4 ORDER_SENT,
1 ORDER_REJECTED_BY_CUSTOMER,2 ORDER_REVISION_SUBMITTED. Global admin notifications
were explicitly allowed. Automatic email sending permitted; delivery not asserted.
Fixture upload is metadata-only placeholder; no object-storage upload was exercised.

### Ordinary EXPLAIN Evidence

Existing performance_schema history consumer was enabled; history_long disabled;
max SQL text1024. No instrumentation setting was changed. The following complete
query was captured from the actual order89 create request (thread1107,event13):

```sql
SELECT `id`, `orderCode`
FROM `tb_order` AS `OrderModel`
WHERE `OrderModel`.`orderCode` IN ('RLP-1020-e21a841dA/2026/10/000034');
```

Ordinary EXPLAIN of that captured SQL: const access, idx_order_code_unique,
estimated rows1, Using index. Other full actual read/lock statements were not
available in the short history window; do not present reconstructions as capture.

Source-reconstructed SELECTs/equivalents also explained (not executed with locks):

| Query shape / real params | Chosen access / key / estimated rows / Extra |
| --- | --- |
| Header PK projected metadata/date read WHERE id89 | const / PRIMARY /1 / no Extra |
| Existing item read from UpdateOrderUseCase, SELECT oi.id,itemHash,ProductMasterId,category,snapshot names/spec,length,quantity,totalWeightKg,displayOrder,0 AS claimCount WHERE oi.OrderId89; FOR UPDATE omitted for equivalent profiling | ref / idx_order_item_unique /2 / no Extra |
| Active mapping SELECT six resolver columns WHERE ProjectId=project A AND ProductMasterId IN (panel c3a3c4a9-ad8b-4ec1-8a0d-da88a1236ff6, accessory9a5a788c-c2ad-42aa-9fe2-a1cbad11e9e4) AND isActiveFromBc=TRUE ORDER BY ProductMasterId,lengthMm,bcBlanketOrderLineNo | range / idx_project_bso_line_project_product_length_line /3 / Using index condition; Using where |

information_schema estimates at inspection: tb_order90, tb_order_item163,
tb_project_bso_line_product45340 rows. This supports scoped index use, not
production-load performance or exact global counts. No ANALYZE, index, optimizer,
logging or global configuration changes. A2 adds no query round trips.

### Former Gaps After First Resumed Run (See Blackout Follow-Up)

- C14/C15 enabled-blackout rejection variants: NOT RUN; LOCAL setting is disabled.
  Do not change shared settings or insert global blackout rows just to pass cases.
- C18 active-processing/PENDING/RETRY_SCHEDULED guard: NOT RUN; would create state
  potentially claimable/recoverable by workers. Terminal-history guard was tested;
  automated suite provides additional guard regression coverage, not live proof.
- Email delivery assertions: SKIPPED per owner. Admin confirmation, BC retry,
  actual BC completion and worker integration: EXCLUDED, not missing feature tests.
- FE browser/viewport/client timezone interaction: not this backend run; wait for
  FE handoff. Dates were independently verified as literal API/DB date-only values.
- No application source/contract changes were needed; no build/test/migration or
  generator rerun required because of this live run. Preserve fixtures for FE;
  customer fixture credentials need a secure owner-approved access arrangement.
- Final task DB/interpreter sessions closed; transient credentials/tokens discarded.
  Terminal synthetic outbox34 remained CANCELLED at the closing read. No further
  agent execution or background test loop is running.

## Blackout-Enabled Follow-Up, 2026-10-20

Owner explicitly authorized temporary LOCAL setting enable, testing and restoration.
This supersedes the earlier enabled-blackout gap only; BC processing remains excluded.
LOCAL DB/server identity, app disk DB match, health/readiness and unchanged runtime
build18:51:54.893Z reverified. Reset only Creator A task credential to a random
in-memory value for login; never emitted/saved. No other account changed.

Source audit: DeliverySettingsHelper queries active settings on every request;
GetOrderConfig and date validation consume that helper directly, with no cache or
route response cache. No flush/restart/build needed. Saved the entire original
blackout-setting row before change, then updated only value with original-value/
status guard. No updatedAt/status/lead-time/blackout row or global cache was changed.
Restoration ran in finally and full setting-row equality was verified independently.

| Follow-up | Expected and observed evidence | Result |
| --- | --- | --- |
| Enable/config | valuefalse->true, ACTIVE unchanged; GET config immediately returns existing10-28 HOLIDAY and10-29 OPERATIONAL intervals; earliest delivery remains10-27 | PASS |
| Create overlap, COMBINE/REPEAT/SPLIT | For each mode: end boundary10-27..10-28 (periodNULL), start boundary10-28..11-03 (WEEK), interior10-27..11-02 (WEEK), single10-29 (DAY), month10-27..11-27 (MONTH). All15 HTTP400 with exact localized English blackout-overlap error, not schema/capacity error | PASS |
| Changed-date edit overlap | Order56 PUT with end/start/interior variants above (metadata omitted): all3 HTTP400 with blackout-overlap error | PASS |
| Negative persistence | Complete task header/item/status-log/change-log snapshot before/after18 rejections identical | PASS |
| Clean ranges | DAY10-27 (before blackout), DAY10-30 (after blackout), WEEK11-02..11-08, MONTH11-02..12-02 create201; orders91..94 respectively, each one REPEAT/count3/1208.40kg, literal requested dates persisted, qty15/30 unchanged | PASS |
| Unchanged overlapping edit | Existing task order83 dates10-27..11-02 unchanged, shippingName updated: PUT200 under enabled blackout; REPEAT/WEEK retained. Confirms reconciliation does not expand schedule revalidation | PASS |
| Restore | valuetrue->originalfalse; entire original setting row matches (including status/timestamps), GET config BlackoutDates=[] again. Active blackout rows unchanged | PASS |
| Final persistence/safety | New orders91..94 retained,8 item rows and4 created logs; no outbox for new orders. No BC confirmation/retry or worker invocation | PASS |

23 feature request checks matched in this follow-up (18 rejections,4 clean creates,
1 unchanged-date edit), in addition to before/enabled/after config reads. No API
failure, source change, migration, automated test, generator or build run.
Fixture count increases from35 to39 orders,64 to72 item rows; order83 is the only
previous order edited in this follow-up. Retain91..94 under the same fixture marker.
The setting is now false again; no persistent global behavior change remains.
Session/DB connection closed and transient token discarded.

Remaining live gap: active-processing/PENDING/RETRY_SCHEDULED BC guard, deliberately
not created to avoid recoverable/claimable worker state. Email delivery assertions
remain skipped and FE browser timezone checks remain separate frontend QA.
