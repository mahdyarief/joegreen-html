# Scan History: Browser QA

Prepared: 2026-10-18; synchronized for PL-300 on 2026-10-23. Extended cases: NOT RUN, with active-session revocation/cache freshness DEFERRED. Owner-reported build/typecheck/walkthrough results are separate in the Result Log. Feature/source map: [maintenance guide](../../features/stock_movement/scan-report.md).

Presentation expectations updated for PL-300 on 2026-10-22. Earlier owner-reported
results do not certify the new no-tab/product/quantity UI. All revised cases are NOT RUN.

## Ownership And Evidence

- Developer supplies running FE/BE development URLs and verifies the safe LOCAL target. QA uses browser UI and built-in DevTools only: no terminal, code edits, DB access, Postman, proxy, extension or custom interception tool is required.
- QA prepares/reuses approved test accounts/data through existing UI with the supplied access. If access or required data is missing, record the affected case as BLOCKED. Do not ask QA to repair backend setup or create SQL fixtures.
- Record each case/variant as PASS, FAIL, BLOCKED or NOT RUN, with tester/date, FE/BE revision or runtime identity supplied by developer, browser/viewport/timezone, fixture IDs, expected/actual result and sanitized evidence. Checked means an individual case actually passed, not merely authored.
- Distinguish Executed from Owner-reported. A source review or simulated response does not prove real API behavior. The owner reports the supplied walkthrough PASS without per-variant results for this extended suite; detailed cases remain NOT RUN. Developer commands/quick checks live in the maintenance guide, not this QA suite.
- Never record credentials, auth headers/cookies, full HAR files with secrets or private customer data. Preserve initial failure and retest evidence. Leave unavailable cases BLOCKED with their dependency; do not invent fixtures or mark them PASS.

## Browser Setup

1. Open the supplied FE URL. In DevTools Network, select Fetch/XHR, Preserve log and Disable cache while DevTools is open. Filter by scan-reports/history or scan-report-users; clear the log between actions/accounts. Browser Disable cache does not clear React Query memory.
2. Inspect each request's URL/query, method, Response and HTTP status. Use Elements > Computed for font/size/color/layout, device toolbar for widths and Console for runtime errors. No console scripts, direct API client, DB queries or terminal commands are required.
3. Use real account logins in the same tab when checking cache isolation. Developer supplies test accounts/permissions and coordinates any dedicated assignment changes; QA needs only the supplied FE access. Re-login after ordinary assignment setup, but deliberately retain the old report session in the deferred permission-loss case.
4. For loading, choose browser Network throttling such as Slow 3G, then restore normal speed. For network errors, use Network request blocking on the report endpoint only; unblock before Retry. Do not stop servers or block all application requests.
5. TC-11 uses the existing long-text Debug switch only. Developer enables the flag before supplying FE; QA does not edit env, responses or source. Debug is presentation evidence, not real API/business-rule evidence. Use Debug OFF for all real-data cases.

## Accounts And Test Data

Prefer the retained PL-300 accounts/data supplied by the developer. The BE repository's `docs/smoke-test/production-planning-stock-report-local-testing.md` owns current fixture IDs, dates and expected counts; `docs/smoke-test/scan-history-local-live-testing.md` retains earlier Scan History evidence. Developer verifies the selected fixture's current state and supplies the browser-ready subset and private access separately. QA does not need DB access or a copied manifest here. If a needed variant is unavailable, record BLOCKED rather than modifying another task's fixtures or auth storage.

Retained W fixtures have completed their stock/undo flows: inspect them read-only,
do not replay writes. HIST intentionally differs from live bundle PCS; use its
recorded activity snapshots, not a normal Stock Report oracle. Developer must
supply fresh approved fixtures for any new write variant.

