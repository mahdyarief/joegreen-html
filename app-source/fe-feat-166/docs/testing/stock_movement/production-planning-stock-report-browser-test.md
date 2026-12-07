# Production Planning And Stock Report: Browser QA

## Prototype Route Cleanup - 24 November 2026

Owner approved removal after selected debug and real regression smoke. Removed
only the standalone demo route and sample SO selector. Shared wizard components,
selector CSS and real-form debug fixtures remain because real Planning imports
them. Historical demo cases/results below are retained as evidence; the removed
`/inventories/production-plan-demo` route is no longer a runnable QA target.
Post-cleanup FE build/typecheck: Owner-reported PASS on 24 November 2026.
Static dependency review found no imports to removed files, no missing imports
among 52 shared-folder references, and no application link to the removed route.
No planning/API/DB contract was changed. This is not post-cleanup browser evidence.

QA can continue on real Create/Edit, with Debug OFF for real-data checks and
local presets for debug checks. Prioritize normal/urgent selection, pending
selection across pagination/search, Already Added/20-SO limit, Edit hydration,
Refresh Lines, Reset, and debug ON/OFF restoration. Use the existing cases below;
unchecked cases remain unexecuted, not failures. Save/Process consumes or changes
fixture state and must use approved LOCAL fixtures. Do not target the removed
demo route or repeat historical writer cases without a new verification need.

## Debug SO UI Alignment - 24 November 2026

Status: source/final review complete; latest debug revision FE typecheck/build
owner-reported PASS. Selected consolidated smoke executed PASS as recorded below;
unexecuted variations remain explicit. Composite unchecked cases below contain
both executed and unexecuted variants; dated receipts specify actual coverage.
Do not transfer earlier real T0-T4 PASS to this later debug adjustment.

Earlier exploratory browser observations before this source batch: local modal
normal/urgent and cross-page additions, unchanged12PCS Create/13PCS Edit baseline,
Debug OFF returning real inputs, Boundary6000PCS/1000 bundles after callback fix,
101-source and1001-bundle rejection. These are limited observations, not acceptance
of the new session/confirmation/metadata/missing-line guards authored afterward.

Consolidated smoke after source review and owner build/typecheck:

- [ ] Create Normal: same SO UI, date partitions/counters, cross-page/search pending,
  Already Added and20-SO addition limit; local lines/Refresh/Without SO remain local.
- [ ] Change preset/OFF with selector or Remove/Clear confirmation open: discard
  modal/pending state and reject old callbacks; restore real inputs/qty/collapse state.
- [ ] Edit baseline:13PCS/four bundles restored; candidate dates match edit metadata.
  Remaining/Multiple Changes Reset keeps requested qty and normal correction rules.
- [ ] Missing local line fixture shows local error and cannot request remote lines,
  including Refresh. Candidate/error cache from real mode cannot supply preview rows.
- [ ] Boundary baseline6000PCS/1000 bundles;101 sources and1001 bundles blocked;
  density/capacity scenarios retain existing guards. Preset selection must not pass
  Ant Design's option argument as the boundary variation.
- [ ] Normal/urgent/date clear/Remove/Clear and expansion retain the same real rules;
  preview submit stays simulation. No candidate/line/product/Yard/writer request
  while preset is active; profile/notifications are independent shell traffic.

Latest FE typecheck/build are owner-reported PASS, including after route cleanup.
No command rerun, Swagger/SDK regeneration or new DB fixture is required for this
documentation cleanup.

Source/parse/import/whitespace review is static evidence only. Current session,
confirmation, metadata and local-only guards are described in the FE feature
guide; the receipts below distinguish browser observations from unexecuted cases.

### Latest Debug Revision - Selected Smoke Receipt

Executed after owner reported latest typecheck/build PASS. Browser FE localhost:5173
and observed API localhost:3000. No build/test/generator or writer was run by agent.

| Selected case | Result |
| --- | --- |
| Create Normal with new selector | PASS:2 selected SOs/3 sources/12PCS; normal modal10 local rows, old dropdown absent. Network4723/4728/4729 contains only profile/notifications; no feature reads. |
| Edit baseline and dates | PASS:13PCS/four bundles/one Extra; Delivery Period23-27 Nov2026 matches Edit fixture. |
| Remaining Reset | PASS: requested4/4/custom4 retained; dateNov23 retained; Reset clears derived results and Next remains blocked for remaining3. No candidate/line/writer request; only original real Edit GET5667 precedes preview. |
| Debug OFF and confirmation cleanup | PASS: after normal close animation no visible confirmation remains. Real23 SOs, qty4 and first-SO collapsed state restored after opening preview Remove and turning OFF. |

Create Clear confirmation also closed during the earlier OFF check; its immediate
400ms DOM observation included the closing animation and was not treated as a
persistent defect. A separate Edit Remove/OFF check after1000ms confirmed cleanup.
No application source correction was needed in this smoke session.

Earlier exploratory observations above cover local normal/urgent pagination and
Boundary samples before the last guard refinements. They are not claimed as a full
rerun of this revision.20-SO limit, deliberately missing local-line fixture, all
density/capacity presets and complete preview-submit matrix were not re-executed
in this selected smoke. Source-reviewed guards remain distinct from runtime PASS.
No new fixture or DB mutation was required. Real T0-T4 evidence remains unchanged.

### Real Flow Regression Smoke After Debug Alignment

Executed on 24 November 2026 with Debug OFF, FE localhost:5173 and API
localhost:3000. Selected read-only browser checks PASS:

- Real Edit PP-2611-00028 hydrated23 SOs/23 sources/92PCS/23 bundles; saved
  quantities remained4. Edit GET6608 returned304 without automatic candidate or
  line reads. Navigation through Bundle/Lane/Extra reached Summary with92PCS,
  23 bundles/5.24m3 and Submit enabled; Submit was not clicked.
- Real Create normal and urgent modals requested their corresponding LOCAL
  candidate partitions (7552/7554,200). Adding SO132 loaded actual lines
  (7556,200); explicit Refresh Lines revalidated them (7557,304).
- SO132 displayed delivery25 Nov2026, ordered8/remaining2PCS and bundle range4-6.
  No line was selected in this check. The displayed Unavailable text does not
  establish a quantity restriction: source review confirms the minimum is a
  division target, not a minimum selectable remaining quantity. Debug remained
  OFF; no sample rows replaced real data.

No Save/Process or other writer request was issued. This quick regression smoke
does not rerun prior persistence, concurrency, fault or full-matrix checks.

## Real SO Selection - 24 November 2026

