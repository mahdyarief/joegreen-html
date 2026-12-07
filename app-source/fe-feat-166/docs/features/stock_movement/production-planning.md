# Production Planning

## Scope And Ownership

The real multi-source Create flow is available at
`/inventories/production-planning/add`, guarded by planning Create permission.
It uses the generated planning APIs and real SO/Product/Yard supporting reads.
Planning List/Detail and Draft Edit use the real API foundation, including saved
placement hydration and explicit Reset. Selected LOCAL browser/read/write cases
are verified; see the existing QA checklist for exact coverage and open gaps.

The existing QR Generator retains its qr-generator routes, QR batch APIs,
print/download actions and permissions. Its milestone behavior below remains
separate from the new planning writer. Stock Report and Scan History are separate
Stock Management entries.

## Real Create Behavior

### Real SO Selection - 24 November 2026

Source wiring is complete; FE build/typecheck are owner-reported PASS for this
revision. Selected LOCAL browser/network and Save/Edit/Process checks passed;
see the existing QA checklist for scope, target correction, final fixture state
and residual variants. This is not full-matrix or production acceptance and does
not inherit PASS from earlier Planning/Monitor revisions.

Real Create/Edit use the approved two-modal UI. Candidate reads run only while a
modal is open with a valid production date. NORMAL/URGENT, contains search (500 ms
debounce), page and page size use the generated SDK. BE records/counters/count
are not filtered or paginated again in the browser; UI page size stays 10.
Reopening refetches; no focus/reconnect polling is enabled. Loading/error/paused
reads cannot add stale rows. Retry uses the same read. The old real SO-header
dropdown query and its cached-label replacement are disabled.

Pending records persist across pages/searches within the combined 20-SO addition
bound. Already Added cannot be added twice. Add appends pending records once;
Cancel/close discards them. Clear Selection affects only pending checks; confirmed
Remove/Clear All changes form SO inputs and derived results, preserving Without
SO. The limit counts headers, not checked lines. Saved >20-SO Drafts are retained
with additions blocked until below 20; writer/source limits are unchanged.

Existing virtualized line tables, quantity validation and Refresh Lines are
reused. Saved Draft lines stay hydrated until explicit refresh. Delivery Period
and Customer Code use candidate or Edit current.salesOrders metadata without
per-SO header requests. Unavailable facts display dashes. User date changes clear
SO/pending/line inputs and derived Bundle/Lane/Extra, retaining Without SO;
hydration/reopening does not. Reset banner and Process retry/version semantics
remain existing. Portal callbacks respect pending/uncertain/Reset locks.
Checkbox/qty/expand do not issue additional reads or writes.

Source: real `production-planning.add/route.tsx` (also used by Edit),
`real-so-selection.tsx`, planning queries and `production-planning-edit.ts`.
Shared line rendering has an opt-in header-lookup switch, with unchanged defaults.
The obsolete demo route and sample SO selector were removed after selected real
and debug smoke. Shared presentation styles/components and real-form debug
fixtures remain in the former demo folder; real wiring does not import synthetic
selector candidates. Real-form debug modes keep local
supporting reads and cannot invoke real candidates/writers; their Edit fixture
includes the additive required metadata. QA owns runtime verification separately.

### Existing Real Create

- Sources support multi-SO partial quantity and Product Without Sales Order.
  Real SO remaining uses API counters, never simulated progress. Source identity
  remains the SO line or product/length identity; changing it clears calculations.
- Reused wizard components explicitly opt into real mode. Prototype routes keep
  their sample Yard/allocation behavior and never call the planning writer.