| Reference | Needed for |
| --- | --- |
| A: INTERNAL Read All account | All/default/specific actor, dropdown, recovery |
| B: INTERNAL Read Own account, ideally with its own activity | Own isolation and hidden controls |
| C: account with Item Read but neither Scan Report permission | Hidden entry/direct-route denial |
| Dedicated Stock-In-only and Stock-Out-only operators | Eligible dropdown names even without report access |
| Dedicated report-only account without stock-operation permissions | Must not qualify as a dropdown option |
| Approved dummy batch/bundle with recorded IN -> OUT -> IN | Three activities for one bundle, count and rendering |
| More than 10 activities in a valid period, ideally two actors | Pagination, actor filters and cache isolation |
| Developer-enabled Scan History debug control | Long-text display simulation in TC-11; no DB fixture needed |
| Retained null actor/role data, if available | Real response rendering in TC-05; unavailable variants are BLOCKED, not response-edited |

Use only approved dummy products/resources and existing QR/Stock In/Out UI. These flows change stock and may trigger BC/worker operations; developer must confirm the test environment is safe before QA creates data. Prefer existing test records. Record actual actors, batch/bundle codes, activity IDs and dates. Never undo/delete production data or change infrastructure settings to prepare this report test. Retain approved test records unless owner requests cleanup.

## Scope And Priority

Run TC-01/02 first (Critical access/scope), then High functional cases, then Medium presentation cases. TC-08 active-session revocation/recovery remains deferred until explicitly resumed by the owner. Each named account, invalid-input variant and simulation gets its own result entry; do not mark a whole group PASS after testing only one variant.

Not part of this browser suite: direct backend authorization requests bypassing FE, SQL/EXPLAIN/performance, DB historical-inclusion assertions, forced server 500/503 responses, worker/BC behavior and in-memory scope transitions not exposed by normal UI. These remain BE/developer verification; their exclusion is not a PASS. Browser request blocking below verifies network failure, not a server HTTP status.

## QA Cases

### TC-01: Entry And Permissions (Critical)

1. Login as A with no Stock In/Out permissions; open Stock Management.
2. Open Scan History, inspect the single view and use the back arrow. Login as B and repeat. Finally login as C and paste `/inventories/stock-management/scan-report` directly.

- [ ] A sees Scan History independently of Create. Page/meta use Scan History with no tabs, Batch option or Coming Soon; no Batch request is made.
- [ ] B sees the same single view; no User dropdown and no scan-report-users request. A's options/data never appear during account changes.
- [ ] C sees no entry and direct navigation reaches the existing forbidden page without fetching feature data. No new sidebar item appears. Back tooltip reads Back to Stock Management.

### TC-02: Today, Clear And URL State (Critical)

1. As A, open the route with no query parameters; inspect history request dates/timezone.
2. Select a different date range and actor, move page, reload and use browser Back/Forward. Clear the date range.

- [ ] Date Range initially displays today/today in the browser timezone; request dates remain YYYY-MM-DD. GET has no body, no client account/scope authorization claim and no All Users sentinel.
- [ ] URL preserves selected dates/actor/page/size. Date/actor changes reset page 1 without an unexpected page scroll; clearing restores today/today captured when the page mounted.
- [ ] A request without userId means All Users; selecting a name sends that actor. B omits userId even if a foreign actor ID is pasted into its URL, and rendered records remain B-only.

### TC-03: Date And Pagination Validation (High)

Edit only the address bar query; leave other fields valid. Restore a valid URL after each invalid variant and clear Network before checking.

| Variant | Expected |
| --- | --- |
| 2026-01-31 through 2026-04-30 | Accepted: three months with end-of-month clamping |
| Same start through 2026-05-01 | Date range must not exceed 3 months.; no history request/results |
| Invalid date 2026-02-30 or blank dateFrom | Enter a valid date range.; no history request/results |
| Start 2026-05-01/end 2026-04-30 | End date must be on or after start date.; no history request/results |
| Date below 1001-01-01 or above 9998-12-31 | Supported-date validation; no history request/results |
| userId=invalid as A | Select a valid user.; no history request/results; selecting All Users recovers |
| page=0, -1, 1.5 or unsafe integer; pageSize=0 or 101 | Pagination validation; no history request/results; Reset pagination restores page 1/size 10 |