Status: Selected T2/T3 browser/journey checks PASS; residual variants remain explicit
in the dated receipt below. T0/T1 and T4 API/DB evidence are owned by BE.
Source wiring prepared on 24 November
2026. FE typecheck and build remain owner-reported PASS. Agent-executed browser
evidence below is separate from those owner-run commands.
Earlier initial real Planning/Monitor evidence does not cover this revision. Isolated T0 fixtures are retained.
API/DB discovery, target identity and fixture ownership are recorded in the
[BE Production Planning checklist](../../../../backend-166-crt-integration-mapping/docs/smoke-test/real-production-planning-monitor-local-live-testing.md#so-selection---24-november-2026).
Use verified LOCAL BE/new SDK, INTERNAL account and Create/Update permissions;
use existing safe owner-approved SO/Draft data. Process consumes SO remaining,
so execute writer cases only within separately authorized QA.

- [x] Open real Create: no SO header-dropdown or candidate traffic while closed. Open normal modal: GET uses NORMAL/current date/page 1/size 10; same-day belongs here. Urgent uses URGENT and strictly later delivery starts.
- [ ] Check approved real selection UI: adjacent date/actions, icons/colors, compact columns, fixed-height body/footer across short/empty/full pages, two-line names, Already Added tooltip and one expansion toggle. Dates follow approved YYYY-MM-DD table/input and DD MMM YYYY helper/period; identical start/end collapses to one date.
- [x] Select SO A on page 1/B on page 2, search and select another, then Add. All pending records appear once with metadata/dates/code and current lines. Page 2 uses server records/total, without second pagination or per-row statistics/header lookups. Search is debounced 500 ms/reset page 1; close during debounce cannot reapply it.
- [x] Search accepts at most 150 characters, including paste; a no-match search displays the empty state, preserves pending choices and cannot add unselected rows. Clear search to restore unfiltered page 1. Repeat with an empty date partition. This UI bound does not replace BE validation. Normal search/page changes preserve pending selections.
- [x] Page-only Select All excludes Already Added and never silently takes first N when slots are insufficient. At 19 combined normal/urgent SO headers, disable Select All for a page with more than one new SO but allow one individual addition; at 20 both entry buttons disable. Remove one and verify additions resume. Count headers even with no checked lines. Saved >20 Draft retains inputs/Save/Process rules without truncation; additions resume only below 20.
- [x] Clear Selection affects modal checks only; Cancel/close discards pending checks without changing form. Reopen refetches. Clear All/Remove confirmation cancel preserves state; confirm clears the correct SO input/qty/derived results, retaining other SOs and Without SO as applicable. Remove/re-add reads current lines as a new selection.
- [x] Checkbox/qty/individual/global expansion preserves sibling inputs and issues no read/write. Toggle remains correct after remove/re-add. Saved Edit lines refresh only via explicit Refresh Lines; no automatic SO line reads replace hydrated requested qty/placement.
- [ ] Edit hydrates saved date/SOs/checked lines/qty once, with period/code from edit-data and no extra header lookup. Ineligible saved SO remains with existing correction feedback; unavailable Project/Customer and nullable dates/code display dashes without hiding the SO. Reopen/calendar advance does not clear inputs. Banner Reset keeps sources/qty/date/Yard and clears only derived results.
- [x] Explicit changed/cleared date clears SO/pending/line inputs and Bundle/Lane/Extra, retaining Without SO. Repeat with Without-SO-only derived allocation to prevent reuse of old results. Selecting the same date does not clear.
- [ ] With approved LOCAL failure simulation, loading/error/Retry/offline cannot add old page/mode/search results; pending cross-page checks survive. Reopening reads latest candidates. Existing authoritative Save/Process rejects current-data/remaining issues without silent deletion/clamping. If safe simulation is unavailable, retain NOT RUN/Deferred.
- [ ] Pending/uncertain/Reset locks protect actions including portal confirmations. Real debug modes stay local (no candidate/writer using sample IDs). Save Draft/reload/Process retain payload/version/idempotency behavior; no QR/Stock/BC event is introduced.
- [x] Historical pre-cleanup shared-component smoke covered the then-retained demo and downstream Bundle/Lane/Extra/Summary. The demo is now retired; latest real/debug receipts above own current coverage.

Record results/provenance/fixture IDs here when executed. Source/parse review does
not establish browser/performance PASS.

Execution scope: this real-selector section owns current QA. Historical prototype
evidence is revision-scoped; its retired route is not a runnable target. Reuse
the same selected Save Draft/reload/Edit/Process journey
for FE behavior and linked BE persistence evidence rather than repeating writes.
Historical fault/concurrency, QR/Stock and worker cases are not reopened here.

### LOCAL Fixture Preparation

Use the [BE fixture manifest](../../../../backend-166-crt-integration-mapping/docs/smoke-test/real-production-planning-monitor-local-live-testing.md#local-fixture-manifest)
for current IDs, API/DB observations and setup gaps. Its date cutoff supports
normal cross-page selection, and it identifies suitable saved/reset/Without-SO
Drafts. The [T0 receipt](../../../../backend-166-crt-integration-mapping/docs/smoke-test/real-production-planning-monitor-local-live-testing.md#t0-fixture-setup-receipt---24-november-2026)
closes the20/>20 fixture gap: search LNY24-052042, use PP-2611-00028 for23-SO
hydration and PP-2611-00029 for the two-SO journey. Both started as API-created
Drafts. Final retained state after browser execution: PP-2611-00028 is Draft/v2;
PP-2611-00029 is Processed/v3 and cannot be reused as a mutable Draft. Save/reload
checks during setup alone are not browser evidence.
No browser case is marked PASS by discovery/setup. Keep browser observations/
screenshots/network results here and API/DB facts in BE.

The [BE T1 receipt](../../../../backend-166-crt-integration-mapping/docs/smoke-test/real-production-planning-monitor-local-live-testing.md#t1-read-and-validation-receipt---24-november-2026)
records selected read/validation results and the historical pre-browser restoration
of both Drafts to v1/requiresReset false. The later journey supersedes that state
as summarized above. No browser checkbox is completed by T1 alone; checked cases
have separate browser evidence below.

### T2/T3 Browser Execution - 24 November 2026

Owner authorized browser testing through completion. Chrome DevTools used the
running FE at localhost:5173, with all feature testing directed to localhost:3000.
No application source fix, build/test/generator or service command was run by agent.

Target correction: the first FE session unexpectedly used its configured remote
development API for auth/profile/notification reads. Browser work stopped before
candidate/writer interaction, and the tab was blanked. Owner changed VITE_API_URL
to localhost:3000 and restarted FE. Subsequent profile/candidate/writer requests
were verified LOCAL. The Local/Development banner alone was not treated as proof.

| Check group | Observed evidence / result |
| --- | --- |
| Closed/Create and date partition | Only profile/notifications while closed; no old SO header-dropdown request. Normal uses selected due date, urgent strictly after. Requests4653/5619 were LOCAL200. Empty normal date2026-08-18 (18777) shows empty rows and disabled Add. |
| Cross-page/search selection | SO122 on page1, SO113 on page2 and SO109 via search added once as three headers, with Customer Code/Delivery Period and only their line GETs4661-63. No second slicing of server page2. |
| Page-only Select All | Fresh page1 selects10; page2 shows0 checked but pending10 retained. Clear Selection clears pending only, Cancel leaves form unchanged. No hidden select-everything request. |
| 19/20 and legacy23 | Legacy28 loaded23 headers/qty4 without line requests or truncation. Removing four via confirmation leaves19; urgent Select All disabled for overflow, individual SO126 allowed. At20, both entry buttons disabled even though re-added SO126 has zero checked lines. Re-add issues fresh lines GET5621. |
| Already Added and confirmation | Searched SO109 displays Already Added/disabled checkbox. Remove Cancel preserves qty/state; confirm removes only selected SO. Clear All Cancel preserves selections; confirm preserves Without-SO rows101/100PCS on existing mixed Draft23 while clearing SO/derived results in form only. |
| Checkbox/quantity/expansion | Qty4/8 and checked states survive individual and global expansion. No candidate/line request added after checks/qty/expansion (network remained through4663). Refresh of saved SO107 issues exactly its explicit lines GET16923 and preserves saved qty4. |
| Dates versus hydration | Loaded date2026-11-25 and qty4/4 retained without automatic line lookup. Re-select same date keeps inputs/bundles. Changed or cleared date removes SO inputs/derived results; cleared date disables entry buttons. Without-SO-only Draft27 keeps4PCS when date changes and Bundles becomes dash. No save to these reference Drafts. |
| Reset banner | Draft13 unavailable-Lane banner disables selection. Reset keeps one SO, qty4 and dateNov25, clears derived results only. Reference fixture not saved or restored by SQL. |
| Search bound/debounce/empty/modal height | Native browser insert of160 chars is capped150; normal150-char read returns200/empty. Close in the same event as a pending search cancels debounce: no CLOSE-CANCEL request; reopen search blank/pending0. Modal height623.6 CSSpx remained stable on full/short/no-match/empty-date results; fixed footer/table/body observed. |
| Offline and error/Retry | Offline read shows paused/no rows, Add disabled, pending1 retained; subsequent reads succeeded after normal network emulation was restored. Safe422 simulation bypassed maxlength programmatically to set151 chars via native value setter/input event; this is a deliberate negative read, not a normal user-input defect. Requests15975/15977 return422; Retry reuses same read, rows hidden/Add disabled, pending1 preserved. Corrected query15980 returns304/cache-backed200 semantics and retained checked SO109; no business write. |
| Pending locks | Slow4G around Save: form inert, date and entry buttons disabled, saving status observed. Normal response completed successfully; no connection interruption/response loss was forced. Reset locks also observed. |
| Legacy Save | Legacy28 reaches Summary with Save/Process enabled; browser Save PUT6565 returns200. Final Draft version and DB state are in BE T3/T4 receipt. Process of the23-SO fixture was not invoked. |
| Edit/Save/reload/Process | Journey29 qty4/4 changed to4/6, recalculated Bundle/Lane on M1-01, Summary10PCS/0.57m3. Save PUT11274=200; reload qty4/6/no Reset; one Process PUT12231=200. Detail shows Processed10PCS/2 bundles/0.57m3, no Edit/Delete actions. Exact counter/key/graph reconciliation is BE-owned. |
| Prototype and real Edit Debug | Retained prototype draft preview has three sample SOs/qty2 and same modal styles; no candidate/line/writer requests. Real Edit Debug shows local saved fixture and no extra API calls; turning off restores real23 SOs/date. Targeted smoke only, not the historical full prototype matrix. |

Unchecked composite checklist rows above are not blanket PASS: their executed
variants are in this table; unexecuted variants are listed here. Optional exhaustive
tooltip/focus/viewport and rapid request-race permutations, browser nullable-label
rendering and calendar-clock advance were not individually exercised. Corresponding
API nullable/current-status variants have T1 evidence; they do not prove FE cases.
Existing response-loss recovery remains owner-accepted Deferred from initial real Planning/Monitor and
was not reopened. Responsive matrix remains the prior owner-skipped scope. No new
deferred acceptance is inferred for unrun variants. Wider-load/render-latency and
forced overlapping writes are not claimed from this selected smoke.

Console observation: shared SVG React attribute warnings stroke-width/linecap/
linejoin are present (also observed before real feature interaction). No feature
crash was observed. Unchanged shared asset warnings were not refactored in this task.
Tool-only locator/timing mistakes were corrected; they are not application defects.

Runtime screenshots of modal and Processed Detail were visually inspected in the
tool session, not stored as secret-bearing HARs or a duplicate artifact package.
No QR generation/printing, stock movement, adjustment/undo, worker or BC action ran.
Current fixture IDs/state/SQL evidence remain in the [BE T3/T4 receipt](../../../../backend-166-crt-integration-mapping/docs/smoke-test/real-production-planning-monitor-local-live-testing.md#t3t4-journey-and-query-receipt---24-november-2026).

## Retired SO Selector Preview Evidence - 24 November 2026

The unexecuted sample-only checklist was removed with its retired route. Five
TS files had parse-only review and scoped whitespace PASS; this was not semantic
typecheck/browser evidence. Current real/debug QA cases above are the active target.

Sample-label follow-up, 24 November 2026: owner authorized LOCAL DB label reuse.
A bounded SELECT returned 12 Project/Company pairs under a read-only transaction
after matching loopback/database/server identity on Windows. Labels now appear
in modal rows and selected-SO metadata; transaction/reference IDs and demand
remain synthetic. This is data-source evidence, not browser/visual acceptance.

Prepared: 2026-10-23. All individual cases below are NOT RUN unless a dated
result is appended. Owner-reported build/typecheck/general manual PASS is not
per-case QA acceptance. Scan History cases remain in the
[existing checklist](scan-report-browser-test.md), not duplicated here.


## Ownership And Preparation

These are the default manual QA boundaries. The dated LOCAL execution section
records the separately owner-authorized API/SQL fixture setup and checks; those
setup operations are not browser E2E evidence.

- QA uses the supplied FE in a browser and built-in DevTools only. No terminal,
  DB/SQL, direct API calls, Postman, Console scripts, request replay, response
  editing or auth-storage manipulation is required.
- Developer supplies running FE/BE, revision identity, safe test environment,
  accounts, approved dummy data and enabled debug controls. Developer owns
  commands, env changes, permissions and infrastructure. QA does not configure them.
- Supply accounts with QR read/create as appropriate; Stock Report read; Scan
  History-only but no Stock Report read; and no relevant read permissions.
  Supply an authorized stock/undo/adjustment operator only for live write cases.
- Supply batch IDs/dates and expected counts from approved data: empty, not
  started, partial, full, all-invalid and historical/older-batch scans as available.
  At least one period should have more than ten rows for pagination.
- If data/access is missing, record BLOCKED and the missing prerequisite. Prefer
  retained dummy data; use existing UI to create more only when approved safe.
  Stock actions may trigger integrations; never use real operational records.
- Developer selects data from the BE `docs/smoke-test/production-planning-stock-report-local-testing.md`
  manifest. Retained W flows are complete: no write replay. BAD on 2031-03-01
  intentionally returns report500; HIST has intentional quantity drift. Neither
  is a normal report oracle. New write variants require fresh approved fixtures.
- DevTools Network > Fetch/XHR: inspect requests generated by UI, URL/query,
  Response and status. Elements/Computed checks typography; device toolbar checks
  viewports; Console checks runtime errors. Do not copy tokens/cookies or secret HARs.
- Record case/variant, tester/date, runtime revision, account role, period/timezone,
  fixture IDs, expected/actual, sanitized screenshot/Network evidence and
  PASS/FAIL/BLOCKED/NOT RUN. A checked item means actually verified.

## Real Planning Verification Gate And Current Evidence

Updated 2026-11-23. This section covers real Production Planning and Sales Order
Planning Monitor, separately from the dated QR/Stock results below. Static review,
executed cases and owner reports are distinct; none implies full-matrix or
production acceptance.

| Evidence | Current disposition |
| --- | --- |
| Source/SDK/rules review and scoped corrections | Executed; no Critical/High/Medium blocker reported in the inspected scope. Bounded static evidence only. |
| FE typecheck | OWNER-REPORTED PASS, 2026-11-23. Owner reconfirmed typecheck safe after documentation cleanup and the final time-format correction. No agent execution, attached log or exact commit supplied. Earlier diagnostics/rerun-pending notes are superseded for typecheck. |
| FE build | OWNER-REPORTED PASS, 2026-11-23, including the final time-format correction revision. No agent execution or attached log. |
| General Create manual walkthrough | Owner-reported safe so far, 2026-11-23. Individual preset, API write, permission and recovery cases were not specified; not whole-matrix PASS. |
| Real Planning/Monitor browser and E2E cases | Selected variants Executed PASS; use the dated FE LOCAL Live Execution section below. Unlisted variants remain NOT RUN; no whole-matrix PASS. |
| BE/worker evidence | Main-owned plan; do not inherit it as FE PASS. |
| initial real Planning/Monitor | MAIN ACCEPTED for the selected scope; full-matrix and production acceptance remain open. |

Main readiness, owner authorization and LOCAL target verification preceded the
selected execution below. Main has accepted the selected FE/worker/BE scope;
remaining gaps retain their explicit disposition. Additional live cases still
require verified LOCAL targets and authorized fixtures. Do not replay SO 67
outbox or repeat checks without a new reason. Build/test/migration/generator/
install/server lifecycle remain owner-run; preserve staged/unstaged work.

## Create Debug Verification

Debug source review and syntax/diff checks were executed. The owner reported
Create/Edit/debug walkthroughs safe; exact per-preset results were not supplied.
The tables below remain the regression specification, not an exhaustive PASS.
The earlier duplicate Planning Information defect was corrected with distinct
Sources/Without SO sibling keys. A targeted regression alternates presets and
ON/OFF with open modals: one section of each kind, no duplicate-key warning or
stale modal/result. Preserve this case without requiring another full debug run.

Use Normal with manual Extra, density/null-volume guards, insufficient capacity,
long text, boundary variations and multiple Lane groups when affected changes
justify regression. Debug must not write, seed cache/storage or submit synthetic
identities. Previously started real reads may finish. OFF restores the real form;
run integration checks with Debug OFF and approved LOCAL fixtures.

Owner reference commands from the FE repository:

```powershell
rtk npm run typecheck
rtk npm run build
```

Latest typecheck and final-source build are owner-reported PASS after the final
time-format correction. These commands are not E2E tests;
rerun only after relevant changes/failures or when required by main acceptance.
Typecheck includes React Router type generation. The package has no standalone
automated test script. Documentation cleanup requires no install, migration,
SDK generation or server restart.


## Real Planning B2: Create Wizard

Prepared 2026-11-23, baseline cases below. See dated live evidence for executed subsets. Owner supplies approved LOCAL Product/SO/Yard
data and permitted/denied accounts; this checklist does not authorize writes or
new fixtures. Mutation cases use disposable records approved by the owner.

| Case | Expected result | Status |
| --- | --- | --- |
| Numeric formatting | Check real List/Detail/Create/Edit/Summary/Extra/Monitor: PCS/count/mm are integers, Lane capacity/used/balance and total length use meters up to 3 decimals with en-SG grouping; volumes use 2 decimals. Check null, zero, 0.000001/0.009999 (both < 0.01 with full-value tooltip), 0.01, 1.234567 and large values. No raw 6-decimal volume leaks into display, no unit on unavailable text, Partial markers remain, and submitted payload retains original identities/quantities without formatted strings. | NOT RUN |
| Lane help and long text | In real/debug selectors, Available/Selected/Assigned retain existing styling. NEW/NEEDS_CONFIGURATION show gray dashed cards with status badges, not inline reasons. Hover, keyboard focus or tap the help card to read the full reason/code; Enter/Space activates help without selecting a disabled Lane. Long codes clamp to two lines with full tooltip; capacities remain smaller single-line meter values (null is a dash), compact Not ready/Assigned badges stay on one line without an inline info glyph. Check mixed/all-unconfigured presets, keyboard navigation and narrow grid; Apply/Cancel and payload rules remain unchanged. | NOT RUN |
| Select Lanes presentation | Check desktop/narrow-screen grid, readable Lane codes, smaller capacity text in meters, selected count, Assigned badge, disabled unready reason, keyboard focus and scroll. Apply/Cancel retain existing selection behavior and numeric capacities are unchanged. | NOT RUN |
| Lane selector debug gate/isolation | With owner-enabled VITE_PRODUCTION_PLANNING_DEBUG_ENABLED=true, Auto Lane shows an OFF toggle. Enable and preview Normal/mixed, Long text, Capacity boundaries, Many lanes and Empty. Check 640px modal/grid4 (grid2 narrow), Assigned/unready disabled state, 0.001/100/9999.999 m/null capacity, scroll, selected count and >100 selection guard. Apply changes preview only; Cancel retains prior preview selection. Scenario change/toggle OFF clears preview. Real Sources/Yard/Lane/bundle/Extra state and requests are unchanged by preview actions; no writer/network/DB operation originates from debug. With env false controls are absent. Debug evidence is presentation-only; turn it OFF before real E2E. | NOT RUN |
| Full Create debug Sources | Save an unsent real form in memory, select each of the six debug presets, and verify local SO headers/selected lines/requested PCS and Without SO rows. Normal has 2 selected SO lines plus 1 Without SO row (12 PCS); boundary has 100 selected SO lines. Search SO/products, Refresh Lines, change quantities, remove/re-add SO and add/remove Without SO locally. No new SO/product/Yard/Lane request or writer should originate from these actions; pre-existing in-flight reads may finish. Switch presets to reset Sources; switch OFF to restore the real form without synthetic IDs or stale local modals. Next reaches Auto Bundle and Auto Lane using local supporting data; Extra and local Submit simulation are available; verify the separate cases below. Edit has no full-Create debug controls. Env false hides controls. | NOT RUN |
| Full Create debug allocation | For each preset, calculate Auto Bundle, choose the local Yard, select configured Lanes and process allocation. Normal: select all 3 configured 10 m lanes; 3 bundles of 4 PCS use 9 m per Lane (12 PCS total) and allow Summary. NEW/NEEDS_CONFIGURATION remain disabled; missing lanes are absent. Capacity preset: each 8 m Lane cannot fit a 9 m bundle, so unallocated bundles block Next. Boundary: select 100 configured 60 m Lanes for 1,000 bundles / 6,000 PCS. Check long labels, local Yard search/clear/reselect, Back/Next, Reset and source changes invalidate allocation. No Yard/Lane API request or Retry refetch; cached real errors/loading do not affect debug. Extra and local Submit are covered below. Toggle OFF restores prior real form and Yard search. | NOT RUN |
| Full Create debug Extra / Summary / Submit | Normal: after allocating all 3 configured lanes (9/10 m each), add the local L Joint product as Extra at 1,000 mm / 1 PCS to one lane. Expect 4 sources, 13 PCS, 4 bundles, 3 lanes and updated Summary volume; remove Extra to restore baseline. Try over-capacity PCS, invalid length, search with no match and repeat identity merge using shorter valid lengths. Only products matching lane thickness/diameter and available minimum length appear; product search/Add must not request API. Boundary Extra is constrained by 100 sources / 1,000 bundles. Submit opens Simulate Production Planning; Simulate Save Draft / Simulate Process displays a local result without navigation, mutation, cache invalidation, quantity change or real success notification. Estimated and Not calculated allow Draft simulation but disable Process; insufficient capacity blocks Summary. Change inputs/preset or turn OFF to clear the result. Repeat simulation does not reserve quantity. This verifies FE validation only, not server rules/idempotency/concurrency. | NOT RUN |
| Full Create debug reset/isolation | Start with a real form and any known validation error; ON then OFF without choosing a preset must retain both. Select a preset, edit quantities/Extra and simulate, then switch presets: Sources restart and calculations, allocation, Extra, local result and simulation error clear. OFF restores the prior real date/Sources/Yard/search/step/error; normal real refresh rules may revalidate Sources. Switch OFF while a Lane/Extra modal is open or Yard search debounce is pending: no local modal/search callback survives into real mode. Controls cannot change mode while real saving is pending, saved or outcome is unknown. With a real read already in flight, completion must not replace local Sources/Lanes. Check no synthetic IDs in restored real submit inputs; debug must not issue writes, invalidate caches or persist browser storage. Env false hides controls; Edit remains unchanged. Missing snapshot fallback empties the form (static guard; do not corrupt runtime state to force it). | NOT RUN |
| Full Create debug Boundary variations | Within Boundary choose At limit, 101 sources, 101 Lane options and 1,001 bundles. Each change restarts at Sources and clears calculations/results. At limit can reach Summary with all 100 configured lanes. 101 sources blocks Sources Next; 1,001 bundles reports Auto Bundle limit and blocks Next. For 101 Lane options select 101: Apply is blocked; select 100: valid allocation remains possible. No real requests/writes originate from variations. | NOT RUN |
| Full Create debug multiple Lane groups | Presets initially contain one thickness/diameter group. In Normal, manually Add Product under Without SO: select the waterproof product (diameter 40 mm), length 1,000 mm and 4 PCS. Recalculate bundles: expect separate 100 x 64 and 100 x 40 groups. Assign distinct lanes; a lane assigned to one group must be disabled as Assigned in the other. Complete allocation and check Extra product filtering by group. Waterproof density remains estimated, so Process simulation is blocked; Draft remains available. This case uses existing local fixtures, not another preset or live write. | NOT RUN |
| B2-01: Access/date/context | Create permission gates page/action; denied direct access follows existing forbidden flow. Date defaults to business yesterday (Asia/Singapore); valid past/future date-only values survive steps and submit as YYYY-MM-DD. Real selectors use PRODUCTION_PLANNING rather than prototype/all-status sources. | PARTIALLY VERIFIED — Date/default/context observed during Create; denied Create UI and complete date variants NOT RUN. See dated live evidence. |
| B2-02: Mixed sources and identity | Select multiple SO lines/partial PCS plus Without SO. Same product from distinct SO lines retains its own identity/remaining; duplicates/invalid quantity are rejected without clamping. Source changes invalidate derived results; no freshness HTTP call is added on Next/Summary. | NOT RUN |
| B2-03: Bundle/Lane allocation | Min/max division and smaller remainders match approved rules. One configured Yard, per-Lane integer-mm capacities, stable ties, distinct Lane groups and whole bundles; incomplete allocation blocks submission. Empty selected Lanes remain visible in allocation but are omitted from Summary/request. | PARTIALLY VERIFIED — Custom regular + Extra allocation exercised; full ties/grouping/empty-Lane matrix NOT RUN. See dated live evidence. |
| B2-04: Bounds and Extra | Check 100 sources/100 selected Lanes/1000 physical bundles including Extra with owner-supplied boundary data. Extra respects origin/group, <=10% regular balance, remaining capacity, merge identity and 65535 PCS per bundle. No partial/unallocated bundle is silently saved. | NOT RUN |
| B2-05: Density and Draft/Process | Missing density uses labeled 1000 estimate and Partial consistently in regular/Extra rows and totals. Otherwise-valid Draft Save is allowed; Process requires complete confirmed volume. Missing width/weight stays unavailable. Payload contains only accepted identities/quantities/date/status/Yard/placements, not snapshot/summary/code values. | PARTIALLY VERIFIED — Estimated Draft/Process UI guard and null-volume display verified; complete payload/negative matrix NOT RUN. See dated live evidence. |
| B2-06: Submit/recovery/boundary | One POST saves Draft or directly Processes. Pending duplicate clicks are blocked; localized 400/409/422 feedback preserves input with business labels. Uncertain Process retains original payload/key and same-key retry; uncertain Draft directs List inspection without unsafe retry. Successful write returns to stale-refreshed List. No QR/print/stock/BC operation is exposed; verify scoped cache behavior with the focused regression cases below. | PARTIALLY VERIFIED — Save Draft success/cache/navigation exercised; direct Create Process and uncertain recovery NOT RUN. See dated live evidence. |

## Real Planning B3: Draft Edit And Reset

### Edit Debug Verification

Owner-reported Edit/debug walkthrough safe; per-preset evidence is not recorded.
Static inspection covered scenario remount/isolation, hydration/Reset, local
simulation and disabled real reads/writes. Current compiler status is in the
summary above. Debug is optional regression evidence, not live acceptance.

| Local preset | Expected check (per-preset evidence not recorded) |
| --- | --- |
| Saved Draft | Restore 13 PCS / four bundles / three lanes with Extra; Back/Next preserves placements without packing again. |
| Multiple changes | Before Reset exactly one Reset warning lists SO remaining, product and Lane issues with a red outlined reset button below. Reset once: calculations/Extra clear, requested PCS remain; only unresolved Sources warning remains. Correct quantity/remove product, reallocate with configured replacement Lane. Refresh Lines must not dismiss a still-invalid quantity warning. Check wrapping, mobile button width and scenario/OFF cleanup. NOT RUN. |
| SO remaining reduced | Saved request stays 4 PCS; remaining is 3. Reset retains 4 and blocks progress until corrected or unchecked; no clamping. |
| Product unavailable | Reset then remove the unavailable Without SO source and choose an eligible replacement; SO sources remain independent. |
| Lane unavailable | Reset clears placements/Extra; choose configured lanes, including the local replacement, and recalculate. |
| Lane capacity reduced | A regular bundle needs 9 m but its Lane now has 8 m. Reset and choose adequate lanes; no partial allocation may reach Summary. |
| Compatible changes | Remaining 5 covers request 4; a Lane without Extra increases to 12 m. No Reset; saved PCS/bundles/placements remain. |

Scenario/OFF regressions must discard open Lane/Extra modals, pending local Yard
search, simulation results and duplicate sections. Saved/compatible presets
retain the graph; invalid presets require Reset and explicit correction. Partial
volume blocks Process. Simulation never increments version or reserves quantity.
A missing Customer Code can be a dash because edit-data exposes only Customer
id/company; it does not prove lost SO data. No live case is implied by debug.

Prepared 2026-11-23. Baseline cases are listed below; current per-variant results are in the dated live evidence. Owner supplies approved LOCAL
Drafts/accounts and coordinates data changes; no new fixture/live API operation
is authorized by preparing this checklist. Use UI-generated Network evidence.

| Case | Browser steps and expected result | Status |
| --- | --- | --- |
| B3-01: Hydration and graph conservation | Open a valid mixed multi-SO/Without SO/Extra Draft. Sources contains saved SOs, line identities and requested partial quantities, current ordered/planned/remaining counters and the saved date/Yard. Step through without recalculating: bundle divisions, physical placements and Extra origins/PCS match saved compact groups. No Bundle-page or initial per-SO line requests. | PARTIALLY VERIFIED — Saved custom + Extra graph restored; full mixed multi-SO hydration matrix NOT RUN. See dated live evidence. |
| B3-02: Invalid Draft and explicit Reset | Open owner-supplied Drafts with changed technical data, SO remaining or Yard/Lane readiness/capacity. Localized issues and Reset appear before further edit/submit. Reset stays at Sources, clears steps 2-4 and Extra, preserves requested SO/Without SO quantities/date/Yard, adopts checked current metadata and clears the Reset warning. Quantities are never reduced automatically; invalid sources remain visible for correction/removal. Continue through normal Next/recalculation. | PARTIALLY VERIFIED — Reduced SO remaining Reset/correction exercised; other freshness variants NOT RUN. See dated live evidence. |
| B3-03: Partial density | Open a valid Draft with estimated density 1000. Volume is Partial; opening alone does not force Reset. Complete Draft Save remains allowed, Process is blocked; density equal to 1000 is not itself proof of confirmation. | PARTIALLY VERIFIED — Estimated Draft opens without Reset, Process disabled; Save availability observed, primary fixture not written. See dated live evidence. |
| B3-04: Explicit source refresh and selection | Refresh one saved SO explicitly; updated rows match by raw SO line UUID, preserve checked/partial quantities and invalidate calculations only when relevant data changed. Add a new SO: normal line read occurs. Remove then re-add an original SO: normal line read occurs. Source/quantity changes clear derived results without silently changing PCS. | NOT RUN |
| B3-05: Lane and form retention | Additional unselected Lane options must not clear a valid saved graph; selected Lane identity/readiness/capacity changes must invalidate allocation visibly. Back/Next and window focus must not overwrite dirty sources/version. Navigate between distinct Draft URLs and confirm complete remount; malformed Edit ID cannot issue Create. | NOT RUN |
| B3-06: Save/Process and conflicts | On approved disposable LOCAL data only, PUT sends expected version; Process also sends one retained UUID key. Confirmed success returns to List and reopening reads new IDs/version. With owner-coordinated stale/Processed/deleted conflicts, localized error preserves form input with no forced overwrite/retry. Repeated pending clicks issue one write. | PARTIALLY VERIFIED — Edit Save/Process and competing-save409 exercised; pending-click/deleted-conflict variants NOT RUN. See dated live evidence. |
| B3-07: Uncertain outcome | Use an owner-provided failure scenario. Uncertain Process retains original payload/version/key and locks editing; Retry Processing reuses them. Uncertain Draft prompts List inspection rather than unsafe retry. Read failure offers Retry/Back and never hydrates unchecked data. | NOT RUN |
| B3-08: Authorization and boundary | Update-only access follows the existing auth flow; denied direct Edit and Processed Edit are rejected. For initial NOT_DRAFT, show the localized error and usable Back to list; View Detail is optional under the owner clarification of 23 November. Any existing manual Retry must not make Processed editable or trigger automatic retries. No QR, printing, stock or BC-posting action is exposed. Existing prototype behavior remains separate. | PARTIALLY VERIFIED — Initial Processed Edit recovery verified; update-only UI matrix NOT RUN. See dated live evidence. |

### B3-09: Compatible Lane Capacity Changes

All variants are **NOT RUN**. Owner supplies/coordinates approved LOCAL Drafts
and current Yard configurations. Capacity examples below are in meters; API
values are integer mm. Do not modify configuration or create fixtures merely to
prepare this case without the owner's explicit target-safe authorization.

| Saved -> current capacity | Saved usage | Expected behavior on Edit |
| --- | --- | --- |
| 100 -> 110 | Regular 90, no Extra | BE requiresReset=false. Restored capacity/balance is 110/20; keep bundle division/placement and allow Save/Process without repacking. |
| 120 -> 100 | Regular 90, no Extra | BE requiresReset=false. Restored capacity/balance is 100/10; keep bundle division/placement and allow submission. |
| 100 -> 105 | Regular 98 + Extra 2 | If BE validates the graph, keep Extra identity/origin/quantity and all placements; use current capacity for regular-balance/Extra eligibility and total balance 5. |
| 100 -> 120 | Regular 98 + Extra 2 | Regular balance exceeds 10% under current capacity; BE requiresReset=true. Show issues and explicit Reset, block submission, and clear Extra only on Reset. |
| 100 -> 80 | Regular 90, no Extra | Current capacity is insufficient; preserve saved inputs for review behind explicit Reset, never silently repack/reduce PCS. |

Inspect that opening Edit does not write or fetch every bundle page. When saving
an approved disposable Draft, request bundle identities/PCS/placements remain
unchanged for compatible variants; no false "Lane configuration changed" error
occurs. Invalid/absent checked capacity must render a recoverable load error,
not silently fall back to saved capacity. Later changes after Edit was opened
still follow the existing current-data validation and atomic writer guards.

### Focused Regression Cases

Prepared 2026-11-23. Use owner-approved LOCAL inputs only; individual status
and dated results below determine coverage.

| Case | Expected result | Status |
| --- | --- | --- |
| Selected-source refresh | Refresh a valid mixed Draft whose SO has a non-null display specification and additional unselected lines. With unchanged selected packing inputs, preserve bundle divisions, Lane placements and Extra. Reordered rows/label-only differences also preserve calculations. Changed selected identity/grouping/division inputs or missing selected line still invalidate them. | NOT RUN |
| Volume-only refresh | With owner-coordinated current metadata, refresh an SO whose width/weight/density changes without changing packing inputs. Preserve physical bundle IDs/count/PCS, Lane assignments/usage and Extra. Updated source projections are consistent across Sources, Auto Bundle, Lane bundle displays and Summary. Partial volume blocks Process but not an otherwise-valid Draft; no implicit repacking or new request occurs on Next. | NOT RUN |
| Extra density preview | In real Create and Draft Edit Summary, an Extra with valid width/weight and missing density shows its numeric estimate using 1000 plus the estimated-density explanation, consistent with the Extra subtotal and combined Partial total. An otherwise-valid Draft can be saved; Process is blocked. Confirmed density uses its supplied value; missing required width/weight still shows Not calculated. The prototype keeps its existing non-estimating behavior. | NOT RUN |
| Remaining-only refresh | Requested 20 PCS, remaining 100 -> 90: refresh updates counters and retains requested 20 and all physical placements/Extra. Remaining 100 -> 10/null/inconsistent: preserve requested PCS, show local source error and block Next/Save/Process without clamping or automatic allocation loss. Correcting requested quantity follows the normal recalculation flow. | NOT RUN |
| Committed write versus cache refresh | On approved disposable LOCAL data, Save Draft/Process completes from the successful POST/PUT response without SO/Yard/dropdown refetch fan-out. Destination List refreshes stale data on mount. Process additionally marks SO/Monitor stale without executing those hidden supporting reads. Expected version and uncertain-result key handling remain unchanged. Delete on List still refreshes the active List only; no supporting dropdown/Monitor/SO request is added. | NOT RUN |
| Reset and eligibility | Open a Draft with a no-longer-Published custom source or ineligible SO. Reset clears derived steps/Extra but retains labeled source warnings with correction guidance. Remove/reselect an eligible product or explicitly refresh SO lines to replace old eligibility evidence. No false claim that Reset fixes source eligibility. | NOT RUN |
| Correctable quantity issue | Requested PCS exceeds current remaining. Reset preserves requested PCS and warning; reducing to a locally valid quantity removes the quantity issue. Unavailable counters remain unavailable and blocked, never shown as zero. | PARTIALLY VERIFIED — SO105 request4/remaining3 retained after Reset; correction to3 removed warning and enabled progress. Null-counter variant NOT RUN. |
| Error labels and retry identity | Initial Edit issues identify saved SO/line/item/Lane, not diagnostic array paths. Submit errors identify the original submitted source/Lane even if background data changed. For structured 422, both the Alert title (including confirmation modal) and mapped details omit raw paths: title uses the first localized issue message. Monitor query errors keep readable validation guidance. Business/network error messages retain existing behavior. Same-key Process retry retains original labels/input/key. Unknown paths show global feedback without raw diagnostics. | NOT RUN |
| Monitor List query error | Enter owner-supplied invalid search (e.g. >150 characters) and observe 422. Filters remain editable, correction can succeed, Reset clears filters, Retry retains original choices; a failed read is not displayed as successful empty data. | PARTIALLY VERIFIED — 151-character search422 retains controls; clearing/correcting search recovers200. Retry variant NOT RUN. |

## Real Planning B5: Sales Order Monitor

Prepared 2026-11-23. Baseline cases are listed below; current per-variant results are in the dated live evidence. Owner supplies verified LOCAL
read-only fixtures/accounts, including multi-plan allocations, optional labels,
an allocation overflow and inconsistent-counter case if available. No fixture
creation, direct API calls, request replay or operational action is authorized
by this checklist. Inspect UI-generated requests and sanitized responses only.

| Case | Browser steps and expected result | Status |
| --- | --- | --- |
| B5-01: Monitor-only permission | With dedicated Monitor read and no Planning read, List/Detail work and planning codes are plain text. Denied Monitor access follows existing forbidden behavior. With both permissions, Planning links appear. | PARTIALLY VERIFIED — Admin allocation link/customer denied Detail observed; Monitor-only internal UI now verified in the Internal UI Permission Verification section. |
| B5 Monitor debug adapter regression | With env enabled, test mixed status, multi-allocation conservation, long text, 25-line 10/20 pagination and Expand All only for visible allocated lines. No matching lines preset sets a visible unmatched filter; clearing it restores rows. Overview/Lines error Retry recovers locally. OFF restores real URL filters/page, clears expansion, restores permission-based links and resumes ordinary reads. No dummy Planning API navigation/cache insertion/write; earlier in-flight reads may finish. Env false hides all debug controls. Fixture/state/projection/recovery now live in one detachable adapter; syntax/diff checks Executed, compiler status follows the current evidence table; per-case browser verification remains separate. | NOT RUN |
| B5 Detail prototype alignment | Check existing Overview Card/icon, six fields including Order ID, Project code/name, Company Name and status badges; long labels wrap. Panel Lines filters/table are separate sections with prototype headers/widths and tooltips. Expanded allocations have padding, fixed widths, PO NUMBER (BC) null fallback and permission-aware Planning links. No normal Refresh buttons; error-only Retry actions remain independent; errors preserve Overview and filter state. Verify empty/out-of-range recovery, 10/20 paging and round-trip return navigation. Syntax/diff checks executed; compiler status follows the current evidence table; per-case visual/live coverage follows the dated results. | PARTIALLY VERIFIED — Overview/allocations/navigation observed in live fixtures. Complete long-label/error/pagination presentation matrix NOT RUN. |
| B5 List prototype alignment | Verify nine columns, Project code/name on separate lines, count-header tooltips, fixed widths/horizontal scroll, existing View icon and pagination. Long labels wrap; null/blank optional labels show a dash. Invalid URL retains filters/title with Reset and issues no list request. API error retains Reset/Retry; empty later page shows explanatory notice and first-page action preserving filters. Source/syntax/diff checks executed; compiler status follows the current evidence table; per-case visual/live coverage follows the dated results. | PARTIALLY VERIFIED — Filtered List and empty-page recovery observed. Complete visual/tooltip/error matrix NOT RUN. |
| B5-02: List filters/pagination | Search Order ID/Customer PO, Company, Project and status; text requests debounce 500ms. Filter/size changes reset page. URL reload/Back/Forward restore controls; invalid status/page/pageSize>100 gives Reset. Empty/out-of-range page has a usable first-page action. | PARTIALLY VERIFIED — Order search/no-match/out-of-range recovery exercised; all filters/history variants NOT RUN. See dated live evidence. |
| B5-03: Detail validation | Invalid/non-positive/non-integer/unsafe SO ID renders an error/back action without requests. Missing/ineligible SO shows API error and Retry/Back. Lines defaults to 10/max20; invalid Lines URL pageSize>20 is rejected rather than silently clamped. | PARTIALLY VERIFIED — id0/pageSize21 validation exercised; complete missing/ineligible/unsafe-ID matrix NOT RUN. See dated live evidence. |
| B5-04: Line/quantity display | Overview covers all PANEL lines while filters apply only to Lines. Ordered/planned/remaining/status and embedded Processed allocations match supplied responses; Draft allocations do not appear. Null BC PO/optional labels show dashes; no Yard-derived stock/production progress. | PARTIALLY VERIFIED — Not Planned/Partial/Full quantities and embedded allocations observed; all optional-label variants NOT RUN. See dated live evidence. |
| B5-05: Local expansion | Expand All opens only allocated lines on the visible page; Collapse All closes them. Neither issues HTTP requests. Paging/filtering/data refresh clears expansion. Lines without allocations have no expand control; no hidden/all-page fetch or truncated allocation response is accepted. | PARTIALLY VERIFIED — Expand All and unallocated-line disabled state observed; complete paging/refresh/no-request matrix NOT RUN. See dated live evidence. |
| B5-06: Error/recovery | Observe owner-supplied Lines failure/overflow/inconsistent data. API message and actionable guidance appear, Overview remains usable, stale allocations are hidden, filters/page-size controls remain usable and Retry Lines is explicit. Quantities are never clamped or repaired in FE. | NOT RUN |
| B5-07: Navigation round trip | From a filtered/paginated Monitor List open Detail; set separate Lines filters/page; follow a permitted Planning code. Back to SO Monitor restores that Detail URL and its original List return state. Back from Monitor Detail restores original List filters/page, not Lines filters. Ordinary Planning List navigation is unchanged. | PARTIALLY VERIFIED — Filtered List -> Monitor -> Planning -> Monitor -> List retained search. Separate Lines filters/page variant NOT RUN. |
| B5: Independent Overview/Lines recovery | Normal view has no Refresh Overview/Lines buttons. Overview totals remain independent of line filters/page; reopening/reloading reads current data. On a request failure, Retry targets only its section. Lines failure preserves Overview and hides stale allocation rows. New Lines data clears expansion. No polling or page-wide reconciliation is added. | NOT RUN |

## Real Planning B4: List, Detail And Bundles

Prepared 2026-11-23. Baseline cases are listed below; current per-variant results are in the dated live evidence. Existing QR/stock evidence
does not establish real Planning acceptance. Use owner-approved LOCAL data and
supplied accounts only; do not replay earlier QR/stock fixtures or create new
fixtures without permission. The owner supplies a Draft, a Processed plan,
multi-SO/Without SO/Extra allocations, historical inactive Yard, optional-label
gaps and enough rows for List/Bundle pagination. Inspect UI-generated Network
requests only; no API response editing or request replay.

| Case | Browser steps and expected result | Status |
| --- | --- | --- |
| B4-01: Read/action permissions | Open List and direct Detail with read and denied accounts. Edit/Delete require DRAFT, the matching response permission flag and FE update/delete permission. Processed has neither action. Confirm the approved 14-column layout, two-line headers, Sources wrap and Code/Created By full-text tooltips. Draft QR/Stock In are dashes; Processed shows the approved Not Generated / Not Started 0/total planning bundles fallback, not live progress evidence. Check fixed Action and empty-page Go to first page recovery without clearing filters. | PARTIALLY VERIFIED — Admin Draft/Processed actions and customer denial observed; six-role route/action visibility matrix verified below; remaining presentation variants NOT RUN. |
| B4-02: Historical Yard/filter URL | Search/select a referenced Yard, including inactive; List sends its configuration UUID as YardConfigurationId, resets page to 1 and combines text/source/status filters. Back/forward restores filters. Malformed Yard UUID produces a resettable error; a valid UUID with no matching plans produces an empty List. No sample Yard options. Dropdown failure offers Retry. | PARTIALLY VERIFIED — Invalid Yard blocks List and Reset recovers; combined text/item/Yard/source/status request returns one matching Draft. Inactive Yard/search-failure/history variants NOT RUN. |
| B4-03: Detail maps/nulls | Open mixed-source planning. Sources, local regular/Extra PO groups and allocations show product/item/order/Lane labels matching the response. Extra retains origin Lane. Capacity/used/balance match saved projections; missing labels and BC PO show a dash. No raw FK identifiers. Draft Overview shows operational dashes; Processed shows the approved Not Generated / Not Started 0/total planning bundles fallback, never invented Partial/Full progress. This fallback is not live scan evidence. | PARTIALLY VERIFIED — Combined Detail mapping/null BC/operational fallback exercised; all optional-label variants NOT RUN. See dated live evidence. |
| B4-04: Lazy bounded Bundles | Approved restored behavior: before opening Planning Bundles tab there is no Bundle request. Open it, search, filter type, paginate and change size; requests include parent version, remain <=100 and never fetch per row/master. Row labels match the same Detail response. Draft bundleCode is a dash with Item Code beneath. Show/Hide Bundles is not the approved tab replacement. | PARTIALLY VERIFIED — Bundle pages1/2 with version2,pageSize10 exercised; complete search/type/size/laziness matrix NOT RUN. See dated live evidence. |
| B4-05: Stale/error reads | With owner-coordinated data changes, observe a Bundle version conflict: error and Reload detail replace the table, reload obtains new header/maps/version and resets Bundle pagination. Other Bundle errors show Retry, not an empty-success table. Invalid Detail UUID and missing record render a usable error/back action. | PARTIALLY VERIFIED — Invalid/missing Detail and stale Bundle409 -> Reload detail -> version2 recovery verified. Other read failures NOT RUN. |
| B4-06: Draft Delete | On an approved disposable LOCAL Draft only, confirm Delete. Request includes displayed version; pending clicks are disabled. Success refreshes planning views without SO/Monitor/QR/stock refetches. Owner-coordinated stale/Processed conflicts retain the view with error/refresh and no auto-retry. No Processed deletion or unrelated record changes. | PARTIALLY VERIFIED — Disposable v2 Draft Delete200 and List refresh verified; stale Delete/pending-click variants NOT RUN. See dated live evidence. |
| B4-07: Navigation/read failures | Navigate filtered/paginated List -> Detail -> Back and Detail -> Edit -> Back; List state is retained. Check List/Detail loading, empty data and Retry. Record B3 Edit functional checks separately; B4 navigation is not Edit acceptance. | PARTIALLY VERIFIED — List page2 -> Detail -> Back retained page; complete navigation/read-failure variants NOT RUN. See dated live evidence. |

### B4 Approved Detail Layout Regression

Owner approved the restoration design on 23 November 2026; the approved layout is implemented. Selected live checks are recorded in the dated evidence.
The bullets below are the regression specification, not whole-suite PASS. See
backend checkpoint **Approved Real Detail Layout Restoration — 23 November 2026**
for exact decisions. See dated live evidence for executed subsets; the existing readiness/verified-LOCAL gates apply
before any additional runtime testing.

- Overview always visible, using prototype fields/sections/order and existing
  style; Sources/PO & Lanes/Planning Bundles tabs retain URL/navigation behavior.
- Grouped expandable Sources and PO item tables plus Expand All match prototype;
  labels/counts/Lane capacity map from Detail arrays without per-row/all-bundle reads.
- Bundles column order/filter placement/pagination match prototype; supported
  search uses Bundle/Item/Order/BC PO, while unsupported QR filter stays enabled,
  retains local selection and adds no unsupported parameter or fake filtering.
- Draft Overview operational values display as dashes. Processed Overview shows
  the owner-approved UI fallback: Not Generated and Not Started 0/total planning
  bundles for Stock In/Out. Bundle rows show QR Status as a dash in Draft and
  Not Generated in Processed, even when a bundle code exists; QR Code remains a
  dash. The QR filter stays UI-local. This is not live progress evidence. Other
  missing operational values display as dashes; valid zero stays zero,
  uncalculated volume/Partial remain meaningful. No invented progress beyond the
  approved fallback.
- BC Retry is hidden without implemented/eligible action; Action column remains.
- QR preview readiness (NOT RUN): with an owner-supplied UI projection containing
  authoritative QR values, Processed bundle rows show Generated and a clickable
  thumbnail using Truck's ZoomImage behavior; verify open/close and keyboard use.
  Missing/blank values and Draft show no preview. Current real API fixtures do
  not supply this projection; record preview verification as NOT RUN (Deferred
  only after explicit owner/main acceptance)
  rather than claiming it passed through the current API. No payload is inferred
  from bundle codes and no QR/stock/BC write is triggered.
  Edit/expand/QR preview follow actual permission/eligibility/data. No fake success,
  no implementation-status messages in UI, no QR/stock/BC side effect.
- Auth/version/stale recovery/permission/cache/Monitor return behavior remains
  intact while layout is restored. Existing historical PASS does not cover this work.

## PP-01: Navigation And Permissions (Critical)

1. Login with QR read permission. Open Production Planning from existing navigation;
   open an approved batch detail. Repeat with a supplied denied account/direct URL.
2. Check existing create, print/download and bundle visibility with the provided
   permitted/denied accounts; do not print or create operational data.

- [ ] Visible wording is Production Planning; existing qr-generator routes remain.
- [ ] Existing BC Status remains distinct from Stock In. No debug controls appear.
- [ ] Create/print/download/bundle access is not broadened by the label change.
- [ ] Missing read access follows existing forbidden behavior, not leaked data.

## PP-02: Stock In Filter And Pagination (High)

1. With Debug OFF, inspect the QR list Network response and compare supplied rows.
2. Select each Stock In status, then All. Change search/page/size; reload and use
   browser Back/Forward with a valid URL.

- [ ] All omits stockInStatus; other choices send NOT_STARTED, PARTIAL, FULL or
  NOT_APPLICABLE. Returned rows/count match the selected filter and visible UI.
- [ ] Labels/counters use response stockIn and validBundles; original/invalid
  totals remain separate. Empty is Not Started 0/0; all-invalid is N/A.
- [ ] Filter/search and size changes reset page; URL/reload retains valid selection.
- [ ] No per-row detail requests are needed to render list milestones.
- [ ] Existing BC status and original total fields are unchanged.

## PP-03: Detail Milestones And Undo (High)

1. Open supplied partial/full/invalid/empty details. Compare Bundle Details with
   the real GET response: stockIn, stockOut, validBundles and original totals.
2. On approved dummy data only, use normal Stock In/Out UI to perform IN -> OUT
   -> IN as allowed. Revisit detail after each operation.
3. If authorized, undo the designated operation through existing stock history
   UI; revisit the list/detail and compare the refreshed responses.

- [ ] Both Stock In and Stock Out appear in Bundle Details with server labels.
- [ ] OUT does not erase the IN milestone; re-IN does not erase OUT or double
  count one bundle. Another qualifying scan may preserve a milestone after undo.
- [ ] Successful live undo refreshes progress without fabricating local results.
- [ ] Original totals remain unchanged; invalid count/valid denominator match BE.

This is browser integration evidence for the supplied operations, not proof of
every ledger/undo timing rule. Unavailable variants are BLOCKED, not simulated PASS.

## SR-01: Entry, Permission And Account Isolation (Critical)

1. Login with Stock Report read; open Stock Management > Stock Report beside
   Scan History. Use Back. Repeat with Scan History-only and denied accounts.
2. Paste `/inventories/stock-management/stock-report` with a denied account.
3. Logout normally and login with another supplied account in the same tab.

- [ ] Button and route have independent Stock Report authorization; no sidebar
  entry/tab is added. Scan History permission alone does not grant report access.
- [ ] Denied direct navigation follows existing /403 behavior without report reads.
- [ ] Previous account's rows/cards do not appear during the new session.

## SR-02: Config, Today, Period And Pagination Validation (High)

1. With Debug OFF, open the report with no query. Inspect the UI-generated
   orders/config and report requests; note supplied business timezone/today.
2. Change dates, clear dates, reload and use Back/Forward. Change device timezone
   through DevTools if available and reload; restore it after testing.
3. Through date inputs/address bar, test a one-day range, reversed dates, invalid
   date 2026-02-30, and 2026-01-31..2026-04-30 versus ..2026-05-01.
4. Keep dates valid and Debug OFF. Edit only the address bar pagination parameters,
   one variant at a time, clearing Network before each navigation. After checking
   each error, click Reset pagination before trying the next variant.

| Pagination variant | Expected |
| --- | --- |
| page=0, page=-1 or page=1.5 | Pagination validation; no summary/batches requests or results |
| pageSize=0, pageSize=1.5 or pageSize=101 | Pagination validation; no summary/batches requests or results |
| page=9007199254740992, pageSize=10 | Unsafe page integer rejected |
| page=9007199254740991, pageSize=100 | Individually safe page/size but unsafe offset rejected |
| page=1 with pageSize=1 or pageSize=100 | Accepted boundaries; requests and rendered pagination agree |

- [ ] Default and Clear restore today/today in config timezone, not month start.
  Browser timezone does not replace the configured report timezone.
- [ ] Summary/list share dateFrom/dateTo/timezone. Dates remain YYYY-MM-DD.
- [ ] Three calendar months with month-end clamp are accepted; excessive/reversed/
  impossible dates show validation and suppress report reads/results. Restore a
  valid URL manually after each malformed variant.
- [ ] Date changes reset page; valid URL filters survive reload/Back/Forward.
- [ ] Each invalid pagination variant shows Enter a valid page and page size
  (1-100). Config may still load; neither report read runs and no old cards/rows
  appear. Reset pagination sets page=1/pageSize=10, preserves the valid period
  and recovers real results. This is normal validation recovery, not the deferred
  latched-403/malformed-URL case described below.

## SR-03: Real Summary And Cumulative Table (High)

1. Select developer-supplied periods with known expected counts, including one
   older batch scanned in the period and one creation-only batch. Compare cards
   and rows to the actual summary/batches responses and supplied expected data.
2. Clear Network, keep the account/period/timezone unchanged and change table
   page/size in a period with more than ten rows. Repeat for a
   supplied empty period and a valid beyond-last page entered in the address bar.

- [ ] Four cards render plannedBundles, scannedInBundles, notScannedBundles and
  percentageScanned; summary is period-wide, not computed from visible rows.
- [ ] Period planned/scanned populations may differ. Not Scanned=max(P-S,0),
  percentage=S/P*100 (rounded by BE), uncapped; P=0 displays a dash percentage.
- [ ] Columns: Batch ID, Item, Date QR Created, Progress, PCS (Bundles), Invalid,
  Last Scan, Status. Original totals are separate from valid progress denominator.
- [ ] Progress is cumulative through period end; Last Scan is IN within the
  selected period or dash. Creation date uses report timezone, YYYY-MM-DD.
- [ ] Network shows batches requests with the selected page/pageSize; all four
  cards retain the same period-wide values while rows change. Pagination alone
  does not trigger a summary request. If independent focus/stale refetch occurs,
  its summary request keeps the same dates/timezone and sends no page/pageSize.
- [ ] Empty success has genuine zero cards/null percentage and empty rows as
  returned; beyond-last keeps actual total and Go to first page recovers.
- [ ] Server row order/count is preserved; no per-batch enrichment requests.

## SR-04: Loading, Partial Failure And Retry (High)

1. Debug OFF: use DevTools Slow 3G, then restore normal speed. Observe initial
   load and date changes; no previous-period rows should cross contexts.
2. Using built-in Network request blocking, block only orders/config and reload.
   Unblock and Retry. Repeat separately for stock-reports/summary and /batches,
   changing a valid period to request fresh data. Remove all blocks afterward.

- [ ] Config failure prevents report reads/default invention; Retry recovers real
  config before reports. No browser/SG fallback is used in live mode.
- [ ] Failed summary/list has its own error/Retry, never fabricated zeros/empty
  success. Independently successful content can remain visible.
- [ ] Unblocking/Retry restores response-aligned results without Console errors.

Network blocking tests network failure, not a real HTTP 403 or server 500.

## SR-05: Live Cache Refresh (High)

With Debug OFF, use only approved dummy data and permitted accounts. Capture a
report period including the operation date and compare responses before/after
normal UI creation, Stock In, undo and adjustment. Revisit existing report/list/
detail routes without force-reloading the entire browser after each operation.

- [ ] Creation refreshes QR list and Stock Report. Scan/adjustment follows existing
  global invalidation. Successful real undo refreshes Stock Report and QR progress.
- [ ] Summary and table reflect fresh server results, not client arithmetic.
- [ ] No new stock mutations originate from the report itself.

If operations/access/data are unavailable, mark each variant BLOCKED. Historical
SQL/cutoff correctness remains BE-owned; browser output alone does not prove it.

## SR-06: Debug UI And Responsive Layout (Medium)

Developer has enabled debug flags in a non-production runtime. QA does not edit
env or restart services. Switch Debug ON and select each available scenario:

| Scenario | Expected |
| --- | --- |
| Normal | Cards 4 / 2 / 2 / 50%; partial row |
| Overscan 150% | Cards 4 / 6 / 0 / 150%, not capped |
| Scans without plans | Cards 0 / 3 / 0 / dash percentage |
| Empty | Cards 0 / 0 / 0 / dash; no rows |
| Mixed statuses / invalid | Not Started, Partial, Full, N/A; separate invalid and empty 0/0 rows |
| Long text | Long item/batch names remain contained; product tooltip shows full name |
| Loading (5s) | Loading state is visible and does not resize/overlap controls |
| Summary error / Retry | Summary fails first; Retry succeeds; table remains independent |
| Table error / Retry | Table fails first; Retry succeeds; summary remains independent |

- [ ] Inspect each scenario at 320, 375, 768 and 1440 px. Horizontal table scroll,
  calendar, pagination and long text are usable without page-wide overflow.
- [ ] Computed font is existing DM Sans; body/secondary/table status text is 14 px;
  card values retain heading style. Text/actions do not overlap; keyboard focus works.
- [ ] Debug makes no real config/report feature requests or writes. Unrelated global
  application reads are not covered by this assertion. Controls start OFF.
- [ ] Turn Debug OFF, select a real period and confirm actual Network results,
  not retained fixture rows. Fixtures are period-independent and simulate SG;
  they do not validate live timezone, math or historical membership.

## Permission Recovery Boundary

Actual HTTP 403 recovery requires a developer-coordinated dedicated account and
real authorization denial; debug does not simulate it. If available, keep the
report session open while developer changes its dedicated assignment, then change
period to trigger a fresh request. Confirm a real 403 in Network before asserting:
filters/cards/rows stay hidden during Retry and reappear only after config and
both reads succeed following permission restoration. QA does not edit roles,
tokens, DB or cache infrastructure. Without that setup, record BLOCKED.
Immediate active-session revocation timing is not guaranteed by this FE suite.

Owner-approved deferred enhancements: QR malformed pageSize recovery/reset and
Stock Report latched-403 recovery after navigating to malformed URL filters.
Use valid URLs for normal recovery; manually restore a valid URL/reload when
needed. Do not mark those deferred recovery variants PASS or reopen their scope.

## Results And Handoff

The table below records the **existing QR/Stock scope, 23 October 2026**. It does
not certify real Planning/Monitor; use the real verification/evidence section
above for that scope's current per-variant status.

| Evidence | Status | Detail |
| --- | --- | --- |
| Existing QR/Stock FE build/typecheck | OWNER-REPORTED PASS, 2026-10-23 | Owner explicitly confirmed both; no agent execution or attached logs. Does not cover real Planning/Monitor. |
| General manual walkthrough | OWNER-REPORTED PASS | Owner reported safe; exact accounts/cases/viewports not supplied |
| PP-01..03, SR-01..06 detailed variants | NOT RUN | Append individual QA results; broad manual PASS does not check these boxes |
| Coordinated actual-403 recovery | NOT RUN | Needs supplied safe setup; unavailable setup becomes BLOCKED |
| Malformed-URL recovery enhancements above | DEFERRED | Owner-approved existing-behavior scope |
| Main/BE source handoff review | ACCEPTED, 2026-10-23 | Static BE/OpenAPI/SDK/FE contract, timezone, permission, mapping and cache review; not browser execution or release sign-off |

Before handoff, restore Network throttle/blocking/timezone, switch Debug OFF and
record retained dummy IDs. Report case IDs, outcomes and sanitized evidence to
the owner. No duplicate handoff file is needed. Source/docs handoff can finish
while detailed QA is pending; it does not imply release sign-off.


## LOCAL Read-Only Fixture Preflight — 23 November 2026

Executed by FE agent through API reads and DB target SELECT only (not browser
E2E). Login returned 200; token/credentials not retained in evidence. Verified
API localhost:3000/v1 and DB localhost:3306/db_joe_green, hostname Zeref.
No fixture mutation, worker/BC/QR/stock action or SO 67 replay performed.

| Planning | Actual result |
| --- | --- |
| PP-2611-00009 | Draft v3, 8 PCS / 2 bundles, COMPLETE 0.456000; edit-data requiresReset=false, no issues. |
| PP-2611-00016 | Draft v1, 4 PCS / 1 bundle, PARTIAL 0.540360; edit-data requiresReset=false, no issues. |
| PP-2611-00017 | Draft v1, 4 PCS / 1 bundle, PARTIAL null volume; SO 100; edit-data requiresReset=false, no issues. Edge fixture retained. |
| PP-2611-00018 | Processed v1, 14 PCS / 5 bundles / 3 lanes, COMPLETE 0.734666; SO 101 + SO 102 + Without SO + 2 Extra. Synthetic third Lane capacity remains 4,000,000 mm. |

Monitor API reads: SO 100 / BS7F92-NULLVOL is confirmed, NOT_PLANNED,
ordered8/planned0/remaining8, no allocations. SO 101 / BS7F92-DETAIL-A and
SO 102 / BS7F92-DETAIL-B are confirmed, PARTIAL, each ordered8/planned4/
remaining4 with one allocation. All three have one panel line. These data are
the preflight baseline. Preserve primary fixtures for Detail inspection and use
separate FE-owned fixtures for mutations. This read-only preflight establishes
no browser PASS; subsequent executed cases are recorded in the next section.


## FE LOCAL Live Execution And Remaining Recovery Gap — 23 November 2026

This dated evidence supersedes earlier blanket NOT RUN statements only for the
variants below. Owner authorized LOCAL fixture writes and browser E2E. Target:
FE localhost:5173, API localhost:3000/v1, MySQL localhost:3306/db_joe_green
(server Zeref, verified by SELECT). Admin session; all Debug switches OFF.
Runtime served by the owner, without an independently reported build commit.
Agent did not run build, typecheck, automated tests, generators or server lifecycle.

| Variant | Actual evidence | Disposition |
| --- | --- | --- |
| Create Draft / Edit / Process | Browser POST201 created PP-2611-00024; Edit added one Extra, Save then Process PUT200. Final DB Processed/v3,5PCS,2bundles,0.358456m3. Reopening Edit after Process shows the accepted error/back flow. | Executed PASS for this Without SO + Extra path; direct Create Process and complete multi-SO Create permutations not implied. |
| Remaining change / Reset | Isolated SO105 was cloned through authorized fixture setup (not normal approval flow), ordered8/planned0, requested4 in PP-2611-00025. Scoped fixture change reduced ordered to3. Browser showed Reset and remaining issue; Reset retained requested4 and disabled Next until corrected to3. Bundle/Lane recalculation and Process succeeded. DB Processed/v2,3PCS,1bundle,0.171000m3; SO ordered3/planned3; Monitor Full/rem0. | Executed PASS for SO remaining change; not every master/Lane reset permutation. |
| Competing Draft edits | Disposable PP-2611-00026 opened at v1 in two browser tabs. First Save PUT200; stale Save PUT409. UI retained input and displayed reload/review message. | Executed PASS; no actual lock-overlap measurement. |
| Draft Delete | Same disposable Draft deleted from List with displayed version2: DELETE200 followed by List GET200 and row removed. Final DB header absent. | Executed PASS; no Processed deletion attempted. |
| Detail states | Browser inspected complete Draft00009, estimated Draft00016, null-volume edge Draft00017, combined Processed00018. Mixed Sources, three regular PO groups/shared Extra, Lane origins and five physical bundles matched responses. Draft operational dashes; Processed Not Generated/Not Started0/5 are display fallback only. | Executed selected read PASS; no operational QR/stock evidence. |
| Estimated Process guard | Opened00016 Edit through Summary. Save Draft available, Process disabled with completeness guidance. No primary fixture write. | Executed FE guard PASS; BE rejection evidence remains in BE ledger. |
| Bundle pagination | Existing chunk fixture00007,251bundles: browser pages1/2 displayed1-10 then11-20. Network GET bundles page1/page2, pageSize10,version2, both200. | Executed PASS for bounded pagination; not all filters/page sizes or stale-bundle recovery. |
| Navigation / search / empty recovery | Planning List page2 -> Detail -> Back retained page2. Monitor filtered BS7F92-DETAIL -> SO101 allocation -> Planning -> Back to Monitor -> List retained search. Monitor no-match and empty page3 rendered recovery; Go to first page retained filter. Product PL100 search returned real matching L-Joint option on rerun. | Executed selected PASS; an earlier transient empty product observation was not reproduced. |
| Invalid input / links | Monitor pageSize21 showed resettable validation; id0 invalid. Planning malformed UUID showed Back to list; valid absent UUID rendered missing-record recovery. | Executed selected PASS; not full negative matrix. |
| External access | Existing customer logged in through UI in isolated browser context, selected an existing project. Direct Planning List and Monitor Detail redirected to403. | Executed customer boundary PASS; distinct internal permission combinations use BE evidence below, not FE browser PASS. |
| Time display correction | Real Detail had13:41:57 PM. Scoped format changed HH:mm:ss A to hh:mm:ss A; browser then showed01:41:57 PM. | Executed browser correction verified. Latest typecheck and final-source build are owner-reported PASS. |

Retained FE-owned fixtures (setup is not browser E2E evidence):
- PP-2611-00024 /01a20896-0365-7734-bfcc-7136f0b6de1c, Processed/v3.
- PP-2611-00025 /01a2089a-a0a9-724f-bffc-b2f38d662c34, Processed/v2.
- SO105 /FEQA-2ED19E, line5ce5e800-a333-4476-9a8b-7c707e188e53,
  ordered3/planned3/remaining0. Retain for Monitor inspection. Header weight
  was cloned during setup; only line weight was scaled with quantity, so this
  fixture is not an order-total-weight oracle.
- PP-2611-00026 /01a208a4-70a0-75ad-b623-0447a8a222a7 deleted;
  its number must not be reused or sequence rewound.
Final DB reads confirmed primary00009/v3,00016/v1,00017/v1,00018/v1 and
SO100=8/0,101=8/4,102=8/4 unchanged. No SO67, master configuration,
worker/BC/QR/stock operation was performed. Existing SVG attribute console
warnings were observed; no scoped runtime exception was identified.

### Disposition Of The Three Follow-Up Cases

| Follow-up | Evidence and remaining limit |
| --- | --- |
| Remaining SO race | BE ledger C01 already records two distinct keys requesting8 from remaining8: one201/one409 and final planned/allocation8. Reuse this BE live evidence; not a new FE concurrent-browser PASS. Actual overlapping lock timing remains unmeasured. |
| Internal RBAC | BE ledger A01/A02 and Six Additional BE Variants record dedicated NONE/READ/CREATE/UPDATE/DELETE/MONITOR identities, reader/action200/403/422/404 boundaries and Draft permission flags. Reuse this BE evidence; six-role browser route/action visibility is verified in the latest section below. Shared roles were not changed. |
| Lost Process response / FE retry | BE key replay and cross-target/action conflicts are verified separately. Current FE source retains structured-cloned payload and crypto UUID for manual Process retry; no automatic mutation retry is asserted. Controlled browser commit-then-response-loss/retry is DEFERRED: it requires safe LOCAL network interception/proxy and proof of first commit before retry. Ordinary offline/abort and BE API replay are not FE recovery evidence. |

Responsive checks SKIPPED at owner's request. Wider load, every boundary/debug
permutation and full-matrix/production acceptance remain separate. Latest
typecheck and final-source build are owner-reported PASS after the final
time-format correction. No duplicate documentation or wholesale matrix PASS.


## FE To Main Handoff — 23 November 2026

Source/docs handoff was accepted by main for the selected initial real Planning/Monitor scope; this
does not close the full matrix or production acceptance.
Use the dated live results and retained fixture manifest above as the single FE
evidence set. BE race/RBAC/idempotency evidence remains BE-owned in
[the LOCAL ledger](../../../../backend-166-crt-integration-mapping/docs/smoke-test/real-production-planning-monitor-local-live-testing.md).

- Executed: selected real Create Draft, Edit/Extra/Process, SO remaining Reset,
  competing Draft saves, Draft Delete, Detail projections, Bundle pagination,
  Monitor quantities/navigation/empty recovery and customer403 cases above.
  Latest additions below verify stale Bundle409/reload, combined Planning
  filters, Monitor422 correction and the six-role UI access/visibility matrix.
- Owner-reported: latest typecheck and final-source build PASS after the final
  Detail time-format correction; exact revision and exhaustive cases were not supplied.
- Deferred: commit-then-lost-response FE retry, pending safe LOCAL interception.
  NOT RUN: other unlisted filter/error permutations. Six-role UI visibility is
  verified below. QR preview with authoritative payload is not supplied by current
  real API fixtures; operational QR/Stock/BC acceptance is excluded.
- Browser capability check: currently available browser supports UI interaction
  but exposes no network response interception. No controlled response-loss test
  was executed. Such a test needs suitable browser interception or an isolated
  LOCAL proxy; any proxy/server setup and lifecycle remain owner-run.
- Skipped: responsive testing, explicitly at owner's request.
- Final code correction: real Detail time format hh:mm:ss A. Observed browser
  01:41:57 PM; latest typecheck and final-source build owner-reported PASS.
  Do not request another build/typecheck without a new code change or concrete failure.
  No migration/install/generator needed for this correction.
- Main acceptance is recorded for the selected scope. Remaining gaps retain
  their recorded NOT RUN/DEFERRED disposition; no automatic retry or synthetic
  SO67 outbox replay is authorized. Recheck git status before any stage/commit;
  preserve unrelated changes. No stage/commit is performed by this handoff.


## Additional LOCAL Browser Verification — 23 November 2026

Owner authorized completing feasible remaining cases. FE localhost:5173 and API
localhost:3000/v1 were used. DB preflight verified localhost:3306/db_joe_green,
hostname Zeref. Admin logged in through UI; Debug remained OFF. No source change,
build/test/migration/generator, server lifecycle or staging was performed.

| Case | Actual result | Disposition |
| --- | --- | --- |
| Stale Bundle recovery | New Draft PP-2611-00027 opened with Bundle version1. Controlled API fixture update changed only due date and advanced to v2 (not browser Edit evidence). Browser search issued version1 GET409 (req1816); old rows hidden and Reload detail displayed. Reload fetched Detail200/Bundle version2 GET200 (req1818/1821), updated date2026-11-26, cleared search and restored page1/one bundle. | Executed PASS for this conflict/reload variant; other read failures not implied. |
| Planning filters | Invalid yard=invalid rendered Reset without List request. Reset returned normal List. Combined search/item/Yard/source/status produced one PP-2611-00027 row and GET200 with YardConfigurationId UUID, sourceCategory WITHOUT_SALES_ORDER/status DRAFT (req4536). Invalid status BAD/page0 rendered pagination validation. | Executed selected PASS; not every filter/history permutation. |
| Monitor422 recovery | Search151 characters GET422 (req5432) retained input/reset/retry. Clear via UI -> GET200 (5435); search FEQA-2ED19E ->200 (5437), one Full row. | Executed PASS for correction recovery; raw BE message observed, no new wording change. |
| Bundle source filter | Select Extra in custom-only Draft -> GET200 sourceType EXTRA/version2 (7255), no matching bundles message; no invented rows. | Executed PASS for empty source-type filter. |
| Internal UI role matrix | Dedicated role accounts are identified in BE ledger; their passwords are excluded and no dedicated credential source was available in the inspected manifest/access file. | Initially BLOCKED; subsequently resolved by explicit owner credential clarification and the browser verification below. No credential value is recorded. |

Fixture retained: PP-2611-00027 /01a208d6-a1e5-75ab-b3f9-b49d4db9ceae,
DRAFT/v2, due2026-11-26, custom4PCS/one bundle, no SO. Source ProductMasterId
f2b97eb6-224a-4881-8a90-1d300ede16d5, length2250mm. Yard M1 configuration
01a1f885-e2f1-717f-81d1-c43ebd94cc68, Resource
50d16c84-ca85-40d8-937f-9d5177a3778b, configured100000mm read-only.
No master/SO/counter reservation, Process, QR/Stock/BC or worker operation.
API setup created/updated this isolated fixture only; these are not FE writer
E2E results. Final v2/date/4PCS/one bundle observed through browser Detail.

Initial setup against the old synthetic Yard was rejected400 because its Lane
is no longer available; no successful planning ID returned. Masters were left
unchanged; available LOCAL M1 was then selected. Historical synthetic readiness
in earlier evidence is a last-observed value, not a current availability promise.
The four primary Planning fixtures were not written by this continuation.

Internal UI-role credential blocker is resolved by the subsequent verification.
Remaining: commit-then-response-loss FE retry DEFERRED (needs controlled response interception),
QR preview through actual API unavailable, and unlisted permutations NOT RUN.
Responsive remains SKIPPED. Latest typecheck and final-source build are owner-reported
PASS. No full-matrix or production acceptance is inferred.


## Internal UI Permission Verification — 23 November 2026

Owner clarified that the six dedicated role-fixture accounts use the existing
LOCAL admin password from the approved access file. Each account logged in through
the ordinary FE login form in its own isolated browser context. Credentials,
tokens and hashes are not recorded here. FE localhost:5173/API localhost:3000
were reused. No credential reset, grant change, auth-storage manipulation or
business write occurred. Debug toggles remained OFF.

| Fixture role | Planning List/actions | Create URL | Draft Edit URL | Draft Detail/Bundles | Monitor Detail |
| --- | --- | --- | --- | --- | --- |
| NONE |403 |403 |403 |403 |403 |
| READ | Allowed; View only |403 |403 |Allowed; no Edit Draft |403 |
| CREATE + READ | Allowed; Create + View, no Edit/Delete |Allowed |403 |Allowed; no Edit Draft |403 |
| UPDATE + READ | Allowed; Draft Edit + View, no Create/Delete |403 |Allowed; hydrated PP-2611-00027 |Allowed; Edit Draft visible |403 |
| DELETE + READ | Allowed; Draft Delete + View, no Create/Edit |403 |403 |Allowed; no Edit Draft |403 |
| MONITOR |403; Planning nav absent |403 |403 |403 |Allowed |

Executed PASS for this six-role route/action visibility matrix. Planning List
showed Processed rows with View only for UPDATE/DELETE roles. UPDATE opening
Processed PP-2611-00018 Detail also had no Edit Draft. MONITOR login opened
Monitor List, with Monitor navigation only. On SO101 Detail, Expand All displayed
the PP-2611-00018 allocation as plain text, with zero Planning links. The earlier
admin case separately verified that both permissions allow the Planning link.
The credential blocker and earlier internal-UI NOT RUN statements are superseded
for these exact variants; runtime permission revocation/recovery is not covered.

Draft PP-2611-00027/v2 and primary fixtures were read only in this run. No Delete
confirmation, Save or Process was submitted. Existing successful BE action-boundary
and writer evidence remains separate; this run proves FE access/visibility.
No code/build/test/server lifecycle or staging was performed. Full-matrix and
production acceptance remain open after the selected main acceptance;
timeout-after-commit retry and other unlisted
variants are unchanged. Temporary role browser tabs were closed after inspection.