- Real wizard NEXT/SUBMIT use the existing SO wizard's solid/default dark action
  color. Add Extra retains the approved prototype's dark green solid button
  (#27804A), white text/plus icon and compact 32px height, with a 44px minimum
  touch target on coarse pointers. It reuses the original prototype CSS rather
  than a separate themed override. Refresh Lines remains a small primary outlined
  button with a refresh icon.
  Secondary/destructive actions and
  the approved Lane selector layout remain unchanged.
- The real Create/Edit footer retains the approved prototype summary layout:
  distinct SOs with selected lines, Sources including Extra, Total PCS, physical
  Bundles and conditional Extra PCS/length. Invalid/incomplete selections show
  Unavailable PCS and no calculated bundle count. Navigation uses the existing
  large SO wizard buttons with the prototype's responsive placement. No additional
  API reads or submitted summary fields are introduced.
- Real Production Due Date uses a scoped wrapper override to restore the existing
  theme's 56px DatePicker height; shared wizard field sizing is preserved. Format/default/validation behavior is unchanged.
- Real Yard selectors retain the scoped 56px height and existing theme spacing.
  SO entry actions follow the approved selector modal presentation above.
- Auto Bundle uses target min/max with smaller remainders. Auto Lane uses each
  configured lane's integer-mm capacity, descending bundle usage, stable source
  ordering and best remaining fit, with lane-code/Resource-ID ties. Whole bundles
  stay intact; incomplete allocation blocks submission. This greedy helper does
  not guarantee finding every feasible packing.
- Real Auto Lane uses the Products heading. Required (m) explains the group's
  total panel length; Reset explains that allocation results and Extra are cleared
  while selected lanes are retained. Lane badges wrap long codes in Auto Lane
  selections and Summary without changing the prototype layout or calculations.
  Real Lane Usage titles also wrap long codes; the Reset tooltip wrapper follows
  the existing full-width action layout on screens up to 480px.
- Real Lane Usage/Source Lines legend select colors deterministically from the
  existing palette using source ID, rather than the sorted source position.
  Adding/removing Extra does not recolor retained sources; Extra keeps its
  diagonal pattern. Palette colors may repeat across sources. Prototype color
  ordering and allocation/quantity behavior remain unchanged.
- Yard selection uses saved configuration UUIDs. Unready lanes are disabled;
  Missing lanes are omitted by BE. Limits are 100 sources, 100 selected lanes and
  1000 physical bundles, including Extra. Empty selected lanes remain visible in
  Auto Lane but are excluded from Summary and request payload.
- Select Lanes displays a four-column grid (two on narrow screens), selected
  count, Lane codes as primary labels and capacities in smaller secondary text.
  Assigned Lanes retain their existing badge. Unready Lanes use gray dashed cards
  with compact Not ready badges; full status/reasons appear on hover/focus/tap of
  the focusable help card. Long codes use at most two lines with full-code tooltip,
  capacity stays on one smaller line, and status badges remain on a single line. Scrolling
  keeps large option sets bounded within the modal. This is a
  presentation change only; capacity values/units and selection rules are unchanged.
- Extra keeps its originating lane, compatible dimensions, remaining capacity
  and the existing regular-remainder <=10% eligibility rule. Repeated matching
  Extra additions merge into one physical bundle, capped at 65,535 PCS.
- New production date defaults to yesterday in Asia/Singapore and remains a
  YYYY-MM-DD string. Past/future calendar dates are allowed.
- Missing confirmed density uses a visible 1000 kg/m³ estimate in volume preview;
  it remains Partial and blocks Process, while complete Draft Save is allowed.
  Source/Extra volume cells use a compact Estimated volume label with a warning
  icon; hover, focus or tap reveals the density fallback and confirmation required
  before Process. Null volumes retain Not calculated and their visible reason.
  Summary totals and individual Extra volume rows use the same real-mode helper,
  including the estimated-density explanation and six-decimal source normalization.
  Real Summary uses Concrete volume needs confirmation for incomplete/estimated
  inputs. Its visible Partial subtotals include a hover/focus/tap explanation;
  Submit asks users to complete and confirm product data before Process while
  retaining Draft Save. Prototype copy and calculations remain unchanged.
  Preview volume is not submitted as authoritative; BE owns exact stored totals.
- Summary submits one POST with DRAFT or PROCESSED. Snapshot/code/summary fields
  are excluded. Process retains a cloned input and UUID key for uncertain-outcome
  retry; edits are locked while pending/uncertain. A Draft timeout prompts List
  inspection rather than unsafe automatic retry. Network/408/server failures and
  malformed write-success results cannot establish rollback. The known not-ready
  response is shown as unavailable without claiming a committed Process.
- Field paths/API feedback preserve input. No freshness request is added on Next
  or Summary; BE validates current data when saving. No QR, BC posting or stock
  operation is exposed.

Create source map: `app/routes/_dashboard.inventories.production-planning.add/route.tsx`,
`app/lib/production-planning-real.ts`, and the shared components/reducer in
`app/routes/_dashboard.inventories.production-plan-demo/`.

## Draft Edit And Reset

The real Draft Edit route is `/inventories/production-planning/:id/edit` and
shows `Edit Production Planning - [code]` in its page/browser title after hydration.
The shared Create/Edit confirmation modal uses `ppd-modal` for consistent header styling.
Edit uses the same form in edit mode. It loads `edit-data` once, retains saved inputs
and the expected version, maps compact saved bundle groups back to local aliases,
and starts the normal flow at Sources. Regular bundle divisions/physical Lane
placements and Extra origins are restored from compact groups, without rerunning
packing or fetching Bundle pages. Selected SO headers and current ordered/planned/
remaining counters come from the same bounded edit-data response; persisted SOs
do not issue initial per-SO line requests. Refresh Lines is explicit; newly added
SOs load through the normal supporting query.

If BE reports `requiresReset`, localized issues and an explicit Reset button are
shown before further editing/submission. The FE warning is titled "Draft data
has changed" and explains which inputs will be kept. Reset clears Auto Bundle,
Auto Lane, Summary and Extra; retains SO/Without SO requested quantities, date and Yard;
adopts checked current metadata, and stays at Sources. Invalid quantities are
never clamped. Missing/invalid sources must be unchecked or removed/re-added.
The user then follows normal Next steps. A valid Draft retains saved calculations;
its restored Lane capacity uses the current value checked by BE, so a compatible
capacity change does not require repacking or cause a false submit conflict.
Regular/Extra placements and quantities remain unchanged. Invalid graphs stay
behind explicit Reset; missing checked capacity cannot fall back silently.
Unused additional Lane options do not discard them. Changes to selected Lane
identity/readiness/capacity invalidate allocation with a visible explanation.

Edit Save/Process uses the same no-retry mutation boundary as Create. A Draft
save returns to List after confirmed success; reopening loads the new version
and detail IDs. Process keeps the original input/version/idempotency key for
uncertain retry. Stale/Processed/deleted conflicts retain the form state. Edit-data
is refreshed on entry and disabled after initialization to protect dirty inputs.
Switching Draft identity remounts the form; malformed IDs cannot enter Create.
Edit evidence and outstanding variants live in the existing QA checklist.

If initial Edit is rejected because the planning is already Processed, the API
error and Back to list provide the accepted recovery. A dedicated View Detail
shortcut is optional. The current generic manual Retry may remain visible;
retrying cannot reopen a Processed form, and no automatic retry occurs.

SO refresh merges rows by stable line ID. Changes to unselected rows, display
labels/specification or row order do not clear calculated bundles/Lanes/Extra;
selected-source identity, availability, grouping or bundle-division inputs still
invalidate them. Counter changes retain requested PCS and physical placement:
remaining that still covers the request is accepted locally; insufficient/null/
inconsistent remaining blocks Next/Save through current source validation.
Volume-only changes update preview and Process gating without discarding packing.
Retained bundle groups and placed/unallocated bundle rows receive refreshed SO
projections while retaining PCS, count, usage, IDs, selected Lanes and Extra.
Unavailable ordered quantity remains null locally and is displayed as Unavailable.

Edit issues are bound to the original saved source/Lane positions and rendered
with business labels; submitted issues use labels captured with that request,
including same-key retries. Diagnostic paths are not shown.
For structured 422 responses, the Alert title uses the first localized issue
message rather than Zod's path-prefixed top-level message; field context stays
in the mapped details. Business/network error handling remains unchanged.
Reset clears derived Lane/Extra issues with the discarded graph, but retains source review warnings
until removal/reselection, explicit SO refresh, or applicable local quantity
correction. These warnings do not invent eligibility facts absent from the read
contract; Save/Process remains authoritative. No message text is parsed for control.

## Real Planning List And Detail

### Detail Layout And Ownership

Real Detail uses the approved prototype layout: Overview always visible above
Sources, PO & Lanes and Planning Bundles tabs, reusing existing style/components.
The Detail route uses real-planning-overview.tsx, real-planning-sources.tsx and
real-planning-po-lanes.tsx; shared prototype components remain separate.
Sources group by SO OrderId/custom/Extra with local expansion. PO rows expand
item/length display totals; saved source/Extra ownership remains unchanged.
Overview includes Created At and total length. Draft QR/Stock In/Stock Out remain
dashes. By owner decision, Processed uses a temporary UI fallback: Not Generated
and Not Started with 0/total planning bundles for both stock directions. This is
display preparation, not evidence of QR generation, scans or a connected stock API.
`app/lib/production-planning-progress.ts` centralizes this fallback and accepts a
typed future projection for Generated and actual milestone counters/statuses.
The existing BundleMilestone presentation supplies neutral/orange/green badges.
The denominator currently uses planning bundles; future API integration must map
its authoritative denominator explicitly (QR Batch uses valid QR bundles).
No SDK fields, API requests, writes or existing QR Batch rules change.
Planning Bundles uses the same Draft/Processed QR-status fallback per row: a dash
in Draft and Not Generated in Processed. QR Code remains a dash until operational
QR data exists. A saved bundle code does not imply a generated QR. Future API
integration must map each bundle's QR status rather than copy an aggregate status
to every bundle. The QR filter remains UI-local under the existing owner decision.
The Bundle table accepts an optional UI-only `qrValues` map keyed by bundle ID.
For Processed rows with a supplied nonblank QR payload, it displays Generated
and a clickable QR thumbnail using BundleQrPreview/ZoomImage, the same zoom
component as Truck images. Draft ignores this projection. The current API has no
QR payload field, so the route does not populate the map yet; normal real rows
still show Not Generated and a dash. Never derive a payload from bundleCode.
This prepares rendering only and adds no generation/posting/printing request.
Search, PO Number (BC) and QR Status retain informational tooltips. An empty
Bundle result with committed search text or a source-type filter shows No bundles
match the selected filters; otherwise it shows No planning bundles. The UI-local
QR selection alone does not change that message.
Bindings use Detail arrays; only the active Bundles tab fetches paginated physical
bundles. Unsupported QR filter remains enabled/UI-local by owner decision; it
does not add unsupported params or simulate backend filtering. Actions follow
real data/eligibility; no unimplemented BC Retry or technical scope message.
The checkpoint's Approved Real Detail Layout Restoration section owns layout decisions.
Executed checks and outstanding variants are recorded in the QA checklist.

### API And Reader Behavior

- Planning and Monitor tables reuse the existing Ant Design pagination theme:
  record range/total on the left, page-size selector and navigation on the right.
  Monitor Detail retains its 10/20 page-size options.
- List uses server pagination and URL/debounced text filters. Yard options come
  from the bounded historical-yard dropdown, including referenced inactive Yards;
  the request sends the saved configuration UUID as `YardConfigurationId`.
  Malformed Yard UUIDs block the List request with a reset action. A retained
  selection outside the current dropdown search remains clearable.
- List retains the prototype's 14 columns, two-line headers, fixed Action column,
  header tooltips and horizontal scroll. Sources badges wrap; Planning Code and
  Created By truncate with focusable full-text tooltips. QR Status and Stock In
  reuse the approved Detail fallback (Draft dashes; Processed Not Generated and
  Not Started 0/total planning bundles). No operational request is added. Empty
  out-of-range pages with a nonzero total offer Go to first page.
- Edit/Delete require DRAFT, the matching BE `permissions.canEdit/canDelete`
  flag and FE permission. Delete submits the displayed version, prevents repeated
  pending clicks and invalidates planning keys only. Errors retain the view and
  offer refresh; no automatic mutation retry or invented success is used.
- Detail requires planning read, renders saved Sources, capacity/usage/balance
  per Lane, local regular/Extra PO groups and source/PO/Lane allocations. Labels
  are resolved with local maps from that single Detail response, without per-row
  master queries. Missing labels/BC PO display as a dash; no QR/stock action is added.
- Bundles are fetched only when the Planning Bundles tab is opened. Search is debounced, source type
  is optional, pagination is bounded to at most 100, and every request sends the
  parent version. Source/PO/Lane labels use the same Detail maps. A failed read
  displays its API error instead of an empty table; a 409 offers Reload detail
  and a changed version remounts the Bundle view with fresh maps and pagination.
- List query state is carried through Detail/Edit navigation. Permission, stale/delete, pagination, null-label and navigation coverage is
  tracked under Real Planning B4 and the dated live evidence in the QA checklist.

Source map: `app/routes/_dashboard.inventories.production-planning._index/`
(List, filters and URL hook),
`app/routes/_dashboard.inventories.production-planning.$id._index/route.tsx`
(Detail), and its `planning-bundles.tsx` (lazy version-bound Bundle reads).

## Existing QR Milestones

- List adds Stock In and its status filter; existing BC Status is separate and
  remains unchanged. All omits stockInStatus. Values are NOT_STARTED, PARTIAL,
  FULL and NOT_APPLICABLE; labels come from BE.
- Bundle Details adds Stock In and Stock Out counters using validBundles as
  denominator. Original totals remain; invalid bundles are displayed separately.
  Empty is Not Started 0/0; all-invalid is N/A. No debug controls are added here.
- BE determines unique valid milestones and effective undo. IN is not physical
  stock: OUT does not erase IN, and re-IN does not erase OUT. FE renders nested
  stockIn/stockOut, never reconstructs the ledger or performs per-row reads.
- Existing read/create/print/bundle permissions are preserved. Permission catalog
  wording is BE-owned; labels are not new authorization codes.

## Prototype Cleanup

The standalone /inventories/production-plan-demo route and sample SO selector
were removed on 24 November 2026 after owner approval. Use real Planning
Create/Edit, including their local debug modes, instead. The former demo folder
still contains shared wizard components, styles and debug fixtures imported by
real Planning. Keep those dependencies; folder renaming and broader demo-library
refactoring are outside this cleanup. Historical prototype decisions/evidence in
BE and QA remain references, not instructions to run the removed route.

## Source Map And Cache

Paths are repository-relative:

Real planning API adapters use `app/queries/production-plannings.ts`,
`app/queries/sales-order-planning-monitors.ts`,
`app/hooks/use-production-planning-mutations.ts` and `app/lib/production-planning-api.ts`.
These adapters use generated SDK types, request cancellation, required success-data
checks and real PRODUCTION_PLANNING dropdown context. Existing prototype queries
retain their context. Real Create, Draft Edit, List/Detail and Monitor are wired;
the selected integration scope is accepted by main, while full-matrix and
production acceptance remain open in the QA/evidence checklists.

Shared supporting selectors use separately typed real/prototype query observers
with mutually exclusive enabled flags; only the selected mode executes requests.
This keeps generated result types and cache identities separate without casts.

Draft mutations invalidate planning keys only. Process also invalidates Monitor
and existing SO keys. Create/Update mark these caches stale with no immediate
refetch of the mounted wizard/dropdowns; successful write feedback/navigation
does not wait for supporting reads. Destination reads refresh on mount through
the normal stale-query behavior. Delete marks planning stale and refreshes only
the active planning List, leaving dropdown/SO/Monitor requests untouched.
Explicit mutation metadata suppresses global invalidation;
automatic mutation retry is disabled. The form must retain the prepared Process
input/key on uncertain outcomes and initialize Edit data only once; query options
alone do not enforce that UI state. Network/server errors are not treated as proof
of rollback; the known not-ready response is handled separately.

Monitor routes/navigation use `inventory.sales_order_planning_monitor.read`;
planning links require separate planning read permission. Monitor displays real
API data. Generated SDK files must not be hand-edited.

| Source                                                       | Responsibility                                                          |
| ------------------------------------------------------------ | ----------------------------------------------------------------------- |
| `app/routes/_dashboard.inventories.qr-generator._index/`     | List, status/search/pagination URL state, validation and creation entry |
| `app/routes/_dashboard.inventories.qr-generator.$id._index/` | Existing detail and Bundle Details milestones                           |
| `app/routes/_dashboard.inventories.qr-generator.add/`        | Existing creation workflow with updated wording                         |
| `app/components/bundle-milestone.tsx`                        | Shared server-label/counter presentation                                |
| `app/queries/qr-batches.ts`                                  | SDK reads and cancellation                                              |

Existing QR Generator creation refreshes QR list and Stock Report keys. Real undo refreshes
the existing QR keys and Stock Report; debug undo does not invalidate live data.
Existing global mutation invalidation for stock writes/adjustment is preserved.
Do not change shared mutation behavior to duplicate these invalidations.

## Maintenance And Verification

### Numeric Display

Real Planning/Monitor uses scoped helpers in `app/lib/production-planning-format.ts`
over the existing en-SG formatter; its global defaults remain unchanged. PCS/counts
and panel dimensions/length in mm display as integers. Lane capacity/used/balance
and aggregate length display in meters with up to three decimals, including saved
Detail. Concrete volume displays two decimals across List/Detail/form/Summary;
positive values below 0.01 show `< 0.01` with the underlying value in a focusable
tooltip. Null values remain a dash or Not calculated as appropriate, and valid
zero remains visible. Partial/estimated markers remain independent of formatting.
These are display values only: no arithmetic, inputs, request types, payload or
six-decimal backend storage/transport precision is changed. Exact numeric/edge-case verification coverage is recorded in the QA checklist.

### Edit Debug

Create/Edit debug now reuse the real two-modal SO selector and Selected Sales
Orders presentation. The real-form-only adapter `production-planning.add/so-selection-debug.ts`
decorates existing fixtures with dates/counters and 24 additional selectable SOs;
it preserves the shared debug fixture factory and selected baseline quantities.
Normal/urgent, search and pagination operate on this bounded local catalog;
the remote candidate observer is disabled. Edit dates use current.salesOrders
so hydration and local candidate metadata agree. Nullable dates remain unavailable
and do not become fabricated candidate dates.

Preset changes remount selector state and close owned Remove/Clear confirmations.
Session-bound callbacks reject earlier-mode confirmations. Create preview starts
with fresh expansion state; OFF restores real selections and collapsed SO IDs.
Local-only lines fail visibly when a fixture entry is missing, including Refresh;
they never fall back to a remote lookup. Submit remains the existing simulation.
Final source review is complete; latest debug build/typecheck are owner-reported
PASS. Selected Create/Edit/Reset/mode-restoration browser smoke passed; the existing
QA checklist retains exact scope and unexecuted variations. Earlier real-flow
verification does not automatically cover the changed debug code.

The shared `VITE_PRODUCTION_PLANNING_DEBUG_ENABLED` flag exposes an OFF-by-default
Edit debug toggle on a valid update-permitted Edit route, including loading/read
errors. ON selects Normal; scenario changes remount a separate preview form.
Pending/saved/uncertain real writes lock the control. OFF discards the preview
and resumes the retained real form; new reads can revalidate its inputs.

Seven synthetic `RealPlanningEditData` fixtures reuse Create product metadata.
Baseline: 13 PCS, four bundles, three lanes and one Extra. Saved inputs and
current facts are separate. Cases include SO remaining, unavailable Product/Lane,
reduced/compatible capacity and Multiple changes combining three causes.
Capacity cases use a Lane without Extra to isolate capacity eligibility.
A local replacement Lane is available; unavailable custom products cannot be
reselected. See the QA checklist for scenario steps.

Preview uses the real hydration/issues/corrections/Reset reducer. Before Reset,
one warning lists issues and retained inputs with a red outlined Reset action.
Reset clears derived steps/Extra, keeps requested quantities/date/Yard and leaves
only unresolved source warnings. Correct Sources, then follow normal Next and
recalculation. Invalid quantities are never clamped. Long issue lists wrap/scroll.

Real edit-data/SO/Product/Yard/Lane observers are disabled in preview; earlier
reads may finish but cannot hydrate it. No dummy cache/storage or Lane publication
is added. Save/Process simulates request/conservation checks and positive version
only. Partial volume blocks Process; simulation never mutates, generates keys,
increments version/counters, navigates or invalidates cache. A preview without
supporting local data cannot enter the writer.

Files under `production-plan-demo/debug/`:
`production-planning-edit-debug-fixtures.ts` and
`production-planning-edit-debug.tsx`. To remove Edit debug, remove those imports,
selector/preview branch, preview prop/state and debug query/submit guards. Keep
real hydration/Reset/API hooks and the independent Create/Lane debug wiring.
Disabling the shared flag hides controls; environment lifecycle is owner-run.
Debug cannot prove persistence, atomicity or recovery; see the QA evidence.

### Full Create Debug

Set `VITE_PRODUCTION_PLANNING_DEBUG_ENABLED=true` in the active Vite environment.
The Create toggle starts OFF; select a preset to hydrate local Sources, then use
the normal Next/Auto Bundle/Yard/Lane/Extra/Summary flow. Turning ON without a
preset leaves the real form active. Edit does not expose full Create debug.
The owner manages environment changes and any required server restart.
The debug banner names the selected preset and explains what to test, what to
do and the expected guard/result. Boundary text follows its selected variation.

| Preset                 | Expected behavior                                                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Normal / mixed sources | Two partial SO lines + Without SO: 12 PCS / 3 bundles. Three 10 m lanes use 9 m each; manual 1,000 mm / 1 PCS Extra is possible.      |
| Long text              | Same quantities; long product/customer/project/Yard/Lane labels exercise wrapping and tooltips.                                       |
| Estimated density      | Density estimate 1,000 kg/m3, Partial volume; simulate Draft allowed, Process blocked.                                                |
| Not calculated         | Synthetic null dry weight edge; unavailable volume, simulate Draft allowed, Process blocked. Not a normal valid-data production flow. |
| Insufficient capacity  | Three 8 m lanes cannot fit 9 m bundles; unallocated bundles block Summary.                                                            |
| Boundary limits        | 100 selected sources / 100 lanes / 1,000 bundles. Variation control exercises 101 sources, 101 Lane options or 1,001 bundles.         |

Create fixtures and controls live under `production-plan-demo/debug/` in
`production-planning-debug-fixtures.ts` and `production-planning-debug.tsx`;
`production-planning-debug-reference.json` is offline metadata, not runtime input.
Product codes/names/technical values match a bounded LOCAL reference; identities,
SOs, customer/project labels and Resources are synthetic.

Selecting a preset hydrates local Sources and restarts the wizard. SO/product
search, Refresh Lines, Yard/Lane selection and Extra lookup use local data;
real/prototype observers and manual remote refetch are disabled. NEW and
NEEDS_CONFIGURATION lanes are disabled; Missing lanes are omitted. Allocation
uses the normal synchronous helper. Extra retains dimension/capacity/merge limits.
Normal starts without Extra; each 9/10 m Lane permits a manual 1 m/1 PCS example.

Boundary variations restart Sources: 101 sources blocks Next, 1,001 bundles fails
Auto Bundle, and 101 Lane options permits at most 100 selected lanes. The latter
can still produce a valid plan. Summary shares real density/null-volume helpers.
Submit is labelled simulation and runs local request/conservation checks only;
no mutation, idempotency preparation, real success/navigation or cache write.
Estimated/null volume allows Draft simulation but blocks Process.

Changing presets/OFF clears local modals, debounced Yard search and simulation
results. OFF restores real inputs/Yard/search/step/errors; ON/OFF without a preset
keeps them intact. Missing restore state clears the form before enabling a real
save. Pending/saved/uncertain real writes lock controls. In-flight real reads may
finish but do not supply local preview data. No fixtures persist in cache/storage.

To disable, set the env flag to `false` and let the owner apply the environment.
For source removal, remove the full-Create controls/fixtures and their route
snapshot/simulation wiring, then the optional local-data props/query guards in
Sources, Without SO and Auto Lane/Extra. Keep the real reducer/allocator and API
hooks. The reference JSON is offline metadata, not runtime fixture input.
The same env flag also gates the independent Lane selector preview below; retain
that flag while the preview is still used. Neither debug path stores fixtures
in browser storage or query cache. No SDK/API/DB/worker change is required.

### Lane Selector Debug Preview

This independent preview changes only its modal state, not the full Create form.

- Set `VITE_PRODUCTION_PLANNING_DEBUG_ENABLED=true` in the owner-managed active
  Vite environment to expose Debug: Lane selector in real Create/Edit Auto Lane.
  The toggle starts OFF. The owner handles any env/server lifecycle changes.
- Normal/mixed statuses, Long text, All lanes unconfigured, Capacity boundaries,
  Many lanes (120 options) and Empty use typed in-memory data. Open Preview Select Lanes to inspect the
  same 640px modal/four-column grid used by the real selector. Apply updates only
  the preview selection; Cancel discards un-applied changes. Scenario changes and
  turning Debug OFF discard preview state; they do not modify form inputs.
- Fixtures and controls live in `production-plan-demo/debug/lane-selector-debug.tsx`;
  the shared modal lives in `production-plan-demo/select-lanes-modal.tsx`.
  No debug request/cache, writer, DB fixture, API fallback or permission bypass is
  added. Existing real page queries remain unchanged. Turn Debug OFF and close
  preview before real E2E; dummy UI evidence does not establish real integration.
- Preview verification is separate from real integration; see the QA checklist.

### Verification Ownership

BE owns contracts and business validation. Use its production-planning README,
permanent feature references and OpenAPI; generated SDK must not be hand-edited.
Existing QR, Stock and Yard evidence does not establish real Planning acceptance.

The [existing browser QA checklist](../../testing/stock_movement/production-planning-stock-report-browser-test.md)
owns test cases, LOCAL fixture manifests, executed results, owner-reported checks,
unverified variants and the FE-to-main handoff. Build/typecheck and environment
lifecycle remain owner-run. No new install, migration or SDK regeneration is
required for documentation cleanup or the scoped Detail time-format correction.

Selected live cases and the six-role internal UI access/visibility matrix are
verified; see the QA checklist for exact coverage. Timeout-after-commit/response-loss
recovery is explicitly Deferred pending safe LOCAL interception/proxy. Other
unlisted permutations remain unverified. Main accepted the selected initial Planning/Monitor scope;
full-matrix and production acceptance remain open.