- [ ] All variants observed individually; correction recovers. User-options reads may still occur for A while history is validation-blocked. Calendar selection also prevents excessive ranges; no silent broadening to defaults for malformed filters.

### TC-04: Dropdown Search, Eligibility And Reload (High)

1. As A, open User, search the known Stock-In-only/Stock-Out-only/report-only account names. Type several characters rapidly and inspect settled requests after at least 400 ms.
2. Select an eligible actor; reload. Use a retained actor outside the initial options if available. Repeat with the same UUID uppercase/mixed-case in the address bar.
3. For an unavailable selected option, use a developer-supplied retained historical/ineligible actor URL. Confirm that exact lookup returns an empty array while Read All history remains actor-filtered. If no suitable fixture exists, mark BLOCKED; do not revoke permissions or mutate retained roles merely to prepare this case.

- [ ] Names only, no role/email, synthetic All Users first. Current BE eligibility comes from stock operation permission, not report access. Search has bounded results, is debounced and no-match search shows No users found.
- [ ] Selected actor remains filtered after reload; exact lookup, when needed, contains userId without search. Uppercase/mixed-case IDs produce lowercase request IDs and the same visible name, not an incorrect Selected user fallback. Later URL filter/page updates retain canonical UUIDs.
- [ ] Once Network confirms the exact lookup returns an empty array, the ineligible actor retains its ID/history filter with Selected user; it never switches to All Users. Do not wait by changing server caches/settings. Dropdown request failure is covered by TC-07.

### TC-05: Rows And Count (High)

1. Select the known fixture period/actor. Compare Network response records/count with the UI. For IN -> OUT -> IN on one bundle, compare its three activity IDs, direction and timestamps.
2. Compare each displayed row against the real response and the recorded test UI operations. If developer supplies null actor/role rows, verify Unknown user / dash role respectively; unavailable variants are BLOCKED. Long-text presentation is covered separately by TC-11.

- [ ] Columns are TIME, USER, BUNDLE QR, BATCH, QUANTITY, ACTIVITY. One row per returned activity; bundle code has item.name below with ellipsis/full-name tooltip. Quantity equals top-level piecesCount in pcs, including zero, not current bundle quantity. Current name/role and green Stock In/red Stock Out remain. Total scan activities matches response count, not unique bundles or current-page length. Newest first preserves BE order.
- [ ] Batch/bundle are plain text; no Yard/Lane/BC/undo/export controls. Returned records render without Console exceptions. Do not create undo/soft-delete fixtures for this browser suite or claim server historical filtering from a body override.

### TC-06: Pagination And Loading Isolation (High)

1. In a period with more than 10 rows, use next/previous, quick jump, and sizes 10/20/50/100. Compare returned page/pageSize/records and visible rows; reload.
2. Paste a valid beyond-last page into the URL; use Go to first page. Test empty success with a known empty period.
3. Enable slow network. Repeat a same-filter page change, then actor/date/size changes. Observe the entire transition, not just its final state.

- [ ] Default size 10; pagination and URL agree; size/filter changes reset page 1. Beyond-last retains actual total and offers first-page recovery, not a misleading clamped page.
- [ ] Initial loading shows spinner without a fabricated total/empty success. Same-filter pagination retains previous successful rows only beneath a loading overlay; controls disable while fetching. Different actor/date/size does not display placeholder rows from the previous filters.
- [ ] Empty response shows Total scan activities: 0 and No scan activities found for the selected filters. No activity rows are fabricated.

### TC-07: Network Errors And Retry (High)

1. Block only the history request in Network; reload or change a valid filter. Repeat after history has already loaded, using a new filter or ordinary refetch triggered by returning focus.
2. Unblock and click Retry. Repeat request blocking for the user-options request as A, changing name search to request a fresh key.

- [ ] History failure shows Unable to load scan history. Please try again. / Retry, without cached rows or a fabricated zero total. Unblocking/Retry restores actual success. A failed request is not an empty-success result.
- [ ] User-options failure shows Unable to load users. Please try again. / Retry. Preserve selected actor, not All Users. Recovery restores options.

### TC-08: Permission Loss And 403 Recovery (Critical)

Current acceptance gap: active-session permission revocation/cache freshness is owner-approved DEFERRED / NOT TESTED. Retain the steps below for future verification; no immediate-revocation or completed recovery claim follows from source review or the supplied walkthrough.

Use only a developer-supplied dedicated role/account. Developer performs assignment changes/restoration in a separate profile, records original assignments and restores them afterward; never alter real operational roles. QA only observes the supplied report UI and DevTools Network, with no role-management, DB, direct API or auth-storage changes. Runtime permission-cache timing/invalidation is BE-owned: observe an actual 403 before asserting recovery behavior, without clearing global caches. Without coordinated setup, record BLOCKED; the owner-approved deferral remains.

1. Login as A and load a real successful report. Ask developer to remove A's Read All but retain Own on the dedicated account. Keep the report session logged in so its old local All capability remains.
2. Back in the report, search a new name to trigger a fresh user-options key with no prior option data. Confirm Network returns actual 403 while history has a successful cached result. Record any focus-triggered history response too.
3. Click Retry with slow network. Keep the denied assignment, repeat Retry, then ask developer to restore Read All and retry again once BE reflects it.
4. Ask the developer to remove all report access from the dedicated role, then observe the resulting history 403 in the report browser. Developer restores the assignments afterward. QA does not open or edit the role-management UI. Test same-tab account isolation separately: logout normally through the app, login as B and inspect its first load. Do not edit React/auth storage or force an internal scope update.

- [ ] Actual 403 hides filters, rows and total behind permission denial immediately. During Retry they stay hidden for the entire request sequence, including a dropdown that had no prior data. Failed recovery never reveals cached content.
- [ ] Retry refetches the currently active history/options/selected-lookup requests. Only success of every active recovery request restores the page. Restoring permissions alone or a single successful response is not enough while another active request still fails.
- [ ] On normal logout/login to B, A's rows/options never appear, B's User control stays hidden and any records belong to B. Use the recorded test-account IDs as the independent expectation; this does not certify artificial in-memory scope transitions.
- [ ] Do not report direct foreign-actor BE rejection as tested by B's URL alone: FE intentionally strips that actor. BE direct-request 401/403 coverage belongs to the BE live checklist. Inspecting/changing DOM visibility is not an authorization test.

### TC-09: Browser Timezones (High)

1. Use browser DevTools Sensors/timezone emulation, set Asia/Jakarta and reload the report. Repeat Asia/Kuala_Lumpur and Asia/Singapore; restore the original setting afterward. If unavailable in the QA browser, mark this case BLOCKED rather than changing OS/server settings.
2. Select a period containing an existing test activity in all three zones. Compare its UTC createdAt in Network against the local table value; no midnight/DB fixture is needed. Example: 2026-10-17T17:30:00Z displays 18 Oct 2026 00:30 in Jakarta and 18 Oct 2026 01:30 in MY/SG.

- [ ] Each request uses the selected IANA zone and initial date matches its local today. Timestamp rendering is DD MMM YYYY HH:mm in the same zone.
- [ ] The same activity displays the expected local timestamp in all three zones. This validates FE request/display timezone consistency, not server SQL midnight inclusion/exclusion.

### TC-10: Visual, Elements And Keyboard (Medium)

1. Inspect widths 320, 375, 768 and 1440 with long names/codes. Open the User dropdown and both calendar panels; inspect normal/loading/error/empty states.
2. Inspect title, table cells, secondary text and filter labels using Elements/Computed. Tab through Back, filters, Retry and pagination; use keyboard selection.

- [ ] No Segmented/tab/Coming Soon UI or empty tab band remains. DM Sans is inherited; table cells, role/product secondary text and activity tags use 14 px; product name truncates with a full-name tooltip and no custom global style regression.
- [ ] Labels/text/actions do not overlap or escape controls. User options wrap; long selected values remain contained. Calendar stays usable on narrow/short screens; pagination wraps; table scrolls horizontally without forcing document-wide overflow. Check actual dashboard/sidebar context, not an isolated component.
- [ ] Back tooltip/labels are meaningful, focus is visible, and Console shows no new runtime errors. Capture screenshot and Computed evidence for mismatches rather than treating source CSS as visual proof.

### TC-11: Browser-Only Display Simulation (Medium)

Prerequisite: developer supplies FE with `VITE_SCAN_HISTORY_DEBUG_ENABLED=true`
already active. This is long-text presentation testing only, not real-data evidence.

1. Switch Debug ON. There is no scenario dropdown; inspect the dummy long names,
   roles, item names and batch/bundle codes, including the zero quantity row.
2. Check widths 320, 375, 768 and 1440, tooltip and Console. Paginate dummy rows.
3. Switch Debug OFF; confirm real requests/results and normal user filtering return.

- [ ] Long dummy names/roles/codes wrap or remain contained without overlap; required batch/item cells remain usable.
- [ ] Product ellipsis exposes its full-name tooltip; role/product/activity text is 14 px.
- [ ] Debug starts OFF, hides User filter and issues no real history/user-option
  feature requests while active. It performs no writes; unrelated app reads may occur.
- [ ] Switching OFF does not retain dummy rows. Results are labelled SIMULATED UI,
  not historical membership, permissions, server errors or business-rule proof.

## Result Log And Handoff

| Case/variant | Mode (real/simulated) | Tester/date | Expected vs actual/evidence | Status |
| --- | --- | --- | --- | --- |
| Supplied walkthrough (not the full suite below) | Owner-reported browser acceptance | Owner / 2026-10-18 | PASS reported via main/testing handoff; no agent-executed browser or exact extended-case evidence inferred | OWNER-REPORTED PASS |
| TC-08 active-session revocation/cache freshness | Future real browser/server acceptance | Owner / 2026-10-18 | Explicitly deferred; keep cache freshness and recovery claims bounded | DEFERRED / NOT TESTED |
| FE typecheck/build | Owner-reported command results | Owner / 2026-10-18 | PASS reported; no command rerun by this documentation review | OWNER-REPORTED PASS |
| Latest PL-300 build/typecheck | Owner-reported commands | Owner / 2026-10-23 | Both explicitly confirmed safe; agent did not execute commands | OWNER-REPORTED PASS |
| Latest PL-300 general manual walkthrough | Owner-reported browser result | Owner / 2026-10-23 | Safe reported; exact case/account/viewport evidence not supplied | OWNER-REPORTED PASS |
| Revised PL-300 per-case QA | Real/simulated as specified | Not supplied | Source/docs complete; broad manual result does not certify individual cases | NOT RUN |
| Remaining TC-01..TC-10 account/variants, excluding deferred TC-08 revocation/recovery | Real/browser-induced network failure | Not supplied | Pending; append one row per executed variant | NOT RUN |
| TC-05 null actor/role variants | Real data, if supplied | Not supplied | No response editing required; missing fixtures become BLOCKED | NOT RUN |
| TC-11 long text | Simulated UI | Not supplied | Pending | NOT RUN |

Append individual results, never overwrite the initial failure with a final PASS. Record blocked fixtures/tools and retest targets. Clear request blocking, restore throttle/timezone, switch Debug OFF and coordinate restoration of dedicated test role changes with developer; log retained fixture IDs and cleanup decision.

QA handoff to main is a short prompt linking this checklist and the feature guide, exact tested revisions, passing/failed/blocked case IDs and next actions. Do not duplicate the whole contract or create another handoff document. Source/docs handoff can finish while QA is Pending; release acceptance cannot be inferred from it.
