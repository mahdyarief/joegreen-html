# Production Planning — Design Decisions & Open Questions

Last updated: 24 November 2026.

Status: active business-decision checkpoint for real Production Planning. Main
accepted the selected initial real Planning/Monitor handoff on 23 November 2026; Product Master/SO
foundation, Yard/Lane support and the selected real planning/Monitor
implementation are recorded in their permanent guides and evidence checklists.
Main acceptance, full-matrix/performance verification, and operational QR/stock/BC
scopes remain separate and are not closed by this document.

## Implemented Foundation And Reading Boundary

For current behavior, use [foundation reads/permissions](README.md#implemented-product-master--so-foundation),
[Product Master parameters](../item/product-master-item.md#detail-production-parameters),
[SO edit](../order/cancel-edit/edit-order-flow.md),
[cancel](../order/cancel-edit/cancel-order-flow.md) and
[column lifecycle](../order/cancel-edit/order-column-lifecycle.md).
Execution evidence, retained fixtures and explicit deferred coverage remain in
the canonical feature/QA references and the foundation residual section below.
Foundation verification was accepted on 18 November 2026 and its handoff closed
on 19 November 2026. That historical acceptance does not certify later revisions;
current selected real/debug verification is in the permanent checklists.
Release/cutover remains separate.

Foundation topics below retain final decisions, rationale and remaining design
questions rather than superseded pre-implementation source findings. They do not
reopen confirmed customer edit, allowance grants or edit-time Item binding. The
real planning writer, Draft/Process flow and Monitor source/evidence are tracked
in the permanent feature guides and live checklist; operational QR/stock/BC remains
outside this delivery. The implemented Draft/Processed lifecycle supersedes older
direct-create-only proposals; later topics/open questions remain active.

## Purpose And Maintenance

Maintain this single checkpoint as the new Production Planning discussion progresses. Group decisions by topic, keep the latest agreed position, and separate decisions from proposals and open questions. Record a short reason when a decision changes; do not copy the conversation transcript.

Use this document for approved decisions, rationale and unresolved business scope.
The permanent guides own current behavior; testing checklists own actual execution
and remaining verification. Historical design notes do not authorize new work.

Section-local labels such as “future”, “not implemented” and “runtime
verification pending” describe the design stage when that section was recorded.
For current implementation and verification status, use the README and the
canonical live checklists.

Existing references retain their roles:

- [Production Planning README](README.md): existing operational behavior.
- [Panel data confirmation](panel-data-confirmation.md): existing PM/vendor data questions. Keep detailed answers there rather than duplicating them here.
- [Historical prototype evidence](../smoke-test/real-production-planning-monitor-local-live-testing.md#historical-prototype-evidence): dated outcomes and retained fixture restrictions; not real-module acceptance.

### Foundation Residual Debt And Disposition

The Product Master/SO foundation handoff was accepted with explicit deferred
coverage. Its disposable handoff packet is consolidated here and in the
feature/QA references. Remaining foundation debt covers:

- Initial configuration delay/retry and complete latest-Draft PUT/reload flow.
- New-order browser creation, non-confirmed truck/item mutation and complete
  response-omission assertions.
- Complete prototype quantity comparison, product lookup and final Submit flow.
- Product Add/inactive Edit and complete network/payload inspection.
- Removed allowed-product membership during confirmed edit.
- Explicit invalid lead-time/blackout submit and post-rejection reload.
- Null saved dry weight with a configured current master followed by full PUT.

These remain Deferred/NOT RUN in the owning QA evidence. They do not block the
accepted selected Production Planning scope and do not authorize QR, Stock, BC
posting or release/cutover work.

## Product Master And SO Decisions

Original exploration decisions were recorded on 17 November 2026; the foundation was
implemented and verified within its separately authorized scope. Use current feature
guides above and this checkpoint's foundation residual section for contracts,
evidence boundaries and deferred coverage.
Historical source findings do not reopen confirmed customer edit, allowance grants
or edit-time snapshot refresh. The remaining topics below are the business/design
record; current implementation status and verification belong to the permanent guides
and canonical evidence checklists.

## Overall Boundaries

- Build a separate local real Production Planning module with its own persistence; reuse Product Master/SO and existing architecture. Initial real planning does not connect/post to BC or disable existing integration.
- Prototype is UX/rule input, not an operational Submit writer. QR/printing, stock, adjustment/undo, actual production and historical linkage require explicit scope decisions.
- Discuss lifecycle, quantity ownership, edit/cancel and duplicate processing before tables/endpoints. Topic 5 owns Yard configuration direction; it is outside the completed foundation.
- Keep queries bounded, avoid N+1/per-line writes and add no index without evidence. Owner runs build/test/migrate/generator/install/server lifecycle; live API/DB/fixtures need authorization and verified targets. Preserve unrelated/staged work and use EN/ID localization.

## Client Feedback: SO Selection — 24 November 2026

Status: SO-selection implementation and selected LOCAL verification are complete.
Owner confirmed the changes committed. Selected verification is sufficient for
this task's closure; independent QA does not block documentation cleanup.
The standalone prototype route/sample selector is retired; shared real/debug
dependencies remain. Business contracts are below; the
[BE evidence](../smoke-test/real-production-planning-monitor-local-live-testing.md#so-selection---24-november-2026)
and linked FE QA own outcomes, fixtures and residual NOT RUN/DEFERRED cases.
This is not full-matrix or production acceptance.

References: [meeting brief Markdown](../../../worktrees/mom-and-task-items.md)
and [meeting brief PDF](../../../worktrees/mom-and-task-items.pdf), dated
20 November 2026. The PDF contains additional task-level UX details; owner
clarifications below adapt that brief to the existing real planning flow.
This operation concerns the SO-selection feedback, distinct from the earlier
Yard/Resource delivery recorded under Topic 5.

### Agreed Scope And SO Eligibility

- Change how SOs are selected, retaining the existing multi-SO planning flow:
  line/quantity selection, WITHOUT_SO, Auto Bundle, Auto Lane, EXTRA, Summary,
  Save Draft and Process. The brief's per-SO wording does not require a separate
  planning or Lane-allocation workflow per SO.
- Reuse the existing Production Due Date. Compare the SO's deliveryStartDate
  against that selected productionDueDate, not deliveryEndDate, order date or
  today's date. There is no H-7/minimum-gap rule.
- Both selection paths require order_confirmed and at least one PANEL line with
  positive remaining planning quantity. Outstanding means quantity minus
  qtyProductionPlanned, not physical stock, shipped quantity or qtyOut. A partially
  planned SO remains selectable; an SO with no PANEL remaining is excluded.
  Cancelled/deleted SOs are not candidates. Do not broaden eligibility to the
  Monitor's firstConfirmedAt-based all-current-status policy.
- Normal selection: deliveryStartDate <= productionDueDate. Urgent selection:
  deliveryStartDate > productionDueDate. Both paths feed the same selected-SO
  list without duplicate SO identities. No SO is automatically selected.

### Agreed Entry Actions And Modal Baseline

- Replace the existing multi-select SO dropdown with two actions: Select Sales
  Orders and Select Urgent Sales Orders. Each opens a large table modal for its date
  partition, using the SO Planning Monitor's table presentation as a reference.
  Do not copy Monitor eligibility or assume its complete columns/API are reused.
- Support individual/multi-selection, Select All for the current page only,
  Clear Selection, a selected-count/limit indication, Add Selected and Cancel.
  Do not fetch/select every matching SO implicitly.
- Add Selected applies modal choices to the existing form; Cancel leaves the
  selected-SO list unchanged. Clear Selection clears only pending modal checks.
  SOs already in the form are marked Already Added and cannot be added again.
- Limit additions through either modal to 20 total SOs in the form, combining
  normal and urgent selections. This does not replace the existing 100-source
  bound, which counts SO lines plus WITHOUT_SO and EXTRA rather than SO headers.
- A previously saved Draft with more than 20 SOs remains openable/editable and
  Save/Process continues under existing guards. Do not silently truncate it or
  introduce a retroactive 20-SO writer rejection. Disable new SO additions while
  the current SO count is 20 or greater.
- The approved form/modal presentation is recorded below. The subsequently
  agreed read contracts have their own section below; visual similarity to
  Monitor does not extend its eligibility or permission to the selector.

### Agreed Planning Information And SO Modals

- Planning Information retains the required Production Due Date field. Put
  Select Sales Orders and Select Urgent Sales Orders beside the date input on
  wide screens, wrapping below on narrow screens. Use the existing primary-button
  style for normal selection and primary-green outlined style for urgent
  selection. Both are inactive while
  the date is empty/invalid. Selected Sales Orders follows this area, with
  Without Sales Order remaining a separate existing section below it.
- Each large modal uses the same title as its opening button, the existing
  Monitor table styling, pagination and horizontal scrolling where needed.
  The approved columns, in order, are:

  | Column | Meaning |
  | --- | --- |
  | Checkbox | Individual selection; header checkbox selects the eligible rows on the current page. |
  | ORDER ID | Existing SO number, with Already Added text when applicable. |
  | CUSTOMER PO | Customer PO reference. |
  | PROJECT | Existing Project presentation. |
  | COMPANY NAME | Existing Customer company presentation. |
  | DELIVERY START DATE | SO deliveryStartDate, also the date-filter basis. |
  | PANEL LINES | Total PANEL line count for that SO. |
  | FULL | PANEL lines fully planned. |
  | PARTIAL | PANEL lines partly planned. |
  | NOT PLANNED | PANEL lines not yet planned. |

- These counts describe all PANEL lines on the SO, not PCS. Do not add Total,
  Planned or Remaining PCS columns: the owner confirmed PM wants only the
  approved Monitor-style columns plus checkbox/date. This intentionally adapts
  the PDF T-03 quantity-column request. Per-line quantities remain visible in
  Selected Sales Orders after adding. Remaining PCS still controls candidate
  eligibility: fully planned SOs are excluded, while mixed Full/outstanding
  lines are allowed if at least one PANEL line has positive remaining.
- Normal modal helper copy: Sales orders with delivery starting on or before
  the selected production date. Urgent modal helper copy: Select orders with
  delivery starting after that date that need to be produced earlier. Display
  the actual selected date, for example 24 Nov 2026, not raw field names or SQL
  operators. The urgent copy is not a persisted priority/status flag.
- Both modal toolbars have one search field: Search Order ID or Customer PO.
  Follow the existing Monitor contains-search pattern for those two fields.
  No Project, Company, Planning Status or additional date filters are requested.
  Production Due Date on the form is the single date input; the modal explains
  its inherited date boundary rather than allowing an independent cutoff.
  The urgent path uses the same searchable table/checklist, not a separate
  direct-add-by-exact-code form. This is the approved UX adaptation of the
  brief's manual urgent-SO entry path.
- Pending checks persist across pagination/search within the open modal. The
  footer shows the pending selected count and resulting total after addition,
  for example 2 selected and 5/20 SO after adding when 3 SOs are already in the
  form. Clear Selection is separate from Clear All SO on the underlying form.
  The left footer separates the selected count and Total after adding counter;
  the right groups solid danger Clear Selection, Cancel and primary Add Selected.
  Add Selected applies choices and closes the modal; Cancel or the
  close icon discards pending checks without changing the form.
- An already-added SO may still appear when it remains eligible and matches the
  current date/search/page. Show Already Added in its Order ID cell and disable
  its checkbox; it is excluded from new-selection counts and Select All.
  Removal stays in Selected Sales Orders, not in the modal. Do not force a
  saved SO into candidate results when it no longer matches eligibility/filter.
- Select All is disabled when the selectable rows on the page exceed the
  available slots under the combined 20-SO addition limit. Explain the remaining
  slots, for example You can add 2 more sales orders. The planner can select
  rows individually within that bound; never silently take the first N rows.
- Loading, Retry, empty states and pagination controls follow existing app
  patterns. These UI decisions still require prototype review and are not
  browser/runtime verification evidence.
- Prototype presentation refinements reuse the themed ppd-modal, Monitor table
  classes, Project code/name display, count-header hints and simple pagination.
  Search is a filled Input with the shared search icon and 500 ms debounce;
  closing the selector cancels pending search updates. A neutral information
  panel emphasizes the inherited delivery-date boundary with short helper text;
  Available slots sits beside search. Do not add another date input.

### Agreed Selected Sales Orders UI

Selected Sales Orders is the existing Sales Order Lines area, renamed. In
discussion, basket SO means this same area; no separate basket page, confirmation
step, persistence entity or writer is added.

- Show the selected-SO count and Clear All SO at the section header. Each SO
  header retains its SO Number/Customer PO and expand/collapse behavior, adding
  Refresh Lines and red-outlined Remove SO together on the right of the header.
  Refresh Lines retains its existing style. Clicking either action does not
  toggle the SO section. Current removal through the dropdown is replaced by these explicit
  actions when the dropdown is removed.
- Remove SO removes that SO and its selected lines/requested quantities from the
  form. Clear All SO removes all selected normal/urgent SOs and their line inputs.
  WITHOUT_SO remains in its separate existing section and is not removed by these
  SO-only actions. Dependent calculation invalidation follows existing behavior.
- Retain the existing line table, individual checkboxes, all-eligible-lines
  checkbox per SO, Qty to Plan inputs, validation and empty state. Clear All SO is
  inactive when no SO is selected. These actions do not delete Sales Order data.
- Clear All SO uses the existing solid danger style. Its confirmation follows
  the context-aware existing modal pattern: centered 480px themed dialog,
  selected-SO count, explanation of cleared lines/quantities/calculations and
  retained WITHOUT_SO inputs, Cancel and danger Clear All SO, initial focus on
  Cancel. Remove SO remains an outlined danger action.
- Keep Project and Customer metadata; add Delivery Period using
  deliveryStartDate-deliveryEndDate. Show one date when both ends are identical.
  Displaying the full period does not change the start-date filter basis.
- Do not show By Date/Urgent origin badges or persist an origin flag. This
  intentionally simplifies the PDF T-07 source-tag request: the owner approved
  one undifferentiated selected-SO list with delivery information. The two entry
  paths remain; no historical selection-origin requirement is introduced.

### Agreed Edit, Date Changes And Existing Reset Banner

- Apply the same selection UI to Create and Edit Draft. Opening Edit hydrates the
  saved date, SOs, selected lines and requested quantities. Hydration is not a
  user date change and must not clear saved selections. Remove/Clear actions
  change the form; persistence occurs through the existing Save flow. Processed
  remains immutable.
- Do not silently remove saved SOs because remaining/eligibility changed. Retain
  them with existing validation feedback for user correction. Opening either
  modal reads current candidates; Save/Process remains authoritative under the
  existing current-data, quantity and atomic-writer guards.
- When the user explicitly changes Production Due Date, clear all selected SOs
  from both paths, their pending modal selection and selected line/quantity
  inputs; refresh candidates for the new date. Invalidate dependent Bundle/Lane/
  EXTRA results through existing calculation-reset behavior. This SO-selection
  change does not clear WITHOUT_SO inputs.
- Calendar advancement, reopening an older Draft or an SO moving between the
  normal/urgent date partitions does not itself trigger clear/reset or remove
  that saved SO. The date partition is a selection aid, not a new ongoing
  eligibility guard on saved SOs. Keep the valid saved planning date; do not
  force it to today's date.
- The existing Draft Reset banner retains its triggers and action semantics;
  introduce no date/category-based banner trigger. Banner Reset clears Auto
  Bundle, Auto Lane, Summary calculations and EXTRA while retaining selected
  Sources, requested quantities, production due date and Yard. Explicit
  date-change clearing of SO selections is a separate UI action, not this banner
  Reset. Remaining SO, SO eligibility, technical Product, Yard/Lane and other
  existing validations continue; they are not physical-stock checks.

### Prototype Source Receipt And Verification Boundary

The approved UI was first reviewed using synthetic SO data. The standalone route
and its selector were later removed after real/debug wiring and selected smoke.
The FE QA checklist retains sample-label provenance and historical static results;
its real/debug sections own active cases. Retired preview checks do not establish
current runtime PASS or require another test run.

### Agreed SO-Selection Read Contracts - 24 November 2026

The owner approved the candidate request/response, additive Edit metadata and
query direction during discussion. This records contracts, not implementation
completion, runtime evidence or authorization to start coding.

#### Endpoint Scope And Request

- Add GET /v1/production-plannings/sales-order-candidates for both Create and
  Edit, with one endpoint serving both date partitions.
- Required productionDueDate is a valid date-only YYYY-MM-DD. Required
  selectionMode is NORMAL or URGENT. NORMAL uses deliveryStartDate <=
  productionDueDate; URGENT uses deliveryStartDate > productionDueDate.
- Optional search trims whitespace, treats blank as omitted, has maximum length
  150 and searches orderCode OR customerPoNumber using contains matching.
- Optional page is a positive integer, default 1; pageSize is an integer 1-100,
  default 10. Keep the reviewed UI page size at 10. Validate safe pagination
  arithmetic following existing planning reads.
- Order by createdAt DESC, id DESC. No sorting parameter, context, planning ID,
  caller-controlled SO status or selected-SO IDs are needed. The combined 20-SO
  addition limit remains a form rule, not a candidate page-size limit or a
  retroactive writer restriction on saved Drafts.
- Use authenticated internal supporting-read access, following the existing
  dropdown/Yard pattern. Add no new permission and do not require Monitor read
  permission. Create/Edit form and writer permissions retain their existing
  enforcement. Unauthenticated/external requests use existing 401/403 handling;
  invalid inputs use localized 422 validation.

#### Candidate Response

- HTTP 200 uses the existing message/data envelope. data contains count,
  records, page, pageSize and pageNum. count is the total matching SO count;
  pageNum is the total number of pages. Empty results use records [], count 0,
  pageNum 0 and retain the requested/resolved page and pageSize.
- Each record contains numeric SO id, orderCode, nullable customerPoNumber,
  deliveryStartDate and deliveryEndDate as YYYY-MM-DD, and nullable Project.
  Project contains id, code, name and nullable Customer; Customer contains id,
  company and registrationNumber. The owner approved registrationNumber for
  the existing Selected Sales Orders Customer Code display; use the same
  field name as the planning dropdown. Follow current relation-label/nullability
  handling; an unavailable Customer is null and its code displays a dash.
- Each record contains integer panelLineCount, fullLineCount, partialLineCount
  and notPlannedLineCount. These count all PANEL lines of that SO, including
  Full lines; they are not PCS. Use the existing Monitor count definitions.
- Dates support both the modal start-date column and Selected Sales Orders'
  Delivery Period. Do not include lines, PCS totals, planningStatus,
  isSelected/Already Added or a persisted selection-origin flag. Selection
  state and Already Added presentation belong to FE.

#### Edit Metadata And Existing Endpoints

- Add current.salesOrders to GET /v1/production-plannings/:id/edit-data, with
  one entry per unique saved SO: numeric id, deliveryStartDate,
  deliveryEndDate and customerRegistrationNumber. Dates are current SO facts,
  not new planning snapshots; both are nullable when the current SO is
  unavailable. customerRegistrationNumber is the current Customer code, nullable
  when the relation is unavailable; display a dash rather than fabricated data.
  WITHOUT_SO-only Drafts
  return an empty array. Keep saved SOs even if they no longer qualify as
  candidates, including saved legacy Drafts with more than 20 SOs.
- The Edit source query already LEFT JOINs tb_order and tb_customer. Select the
  two dates and c.registrationNumber in that same query and build the unique
  header array from its bounded results;
  no extra SELECT, per-SO lookup or join is needed. Keep this addition local to
  Edit current metadata rather than extending saved snapshots or Processed
  Detail. Date/Customer Code metadata does not introduce Reset triggers or
  hydration-time clearing, change validation or refresh technical snapshots.
- Reuse GET /v1/dropdown/orders/:orderId/items with
  context=PRODUCTION_PLANNING for selected SO lines/Refresh Lines. Keep generic
  SO dropdown consumers and prototype context contracts; real form candidate
  selection moves to the new read. The generic SO dropdown is also used by
  Order Replacement, so it remains available.
- Keep planning POST/PUT body, response and authoritative guards, as well as
  existing list/detail/bundles/delete and Monitor contracts. Add Selected,
  Remove SO, Clear Selection, Clear All and expansion are local form actions;
  persistence continues through existing Save/Process. No DB/model/migration,
  worker, QR, Stock or BC changes are required by this selection scope.

#### Query And Refresh Boundary

- Follow the existing Monitor read pattern: count matching SOs, read one
  bounded header page with optional Project/Customer labels, then aggregate
  PANEL counts for that page's SO IDs only. Maximum three SELECTs; skip the
  aggregate for an empty page. Share eligibility predicates between count and
  header queries. Confirmed status, date partition, optional search and EXISTS
  PANEL with quantity > qtyProductionPlanned filter before pagination.
- Use parameter binding and direct date-column comparisons, primary reads and
  ordinary non-locking SELECTs. Do not load allocations, bundles, stock or BC
  data. No candidate Redis cache is introduced. The current SO model has no
  deletedAt/soft-delete column; do not invent an SO deletedAt predicate.
- Use existing indexes as the starting point. Count/contains-search work still
  depends on dataset size; bounded output is not evidence of bounded total DB
  work. No new index or performance PASS is justified without query evidence.
- Refetch candidates when opening/reopening the modal or changing committed
  search/page, using the reviewed loading/error/Retry UI. Reopening preserves
  SOs already added to the form; modal Cancel continues to discard only pending
  checks. No new refresh button or prototype UI change is needed.
- Separate reads may observe concurrent changes; candidates do not reserve
  quantity. Current lines load after Add Selected; existing feedback and
  authoritative Save/Process remaining/concurrency guards handle later changes.
  Do not silently delete selected SOs or add a validation/reservation endpoint.
- Preserve the reviewed prototype during real wiring. Changes belong to the
  real form/API integration; any required UI/flow deviation needs discussion.

### Next Step And Remaining Scope Boundary

- The owner has approved the Planning Information layout, both modal titles,
  Monitor-style columns, search scope, footer/actions, selection retention,
  Already Added behavior and Select All overflow handling above. The earlier
  proposed PCS columns and Add Urgent Sales Orders label are superseded.
- SO candidate/Edit reads, generated contract review, real FE wiring, debug
  alignment and selected LOCAL verification are complete. The owner confirmed
  committed implementation and post-cleanup FE build/typecheck PASS. The completed
  plan and retired prototype guide have been removed after transferring unique
  decisions/evidence. Permanent BE/FE checklists retain the exact scope and gaps.
- The brief's BC/VC multi-line limitation and CRT coordination remain a separate
  integration concern, not permission to alter local PO grouping, BC posting or
  existing QR/stock flows. Production Planning Report is not specified by these
  two briefs and needs a separate requirements discussion.
- Documentation cleanup does not add runtime PASS, run commands or authorize
  QR/Stock/BC changes. Independent QA and production acceptance remain separate.

## Real Planning And Monitor Decisions

Recorded: 20 November 2026. These are approved business/design decisions; historical pending statements describe their recording stage. Current implementation and verification are in the permanent guides and evidence. Yard/Resource contracts remain owned by the separate Yard guide.

### Agreed Decisions

- The first real Production Planning scope includes all three source types: **SO, WITHOUT_SO and EXTRA**. Reuse the prototype as UX/rule reference; its sample data and Submit are not operational writers.
- Operational QR generation/printing, BC posting, Stock In/Out and other stock operations are deferred. Process does not call these existing flows, and none is a prerequisite for reducing remaining SO quantity.
- For this business flow, **Process is the point at which the quantity is considered production**. No additional Start Production, Complete Production action or separate actual-produced counter is required for the current scope. This clarifies the earlier planning-finalization-only wording; it does not implement a physical completion, stock or BC event.
- Technical names remain **Processed** and **qtyProductionPlanned**. SO ordered quantity remains unchanged; successful Process adds the SO source allocation to its server-owned counter, reducing Remaining to Plan. Example: ordered 100, Process 40 -> ordered 100, counter 40, remaining 60. Monitor counts that Processed quantity without waiting for QR, BC or Stock In.
- Only SO sources affect remaining on the referenced SO line. WITHOUT_SO and EXTRA are independent demand and do not consume SO remaining merely because product/length matches. Preserve source identity by OrderItemId across SO allocations.
- One planning may combine confirmed SOs from different Projects/Customers, subject to the user's agreed access scope and each SO's eligibility. Matching product/length may use technically compatible Lane allocations, but SO, Project/Customer and OrderItemId identities and allocated quantities remain separate. For example, 20 PCS from SO A and 30 PCS from SO B increment their respective line counters by 20 and 30, not one merged SO counter. Monitor retains each SO's own allocation. This does not broaden existing access permissions by itself.
- One real planning uses exactly **one Yard**, with multiple selected Lanes within that Yard. Production in another Yard uses a separate planning. An SO line may be allocated across several planning records subject to its authoritative remaining quantity; single-Yard planning does not merge or duplicate the SO source identity.
- Retain the prototype's **thickness + diameter** Lane grouping for real planning. Within one planning, each Lane belongs to one group only. Different SOs, WITHOUT_SO sources, products and lengths may share a Lane when their thickness and diameter match; Product Master identity is not an additional grouping key. Preserve each source identity and its quantity accounting. EXTRA must match the Lane's group under the existing prototype rules. This approves grouping compatibility, not the unresolved individual-capacity allocation contract.
- Retain the documented regular Auto Bundle rules per source: thickness-based maximum is a limit, minimum is a target and a smaller remainder is allowed. A bundle belongs to one source and stays whole in one Lane; bundles from one SO line may span multiple Lanes. Regular Lane usage is length times PCS. Reuse the prototype's optional Extra eligibility (positive regular remaining at most 10% of that Lane's capacity), matching dimensions and effective-balance checks; Extra bypasses regular bundle PCS min/max. The [bundle division reference](#regular-bundle-division-reference) owns the detailed division examples. Subsequent resource bounds/Create and the Agreed Final Technical Review below own individual-capacity allocation, ordering and validation direction; runtime verification remains pending.
- For the local grouping direction, each Lane with regular allocation has one Regular PO group containing its SO/WITHOUT_SO bundles. All Extra bundles across that planning share one Extra PO group while retaining their physical Lane references. Extra is a group/type, not another physical Lane. These local groups do not create/post BC POs; future BC identity/payload/readback contracts remain deferred.
- An unused selected Lane may remain visible with zero usage in the temporary Auto Lane result, but exclude it from the final Summary, submitted allocation and saved Draft/Processed Lane set. It has no Regular PO group. Reopening Edit restores only the allocated Lanes persisted with the Draft. Example: selected A/B/C but bundles only on A/B -> Summary, submission and persistence contain A/B. This is an approved real-module rule, not a claim that the current prototype already filters empty selections this way; BC PO creation remains deferred.
- Reaffirm Topic 5's **user-managed booking/date/shift conflicts**: the same Lane may be used by multiple planning records, including on the same production date. Validate Lane capacity within each planning; do not subtract another planning's usage or introduce automatic cross-planning booking/reservation guards. Users manage operational scheduling. This does not relax SO remaining or duplicate/racing-process protection.
- Retain the agreed lifecycle: Draft is editable/deletable under its permissions and reserves no SO quantity; Process commits allocation/counter/status atomically with duplicate/racing-process protection; Processed is immutable with no edit/delete/cancel. Processing a saved Draft goes through Edit and Summary. No release/correction action is introduced by this scope.
- The approved **Density Estimate And Process Eligibility — 20 November 2026** rules below remain applicable: missing configured density stays null, 1000 kg/m³ is a labeled estimate, estimated volume remains Partial, Save Draft may proceed under all other validations, and Process is blocked until every source has confirmed density and calculable volume.
- Record further approved decisions here, distinguish source findings from proposals, and retain open questions explicitly. Prepare one execution plan later after scope/contracts are settled; execution checklists belong there rather than in this discussion record.

### Approved Real Detail Layout Restoration — 23 November 2026

Owner clarified the UI baseline: **style follows existing application patterns;
layout follows the client-approved prototype**. Replacing sample data with real
APIs does not authorize changing sections, tabs, column order or navigation.
The reviewed real Detail currently diverges; the decisions below are approved
restoration requirements, not implemented or browser-verified behavior. No code
change is authorized merely by recording this discussion.

- Keep Overview always visible above three tabs, in this order: **Sources**, **PO & Lanes**, **Planning Bundles**. Reuse existing component/theme patterns and prototype tab URL/navigation behavior. Do not stack the three tab contents as separate page Cards or add Show/Hide Bundles as a replacement for the Bundles tab.
- Overview retains prototype field layout: header/status; Planning Code, Production Due Date, Yard; Sources, Sales Order Count, Lanes; QR Status, Stock In, Stock Out; Created By/Created At; bottom totals for PCS, Bundles, Concrete Volume and Total Panel Length. Due date remains YYYY-MM-DD/date-only; Created At follows the prototype/QR Detail existing DD/MM/YYYY HH:mm:ss A browser-timezone display. Do not introduce Version/Processed By fields into this layout without another decision.
- Sources retains collapsed expandable grouping, one group per SO identity (OrderId), one Without Sales Order group and one Extra group, plus Expand All/Collapse All. Parent columns: Type, Source with Customer PO, Project, Company Name, Lines, PCS/Bundles, Concrete Volume. Child columns: SO Line for SO only, Product/Item Code, Length (mm), Planned Qty (PCS), Bundles, Lanes, Concrete Volume. Equal product/length across SO lines remain separate. Extra retains individual source/origin-Lane ownership despite the grouped parent display.
- PO & Lanes retains one expandable PO table and Expand All/Collapse All. Parent columns: PO Number (BC), Lane, PO Type/group dimensions, Used/Capacity (m), PCS/Bundles, BC Status, Action. Regular owns one Lane; the single Extra PO displays Lane Extra while retaining actual origins in allocations. Expanded display items group matching item/length within a PO and show Item Code, Length (mm), PCS, Bundles without changing persisted identities. Capacity sums distinct Lane IDs per PO; shared Regular/Extra capacities are not additional Yard capacity.
- Planning Bundles retains prototype column order: Type, Order ID, PO Number (BC), Bundle Code, PCS, Yard/Lane, QR Status, QR Code. Draft Bundle Code is a dash with Item Code beneath. Search supports Bundle Code/Item Code/Order ID/BC PO using the existing API; Type filter and pagination remain. Fetch the bounded Bundle page when its tab opens and resolve labels from matching-version Detail maps.
- Preserve prototype filters/columns even when the current backend does not support all fields. Owner explicitly requests that unsupported filters, including QR Status, remain **enabled/selectable**; retain their selection locally, do not send unsupported parameters, fabricate filtered results or infer operational data. Their lack of backend filtering is a documented gap, not a disabled control or technical UI notice. Supported filters retain real API behavior.
- Missing/unavailable values display a dash: QR Status/image and Stock progress have no fabricated sample/zero/status; nullable BC document/status uses API data if present, otherwise a dash. Valid numeric zero stays zero. Missing calculable volume uses Not calculated; estimated/incomplete volume retains Partial. Follow the separately approved numeric presentation without changing arithmetic or API precision.
- Action buttons follow actual availability/eligibility, distinct from filter visibility. Hide Retry BC Sync while there is no implemented endpoint/eligible action; keep the Action column with a dash. Edit Draft requires Draft plus FE permission/BE flags; expansion controls follow their prototype empty/eligible behavior; QR preview requires actual QR data. Keep Back/tab navigation. Do not expose no-op/simulated mutation buttons or fake success.
- Do not display implementation/scope notices such as local-only, coming soon, not implemented, or QR/stock/BC not included. Explain only business consequences and actionable validation/recovery. Missing operational capability remains in docs.
- Existing API coverage is sufficient for this layout: GET /v1/production-plannings/:id supplies header/sources/lanes/pos/poLines; GET /v1/production-plannings/:id/bundles supplies version-bound paginated bundles. Derive grouped source/PO/item counts, usage and Lane labels from those bounded Detail arrays, without all-bundle reads, per-row requests, new endpoints or BC/QR/stock writes. Missing QR/filter/BC-action capability is not added by restoring the layout.

Discussion/audit and documentation only. Preserve staged/unstaged work; do not
restore whole files or discard real API, permission, version/error/cache guards.
Implementation awaits the owner's next instruction. Runtime/browser evidence
remains NOT RUN; main's ready-for-FE-testing and LOCAL permission gates stand.

### Agreed Draft Edit Validation And UX — 20 November 2026

- Open Edit Draft at **Sources**. Use one initial loading state while loading the saved Draft and checking the latest referenced SO/product/Yard/Lane facts with bounded batch reads. A failed load/check shows an error and retry action rather than treating unchecked data as valid. Opening Edit is read-only.
- Check source eligibility/identity, current SO remaining against requested PCS, applicable product/calculation rules and selected Yard/Lane availability/configuration/capacity. Relevant changes that leave the saved calculation/allocation valid do not require warnings or reset. For example, remaining 100 -> 80 with requested 40, or Lane capacity 100 m -> 90 m with usage 80 m, can remain valid without rerunning allocation.
- If saved results are no longer valid, show one concise problem banner, specific messages near affected Sources/Lane fields and one **Reset Calculation** action. Do not automatically reduce requested quantity, replace sources, or reallocate demand. Density/volume being estimated or Partial alone does not require resetting otherwise valid bundles/Lanes; retain the agreed Draft/Process distinction.
- On Reset Calculation, clear the derived results in steps 2-4: bundle results, selected Lanes, Lane allocation, Extra entries and derived Summary. Preserve SO/WITHOUT_SO inputs, requested quantities, dates and the selected Yard. Explain that Extra entries will be removed. Keep/open Sources so the user can correct inputs if necessary, then follow the ordinary Create sequence through Auto Bundle, Auto Lane and Summary. Reset does not automatically calculate again and does not change the persisted Draft until Save succeeds.
- Next to Summary uses local validation against already loaded data, without an additional freshness request. Save Draft and Process authoritatively revalidate current data server-side for both Create and Edit; Process also enforces confirmed density/complete volume, SO remaining and atomic allocation/counter/status updates. Submit errors preserve form input and use the same specific feedback pattern. This refines Topic 5's earlier Next/Save/Process wording; it does not remove local step validation or final writer checks.
- Prevent lost updates when two users edit the same Draft: Save/Process must atomically check the loaded Draft revision and reject stale submissions rather than overwrite a newer save. Preserve the submitting user's form input and explain that the Draft was updated and must be reloaded. If it has already been Processed or deleted, reject a new edit submission with the corresponding reason; a recognized successful Process retry follows the replay rule below. Use an integer version as finalized below; physical columns and exact HTTP/error contracts remain to be designed. No additional polling or editing lock is required by this decision.

### Finalized Process Concurrency, Atomicity And Idempotency — 20 November 2026

Status: owner-approved design direction after review; not an implemented writer or authorization to code. Subsequent six-table/endpoint sections and the Agreed Final Technical Review own the finalized discussion decisions. Exact physical DDL and writer implementation details remain plan outputs/review gates.

- Use the primary DB as the consistency authority. Process uses one local transaction to persist the planning/source/bundle/Lane result and successful operation identity, increment the affected SO counters and set Processed status. One invalid source/allocation or a failed write rolls back the whole planning operation; there is no partial success across its SOs or sources. This does not roll back other independently committed planning records. Redis/distributed locks and a new queue/worker are not required for this control.
- Protect current SO eligibility and remaining with transactional row locks coordinated with existing SO writers. Retain header-before-line locking, deterministic numeric OrderId ordering and deterministic target-line ordering. Aggregate requested SO PCS by OrderItemId before comparing with authoritative remaining, then use bounded counter updates with invariant/affected-row checks. Different planning records may both succeed when sufficient quantity remains; otherwise reject the losing submission with current remaining rather than silently reduce demand. Draft still reserves no SO quantity.
- Use an integer Draft version, following the existing Yard pattern. Save/Process must check version and current Draft status atomically with the write; saving or processing an existing Draft advances its version. Initial Create uses version 1 for either status. A stale edit is rejected without overwriting newer data. Save/Process/Delete coordinate on the planning record so deletion cannot remove a Processed record and an update cannot resurrect a deleted record. The header and subsequent PUT/DELETE sections record storage and mutation HTTP behavior; the Agreed Final Technical Review below records cross-module lock direction, with concrete SQL/overlap verification pending.
- Require a stable idempotency key for each Process operation, including direct Create-and-Process and Process of an existing Draft. Retry the same operation using the same key. Persist its successful identity/result association in the same transaction as the business changes, with DB-enforced uniqueness; an FE disabled/loading button is only a UX aid. Subsequent header/Create/PUT sections record storage, key transport/normalization, replay, success and error contracts for both contexts.
- Owner accepted the minimal header storage on 22 November 2026: nullable `processIdempotencyKey CHAR(36)` with DB uniqueness and nullable `processRequestHash CHAR(64)` without an index. Both remain null in Draft and are required on a successfully Processed planning. The hash is a single SHA-256 hex digest of normalized submitted operation content, not a stored JSON payload or a digest per source/bundle. One successful Process per immutable planning does not require a separate generic idempotency table. The header baseline below records the other proposed columns and subsequent numbering/summary decisions; final physical DDL review remains explicit.
- After normal authentication/authorization, an identical retry of an already committed Process returns the original successful result without new allocations, counter increments or status changes. Recognize this replay before rejecting a stale Draft version or rechecking remaining as a new operation: those facts may have changed because the first request succeeded. The same key with different normalized operation content is a conflict, never a second write. A different operation targeting an already Processed planning is rejected under immutability/status rules. Only committed results qualify as successful replays.
- A timeout alone does not prove rollback. FE retains input/key while retrying the unchanged Process submission; BE resolves the committed result or safely attempts it if not committed. Resolve uncertainty before edited resubmission. Different content is a new operation, not a replay under the old key. Create/PUT success/conflict/error and uncertain Save handling are agreed below; final localized copy follows EN/ID review.
- Revalidate mutable SO and selected Yard/Lane eligibility/capacity under a write protocol consistent with their existing writers. Preliminary reads, dropdown cache and opening-Edit checks are not a commit guarantee. Continue accepting relevant configuration changes that leave the allocation valid; do not introduce cross-planning Lane booking or invalidate solely because an unrelated configuration field changed.
- Keep transactions short: validate request shape/permission and perform expensive pure calculations beforehand, while protecting authoritative mutable facts used for the commit. Use bounded batch reads, only required columns/target records and bulk persistence; no per-bundle query/write loops or external API/BC calls inside the transaction. New performance indexes still need query evidence; the idempotency uniqueness requirement serves correctness. Existing QR/Stock/BC flows remain outside this writer.

### Agreed Minimal Processed Snapshots — 20 November 2026

Status: owner-approved snapshot scope for the future real module. No schema or application implementation is implied. Choose snapshots by their effect on historical identity/calculation, not by how frequently the master changes.

| Level | Frozen values |
|---|---|
| Planning | Yard code used by the planning. |
| Source | Product code, item code and product name used; thickness/diameter; regular bundle min/max PCS where applicable; width, dry weight per m², density and resulting volume per source. |
| Allocated Lane | Lane code and individual capacity used by the planning. Only persist allocated Lanes under the empty-Lane rule above. |

- Preserve existing provenance: SO product identity and width/dry-weight inputs come from its saved snapshots, while current technical metadata/configuration supplies the other applicable planning inputs. WITHOUT_SO/EXTRA use their eligible product inputs. Freeze the values actually accepted at Process, without refreshing the SO's stored snapshots from Product Master. Apply the confirmed-density/complete-volume Process gate to every source, including Extra.
- Source type, planned length/quantity, bundle PCS, source-to-bundle-to-Lane allocation, local PO grouping, production date and actor/Process timestamp are persisted transaction facts. References to SO/OrderItem, Product Master, Yard/Resource and Account remain references; they do not require copying whole master records. The subsequent six-table sections record the column/relationship design; final physical DDL review remains open.
- Customer, Project, Account, Yard and Lane display names may follow current related data. Product name is the explicitly frozen display label. Historical technical identity uses the saved product/item/Yard/Lane codes. Name-only master changes do not alter saved quantities, calculations or allocations.
- Save source-level parameters once per source, planning-level values once per planning and Lane capacity/code once per allocated Lane. Bundles reference these records rather than duplicate names, volume inputs or capacity on every bundle. Product deletion/inactivation or Resource unavailability must not remove a Processed planning or its saved allocation from historical reads; missing optional current labels must not filter out the record.
- Current SO status, qtyProductionPlanned and remaining are live SO facts, not frozen progress values on each planning. Do not copy unrelated master attributes. The subsequent Header And Read Summary baseline records the accepted header-summary ownership and atomic-save direction; remaining detail types/precision belong to DB/API discussion. This does not approve redundant totals at every level.

### Header And Read Summary Discussion Baseline — 22 November 2026

The owner authorized recording the consolidated first-table discussion and BE-owned atomic summary rules. The subsequent numbering and volume decisions below supersede their earlier open proposals. This is a design baseline, not an implemented migration/model or a freeze of unresolved numeric bounds, DDL details and API contracts. Keep remaining table designs in this same checkpoint.

Proposed table: **tb_production_planning**.

| Column | DB type | Nullable | Key / meaning |
|---|---|---|---|
| id | CHAR(36) | No | PK; application-generated UUID v7 |
| code | VARCHAR(20) | No | Unique business code; PP-YYMM-sequence under the agreed monthly numbering below |
| status | ENUM('DRAFT','PROCESSED') | No | Default DRAFT |
| productionDueDate | DATE | No | Production date, not delivery date |
| YardConfigurationId | CHAR(36) | No | FK -> tb_yard_configuration.id |
| yardCodeSnapshot | VARCHAR(20) | No | Historical Yard code; same maximum length as candidate code |
| sourceCategory | ENUM('SALES_ORDER_ONLY','SALES_ORDER_CUSTOM','WITHOUT_SALES_ORDER') | No | BE-calculated summary |
| salesOrderCount | SMALLINT UNSIGNED | No | Distinct SO count, not source-line count; request bound must fit 0-65,535 |
| laneCount | SMALLINT UNSIGNED | No | Distinct allocated Lanes; existing Yard limit is 1,000 |
| totalPcs | BIGINT UNSIGNED | No | Sum across regular and Extra sources |
| totalBundles | INT UNSIGNED | No | Regular plus Extra bundle count |
| totalLengthMm | BIGINT UNSIGNED | No | Combined panel length in integer mm |
| concreteVolumeM3 | DECIMAL(16,6) | Yes | Agreed source/header precision; available/calculated volume subtotal; null when no value is available |
| volumeState | ENUM('COMPLETE','PARTIAL') | No | Any estimated/excluded source makes the combined volume PARTIAL |
| version | INT UNSIGNED | No | Default 1; Draft conflict version |
| CreatedByAccountId | CHAR(36) | No | FK -> tb_account.id |
| ProcessedByAccountId | CHAR(36) | Yes | FK -> tb_account.id; required after successful Process |
| processedAt | DATETIME | Yes | UTC; required after successful Process |
| processIdempotencyKey | CHAR(36) | Yes | Accepted Process key; unique; null in Draft |
| processRequestHash | CHAR(64) | Yes | Accepted SHA-256 hex digest; no index; null in Draft |
| createdAt | DATETIME | No | UTC; existing application timestamp convention |
| updatedAt | DATETIME | Yes | UTC; existing application timestamp convention |

#### Agreed Planning Header Numbering — 22 November 2026

- Use PP-YYMM-00001, for example PP-2611-00001, in code VARCHAR(20) NOT NULL UNIQUE. Five digits are minimum padding, not a 99,999 ceiling; additional sequence digits are allowed while the full code remains <=20 characters. Validate length/representable sequence range before committing; do not truncate or wrap numbering.
- Use a dedicated planning-header sequence in existing tb_sequence/helpers, with a monthly period. Derive YYMM and the period from the same business-time instant at the first successful persistence, using existing APP_TZ/TimeHelper behavior. Do not derive it from productionDueDate or the host timezone. Exact sequence-name spelling remains a technical detail.
- The sequence rises within its month and starts at 1 for a new month. PP-2611-00001 and PP-2612-00001 are distinct full codes. The owner accepted this after clarification that the full code remains unique while the numeric suffix restarts monthly.
- First Save Draft or direct Create-and-Process issues the code inside the local persistence transaction. Existing Draft edits and Process retain their original code, even across months or changes to productionDueDate. Do not regenerate or reserve another header code for an already saved Draft or replay of a committed Process.
- Deleting a Draft does not reuse its committed sequence number. Reuse atomic sequence helpers directly in the transaction, without a queue or MAX(code) query. This is a future writer contract, not executed numbering or application verification.

#### Summary Ownership And Atomic Save

- BE computes sourceCategory, distinct SO count, allocated Lane count, total PCS/bundles/length and volume/completeness from validated sources and allocation. Do not trust client-supplied totals as authoritative. Detail remains the underlying transaction data; the header summary supports List and Detail Overview reads.
- sourceType stays on each source (SO/WITHOUT_SO/EXTRA). sourceCategory is SALES_ORDER_ONLY when SO exists without custom sources, SALES_ORDER_CUSTOM when SO exists with WITHOUT_SO or EXTRA, and WITHOUT_SALES_ORDER when no SO exists. This summary is stored to support List display/filtering without reaggregating sources on each GET.
- Save Draft, Edit Draft Save and Process persist header summaries and source/bundle/Lane detail changes in the same DB transaction. One failed validation/write rolls back the whole operation. Example: SO A 30 PCS/5 bundles plus SO B 20 PCS/4 bundles -> salesOrderCount 2, totalPcs 50 and totalBundles 9; do not commit header 50 PCS with only 30 PCS of detail saved.
- Draft saves do not change SO counters. Process additionally commits the SO counter increments, immutable status and Process actor/time/key/hash in that same transaction. Process requires COMPLETE volume and populated Process metadata. GET does not write/recalculate persisted summaries or enqueue a summary worker.
- Compute volume from source inputs before display rounding. Use the agreed half-up source normalization, available-value subtotal, zero/null distinction and overflow rules below for source/header DECIMAL(16,6). Missing density may use the approved labeled estimate in Draft, but remains PARTIAL even with a numeric subtotal. Apply the initial 100-source/1000-bundle/100-selected-Lane bounds below; counter/aggregate arithmetic must still be checked against its actual storage and API representation. The demo 5000-bundle guard is not the real limit.

#### Header Constraints And List Read Shape

- FK types/collations must match their existing parents. Follow the agreed ON DELETE RESTRICT/explicit child-first Draft deletion policy below; ON UPDATE CASCADE remains the existing-pattern recommendation for final DDL review. One Yard can have many planning records; YardConfigurationId is not unique here. No deletedAt is proposed; Draft deletion coordinates with its children and Process status transactionally.
- Minimum structural keys are the id PK, unique code, unique Process key and required FK-supporting indexes. Do not duplicate an existing supporting index, index the request hash/version separately or add speculative filter/sort indexes. Additional performance indexes require actual query evidence.
- Normal List uses count plus a bounded page query. Page rows read header summaries and LEFT JOIN tb_account only for the creator's current fullName. The existing List displays Yard code, so use yardCodeSnapshot with no Yard/Candidate join. Detail may resolve current Yard name separately under the approved display-label policy.
- Apply the same filters to page and count before pagination. Status/source category/Yard filters use header fields. SO-code search uses an EXISTS through source -> Order; item-code search uses source snapshot identity. Avoid collection joins that multiply planning rows. Use deterministic createdAt DESC, id DESC ordering; no per-row detail queries. Exact filter/response names, action flags and the historical Yard selector are now agreed in the List contract below.
- QR generation, BC posting, Stock In/Out and export remain deferred. Do not add dummy operational status/progress columns. A provisional real UI may show a dash for unavailable integrations; prototype sample milestones do not establish operational linkage or verified progress.

The subsequent detail-table/read-write sections and Agreed Final Technical Review own the accepted contracts, bounds, lock, arithmetic and allocator decisions. Exact SQL/DDL/helper integration and runtime verification remain pending; historical baseline proposals do not reopen decisions finalized later in this checkpoint.

### Six-Table Working Design And Lane Review — 22 November 2026

Status: recorded discussion baseline, not a final six-table schema or implementation plan. Owner wants local PO records prepared for later BC integration, with BC numbers/statuses initially null. This does not authorize BC posting, QR/export or stock integration. Subsequent sections record accepted Source decisions and Lane/PO-header/PO-line/Bundle designs; complete-graph integrity, final FK actions and other explicitly open contracts still need review. Local PO-line grain is now agreed; its future mapping to BC document lines is not.

| Proposed table | Responsibility |
|---|---|
| tb_production_planning | Planning header, lifecycle, summaries and local Process controls; baseline above. |
| tb_production_planning_source | Selected SO/WITHOUT_SO/EXTRA demand, requested planning PCS and the accepted source snapshots. |
| tb_production_planning_lane | Allocated Resource identity and historical Lane code/capacity within this planning. |
| tb_production_planning_po | Local Regular/Extra PO identity, planning parent and initially null BC PO number/create status. |
| tb_production_planning_po_line | Agreed local allocation of one source's quantity within a PO and physical Lane; not an assumed 1:1 BC document line. |
| tb_production_planning_bundle | One physical bundle's planned PCS division and Process-issued planning code, associated with a PO line. Future QR reuse is intended; operational QR/stock integration is not implemented or enabled. |

- Owner-approved local grain: one PO line per source within a PO, with one physical Lane. A regular source spanning Lanes has separate lines under different Regular POs; each Extra source retains its single originating Lane within the shared Extra PO. A bundle references its PO line and obtains source/Lane through that relationship rather than repeating the FKs and source snapshots. The prototype's item-code/length aggregation is a display projection, not an approved BC line-consolidation rule. See the accepted seven-column design below; local line identity does not assume 1:1 BC document-line identity.
- Regular PO headers identify one planning Lane; the shared Extra PO header has no single Lane. Each Extra line retains its actual Lane through its allocation. Stable local PO/line IDs provide correlation without fabricating a BC document number or requiring another local business-code sequence by assumption.
- Validate that each PO line's PO, source and Lane belong to the same planning. Plain independent ID FKs alone do not guarantee this invariant. Reconcile source plannedQty against allocated PO-line quantities and each line against its bundle PCS. Preserve source-level Auto Bundle divisions; do not split/rebundle during Lane allocation.
- Extend the existing all-or-nothing local Save/Process boundary to the proposed PO/line records. Local Process atomicity/idempotency does not imply that several future BC calls succeed together or can be rolled back remotely. BC multi-item grouping, line correlation/readback, per-PO recovery and any external partial-success policy remain integration contracts. The existing Create PO staging trigger processes company pending rows; a trigger response is not proof of this PO's success.
- Reuse existing SO/Product/Yard/Resource/Account identities, sequence infrastructure and, when separately authorized, outbox patterns. Do not add another Lane master, a generic idempotency table or a Monitor table solely for this design. Topic 6 subsequently records the approved firstConfirmedAt/legacy policy, scoped existing SO worker finalization fix and Monitor List/Overview/Lines contracts. Allocations are embedded in paginated Lines; no separate per-line allocation endpoint is included.

#### Agreed Source Item Code Eligibility — 22 November 2026

- Owner confirmed that eligible SO sources are expected to have an itemCode and approved making it mandatory for planning sources. Use `itemCodeSnapshot VARCHAR(40) NOT NULL`; BE must also reject null/empty/whitespace-only codes on selected sources. This supersedes the earlier discussion proposal to allow a missing SO code through Save Draft/Process.
- For SO, copy the saved OrderItem.itemCode without regenerating it from current master metadata. If missing, reject Save Draft/Process with specific localized feedback and preserve form input for source correction; do not silently skip demand or repair the SO binding from planning.
- For WITHOUT_SO/EXTRA, calculate and validate the code using existing pure code-generation rules before storing the snapshot. Computing a code does not itself materialize a tb_item row. Item create/reuse and SO binding remain owned by their existing flows; this decision does not authorize invoking Create QR Batch or altering confirmed SO snapshots from planning.
- This new planning-source requirement leaves existing OrderItem storage and dropdown response nullability intact. Nullable existing reads do not establish write eligibility for a selected planning source. The subsequent source identity/column and volume sections own snapshot types, estimate metadata and the no-display-order decision; final physical constraints remain subject to DDL review.

#### Agreed Source Identity And Duplicate Rules — 22 November 2026

Owner accepted the following identities within one planning. Identity uses IDs, not mutable names/display codes. One source holds the selected planning quantity, not one row per PCS or bundle.

| sourceType | Identity within the planning | Duplicate handling |
|---|---|---|
| SO | OrderItemId | Select once; edit its requested quantity on the same source. |
| WITHOUT_SO | ProductMasterId + lengthMm | One source per product/length; edit quantity rather than append duplicate source rows. |
| EXTRA | ProductMasterId + lengthMm + originating planning Lane | Matching additions increase the existing Extra entry's quantity; a different Lane remains a separate source. |

- Scope all identities to ProductionPlanningId and sourceType. Equal product/length across SO/WITHOUT_SO/EXTRA never merges source ownership. An SO with three selected lines produces three sources. The same SO line may occur in different planning records subject to remaining at Process.
- Source SO/WITHOUT_SO allocations may span several Lanes; Extra retains one originating Lane. All Extra sources still share the one Extra PO group; one Extra PO does not mean one combined source.
- Enforce canonical identities and quantity reconciliation server-side in bounded batches under the agreed Draft revision/transaction protocol. Physical unique/FK definitions still need review: in the proposed six-table model Extra's Lane is linked through PO-line allocation, so a source-only composite index must not be claimed to enforce a relationship it does not contain. The subsequent source column baseline removes display-order storage; final index/DDL review remains explicit.

#### Agreed Concrete Volume Storage Precision — 22 November 2026

- Use nullable `concreteVolumeM3 DECIMAL(16,6)` on the planning source and header: m³, ten integer digits and six fractional digits. This replaces the earlier provisional DECIMAL(18,6) proposal. Null indicates unavailable volume, not zero.
- Preserve two-decimal display formatting. Normalize each source volume once to six decimals using the agreed half-up rule, then derive the header from those values. The aggregation, unavailable/estimated cases, tiny-value treatment and overflow policy are agreed below. The subsequent List/Detail contracts fix volume transport as a six-decimal string/null; exact arithmetic implementation and other endpoint numeric representations remain technical review.
- The approved 1000 kg/m³ fallback is an estimate only when confirmed density is missing. A computed estimate remains Partial and blocks Process. `densityUsedKgPerM3` and `isDensityEstimated` are the proposed representation; their names/types and other source columns remain under table-by-table discussion. Do not overwrite missing configured/master density with the fallback as a confirmed value.

#### Source Column Review Baseline And Open Integrity Decisions — 22 November 2026

Owner authorized recording the consolidated source proposal and review findings, then approved the Draft/SO behavior, Source-to-OrderItem DELETE RESTRICT policy, transactional Draft deletion and source/header volume aggregation below. This is not final approval of every other physical constraint or arithmetic edge case. The agreed source identities, mandatory item code and DECIMAL(16,6) precision above remain authoritative. No implementation is authorized.

The source needs an internal UUID, not a separate business code or display-order column. Drop the earlier orderItemDisplayOrderSnapshot proposal: optional UI row numbers can be derived from query order, and any needed current SO line number can be read through the existing OrderItem relationship. Source identity remains OrderItemId/product/Lane as defined above, never a displayed row number.

Proposed **tb_production_planning_source**:

| Column | Proposed DB type | Nullable | Key / purpose |
|---|---|---|---|
| id | CHAR(36) | No | PK; UUID v7 |
| ProductionPlanningId | CHAR(36) | No | FK -> tb_production_planning.id |
| sourceType | ENUM('SO','WITHOUT_SO','EXTRA') | No | Source ownership |
| OrderId | BIGINT UNSIGNED | Yes | FK -> tb_order.id; required for SO, null otherwise |
| OrderItemId | CHAR(36) | Yes | FK -> tb_order_item.id; agreed ON DELETE RESTRICT; required for SO, null otherwise |
| ProductMasterId | CHAR(36) | No | FK -> tb_product_master.id |
| productCodeSnapshot | VARCHAR(40) | No | Saved product identity |
| itemCodeSnapshot | VARCHAR(40) | No | Agreed nonblank item code |
| productNameSnapshot | VARCHAR(150) | No | Historical product label |
| lengthMm | SMALLINT UNSIGNED | No | Saved source panel length |
| plannedQty | INT UNSIGNED | No | Selected PCS in this planning |
| thicknessMm | SMALLINT UNSIGNED | No | Group/bundle technical snapshot |
| diameterMm | TINYINT UNSIGNED | No | Group snapshot; zero is valid |
| minPcsPerBundle | TINYINT UNSIGNED | Yes | Required for regular sources; null for Extra |
| maxPcsPerBundle | TINYINT UNSIGNED | Yes | Required for regular sources; null for Extra |
| widthMm | SMALLINT UNSIGNED | Yes | Volume input; SO uses its saved snapshot |
| dryWeightPerM2 | DECIMAL(6,2) | Yes | Volume input; SO uses its saved snapshot |
| densityUsedKgPerM3 | SMALLINT UNSIGNED | No | Used configured value or labeled 1000 estimate |
| isDensityEstimated | BOOLEAN | No | BE determines origin; not inferred from numeric value alone |
| concreteVolumeM3 | DECIMAL(16,6) | Yes | Agreed storage precision for the source's planned quantity |
| createdAt | DATETIME | No | UTC; existing timestamp pattern |
| updatedAt | DATETIME | Yes | UTC; existing timestamp pattern |

- No default zero values for missing inputs/results or false-estimate fallback: BE must compute and assign the relevant values. Missing width/dry-weight/volume may remain null in Draft under the agreed volume rules; Process requires valid calculable inputs and confirmed density. Code generation alone does not materialize an Item.
- SO source references must identify the same actual OrderItem and Product Master identity; both SO IDs are required for SO and null for other source types. Preserve saved SO product/code/length/volume-input provenance. WITHOUT_SO/EXTRA follow current eligible product and length rules; do not apply new-master length rules to a saved SO line.
- Proposed structural indexes: PK id; unique (ProductionPlanningId, OrderItemId); necessary FK-supporting indexes for OrderId, OrderItemId and ProductMasterId. The unique index's PlanningId prefix can support the parent FK, avoiding a duplicate single-column index. This unique protects SO-line duplication; it is not claimed to enforce WITHOUT_SO/EXTRA identities whose nullable/cross-table cases differ.
- Validate WITHOUT_SO/EXTRA duplicates in bounded batches under the locked/version-checked planning writer. Extra's origin comes through PO-line allocation in the working design; validate one origin Lane per Extra source and preserve that identity. All connected source/PO/Lane records must share the same planning. Keep source, PO-line and bundle quantity reconciliation within the same transaction. Do not add speculative indexes on names, snapshots, volume or flags.

**Agreed SO-line Reference And Draft Deletion — 22 November 2026.**

- Existing UpdateOrderUseCase deletes replaced/removed lines in the non-confirmed reconcile path (OrderItem.destroy); confirmed technical edits are separately blocked and preserve snapshots. Existing commitment guards protect rows with qtyProductionPlanned > 0, while Draft deliberately reserves no quantity.
- Owner now approves ON DELETE RESTRICT for planning_source.OrderItemId -> order_item.id. It blocks deletion of a referenced SO line even when its planning is only Draft; this is referential protection, not a quantity reservation. Deleting a planning Source never deletes the SO line. Do not use SET NULL or a cascading source deletion for this relationship.
- This closes the earlier open FK question under the owner-approved active-flow boundary: real planning uses confirmed SOs whose items/technical fields remain locked, including when planning is Draft. Existing permitted confirmed header edits remain available under their guards. Draft does not reopen SO editing; no new allowance/status transition or history flag is introduced. The earlier intention not to add restrictions through Draft is scoped by this explicit acceptance of referential protection and the legacy exclusion below.
- In the normal confirmed-SO flow, source-line deletion/change is therefore expected to be uncommon. This is a qualitative scope assessment, not runtime-frequency evidence. Keep the existing validation/reset approach; do not add a separate mechanism for a hypothetical deletion path.
- If an allowed change makes a Draft source invalid, inform the user during the agreed Edit checks or submit-time validation and prevent successful Save/Process until corrected. When saved bundle/allocation results are invalid, use the already-agreed Reset Calculation action: clear steps 2-4, retain Sources and other agreed inputs, let the user correct Sources and continue the normal steps. Do not reset valid calculations for every master-data change.
- For Processed, retain frozen snapshots, traceability and the existing commitment guards on SO lines, with the agreed RESTRICT reference in addition. The decision concerns deletion; ON UPDATE CASCADE remains the existing-pattern recommendation pending final DDL/type/collation review.
- Owner scope clarification, 22 November 2026: the deprecated delivery flow is not used operationally and is excluded from this planning design scope. Record its remaining route wiring as a note only; do not add new guards, change its endpoints or adopt SET NULL solely to accommodate it. This is a scope decision, not a claim that deprecated endpoints are technically disabled or compatible with every proposed planning constraint.
- Owner also approves hard-deleting a Draft planning and all of its owned detail in one transaction. Require delete permission, lock/reload the planning header, and verify DRAFT status plus expected version before any deletes. Delete and Process use the same header lock so a successfully Processed planning cannot subsequently be deleted through a stale Draft request.
- Delete detail in bulk by its planning ownership: Bundle -> PO Line -> PO -> Lane and Source -> Planning header. Lane and Source can be deleted after their dependants are removed; no per-bundle/line delete loops. Use RESTRICT parent protection and explicit child-first deletion rather than automatic deletion of referenced masters. Any error rolls back the whole deletion.
- Draft deletion does not delete SO/OrderItem, Product Master, Yard/Resource or Account, and never changes qtyProductionPlanned. Processed cannot be deleted. No soft-delete column, release action or quantity-restoration flow is added. Final DDL review must preserve this order and match existing parent types/collations; it is not authorization to run migrations or modify existing SO endpoints.

**Agreed source-storage and header-volume aggregation.**

- Owner approved calculating each source volume in BE, normalizing it once to six decimal places using HALF_UP and storing that value. Derive the header volume from the sum of those same normalized source values, so the saved header reconciles with saved details. Use two decimals only for UI display; do not sum two-decimal display values. For positive volume, a following digit >=5 rounds upward: 0.1234564 -> 0.123456 and 0.1234565 -> 0.123457.
- This defines the real persistence direction; it is not an implementation claim. Prototype currently sums calculated source values before display rounding. Persisting each source at six decimals can produce a different sixth digit from summing raw calculations and then rounding the header.
- Arithmetic-only example: six sources each 100/2370 m³. Each stored at six decimals is 0.042194; summing these yields 0.253164. Rounding the raw total to six decimals yields 0.253165. This is a precision-policy example, not fixture/runtime evidence.
- If some source volumes are unavailable, sum only available normalized values into the header and mark PARTIAL. Include numeric estimated values in this subtotal but retain PARTIAL. If no source has an available numeric volume, header concreteVolumeM3 is NULL and volumeState is PARTIAL. Do not silently substitute zero for an unavailable source or present a partial subtotal as complete.
- A positive calculable source volume may normalize to 0.000000. Owner approves retaining it as a valid numeric result when the underlying inputs/calculation are valid; zero from rounding is not NULL/unavailable. Completeness depends on valid inputs and confirmed density, not rounded-volume positivity. A zero subtotal can therefore be numeric and COMPLETE when every source qualifies, or PARTIAL when any included source is estimated/unavailable. Missing/invalid inputs do not become valid through this rule.
- Estimated density still means PARTIAL and blocks Process, including when a numeric estimate rounds to zero. Process requires every source to have valid calculable inputs and confirmed density; existing Draft volume exceptions remain as agreed. Do not replace missing configured density with a confirmed 1000 value.
- If a calculated/normalized source or summed header cannot fit DECIMAL(16,6), reject Save/Process and roll back any writes. Do not clamp, truncate or turn overflow into NULL/Partial to allow persistence. Check against the column's representable range consistently with explicit source rounding. Evaluate from already loaded source inputs, without per-source DB reads; exact numeric arithmetic/serialization implementation is reviewed with the API and data bounds.

Source-to-SO-line deletion policy, Draft deletion behavior and volume semantics are now agreed. Subsequent sections record detail-table designs, resource bounds, numeric transport and native BigInt/scaled-integer arithmetic direction in the Agreed Final Technical Review. Exact helper code and physical DDL/type/collation checks remain implementation review/verification work. This recording does not run application tests, generators, migrations, live API/DB calls or fixture writes.

#### Agreed Planning Lane Design — 22 November 2026

Owner approved recording the seven-column Lane design and related planning-dropdown eligibility below. These are future-module design decisions, not implemented schema/API behavior. One row represents a Lane allocated within one planning. It is distinct from the current master tb_yard_lane_configuration and does not reserve the Resource across planning records.

| Column | DB type | Nullable | Key / purpose |
|---|---|---|---|
| id | CHAR(36) | No | PK; UUID v7 |
| ProductionPlanningId | CHAR(36) | No | FK -> tb_production_planning.id |
| BcResourceId | CHAR(36) | No | FK -> tb_bc_resources.id |
| laneCodeSnapshot | VARCHAR(20) | No | Historical Resource/Lane code |
| capacityMm | INT UNSIGNED | No | Capacity accepted for this saved allocation; explicit integer-mm conversion |
| createdAt | DATETIME | No | UTC timestamp |
| updatedAt | DATETIME | Yes | UTC timestamp |

- Use unique (ProductionPlanningId, BcResourceId) to prevent a duplicate Lane within one planning, while allowing the same Resource in other planning records. Keep PK id and the BcResourceId FK-supporting index; the unique's PlanningId prefix avoids a duplicate single-column parent index. Use the agreed RESTRICT/explicit child-first deletion policy above. ON UPDATE CASCADE follows existing Yard conventions as a recommendation; verify final DDL/types/collations before implementation.
- Retain the direct FK to the local tb_bc_resources mirror as Lane identity. The planning header already references tb_yard_configuration. Resolve current capacity from tb_yard_lane_configuration through that YardConfigurationId plus BcResourceId; the existing unique pair identifies one master Lane configuration. Do not add YardConfigurationId or YardLaneConfigurationId to this planning Lane table. This choice does not access BC directly and is not based on a claim that configuration updates break FKs: existing Yard updates retain Lane configuration IDs/history. BE must still validate Resource membership and eligibility; separate FKs alone do not prove that the Resource belongs to the header's Yard.
- Real master capacity 0.001-9999.999 m maps to 1-9,999,999 mm, which fits INT UNSIGNED. Validate precision and convert explicitly rather than silently rounding or treating capacity as PCS. Only allocated Lanes are persisted under the agreed empty-Lane rule.
- Do not store separate Lane usage, remaining or usage-percentage columns. Calculate regular/Extra usage from allocated PO-line quantities multiplied by source length, grouped by planning Lane; remaining is capacityMm minus combined usage. Use one bounded aggregate for the planning's Lanes, without per-Lane queries or bundle-join multiplication. The saved allocation and frozen inputs remain authoritative for Processed historical reads. This avoids synchronizing duplicate totals on Draft edits; it does not reverse the separate header-summary persistence decision for cross-planning List/pagination. Group dimensions come from source snapshots with an enforced common group per Lane; do not duplicate them here. Extra is a PO/source classification, not a synthetic physical Lane type.
- Read the selected Yard's Lane capacities for Auto Lane, recheck current data on opening Draft Edit and authoritatively validate again on Save Draft/Process. Save the accepted capacity in capacityMm. Use snapshot capacity/code for Processed Detail/Monitor; later master changes must not rewrite historical allocations or hide them through current-availability filters.
- Save Draft captures the valid capacity used then; Process revalidates authoritative availability/configuration and freezes the accepted capacity. Extra eligibility must also use the current regular balance: capacity 100 -> 120 m with 90 m regular changes the remaining 10 m to 30 m, exceeding 10% of 120 m. Existing Extra must not pass merely because its total still fits the larger capacity. Relevant changes that preserve all rules remain acceptable without forced reallocation.

#### Agreed Planning PO Header Design — 22 November 2026

Owner approved recording this eight-column design for **tb_production_planning_po**. It owns a local PO group within one planning; existing tb_bc_released_prod_orders remains the separate BC mirror. This is a future persistence decision, not implementation or authorization to send anything to BC.

| Column | DB type | Nullable | Key / purpose |
|---|---|---|---|
| id | CHAR(36) | No | PK; UUID v7; local PO identity |
| ProductionPlanningId | CHAR(36) | No | FK -> tb_production_planning.id |
| ProductionPlanningLaneId | CHAR(36) | Yes | FK -> tb_production_planning_lane.id; required for REGULAR, null for EXTRA |
| poType | ENUM('REGULAR','EXTRA') | No | Local PO grouping type |
| bcProdOrderNo | VARCHAR(20) | Yes | BC-assigned PO number; initially null |
| bcProductionOrderCreateStatus | TINYINT UNSIGNED | Yes | Nullable BC create state, following existing QR Batch constants; initially null |
| createdAt | DATETIME | No | UTC timestamp |
| updatedAt | DATETIME | Yes | UTC timestamp |

- One REGULAR PO owns each Lane's regular SO/WITHOUT_SO allocation and may contain several compatible sources/products. Create at most one EXTRA PO for all Extra allocations in the planning, only when Extra exists; its physical Lanes remain on its lines. Do not create empty PO groups. All referenced Lanes must belong to the same planning as the PO.
- Retain PK id, unique (ProductionPlanningId, ProductionPlanningLaneId), and the Lane FK-supporting index. The unique's PlanningId prefix supports parent access without a duplicate single-column index. It prevents duplicate Regular groups, but MySQL nullable uniqueness does not enforce one EXTRA: validate that invariant in BE under the locked planning-header write protocol. Do not add speculative BC-number/status indexes or assume BC-number uniqueness before target/correlation contracts are settled. Follow the agreed RESTRICT/transactional Draft deletion policy above; final DDL/type/collation checks remain.
- PO records follow the planning lifecycle; no separate Draft/Processed column, new local PO business-code sequence or duplicated quantity/usage summaries are added. Save/Process includes these records in the existing all-or-nothing local transaction boundary.
- The saved [Navision metadata](../navision/metadata/bc-metadata-entities.json) defines createdDocumentNo as Edm.String with maxLength 20. The [Create PO contract](../navision/contracts/create-production-order.contract.md) records examples PROD26-06379 and PROD26-06421 (12 characters), but the column follows the 20-character contract rather than the example length. This evidence is from existing local documents, not a new live BC verification.
- Reuse the existing BC_PRODUCTION_ORDER_CREATE_STATUS mapping in [AppConstants](../../src/constants/AppConstants.ts): 1=PENDING (Pending), 2=PROCESSING (Syncing), 3=SUCCESS (Synced), 4=FAILED (Failed). Store NULL when no BC request exists; the planning presentation may show Not Sent. The existing nullable label helper returns null, so this decision does not silently change QR Batch's API behavior.
- In the current local-only scope both BC fields remain NULL, including after Process. PENDING only represents an actual queued BC operation when that later integration is authorized. Status belongs to each PO because different POs may have different integration results; a document number alone does not prove successful verification. A number may be retained while a subsequent verification fails. Detailed error/retry/reconciliation behavior remains a future integration contract; no worker/outbox flow is enabled by these columns.
- **Defer bcProdOrderEntryNo storage shape.** entryNo identifies a BC staging entry, not a PO document or PO line. Existing QR Batch uses one staging entry for its one-item create flow; planning's multi-line grouping does not yet establish one entry per PO. If that mapping is confirmed, INT UNSIGNED NULL is consistent with QR Batch. If several staging entries produce one PO, correlation needs multiple records instead. Do not freeze a single-entry column or copy QR Batch's staging/error columns before resolving that contract. No error/QR/stock columns are added by this eight-column decision.

#### Agreed Planning PO Line Design — 22 November 2026

Owner approved recording this seven-column design for **tb_production_planning_po_line**. One row represents one source's local PCS allocation within one PO, on one physical planning Lane. This is an approved design, not an implemented writer or an approved BC line-mapping contract.

| Column | DB type | Nullable | Key / purpose |
|---|---|---|---|
| id | CHAR(36) | No | PK; UUID v7 |
| ProductionPlanningPoId | CHAR(36) | No | FK -> tb_production_planning_po.id |
| ProductionPlanningSourceId | CHAR(36) | No | FK -> tb_production_planning_source.id |
| ProductionPlanningLaneId | CHAR(36) | No | FK -> tb_production_planning_lane.id; physical allocation Lane |
| allocatedQty | INT UNSIGNED | No | Allocated PCS; must be greater than zero |
| createdAt | DATETIME | No | UTC timestamp |
| updatedAt | DATETIME | Yes | UTC timestamp |

- Use PK id and unique (ProductionPlanningPoId, ProductionPlanningSourceId). This replaces the earlier three-column unique proposal that also included Lane: a Regular PO already has one Lane, and an Extra source has one origin Lane. The same source cannot occur twice in one PO, even with a different Lane. Retain the Source and Lane FK-supporting indexes; the unique's PO prefix avoids a duplicate single-column PO index. No additional performance indexes are approved without query evidence.
- Validate PO, source and Lane ownership against the same planning. REGULAR lines accept only SO/WITHOUT_SO sources and must match their PO header's Lane. EXTRA lines accept only EXTRA sources and retain one origin Lane per source; the Extra PO header itself has no single Lane. The Lane FK therefore stays required on both kinds of local line.
- Reconcile the sum of allocatedQty across a source's lines to source.plannedQty, and the sum of each line's bundle PCS to allocatedQty. A regular source may span multiple Lanes through separate Regular POs. Each bundle remains whole, belongs to one source and one Lane, and follows the accepted source-level bundle division. Validate in bounded batches under the existing planning lock/version controls and persist the graph atomically; no per-line/bundle query or write loops.
- Equal product/item code and length from different sources may appear as separate local lines in the same PO. These are distinct ownership allocations, not duplicated quantity. Example: SO A contributes 10 PCS and SO B contributes 15 PCS of the same item/length; local lines retain 10 and 15 while a display projection may show 25. Do not merge away SO ownership or count both the projection and underlying allocations as demand.
- Do not repeat PlanningId, SO/Product Master references, source snapshots, capacity, display-order columns or per-line BC status here. Resolve parent planning through PO, product/SO facts through Source and capacity through planning Lane. Required ownership checks remain explicit because independent FKs alone do not enforce the common-parent invariant.
- Future BC integration may retain separate document lines or consolidate compatible local allocations; that mapping and reverse correlation remain unconfirmed. Do not add a BC line number or assert 1:1 local-to-BC line identity now. Follow the agreed RESTRICT/child-first Draft deletion policy above; final DDL/type/collation checks remain.

#### Agreed Planning Bundle Design And Code — 22 November 2026

Owner approved this six-column design for **tb_production_planning_bundle**, including the new Extra PCS limit and Process item-code length gate. This supersedes the initial five-column/INT proposal and the interim suggestion to share existing operational QR numbering. No application implementation is authorized by this recording.

| Column | DB type | Nullable | Key / purpose |
|---|---|---|---|
| id | CHAR(36) | No | PK; UUID v7 |
| ProductionPlanningPoLineId | CHAR(36) | No | FK -> tb_production_planning_po_line.id |
| bundleCode | VARCHAR(40) | Yes | Unique; null in Draft, issued at successful Process |
| piecesCount | SMALLINT UNSIGNED | No | 1-65,535 PCS per bundle, including Extra |
| createdAt | DATETIME | No | UTC timestamp |
| updatedAt | DATETIME | Yes | UTC timestamp |

- One row means one actual bundle, not a grouped count. A division 6 + 6 + 6 requires three records; grouping identical PCS is a display projection only. Regular bundles follow the agreed Auto Bundle division and remain whole on one Lane. Each Extra source produces one bundle on its origin Lane. The Extra PCS ceiling is a technical limit aligned with existing QR Bundle; it does not impose the regular thickness-based min/max on Extra or authorize splitting an Extra source into several bundles.
- Source, product, PO and physical Lane are obtained through the PO line; do not duplicate those FKs/snapshots or stored usage here. Reconcile each line's bundle PCS to allocatedQty and the source's allocations to plannedQty in the same transaction. Validate the actual regular bundle division as well as aggregate totals.
- Retain PK id, unique bundleCode and the PO-line FK-supporting index. Nullable uniqueness allows multiple unissued Draft bundles. Identical piecesCount values on one line are valid and must not be made unique. Follow the agreed RESTRICT/child-first Draft deletion policy above; final DDL/type/collation checks remain.
- Issue **P-{ItemCode}-NNNN**, for example P-PC10064076002250N00-0001. Use a dedicated planning sequence per trusted saved item code in the existing tb_sequence infrastructure, distinct from operational QR's per-Item-ID counter. Both the visible prefix and sequence namespace must be separate: a prefix alone would still consume operational numbers if the counter were shared. Exact sequence-key naming/normalization is a technical detail; preserve the saved SO item code rather than regenerate it from current master data.
- The planning counter does not reset monthly and is capped at 9999 per item code. Owner/PM accepts an error on exhaustion for now. Reserve contiguous ranges in batches per distinct item code during the local Process transaction, with consistent sequence-lock ordering, then bulk-save bundles; no query/write per bundle and no queue/Redis reservation is required. Insufficient range or any other failure rolls back the whole Process, including sequence increments, allocations, SO counters and status. An already committed Process retry returns the original codes under the agreed idempotency protocol.
- Draft bundleCode stays null; Process requires an issued unique code for every bundle. Before reserving numbers, enforce the complete code length <=40. The P- prefix plus hyphen/four digits adds seven characters, so ItemCode must be <=33 characters for Process. Owner explicitly accepts rejecting Process for longer codes. Do not silently truncate codes, alter existing OrderItem/item-code storage limits or regenerate SO snapshots; source itemCodeSnapshot remains VARCHAR(40).
- Code reservation uses saved item code and does not require creating an Item solely for numbering. This preserves the approved current boundary for WITHOUT_SO/EXTRA: pure item-code computation does not materialize Item or call Create QR Batch. Apply the agreed initial resource bounds below; batch reservation does not justify an unbounded Process transaction.
- Business direction is one planning bundle -> one physical bundle with a future QR, reusing its established code and PCS. This does not replace tb_qr_bundle now: existing Scan/Stock still depend on that table and QR Batch relationships. The future linking/materialization and operational ownership contract remains deferred. No QR status/file/stock fields are added or set, and no QR generation, printing, BC posting or stock operation is triggered by issuing the planning code.

#### Agreed Initial Planning Resource Bounds — 22 November 2026

Owner approved starting with smaller limits after the static DB/pool/timeout review. These are initial technical limits for the future real module, not a measured capacity guarantee or changes to existing operational APIs.

| Per-planning limit | Accepted initial maximum | Counting rule |
|---|---|---|
| Sources | 100 | Combined SO, WITHOUT_SO and EXTRA source rows |
| Bundles | 1000 | Combined regular and Extra individual bundles, not grouped display rows |
| Selected Lanes | 100 | Combined selections across all thickness/diameter groups in the single selected Yard |

- FE and BE enforce the same contract limits. Check source/selection counts and derived bundle counts before expanding individual bundles or opening the write transaction; reject an oversized submitted bundle collection early as well. BE independently validates submitted/derived totals against authoritative data rather than trusting client totals. Never silently truncate or persist a partial result. Users split oversized work into separate planning records.
- Keep these as scoped module constants that may be raised later without changing the schema after verification. They apply to both Draft persistence and Process. Save Draft still requires complete valid allocation under the agreed volume exceptions; a complete allocation does not bypass resource bounds.
- The 100-Lane limit is for planning selection only. Master Yard still retains its existing 1000-Lane bound and whole-available-set configuration requirement on master Save. Planning supporting reads return the complete bounded available Lane options, including disabled NEW/NEEDS_CONFIGURATION choices, without truncating to 100. Users may select up to 100 valid CONFIGURED Lanes; unused unconfigured Lanes do not make the whole Yard ineligible for planning.
- At these limits, the six-table structural upper bound is approximately 2300 persisted records per planning: 100 Sources, 100 Lanes, at most 101 PO headers, at most 1000 PO lines, 1000 Bundles and one planning header (2302 total), excluding sequence/counter updates. This follows from every nonempty PO line owning at least one bundle and one Regular PO per allocated Lane plus at most one Extra PO; it is not runtime test evidence. Draft replacement/deletion adds its own bounded work.
- Retain bulk persistence and batch reservation across distinct item codes within the same atomic transaction. Existing nextSequenceRange issues an upsert and a SELECT for one sequence; calling it independently for 100 distinct item codes would still mean 200 sequence SQL statements. The Agreed Final Technical Review below approves a bounded multi-key batch upsert/read helper using existing sequence storage. Exact chunk/SQL/key compatibility remains implementation review, not evidence of a measured query budget. No package, queue or Redis reservation is introduced.
- Static audit only: BE .env.example shows pool max 10/acquire 30000 ms; worker defaults are max 5/acquire 30000 ms per process. Actual deployment values, aggregate connection budget, DB hardware/server limits and infrastructure deadlines were not verified. Pool acquire is connection-wait time, not a SQL/transaction deadline. FE shared Axios has no explicit timeout (installed Axios defaults to 0); do not treat that as proof that proxies or DB operations have no deadline.
- Keep preliminary calculations outside the transaction and authoritative mutable-fact validation inside the agreed lock protocol. Do not raise global pool/timeout settings to justify these limits. Verification remains owner-run on an explicitly verified LOCAL target: normal and boundary data, many distinct item codes, concurrent submissions and lock/pool wait behavior. No live access, fixture, benchmark or automated test was run for this approval; the initial limits may be revised based on later evidence. A request timeout still does not prove rollback, and the agreed Process idempotency/reconciliation rules remain required.

The agreed Create direction below uses FE preview/packing with BE rule validation, summary calculation and atomic persistence; BE need not search for the same packing again merely to compare arrangement. FE already declares bin-packer 1.7.0, whose prototype bestFitDecreasing call uses uniform capacity. The Agreed Final Technical Review approves a small individual-Lane-capacity best-fit helper and stable tie ordering without a new dependency. Endpoint contracts follow below; helper implementation/performance verification remain pending. No real FE allocator or BE writer is implemented by recording.

#### Illustrative Relationship And Arithmetic Review

These are synthetic explanation values recorded from the discussion, not DB fixtures or verified operational capacities. Short IDs stand in for UUIDs. The example uses the subsequently approved local PO-line grain above; it does not establish BC line mapping or runtime verification.

- PL1: code PP-2611-00001, Yard M1, Processed, two SOs, two allocated Lanes. All source grouping is thickness 100/diameter 64. The example uses confirmed density 2370 kg/m³, width 600 mm and dry weight 79 kg/m²; no estimated density is Processed.
- Source S1: SO101/OI101, product A, 3000 mm, 24 PCS. S2: SO102/OI102, product A, 3000 mm, 18 PCS. S3: WITHOUT_SO, product B, 3000 mm, 18 PCS. S4/S5: EXTRA, product B, 1000 mm, 8/6 PCS on different Lanes; neither has SO references.
- LN1/LN2 reference separate Resources M1-01/M1-02 and each capture 100000 mm capacity. PO1/PO2 are Regular for LN1/LN2. PO3 is the one shared Extra PO; all three BC numbers are null.

| PO line | PO | Source | Lane | Allocated PCS | Bundle division |
|---|---|---|---|---|---|
| L1 | PO1 | S1 | LN1 | 18 | 6 + 6 + 6 |
| L2 | PO1 | S2 | LN1 | 12 | 6 + 6 |
| L3 | PO2 | S1 | LN2 | 6 | 6 |
| L4 | PO2 | S2 | LN2 | 6 | 6 |
| L5 | PO2 | S3 | LN2 | 18 | 6 + 6 + 6 |
| L6 | PO3 | S4 | LN1 | 8 | 8, one Extra bundle |
| L7 | PO3 | S5 | LN2 | 6 | 6, one Extra bundle |

- Example totals reconcile: regular 60 PCS / 10 bundles / 180000 mm / 3.60 m³; Extra 14 PCS / 2 bundles / 14000 mm / 0.28 m³; combined 74 PCS / 12 bundles / 194000 mm / 3.88 m³. LN1 uses 90000 regular + 8000 Extra, leaving 2000 mm. LN2 uses 90000 + 6000, leaving 4000 mm. Both initial regular balances are 10% of capacity, so Extra is eligible. Source quantities and each line's bundle quantities reconcile exactly.
- With initially zero planned counters and ordered SO quantities 100/50, this Process adds 24/18 and leaves remaining 76/32; WITHOUT_SO/EXTRA do not change SO counters. Header, PO/line/allocation and counter changes must commit together.
- Executed evidence is limited to arithmetic on in-memory illustrative values and scoped source inspection. This is a valid illustrative allocation, not an executed result of the real allocator, DB/API transaction, BC request or automated application test. Deterministic Auto Lane may distribute bundles differently; future real variable-capacity behavior still needs its own contract and verification.

Historical execution reference at the design stage: the implementation plan was
then source-complete with owner/runtime gates still pending, and the temporary
503 boundary had not yet been replaced. Current implementation, selected
verification and residual acceptance are recorded in the README and canonical
live checklists. Approved business/read/write boundaries below remain authoritative;
this checkpoint does not duplicate current evidence.

### Agreed Planning Yard/Lane Supporting Read Contracts — 22 November 2026

Status: owner-approved contracts for future real planning, not implemented endpoints or runtime verification. This supersedes the earlier whole-Yard planning-readiness proposal: disable unready Lane choices, not the Yard merely because an unused Lane is unconfigured. Preserve the existing Yard master Save rules and Candidate dropdowns.

| Status | Route under /v1 | Purpose / ID meaning |
|---|---|---|
| Existing; preserve | GET /dropdown/yard-candidates | Available, unconfigured candidates for creating Yard Configuration. |
| Existing; preserve | GET /dropdown/yard-candidates/:id/lanes | Available membership for that candidate; id is YardCandidateId. Not the planning selector. |
| Agreed; not implemented | GET /dropdown/yards | ACTIVE saved Yard configurations whose Candidate has availableLaneCount > 0; id is YardConfigurationId. |
| Agreed; not implemented | GET /dropdown/yards/:id/lanes | Complete bounded current available Lane choices for that saved Yard, including disabled unready choices; id is YardConfigurationId. |

Both new reads follow the existing authenticated internal dropdown pattern without an additional Master Yard read permission. Use shared Zod/UUID helpers, the standard success envelope and localized EN/ID validation/error messages. They do not reserve capacity, lock an editing session or guarantee later submission eligibility. Reuse suitable existing query/classification helpers without changing the Yard master Detail API or fetching its entire historical payload unnecessarily.

#### Yard Dropdown

- Query: optional trimmed `search` (blank becomes undefined, maximum 150 characters) and optional positive integer `pageSize`, using existing `DROPDOWN_DEFAULT_PAGE_SIZE` / `DROPDOWN_MAX_PAGE_SIZE` configuration. The current example configuration sets both to 100; do not hardcode deployment values. No `page`, `context`, public status or sort parameters.
- Search Candidate code or saved Yard business name with bound values. Sort Candidate code ASC, then Yard Configuration id ASC. Return a bounded array without a count/pagination envelope; no matches returns 200 with `data: []`.
- Each row has exactly the required non-null `id` (Yard Configuration UUID), `code` (Candidate code, maximum 20 characters) and `name` (saved Yard business name, maximum 150 characters). Do not add Yard-level `isSelectable` or `disabledReason`.

```json
{
  "message": "Data retrieved successfully",
  "data": [
    {
      "id": "019a3210-0000-7000-8000-000000000001",
      "code": "M1",
      "name": "Main Yard"
    }
  ]
}
```

The agreed query direction is one bounded SELECT, without a Lane-readiness scan or NOT EXISTS:

```sql
SELECT yc.id, c.code, yc.name
FROM tb_yard_configuration yc
JOIN tb_yard_candidate c ON c.id = yc.YardCandidateId
WHERE yc.status = :activeStatus
  AND c.availableLaneCount > 0
  AND (:search IS NULL OR c.code LIKE :search OR yc.name LIKE :search)
ORDER BY c.code ASC, yc.id ASC
LIMIT :limit;
```

`activeStatus` is server-owned ACTIVE; `search` is null or the bound `%trimmed search%`. Candidate `availableLaneCount` is the worker-maintained number of currently eligible, present/available Resources, including NEW/NEEDS_CONFIGURATION and excluding Missing. It is neither configured-Lane count nor free/bookable capacity. A Yard may therefore appear while none of its Lane choices is ready. This selector serves the planning form; the separate historical planning-list filter dropdown is agreed in the List contract below.

Errors follow existing handling: 401 unauthenticated, 403 external audience, 422 invalid query and 500 unexpected failure.

#### Lane Options

- Path `id` is a required valid Yard Configuration UUID. No query search/page/pageSize. Load once and reuse across thickness/diameter groups; FE searches code/name locally.
- Return all current available eligible Resources for the Yard, sorted Resource `no` ASC then id ASC. Include CONFIGURED, NEW and NEEDS_CONFIGURATION; omit MISSING_FROM_BC from new choices. Saved Draft/Processed history remains separately visible.
- At most 1000 available options, matching the existing master bound. Use a bounded lookahead of 1001 and reject overflow rather than truncate. The separate maximum of 100 selected planning Lanes does not limit this options response.
- A CONFIGURED Lane requires valid saved capacity and a matching current Resource availability version. Convert valid capacity precisely from meter `DECIMAL(7,3)` to integer `capacityMm` (1–9,999,999). Returning-Lane stale capacity is not ready. NEW/NEEDS_CONFIGURATION return null capacity and a localized non-null `disabledReason`; do not expose stale capacity as usable.
- Read direction: one bounded Yard/Candidate context SELECT, then one bounded available-Resource SELECT left-joined to that Yard's saved Lane configurations. No query per Lane/group and no Missing-history scan just for options. Ordinary GET needs no write transaction; authoritative Save/Process revalidation remains mandatory.

```json
{
  "message": "Data retrieved successfully",
  "data": {
    "YardConfigurationId": "019a3210-0000-7000-8000-000000000001",
    "code": "M1",
    "name": "Main Yard",
    "lanes": [
      {
        "BcResourceId": "019a3210-0000-7000-8000-000000000003",
        "no": "M1-01",
        "name": "Lane 01",
        "laneStatus": "CONFIGURED",
        "capacityMm": 100000,
        "disabledReason": null
      },
      {
        "BcResourceId": "019a3210-0000-7000-8000-000000000004",
        "no": "M1-02",
        "name": "Lane 02",
        "laneStatus": "NEW",
        "capacityMm": null,
        "disabledReason": "Lane capacity has not been configured."
      }
    ]
  }
}
```

All four header fields and all six Lane fields are required. Only `capacityMm` and `disabledReason` are nullable: CONFIGURED has integer capacity and null reason; NEW/NEEDS_CONFIGURATION have null capacity and a localized reason. The English example is illustrative; actual wording follows locale keys. Do not return both capacity units, an additional `isSelectable` flag or master version tokens merely for this selector.

- Errors: 401 unauthenticated, 403 external audience, 422 invalid UUID, 404 missing configured Yard, 400 inactive Yard or more than 1000 available options; unexpected failures follow existing 500 handling. An ACTIVE Yard with zero available Lanes returns 200 with `lanes: []`. All unready available Lanes returns 200 with all choices disabled.
- FE derives readiness from `laneStatus` and also disables an otherwise configured Lane selected by another thickness/diameter group using local form state. BE independently rejects cross-group reuse at Save/Process. No cross-planning booking/reservation is introduced.
- One planning selects one ACTIVE Yard and a subset of its currently available valid CONFIGURED Lanes. Save Draft/Process revalidate the selected Lanes under the agreed writer controls; unused unconfigured Lanes do not globally block submission. Only Lanes receiving final allocation are submitted/persisted. This does not relax the master configuration form's whole-available-set Save requirement.
- If a saved Draft's Yard/Lane becomes invalid, retain its saved selection with an explanation and require correction through the agreed Edit/submit UX. Do not silently clear it because normal options omit or disable it. Apply Reset Calculation when the saved calculation/allocation is invalid. Processed reads retain their accepted historical snapshots regardless of current selector eligibility.

### Agreed Create Planning Contract — 22 November 2026

Status: owner approved recording the consolidated Create discussion and final review. This is the future real-module contract, not an implemented endpoint, Swagger/SDK generation, an implementation plan or runtime evidence. Existing Draft endpoints and List/Detail/Monitor contracts are not implicitly frozen by this section.

#### Endpoint, Permission And Request

- `POST /v1/production-plannings`, authenticated INTERNAL audience with `inventory.production_planning.create` for both Save Draft and direct Process. No separate Process permission or separate Create endpoint is required.
- `status` is required and explicitly selects DRAFT or PROCESSED. BE enforces eligibility; supplying PROCESSED never bypasses validation. Draft reserves no SO quantity; direct Process commits the agreed local production allocation and SO counter changes atomically. QR operations, stock and BC posting remain excluded.

| Body field | Type / requirement | Ownership |
|---|---|---|
| status | Required enum DRAFT / PROCESSED | Requested action |
| productionDueDate | Required valid calendar date, YYYY-MM-DD | Production date for either action |
| YardConfigurationId | Required UUID | Exactly one configured Yard identity |
| sources | Required nonempty array, maximum 100 across all source types | Demand inputs described below |
| lanes | Required nonempty array, maximum 100 allocated Lanes | Final placement, not unused temporary selections |

Due date follows QR Batch's flexible date selection: past and future dates are allowed, with FE default yesterday using the existing business-time helper/APP_TZ. Store DATE without time/timezone conversion. Validate calendar validity as well as format, rejecting values such as 2026-02-31. Do not derive the planning-code period from this field. Scoped source evidence: QR Form defaults to yesterday and has no disabledDate boundary; QR schema currently checks format only and its BE required guard depends on BC mode. Real planning requires the date for both actions independently of BC; this does not change QR Batch validation.

Each source has required `sourceKey` (nonblank string, maximum 36 characters, unique within the request), `sourceType` (SO / WITHOUT_SO / EXTRA) and positive integer `plannedQty` within its storage bounds.

| sourceType | Additional FE inputs | BE resolution / identity |
|---|---|---|
| SO | Required OrderItemId UUID | Resolve OrderId, ProductMasterId, saved length/item identity and applicable snapshots from the actual SO line. FE does not supply duplicate product/length/OrderId facts. One source per OrderItemId. |
| WITHOUT_SO | Required ProductMasterId UUID and positive integer lengthMm | Current eligible product and existing length/code rules. One source per product + length. |
| EXTRA | Required ProductMasterId UUID and positive integer lengthMm | Current eligible product and existing length/code rules. Identity is product + length + origin Lane, resolved through allocation. |

`sourceKey` is a request-local reference used by bundles, not a business identity, display-order column or persisted source UUID. BE maps it to source IDs during persistence. Preserve it on unchanged retries. Distinct keys do not permit duplicate business identities; reject duplicates rather than silently merge them. Detail/Edit-data return persisted source UUIDs, and the PUT section records conversion to request aliases/individual bundle entries without treating aliases as authorized DB row IDs.

Each `lanes[]` element contains exactly the placement inputs `BcResourceId` (required UUID, unique across the request) and a nonempty `bundles[]` array. Each bundle contains `sourceKey` referring to a submitted source and integer `piecesCount` from 1 to 65535. One array element means one physical bundle, without a grouped multiplier. Enforce the combined maximum of 1000 bundles across all Lanes, including Extra.

Illustrative complete body (synthetic IDs/values, not fixtures):

```json
{
  "status": "DRAFT",
  "productionDueDate": "2026-11-25",
  "YardConfigurationId": "019a3210-0000-7000-8000-000000000001",
  "sources": [
    { "sourceKey": "s1", "sourceType": "SO", "OrderItemId": "019a3210-0000-7000-8000-000000000011", "plannedQty": 24 },
    { "sourceKey": "s2", "sourceType": "WITHOUT_SO", "ProductMasterId": "019a3210-0000-7000-8000-000000000021", "lengthMm": 3000, "plannedQty": 18 },
    { "sourceKey": "s3", "sourceType": "EXTRA", "ProductMasterId": "019a3210-0000-7000-8000-000000000021", "lengthMm": 1000, "plannedQty": 8 }
  ],
  "lanes": [
    {
      "BcResourceId": "019a3210-0000-7000-8000-000000000003",
      "bundles": [
        { "sourceKey": "s1", "piecesCount": 6 },
        { "sourceKey": "s1", "piecesCount": 6 },
        { "sourceKey": "s1", "piecesCount": 6 },
        { "sourceKey": "s2", "piecesCount": 6 },
        { "sourceKey": "s2", "piecesCount": 6 },
        { "sourceKey": "s3", "piecesCount": 8 }
      ]
    },
    {
      "BcResourceId": "019a3210-0000-7000-8000-000000000004",
      "bundles": [
        { "sourceKey": "s1", "piecesCount": 6 },
        { "sourceKey": "s2", "piecesCount": 6 }
      ]
    }
  ]
}
```

The example conserves s1=24, s2=18 and s3=8 PCS. For illustrative same-group thickness 100 / diameter 64, saved SO length 3000 mm and 100000 mm capacity per Lane, the first Lane uses 90000 regular + 8000 Extra mm and the second 36000 regular mm. The first Lane's initial 10% regular balance permits Extra. Actual master/SO eligibility, density and capacity are authoritative validations, not established by this JSON.

- Every source must be fully allocated; reject unknown source references, sources without bundles and empty Lanes. Sum bundle PCS per source must equal plannedQty exactly. SO/WITHOUT_SO may span Lanes; each Extra source must have exactly one bundle and one origin Lane.
- Regular division must match the agreed Auto Bundle rule, not merely a positive count, maximum and total. For range 4–6 and quantity 8, require 4+4 rather than 6+2. BE may compare each source's expected PCS multiset without repeating Lane packing. Preserve the minimum-as-target/remainder exceptions already agreed.
- Validate selected Lane availability/configuration/current capacity and single thickness+diameter group from authoritative data. Derive group and usage from source facts; FE does not submit trusted dimensions/capacity. Unused unconfigured Lanes do not invalidate the whole Yard.
- Extra eligibility uses the initial balance after regular allocation: >0 and <=10% of Lane capacity. Combined Extra usage must fit that balance; additions cannot make an initially ineligible Lane eligible. Regular PCS min/max does not apply to Extra, but the technical PCS limit does.
- BE derives one Regular PO per allocated Lane and at most one shared Extra PO, preserving Extra's physical Lane on its line. FE does not submit PO headers/lines, issued planning/bundle codes, snapshots, density/volume, summary totals, actors, counters, timestamps or a request hash. These remain server-owned. Create requires no client Draft version.

#### Process Key, Canonical Hash And Concurrent Retry

- Header `Idempotency-Key` is a required valid UUID for status PROCESSED. Save Draft does not require it and is not guaranteed idempotent; persisted Draft Process fields remain null.
- FE generates one UUID per confirmed Process operation using native browser `crypto.randomUUID()` (36-character UUID v4, available in modern secure contexts such as HTTPS/localhost). No package or BE key-generation endpoint is required. Retain the key, input and sourceKeys until the result is known; unchanged retries reuse them. Resolve an uncertain timeout before replacing the operation with edited content/new key.
- BE uses native Node.js SHA-256 (`node:crypto`) once per Process request. Normalize validated request facts: UUIDs to lowercase, integer values/date-only representation and fixed object property order. On copies, sort sources by sourceKey, Lanes by BcResourceId and bundles by sourceKey then piecesCount using deterministic ordering. Preserve duplicate identical physical bundles and their multiplicity.
- Hash the normalized status, due date, Yard, sources and placements plus an action discriminator for Create. The subsequently agreed PUT Process additionally includes target Draft UUID and submitted expected version. Do not hash token, key, server timestamps, generated codes, mutable master snapshots or derived summaries. Persist only the 64-character digest and key with the successful Process transaction, not an extra JSON copy.
- Array reordering alone produces the same hash; business-input/allocation changes produce a different hash. sourceKey remains stable on an unchanged retry. Preserve original request indexes separately: hash sorting must not change errors[].path or FE row mapping.
- After authentication, permission/access and structural validation/normalization, recognize a committed key/hash result before mutable SO/Yard/product business checks. Same key/content/action/target returns the original successful business result; a committed key with different normalized content is 409. Later master/remaining changes do not invalidate a recognized successful replay.
- For two concurrent attempts, the unique key remains the DB backstop. Reconcile the losing attempt against the committed key result after rollback: same operation returns the original result, different content conflicts. Do not expose a valid replay as the generic unique-handler 409 or a fresh remaining failure caused by its own successful first attempt. Only a recognized operation-key race qualifies; do not swallow unrelated unique/write errors. In-flight/uncommitted work is not a successful result, and timeout is not proof of rollback.

#### Validation Placement And Persistence Boundary

Owner explicitly requests completing every safe preliminary validation outside the transaction to shorten its duration and lock time.

| Outside the write transaction | Inside the authoritative write protocol |
|---|---|
| Authentication/permission; schema, UUID/date/integer checks; bounded array/count checks before expansion; duplicate keys/Lanes and payload references; payload-only PCS/bundle reconciliation; normalization/hash and initial committed-replay lookup; pure calculations independent of mutable facts | Protect/revalidate current SO status/remaining, Yard/Lane availability/configuration/capacity and relevant product/calculation facts consistently with existing writers; resolve races; reserve sequences; persist header/sources/Lanes/POs/lines/bundles/summaries; increment SO counters for Process and commit status/key/hash |

- Preliminary master reads/calculations are not commit guarantees. Revalidate the mutable facts actually used for persistence under the same transaction/protection as the write. Avoid needless duplicate reads/calculation; repeat or adjust only work whose authoritative inputs require it. Related master changes that leave the allocation valid remain acceptable.
- Keep bounded batch reads, in-memory lookup maps, bulk persistence and the multi-key sequence-reservation direction finalized in the Agreed Final Technical Review. No query/write per bundle/sourceKey, external API inside the transaction, Redis lock or new queue is needed. One failure rolls back the whole local write; Draft still reserves no quantity.
- The Agreed Final Technical Review settles cross-domain lock and numeric implementation direction. Exact SQL/helper integration and runtime verification remain plan acceptance criteria. This placement decision does not claim a measured latency/DB-capacity guarantee or authorize global pool/timeout changes.

#### Success Response

Return only after commit, using HTTP 201 and existing localized `DataCreatedSuccessfully`:

```json
{
  "message": "Data created successfully",
  "data": {
    "id": "019a3210-0000-7000-8000-000000000001",
    "code": "PP-2611-00001",
    "status": "DRAFT",
    "version": 1
  }
}
```

All four data fields are required/non-null: UUID id, string code, enum DRAFT/PROCESSED and positive integer version (initially 1). Direct Process uses PROCESSED with the same envelope. Recognized Create Process replay returns the original HTTP status and business data without issuing codes, writing counters or fetching the full detail again. The message follows existing localization. Do not return full sources/bundles/POs/snapshots merely for Create; retrieve Detail when needed.

#### Error Contract And FE Feedback

Follow existing TApiError/app.ts envelopes and Zod helpers, with EN/ID locale messages. No new global error framework or unrelated helper behavior change is required.

| HTTP | Create condition |
|---|---|
| 401 | Unauthenticated |
| 403 | External audience or missing create permission/access |
| 422 | Invalid shape/required fields, UUID or calendar date, integers, duplicate request keys/Lanes, unknown payload source reference, or array bounds; missing/invalid required Process key |
| 404 | Referenced Yard, SO line, product or Resource absent within permitted scope |
| 400 | Ineligible SO/product/Yard/Lane; invalid regular division, conservation/group/capacity/Extra rules; Process with Partial/unavailable volume; Process bundle code too long or per-item sequence exhausted at 9999 |
| 409 | Requested SO PCS exceeds current authoritative remaining, or a committed Process key is reused with different normalized content/action/target |
| 500 | Unexpected failures through existing sanitized handling |

Remaining changes that still cover the requested PCS do not fail merely because the value changed. Draft permits Partial volume under all other validations; Process does not. Handle known domain errors with specific messages rather than exposing generic DB errors.

Use `message` for general feedback, `errors: [{ path, message }]` for field/row-specific feedback where applicable, and stable machine-readable `code` values for the two 409 categories so FE does not parse translated sentences. Exact constant/locale identifier spelling is an implementation detail; the category semantics are fixed here. Existing TApiError/app.ts already support these optional fields, though individual helper returns do not automatically populate them.

```json
{
  "message": "sources.0.plannedQty: Quantity must be a positive integer.",
  "errors": [
    { "path": "sources.0.plannedQty", "message": "Quantity must be a positive integer." }
  ]
}
```

This example preserves existing Zod's diagnostic envelope. FE uses the path to locate the original submitted row and displays the human-readable error message near the field; do not show technical paths as user-facing copy. Header/global errors may use banner feedback rather than an input marker. Business messages identify the affected SO/item/Lane when available, state the problem/current value and tell the user how to proceed. Illustrative English wording, to be implemented through EN/ID locale entries:

- Remaining: "The remaining quantity for SO ABC, item XYZ is now 10 PCS. Change the planning quantity to at most 10 PCS."
- Lane readiness: "Lane M1-02 has no valid configured capacity. Select another Lane or update the Yard configuration."
- Capacity: "The allocation for Lane M1-01 exceeds its capacity. Correct the allocation before saving."
- Partial volume: "This planning cannot be processed because volume data is incomplete. Complete the data or save it as Draft."

Show local input errors during FE validation, saved-Draft incompatibility after the agreed initial Edit check, and concurrent changes detected by BE on Save/Process. Preserve form input; do not silently reduce demand or reallocate. Offer Reset Calculation only when the agreed invalid-calculation/allocation conditions apply; Partial density/volume alone does not reset valid bundles/Lanes. Resolve uncertain Process results with the same key. Final wording/UI usability and all real API/DB/concurrency behavior remain unverified until owner-run checks; this record is not a PASS claim.

### Agreed List Planning And Historical Yard Filter Contracts — 22 November 2026

Status: owner approved recording the consolidated List discussion after review, including the BE action flags. These are future real-module contracts, not implemented routes, generated Swagger/SDK, an implementation plan or verified runtime behavior. The same minimal action flags apply to Detail; the subsequently agreed Detail section below owns its other fields and reads.

#### List Endpoint And Query Parameters

`GET /v1/production-plannings`, authenticated INTERNAL audience with `inventory.production_planning.read`. Reuse existing permission/auth context and Zod/common fields, with explicit integer/safe-offset validation before queries.

| Parameter | Type / bounds | Default / behavior |
|---|---|---|
| page | Positive safe integer; computed offset must also be safe | 1 |
| pageSize | Integer 1–100 | 10 |
| search | Optional trimmed string, maximum 150 characters | Blank means omitted; contains-match planning code OR related SO orderCode |
| itemCode | Optional trimmed string, maximum 40 characters | Blank means omitted; contains-match source itemCodeSnapshot |
| YardConfigurationId | Optional UUID | Exact header Yard identity; do not apply current master eligibility |
| sourceCategory | Optional enum SALES_ORDER_ONLY / SALES_ORDER_CUSTOM / WITHOUT_SALES_ORDER | Omitted means all categories |
| status | Optional enum DRAFT / PROCESSED | Omitted means both statuses |

- Combine separate filters with AND; only the planning-code/SO alternatives inside search use OR. Apply identical filters and access predicates before both count and page. A syntactically valid filter with no matches returns an empty List, not 404.
- Sort by createdAt DESC, id DESC; no public sort, date-range or operational QR/Stock/BC filters are added. Invalid UUID/enum/pagination/string bounds return 422; FE represents All by omitting enum/UUID filters rather than sending an empty or unknown value.
- Prototype URL names yard/sources may remain FE concerns mapped to YardConfigurationId/sourceCategory. Do not add duplicate BE aliases. Prototype itemCode filtering currently checks fixture productCode; real filtering uses the saved itemCodeSnapshot as its name states.

#### List Response And Action Flags

HTTP 200 with localized DataRetrievedSuccessfully and the existing pagination envelope:

```json
{
  "message": "Data retrieved successfully",
  "data": {
    "count": 1,
    "records": [
      {
        "id": "019a3210-0000-7000-8000-000000000001",
        "code": "PP-2611-00001",
        "status": "DRAFT",
        "version": 1,
        "productionDueDate": "2026-11-25",
        "sourceCategory": "SALES_ORDER_CUSTOM",
        "salesOrderCount": 2,
        "yardCode": "M1",
        "laneCount": 2,
        "totalPcs": 74,
        "totalBundles": 12,
        "concreteVolumeM3": "3.880000",
        "volumeState": "PARTIAL",
        "CreatedByAccount": {
          "id": "019a3210-0000-7000-8000-000000000031",
          "fullName": "Production Admin"
        },
        "permissions": {
          "canEdit": true,
          "canDelete": true
        }
      }
    ],
    "page": 1,
    "pageSize": 10,
    "pageNum": 1
  }
}
```

- All illustrated record fields are required. Only concreteVolumeM3 and CreatedByAccount may be null. The creator projection contains UUID id and current fullName; missing optional current creator data must not remove a planning record.
- id is the planning UUID, code is its issued code (maximum 20 characters), version is a positive integer, and productionDueDate is YYYY-MM-DD without timezone conversion. Status/category/volumeState use the agreed enums. yardCode projects yardCodeSnapshot, not a live Yard name/code join.
- Counts and PCS are JSON integers, with nonnegative values and safe conversion checked against the agreed module bounds. salesOrderCount is distinct SOs, laneCount counts allocated Lanes, totalBundles includes regular and Extra bundles, and totalPcs includes every source. No per-GET reaggregation or summary writes are needed.
- concreteVolumeM3 is a nonnegative decimal string with exactly six fractional digits, or null when no source volume is available. Preserve DECIMAL(16,6) precision in transport; FE formats two decimals for display. PARTIAL may carry an available/estimated subtotal; zero and null remain different. Do not alternate number/string by value. Detail subsequently adopts the same volume transport below; exact arithmetic implementation and Monitor numeric fields remain separate review.
- version supports the version-checked Draft DELETE contract below directly from List. No full source/Lane/PO/bundle arrays, volume inputs, process key/hash or operational dummy fields are returned. FE may show a dash for deferred QR/stock integration rather than treat absent data as a real status.
- permissions is required with non-null booleans canEdit and canDelete. canEdit = DRAFT plus the current user's inventory.production_planning.update permission; canDelete = DRAFT plus inventory.production_planning.delete. Both are false for PROCESSED. Compute from the existing internal auth context and row status in memory without new DB reads or stored columns.
- Apply the same action-flag shape/meaning to future Detail. Invalid/stale Draft calculations do not hide Edit: users need to open and correct them. Do not add per-record View/Create flags or canProcess now; existing-Draft Process goes through Edit and submission validation. Flags guide UI only; mutation permission/status/version and authoritative business guards still run independently.
- No matches returns count 0, records [], pageNum 0. A valid page beyond the last page returns records [] with the actual filtered count/pageNum and requested page/pageSize. Do not silently reset the page in BE; FE can offer return-to-first-page behavior.

#### List Query Direction

Use two SELECTs: count and the bounded page. They may run in parallel using ordinary live reads without a read transaction, consistent with existing List patterns. Concurrent writes can briefly make count/page differ; this is not a shared snapshot or a reservation guarantee.

```sql
SELECT
    p.id, p.code, p.status, p.version, p.productionDueDate,
    p.sourceCategory, p.salesOrderCount,
    p.yardCodeSnapshot AS yardCode, p.laneCount,
    p.totalPcs, p.totalBundles, p.concreteVolumeM3, p.volumeState,
    a.id AS creatorId, a.fullName AS creatorName
FROM tb_production_planning p
LEFT JOIN tb_account a ON a.id = p.CreatedByAccountId
/* WHERE: build only supplied filters and the applicable access predicate */
ORDER BY p.createdAt DESC, p.id DESC
LIMIT :limit OFFSET :offset;
```

Map creatorId/creatorName to CreatedByAccount without another query. The count reads only tb_production_planning with the identical WHERE; no Account join is needed solely for count:

```sql
SELECT COUNT(*) AS count
FROM tb_production_planning p
/* WHERE: same filters/access predicate as the page */
```

Header predicates are p.status = :status, p.sourceCategory = :sourceCategory and p.YardConfigurationId = :yardId, included only when supplied. Search adds:

```sql
(
    p.code LIKE :search
    OR EXISTS (
        SELECT 1
        FROM tb_production_planning_source s
        JOIN tb_order o ON o.id = s.OrderId
        WHERE s.ProductionPlanningId = p.id
          AND s.sourceType = 'SO'
          AND o.orderCode LIKE :search
    )
)
```

itemCode adds a separate planning-level predicate:

```sql
EXISTS (
    SELECT 1
    FROM tb_production_planning_source s
    WHERE s.ProductionPlanningId = p.id
      AND s.itemCodeSnapshot LIKE :itemCode
)
```

Bind all values, using contains-match terms for search/itemCode and validated LIMIT/OFFSET. Do not include these source subqueries when the corresponding filter is omitted. EXISTS avoids collection fanout and removes the need for DISTINCT/GROUP BY on the List. No Yard/Candidate, Lane, PO or Bundle join, per-row detail call, summary calculation or action-flag query is needed.

Pagination bounds returned rows, not all count/search work. Contains-match and count costs depend on actual data/selectivity. Reuse the planned structural/FK-supporting indexes; no speculative filter/sort/text index is approved. Actual EXPLAIN/latency/concurrency verification remains owner-run, not evidence supplied by these illustrative SQL templates.

#### Historical Yard Filter Dropdown

Keep form and historical-filter eligibility separate with `GET /v1/dropdown/production-planning-yards`. Authenticated INTERNAL dropdown pattern, without an additional Master Yard permission. No context/mode flag, table or permission code is added.

- Return each Yard Configuration once, only if referenced by at least one visible planning (Draft or Processed). Include Inactive and zero-available Yards; master discovery/configuration status does not remove valid planning history.
- Query parameters are optional trimmed code search and positive integer pageSize using the existing dropdown default/max configuration. Search is bounded by the 20-character Yard code; blank means omitted. No page/count, Lane filter, capacity, status flag or disabled reason is required. Follow existing 401/403/422/500 handling and localized messages; no matches returns 200 with data [].
- Return required non-null id (Yard Configuration UUID) and code (Candidate code, maximum 20 characters). FE sends the chosen id as List YardConfigurationId; All Yards omits the filter. This is a simple historical Yard selector, not a current-capacity/booking projection.

```json
{
  "message": "Data retrieved successfully",
  "data": [
    { "id": "019a3210-0000-7000-8000-000000000001", "code": "M1" }
  ]
}
```

One bounded SELECT, sorted code ASC then configuration id ASC:

```sql
SELECT yc.id, c.code
FROM tb_yard_configuration yc
JOIN tb_yard_candidate c ON c.id = yc.YardCandidateId
WHERE EXISTS (
    SELECT 1
    FROM tb_production_planning p
    WHERE p.YardConfigurationId = yc.id
    /* Apply the same planning access scope as List when applicable */
)
/* Add AND c.code LIKE :search only when supplied */
ORDER BY c.code ASC, yc.id ASC
LIMIT :limit;
```

Bind search/limit. Do not filter yc.status or c.availableLaneCount, and do not join planning collections or introduce DISTINCT/GROUP BY/count. EXISTS uses the planned supporting index on planning YardConfigurationId. No additional index is approved solely for this dropdown. Live response availability is not a guarantee that matching plans remain unchanged until the next request.

The supporting route inventory is now five in total, only three new: existing Candidate list/lanes for master Create; new /dropdown/yards and /dropdown/yards/:id/lanes for planning form selection; new /dropdown/production-planning-yards for historical List filtering. Reuse suitable auth/schema/query helpers without merging distinct eligibility contracts. No historical Lane dropdown is requested for List.

#### List Errors, FE Integration And Evidence Boundary

- List errors follow existing localized envelopes: 401 unauthenticated, 403 external/missing read access, 422 invalid query, 500 unexpected failure. Field paths can identify invalid filters; FE preserves user choices and offers correction/reset rather than treating invalid parameters as an unfiltered success.
- Map prototype view names to the real fields: planningCode -> code, soCount -> salesOrderCount, availableVolumeM3 -> concreteVolumeM3, createdBy -> CreatedByAccount.fullName. Integrate historical Yard IDs, real item-code semantics and BE action flags; stop consuming fixture QR/stock states as real progress. FE retains its existing filter debounce/reset-page and permission patterns where appropriate.
- Only the checkpoint is changed by this acceptance. No endpoint/model/migration/source change, Swagger/SDK generation, application build/test, live API/DB access or fixture creation is authorized/executed. Documentation review is not a runtime or performance PASS. The subsequently agreed Detail contract is recorded below; opening Edit/current-data checks, Draft mutations, Monitor reads and final writer/DDL review remain open except for explicitly recorded decisions.

### Agreed Saved Detail Planning Contract — 22 November 2026

Status: owner approved the consolidated Detail discussion and then its two-endpoint revision on 22 November 2026. This revision supersedes the earlier full-bundle response/seven-SELECT reader: saved Detail serves Overview/Sources/PO & Lanes, while individual bundles use the paginated endpoint below. It is a future contract, not an implemented endpoint, generated Swagger/SDK, implementation plan or runtime evidence. The separate Edit-data contract is subsequently agreed below; these saved readers do not refresh snapshots or prove current submission eligibility.

#### Endpoint, Overview And Collections

`GET /v1/production-plannings/:id`, with required valid planning UUID, authenticated INTERNAL audience and `inventory.production_planning.read`. No query search/page/context is required. This response serves Overview, Sources and PO & Lanes; Planning Bundles loads its separate paginated reader on opening that tab. Reuse the existing localized HTTP 200 `{ message, data }` envelope.

All List record fields remain directly in data, including id/code/status/version, due date, summaries, creator and permissions. Add:

| Field | JSON type | Nullable / source |
|---|---|---|
| YardConfigurationId | UUID string | No; saved header FK |
| yardName | string | Yes; current saved Yard business name, optional LEFT JOIN |
| totalLengthMm | safe integer | No; saved header summary, regular + Extra |
| createdAt | UTC ISO datetime | No; saved header |
| updatedAt | UTC ISO datetime | Yes; saved header |
| processedAt | UTC ISO datetime | Yes in Draft; required after successful Process |
| ProcessedByAccount | object { id, fullName } | Yes; null in Draft or when optional current actor projection is unavailable |
| sources | array | Required complete source collection, maximum 100 |
| lanes | array | Required allocated Lane collection, maximum 100 |
| pos | array | Required local PO collection, maximum 101 |
| poLines | array | Required local allocation collection, maximum 1000 |

Draft is still complete under the agreed volume exception, not an arbitrary empty/incomplete graph. Processed metadata refers to the persisted actor/time; unavailable optional current labels do not remove saved planning facts. Date-only due date is returned unchanged; timestamps use UTC ISO. Header/source concreteVolumeM3 uses fixed six-decimal strings/null, and FE displays two decimals. Counter/length values use checked JSON integers within the agreed bounds. Do not expose Process key/hash or duplicate the entire graph inside every tab.

yardCode remains the saved yardCodeSnapshot, while yardName follows the current master label; no name snapshot is added. Snapshot identity, dimensions, source volume inputs and Lane capacity are read from planning tables, without Product Master/Resource/master-capacity refresh. Optional current labels may reflect different read instants; the version guard below protects the saved planning graph, not a global snapshot of all masters.

#### Sources Projection

Every field below is present on every source; use null for inapplicable optional facts.

| Fields | JSON type / nullability | Source |
|---|---|---|
| id, ProductMasterId | Non-null UUID strings | planning source |
| sourceType | Non-null SO / WITHOUT_SO / EXTRA | planning source |
| OrderId | Integer/null, following existing SO representation with safe conversion | planning source; required for SO, null otherwise |
| OrderItemId | UUID/null | planning source; required for SO, null otherwise |
| productCodeSnapshot, itemCodeSnapshot, productNameSnapshot | Non-null strings, existing source bounds 40/40/150 | planning source |
| lengthMm, plannedQty, thicknessMm | Non-null integers | planning source |
| diameterMm | Non-null integer; zero valid | planning source |
| minPcsPerBundle, maxPcsPerBundle | Integer/null; regular values required, Extra null | planning source |
| widthMm | Integer/null | planning source |
| dryWeightPerM2 | Fixed two-decimal string/null | planning source DECIMAL(6,2) |
| densityUsedKgPerM3 | Non-null integer | planning source |
| isDensityEstimated | Non-null boolean | planning source; never infer solely from density = 1000 |
| concreteVolumeM3 | Fixed six-decimal string/null | saved source volume |
| orderCode, customerPoNumber | String/null | current SO header |
| displayOrder | Integer/null | current referenced SO line, not a new planning order column |
| Project | { id, code, name } / null | current SO Project |
| Customer | { id, company } / null | current Project Customer; Company Name uses company |

For WITHOUT_SO/EXTRA, all SO-owned display projections are null. Preserve the saved SO references even if optional display data is unavailable. Missing/inactive/deleted master labels must not filter away a source. Group SO displays using OrderId rather than mutable orderCode text. Distinguish product code from item code instead of carrying over the prototype's overloaded productCode field.

No sourceKey column/response identity is introduced: Detail uses the persisted source UUID. Edit-data/PUT below define grouped hydration and conversion to the shared Create-style request. Do not fetch current remaining SO solely for this saved Detail view. Bundle counts and distinct Lane allocations per source derive from loaded collections rather than duplicate source response/storage fields. Estimated source volume remains Partial, including rounded zero; retain isDensityEstimated rather than infer completeness from a numeric value alone.

#### Lane, PO, Allocation And Bundle Projections

| Collection | Required fields | Nullability / meaning |
|---|---|---|
| lanes[] | id, BcResourceId, laneCode, capacityMm, usedMm, balanceMm | All non-null. laneCode aliases laneCodeSnapshot. Capacity is saved integer mm; usage/balance are derived. |
| pos[] | id, poType, ProductionPlanningLaneId, bcProdOrderNo, bcProductionOrderCreateStatus | id UUID and poType REGULAR/EXTRA non-null. Lane UUID required for REGULAR, null for EXTRA. BC number/status nullable. |
| poLines[] | id, ProductionPlanningPoId, ProductionPlanningSourceId, ProductionPlanningLaneId, allocatedQty, bundleCount | All non-null. UUID references, positive integer PCS and derived integer bundle count; physical Lane required even for Extra. bundleCount is a read projection, not a new DB column. |

- Regular PO count follows allocated regular Lanes; the shared Extra PO is at most one. No empty PO/group is introduced. PO lines retain each source/SO line's ownership even when item/length matches another source. A display projection may group compatible items but must not merge away the underlying references or double-count quantity. A local PO line is not an approved 1:1 BC document-line mapping.
- Existing BC status constants remain 1=PENDING, 2=PROCESSING, 3=SUCCESS, 4=FAILED. In this local-only scope both BC fields remain null, including after Process. No mirror-PO query, BC call, Retry BC action, new local PO code or assumed staging entryNo field is added.
- A planning bundle is one physical bundle, without a grouped multiplier. Resolve source/PO/Lane via its PO line using in-memory maps. Do not repeat product snapshots and parent FKs on each bundle. Codes follow the agreed P-{ItemCode}-NNNN issuance at Process; Detail never issues a code or creates an operational QR Bundle.
- BE aggregates Lane usedMm once from loaded PO-line allocatedQty multiplied by the referenced saved source lengthMm, including regular + Extra; balanceMm = capacityMm - usedMm. This implements the earlier bounded Lane-usage aggregate using the already-loaded Detail graph, without an additional SQL aggregate or stored usage column.
- PCS/length per PO come from its lines and source lengths; bundle counts come from poLines[].bundleCount, aggregated over all saved bundles, never only the visible page. Source/PO bundle counts can be summed from those line projections in memory. PO capacity uses distinct physical Lane IDs. Regular and Extra PO displays may share capacity, so do not sum their displayed capacities as total planning capacity. Keep existing header summaries authoritative; GET does not overwrite them.
- FE forms source groups/expanded PO rows locally from Detail. Individual bundle search/type filtering/count/pagination moves to the separate BE endpoint below; FE enriches its minimal rows using the version-matched Detail maps. QR sample/status filters and stock/Retry BC simulations do not become operational features. No dummy operational state or repeated per-tab graph is returned.

#### Bounded Query Direction

The revised target is four data SELECTs and one final consistency SELECT, all using DB_PRIMARY without a read transaction or row lock. Combine only the to-one PO/Lane relationship and the bounded per-line bundle-count aggregate. Validate auth/permission/path beforehand, bind values and use structural/FK indexes. No per-row reads or pagination COUNT is needed for this Detail endpoint. These are query templates/design targets, not executed or benchmarked SQL.

1. Overview and optional current labels; scoped header absence returns 404 before collection reads:

```sql
SELECT p.id, p.code, p.status, p.version, p.productionDueDate,
       p.YardConfigurationId, p.yardCodeSnapshot AS yardCode,
       yc.name AS yardName, p.sourceCategory, p.salesOrderCount,
       p.laneCount, p.totalPcs, p.totalBundles, p.totalLengthMm,
       p.concreteVolumeM3, p.volumeState,
       p.createdAt, p.updatedAt, p.processedAt,
       creator.id AS creatorId, creator.fullName AS creatorName,
       processor.id AS processorId, processor.fullName AS processorName
FROM tb_production_planning p
LEFT JOIN tb_yard_configuration yc ON yc.id = p.YardConfigurationId
LEFT JOIN tb_account creator
       ON creator.id = p.CreatedByAccountId AND creator.deletedAt IS NULL
LEFT JOIN tb_account processor
       ON processor.id = p.ProcessedByAccountId AND processor.deletedAt IS NULL
WHERE p.id = :planningId
/* Include applicable planning access scope */
LIMIT 1;
```

2. Complete sources with only to-one label joins:

```sql
SELECT s.id, s.sourceType, s.OrderId, s.OrderItemId, s.ProductMasterId,
       s.productCodeSnapshot, s.itemCodeSnapshot, s.productNameSnapshot,
       s.lengthMm, s.plannedQty, s.thicknessMm, s.diameterMm,
       s.minPcsPerBundle, s.maxPcsPerBundle, s.widthMm,
       s.dryWeightPerM2, s.densityUsedKgPerM3,
       s.isDensityEstimated, s.concreteVolumeM3,
       o.orderCode, o.customerPoNumber, oi.displayOrder,
       pr.id AS projectId, pr.code AS projectCode, pr.name AS projectName,
       c.id AS customerId, c.company AS customerCompany
FROM tb_production_planning_source s
LEFT JOIN tb_order o ON s.sourceType = 'SO' AND o.id = s.OrderId
LEFT JOIN tb_order_item oi
       ON s.sourceType = 'SO' AND oi.id = s.OrderItemId AND oi.OrderId = s.OrderId
LEFT JOIN tb_project pr ON pr.id = o.ProjectId AND pr.deletedAt IS NULL
LEFT JOIN tb_customer c ON c.id = pr.CustomerId AND c.deletedAt IS NULL
WHERE s.ProductionPlanningId = :planningId
ORDER BY CASE s.sourceType WHEN 'SO' THEN 0 WHEN 'WITHOUT_SO' THEN 1 ELSE 2 END,
         s.OrderId ASC, oi.displayOrder ASC, s.id ASC
LIMIT :sourceReadLimit;
```

Do not require current confirmed/PUBLISHED/ACTIVE status merely to display history. Keep optional soft-delete predicates in LEFT JOIN ON, not WHERE. No Product Master join or remaining/history/outbox read is needed here. Aliased labels map to Project/Customer objects without extra queries.

3. PO headers plus their to-one saved Lane. Map to separate pos[]/lanes[] collections using IDs:

```sql
SELECT po.id, po.poType, po.ProductionPlanningLaneId,
       po.bcProdOrderNo, po.bcProductionOrderCreateStatus,
       l.id AS laneId, l.BcResourceId,
       l.laneCodeSnapshot AS laneCode, l.capacityMm
FROM tb_production_planning_po po
LEFT JOIN tb_production_planning_lane l
       ON l.id = po.ProductionPlanningLaneId
      AND l.ProductionPlanningId = po.ProductionPlanningId
WHERE po.ProductionPlanningId = :planningId
ORDER BY po.poType ASC, po.id ASC
LIMIT :poReadLimit;
```

Every persisted physical Lane must have its Regular PO; Extra only occupies remaining capacity of such Lanes. This agreed invariant allows the combined read without another Lane query. The Extra header has no Lane and does not create a synthetic Lane. Use identity maps, verify the distinct Lane count against the saved header/bounds after the version check and retain common-parent/reference integrity checks. No current Resource/Yard-capacity join is needed.

4. Lines for the loaded PO IDs, with one aggregate of their entire bundle collections:

```sql
SELECT pl.id, pl.ProductionPlanningPoId, pl.ProductionPlanningSourceId,
       pl.ProductionPlanningLaneId, pl.allocatedQty,
       COUNT(b.id) AS bundleCount
FROM tb_production_planning_po_line pl
LEFT JOIN tb_production_planning_bundle b
       ON b.ProductionPlanningPoLineId = pl.id
WHERE pl.ProductionPlanningPoId IN (:poIds)
GROUP BY pl.id, pl.ProductionPlanningPoId, pl.ProductionPlanningSourceId,
         pl.ProductionPlanningLaneId, pl.allocatedQty
ORDER BY pl.ProductionPlanningPoId ASC, pl.id ASC
LIMIT :lineReadLimit;
```

Only count bundle rows in this join. Do not SUM allocatedQty or length-times-allocatedQty over bundle-expanded rows: those line values would be repeated. Return the original line quantity once, then aggregate PCS/usage from mapped line rows. Sum bundleCount to check the bundle bound/header count without returning individual bundles; do not add a stored bundle-count column. No source/Lane collection joins are needed in this aggregate.

5. Final fresh header lookup after every data SELECT has finished:

```sql
SELECT version, status
FROM tb_production_planning
WHERE id = :planningId
/* Same applicable planning access scope as the first header lookup */
LIMIT 1;
```

Lookahead limits are sourceReadLimit=101, poReadLimit=102 and lineReadLimit=1001. Also enforce at most 100 distinct mapped Lanes and at most 1000 summed bundles. Never silently truncate. Handle empty parent-ID lists without IN (); defer graph-integrity conclusions until the version guard has passed. After that guard, unexpected missing relationships, bound violations or invalid persisted graph are server-side errors, not partial success or silent repair. Do not rerun all Create/current-master business validation to view history.

#### No-Transaction Version Guard And Performance Boundary

This is the owner's accepted alternative to the earlier proposed REPEATABLE READ transaction. Ordinary List/dropdown reads remain without transactions. Save Draft, Process, Draft update and Delete still require their agreed atomic write transactions.

- All Detail/Bundles reads and final lookups use the primary DB with fresh ordinary reads, not a shared snapshot, cache or replica. The initial read records version/status. Every mutation of an existing graph, explicitly including Draft Save and Process, advances version atomically with child changes. Initial Create remains version 1 for DRAFT or PROCESSED; committed replay never advances it. Process also changes status. Delete coordinates on that header; deleted IDs/versions are not reused. This strengthens the earlier status-only Process detection so separate Detail/Bundles requests can compare one monotonically increasing version.
- After all collection reads complete, compare fresh header version/status to the initial pair. Changed version/status returns 409 with localized guidance to reload; a removed/inaccessible header returns 404. Do not send mixed/partial results. No automatic repeated retry/polling or editing lock is introduced.
- Only after this check, map/aggregate the graph and evaluate cross-collection consistency. This prevents a mid-read concurrent replacement from being misclassified as corrupt persisted data. Optional master-label changes do not themselves increment planning version or invalidate saved quantities.
- A change after the final lookup can make the response stale, but does not make its captured graph mixed: mutations must independently validate expected version, current status and authoritative facts. This GET is not a reservation or guarantee that Edit/Process will succeed later.
- Four data SELECTs plus one small PK version/status lookup is the normal Detail target, excluding auth/permission work. Keep query concurrency bounded; dependent reads and final checks remain sequential where required. Aggregate loaded collections through maps without per-row DB reads or repeated full scans. Splitting bundle pages reduces initial payload; it does not promise fewer total requests/SQL when a user visits many pages.
- The owner reports approximately tens of users. Retain bounded module limits and the simple existing architecture; this is sizing context, not a benchmark. These reader decisions approve no new Redis/cache/queue, generic version table, speculative index, global pool/isolation/timeout change or worker operation. Topic 6 separately records the later approved existing SO worker local-finalization scope. Actual query plans, engine/configuration and runtime behavior still need owner-run verification on an explicitly verified target.

#### Illustrative Complete Response And Errors

The following is synthetic documentation data, not a fixture, an executed calculation test or proof of master eligibility. One WITHOUT_SO source uses saved length 2250 mm, width 760 mm, dry weight 79 kg/m² and confirmed density 2370 kg/m³; eight PCS total 18000 mm and 0.456000 m³, split as 4+4 under the 4–6 regular range.

```json
{
  "message": "Data retrieved successfully",
  "data": {
    "id": "019a3210-0000-7000-8000-000000000001",
    "code": "PP-2611-00001",
    "status": "DRAFT",
    "version": 1,
    "productionDueDate": "2026-11-25",
    "YardConfigurationId": "019a3210-0000-7000-8000-000000000002",
    "yardCode": "M1",
    "yardName": "Main Yard",
    "sourceCategory": "WITHOUT_SALES_ORDER",
    "salesOrderCount": 0,
    "laneCount": 1,
    "totalPcs": 8,
    "totalBundles": 2,
    "totalLengthMm": 18000,
    "concreteVolumeM3": "0.456000",
    "volumeState": "COMPLETE",
    "createdAt": "2026-11-22T02:00:00Z",
    "updatedAt": null,
    "processedAt": null,
    "CreatedByAccount": { "id": "019a3210-0000-7000-8000-000000000031", "fullName": "Production Admin" },
    "ProcessedByAccount": null,
    "permissions": { "canEdit": true, "canDelete": true },
    "sources": [
      {
        "id": "019a3210-0000-7000-8000-000000000011",
        "sourceType": "WITHOUT_SO",
        "OrderId": null,
        "OrderItemId": null,
        "ProductMasterId": "019a3210-0000-7000-8000-000000000021",
        "productCodeSnapshot": "PANEL-A",
        "itemCodeSnapshot": "PC10064076002250N00",
        "productNameSnapshot": "Panel A",
        "lengthMm": 2250,
        "plannedQty": 8,
        "thicknessMm": 100,
        "diameterMm": 64,
        "minPcsPerBundle": 4,
        "maxPcsPerBundle": 6,
        "widthMm": 760,
        "dryWeightPerM2": "79.00",
        "densityUsedKgPerM3": 2370,
        "isDensityEstimated": false,
        "concreteVolumeM3": "0.456000",
        "orderCode": null,
        "customerPoNumber": null,
        "displayOrder": null,
        "Project": null,
        "Customer": null
      }
    ],
    "lanes": [
      { "id": "019a3210-0000-7000-8000-000000000041", "BcResourceId": "019a3210-0000-7000-8000-000000000003", "laneCode": "M1-01", "capacityMm": 100000, "usedMm": 18000, "balanceMm": 82000 }
    ],
    "pos": [
      { "id": "019a3210-0000-7000-8000-000000000051", "poType": "REGULAR", "ProductionPlanningLaneId": "019a3210-0000-7000-8000-000000000041", "bcProdOrderNo": null, "bcProductionOrderCreateStatus": null }
    ],
    "poLines": [
      { "id": "019a3210-0000-7000-8000-000000000061", "ProductionPlanningPoId": "019a3210-0000-7000-8000-000000000051", "ProductionPlanningSourceId": "019a3210-0000-7000-8000-000000000011", "ProductionPlanningLaneId": "019a3210-0000-7000-8000-000000000041", "allocatedQty": 8, "bundleCount": 2 }
    ]
  }
}
```

Errors use existing localized envelopes: 401 unauthenticated; 403 external/missing read permission; 422 invalid path UUID; 404 no visible planning initially or at the final check; 409 version/status changed during the read; 500 unexpected/persisted-data failures through sanitized handling. Example conflict copy: "This planning has changed. Reload to view the latest data." FE provides reload/retry without interpreting a translated sentence as a status code. All messages follow EN/ID locales; diagnostic details do not expose raw SQL or internal data.

Only this checkpoint is changed by acceptance. No source/model/migration, staging/commit, build/test/generator/server lifecycle, API/DB/BC/Redis call or fixture creation is included. Source review and examples do not verify the future reader, writer, pool behavior or FE integration. Edit-data is subsequently agreed below; Draft mutation and Monitor contracts remain for discussion.

### Agreed Paginated Planning Bundles Contract — 22 November 2026

Owner approved recording this second read endpoint after reviewing the split, minimal response and query-cost reductions. It supersedes individual bundles[] in saved Detail and the intervening proposed enriched bundle row. No schema change, implementation or runtime verification is included.

`GET /v1/production-plannings/:id/bundles`, authenticated INTERNAL with the same inventory.production_planning.read permission. Required planning UUID and required positive safe-integer query `version` identify the parent and the Detail revision being viewed. Optional page/pageSize default to 1/10, maximum pageSize 100, with positive safe-integer pagination/offset checks. Always paginate, including when parameters are omitted; do not copy QR Bundle's optional-unbounded mode. Optional trimmed search supports bundle code, source item-code snapshot, SO orderCode and nullable PO BC number; optional sourceType accepts SO/WITHOUT_SO/EXTRA. Blank search is omitted; All types omits sourceType. Apply all filters before page/count with bound values.

The minimal records contain exactly id (UUID), ProductionPlanningPoLineId (UUID), bundleCode (string <=40/null in Draft) and piecesCount (integer 1–65535). Code is issued/non-null after Process. Do not repeat source/PO/Lane/product labels: FE resolves the line/source/Lane/PO through maps from the version-matched Detail. This avoids Lane/master joins and repeated label payloads. No dummy QR/stock status or image exists now; later operational QR projection needs its own approved integration contract.

```json
{
  "message": "Data retrieved successfully",
  "data": {
    "version": 1,
    "count": 2,
    "records": [
      { "id": "019a3210-0000-7000-8000-000000000071", "ProductionPlanningPoLineId": "019a3210-0000-7000-8000-000000000061", "bundleCode": null, "piecesCount": 4 },
      { "id": "019a3210-0000-7000-8000-000000000072", "ProductionPlanningPoLineId": "019a3210-0000-7000-8000-000000000061", "bundleCode": null, "piecesCount": 4 }
    ],
    "page": 1,
    "pageSize": 10,
    "pageNum": 1
  }
}
```

All fields are required, with bundleCode the only nullable record field. count is total matching bundles, not page length. Empty matches returns count 0, records [], pageNum 0; a valid out-of-range page returns [] with actual count/pageNum. Return the verified version, and do not mix page data into a Detail graph of a different version. FE clears/reloads the affected graph/pages on version conflict instead of silently combining revisions.

#### Bundle Query Cost And Version Checks

Normal target is three SELECTs without filters, four when search/sourceType needs a filtered count. No read transaction/row lock is introduced. Existing auth/permission work is outside this count.

1. Read the scoped header's version/status/totalBundles from DB primary. Missing -> 404; version different from requested Detail version -> 409. This lookup is authoritative; do not trust a client count.
2. Read the bounded page, with two required joins along planning PO -> PO line -> bundle:

```sql
SELECT b.id, b.ProductionPlanningPoLineId, b.bundleCode, b.piecesCount
FROM tb_production_planning_po po
JOIN tb_production_planning_po_line pl
     ON pl.ProductionPlanningPoId = po.id
JOIN tb_production_planning_bundle b
     ON b.ProductionPlanningPoLineId = pl.id
/* JOIN source s ON s.id = pl.ProductionPlanningSourceId when filtering/searching */
/* LEFT JOIN order o ON s.sourceType = 'SO' AND o.id = s.OrderId when searching */
WHERE po.ProductionPlanningId = :planningId
/* Only supplied filters */
ORDER BY b.bundleCode ASC, b.id ASC
LIMIT :limit OFFSET :offset;
```

Use actual tb_production_planning_source/tb_order names for those optional joins. sourceType adds s.sourceType = :sourceType. Search adds a parenthesized OR over b.bundleCode, s.itemCodeSnapshot, o.orderCode and po.bcProdOrderNo using the same contains-match bound term. Separate filters combine with AND. No Lane, Product Master, Resource, Yard master or BC mirror join is needed. The id tie-breaker keeps ordering stable when Draft codes are all null.

3. With no search/sourceType filter, count comes directly from the atomically maintained header totalBundles; skip SQL COUNT. With either filter, one COUNT(*) uses the same PO/line/bundle scope, conditional source/order joins and identical predicates as the page, without LIMIT/OFFSET. All joins follow to-one parents and do not fan out bundle rows, so no DISTINCT/GROUP BY is needed. Existing source/line/PO FK-supporting indexes provide the access path; add no speculative search/sort index. The optimizer/runtime cost still needs evidence.
4. After page and optional count have finished, reread scoped primary header version/status. Compare to both the initial header and requested version. Changed -> 409; removed/inaccessible -> 404. Only then map/return the response. Each graph-changing write including Process increments version in its transaction. A change after this check is handled by the next request/version-checked mutation, not a reservation guarantee.

Same localized 401/403/422/404/409/500 handling as Detail; 422 also covers missing/invalid version, pagination or filters. Never return a partial success when a query fails. No automatic repeated retries/polling; FE offers reload with understandable locale messages. Header/code/image generation, QR operations and BC/stock writes remain outside these readers. EXPLAIN/timing/build/tests are owner-run later; no measured performance claim is made.

#### Edit And Remaining Endpoint Discussion Boundary

The user confirmed one writer endpoint per context: Create POST uses DRAFT/PROCESSED; Edit uses one `PUT /v1/production-plannings/:id` for saving or saving-and-processing a Draft atomically. The subsequently agreed PUT section records its request/version, update permission, Process key/replay, persistence strategy and response/errors. No separate Process endpoint/permission is needed.

Opening Edit needs source inputs, latest-data checks and saved bundle division/placement, not individual bundle IDs/codes or all pages of the bundle-list API. Current FE Auto Bundle uses compact groups. The dedicated GET /v1/production-plannings/:id/edit-data contract is now agreed in the next section, reusing query helpers/tables. Source + Lane + PCS-per-bundle + count preserve division/placement; total PCS alone cannot distinguish 6+6 from 4+4+4. No new model/table is introduced. Mapping to the Update payload remains part of that writer discussion; Create payload changes are not implied by this read contract.

No further core endpoint discussion remains under the agreed scope: Draft DELETE is agreed below, and Topic 6 records Monitor List plus two Detail endpoints (Overview and paginated Lines with allocations). No separate per-line allocation route is included. The Agreed Final Technical Review below closes lock/batch/arithmetic/allocator design direction; exact SQL/DDL/integration and verification gates belong in the subsequent single implementation plan. This is not implementation or execution authorization.

### Agreed Edit Draft Data Contract — 22 November 2026

Owner approved recording the consolidated GET Edit review, response projections, Reset behavior and bounded query direction. This is a future contract, not implemented code, a migration/plan, Swagger/SDK generation or runtime acceptance. It preserves the existing agreed Edit UX and does not authorize QR/stock/BC operations.

#### Route, Access And Response Shape

`GET /v1/production-plannings/:id/edit-data`: required valid planning UUID, authenticated INTERNAL audience and inventory.production_planning.update. Only DRAFT is editable. No request body, pagination, Process key or client version query is required to open the latest Draft. Return the loaded version for the later version-checked PUT. Read-only: no counter reservation, snapshot update, sequence issuance, allocation rerun or persisted reset.

Use HTTP 200 with localized DataRetrievedSuccessfully and three required data objects:

| Object | Required fields | Purpose |
|---|---|---|
| draft | id, code, version, productionDueDate, YardConfigurationId, sources[], lanes[], bundleGroups[] | Original saved inputs/snapshots and division/placement |
| current | sources[], yard, lanes[], volumeState, concreteVolumeM3 | Small projections of referenced facts used by the current checks/form |
| validation | requiresReset, issues[] | User-correctable issues and whether derived calculation/allocation must be discarded |

draft.sources uses the saved Source projection agreed for Detail, retaining stable UUIDs, SO/Product references, requested plannedQty, technical/item snapshots and available SO labels. It does not substitute current master values for those snapshots. draft.lanes contains id, BcResourceId, laneCode and capacityMm; the ID is the saved planning-Lane UUID, and code/capacity are snapshots. No PO/BC presentation or individual bundle IDs/codes are required by the form.

Each draft.bundleGroups row has required non-null ProductionPlanningSourceId, ProductionPlanningLaneId (UUIDs), piecesCount (integer 1–65535) and bundleCount (positive integer). One row groups saved bundles of the same source, physical Lane and PCS-per-bundle. Preserve source-type identities, whole bundles and Extra's single origin Lane/one-bundle rule. Exact divisions such as 6+6 and 4+4+4 stay distinguishable. Grouping is a read projection, not a change to one-row-per-physical-bundle storage.

Current rows link by IDs, not labels or display indexes. Every saved source/Lane remains represented even when its current reference is unavailable. Do not silently remove demand, clamp quantity or replace invalid sources. This is separate from fetching new dropdown choices on demand.

#### Current Source Fields And Provenance

Every current.sources row contains all fields below, linked to draft.sources[].id. Unknown/unavailable applicable facts stay null with an appropriate issue; do not convert them to zero or make the source disappear.

| Fields | JSON type / nullability | Meaning |
|---|---|---|
| ProductionPlanningSourceId | UUID, non-null | Saved source identity |
| ProductMasterId | UUID/null | Current resolved product identity; preserve saved identity separately in draft |
| itemCode | String/null | SO line's saved code, or custom code computed by existing pure rules |
| lengthMm | Integer/null | Current SO-line saved length, or custom Draft input length |
| quantity | Integer/null | Current SO ordered PCS; null for custom/unavailable line |
| qtyProductionPlanned | Integer/null | Current SO counter; null for custom/unavailable line |
| qtyRemainingToPlan | Integer/null | quantity minus counter; null for custom/unavailable line |
| thicknessMm, diameterMm | Integer/null | Current applicable technical metadata; diameter zero is valid |
| panelType | Existing enum/null | Exact panel type used by existing configuration helpers |
| minPcsPerBundle, maxPcsPerBundle | Integer/null | Regular division rules; not applicable to Extra |
| minLengthMm, maxLengthMm, lengthStepMm | Integer/null | Current custom length rules; null for SO |
| widthMm | Integer/null | Volume width from the applicable source provenance |
| dryWeightPerM2 | Fixed two-decimal string/null | Applicable volume input |
| concreteDensityKgPerM3 | Integer/null | Confirmed existing BE configuration; missing remains null |
| densityUsedKgPerM3 | Integer, non-null | Confirmed density or fallback 1000 |
| isDensityEstimated | Boolean, non-null | Explicitly marks fallback, never inferred merely from value = 1000 |
| concreteVolumeM3 | Fixed six-decimal string/null | Recalculated volume for this Draft's requested PCS, not the entire SO quantity |

- SO identity/item code/length/width/dry weight follow the saved SO line, not current Product Master replacements. Current technical/configuration metadata follows the existing planning read rules. DRAFT/INACTIVE Product Master status alone does not invalidate an otherwise eligible SO source; unavailable required metadata is still diagnosed.
- WITHOUT_SO/EXTRA follow current eligible PANEL/PUBLISHED master and length/code rules. Extra bypasses regular PCS min/max, not its own product/dimension/length/capacity constraints. No Item row is created just to compute its code.
- Preserve confirmed-density null separately from fallback 1000/estimate true. Estimated or unavailable volume remains Partial and prevents Process under existing rules; it does not alone invalidate Draft allocation. Fallback does not repair other missing/invalid inputs.
- Retain quantity/counter diagnostics rather than silently clamping inconsistent remaining. FE never replaces draft.plannedQty with the remaining value automatically. Any real Save/Process rechecks all authoritative facts; these GET projections are not trusted client-supplied validation proof.
- Reuse existing helper/field names but do not change existing dropdown response types/contracts. The new Edit projection deliberately uses the planning decimal-string transport. BE computes current.volumeState (COMPLETE/PARTIAL) and current.concreteVolumeM3 subtotal using the approved calculation/estimate/null/rounding rules, without writing them back on GET.

#### Current Yard/Lane And Issue Projections

current.yard is either null if unavailable or an object with required id (configuration UUID), name (string) and status (ACTIVE/INACTIVE). The original selected Yard remains in draft even if current configuration cannot be used. No full candidate/membership list or master capacity total is required on initial load.

Each current.lanes row has required ProductionPlanningLaneId (saved Lane UUID), laneStatus (CONFIGURED / NEW / NEEDS_CONFIGURATION / MISSING_FROM_BC, derived under existing Yard rules) and capacityMm (integer/null). CONFIGURED requires valid configuration/current availability version. Do not reactivate returning-Lane stale capacity. Source/Lane IDs and snapshot codes already in draft provide label lookup without repeating all Resource fields. Membership against the selected Yard is checked separately; a configured label alone does not prove valid membership or ACTIVE Yard.

Check only referenced saved Lanes on initial Edit load. Unused unconfigured Lanes do not invalidate the whole Yard. Use the complete bounded planning Lane dropdown when new choices are needed, without truncating its master option set to 100 or downloading it repeatedly per group.

validation.requiresReset is a non-null boolean; validation.issues is a required array of { path, message } using the existing field-error shape. Paths point into the original response, e.g. draft.sources.0.plannedQty or draft.lanes.0, before FE sorting/grouping. FE resolves paths to stable source/Lane IDs at initialization so later ordering does not redirect a message. Human-readable messages use EN/ID locale keys and existing helpers; do not display raw diagnostic paths as user copy or parse translated sentences for control flow.

If checks finish successfully but current business data makes the Draft invalid, return 200 with preserved saved data, current projections and specific issues. A failed query/check is an error, never a successful unchecked response. No problems -> requiresReset false and issues []. Partial volume alone is explained through volume/density metadata and Process gating, not treated as a requirement to reset valid allocation. requiresReset false is not a guarantee that every Process guard will pass.

#### Reset And Form State Rules

- Open at Sources with one initial loading/checking state. Populate the form only after the fresh read/check completes. Later refetch must not overwrite dirty input or automatically reset/reduce/reallocate it.
- Accept relevant changes that leave all applicable rules valid; do not reset merely because a current value/version differs. Recheck current SO remaining, source identity/eligibility, division/grouping, saved placement, availability/capacity and Extra eligibility.
- Extra's initial eligibility uses the current regular balance before Extra. Capacity 100 -> 120 m with 90 m regular changes the remaining percentage from 10% to 25%; existing Extra becomes invalid even if combined usage still fits. Conversely a capacity/remaining change that preserves every rule need not reset.
- Invalid derived division/allocation produces clear issues and requiresReset true. Reset is one explicit user action in FE. It clears steps 2–4: bundle calculation, selected Lanes, Lane placement, all Extra and derived Summary. Preserve selected SO/WITHOUT_SO inputs, requested quantity, due date and Yard. Stay/open Sources for corrections, then follow normal Auto Bundle -> Auto Lane -> Summary. Explain removal of Extra. Do not automatically recalculate or change persisted Draft until a successful PUT.
- The prototype currently mounts line queries per SO. Real initial Edit must use this batched seed/check result without immediately repeating every per-SO request. Additional source/master/Lane choices load through existing supporting readers as needed. Maintain local step validation; no extra freshness call merely on Next to Summary. Save/Process authoritatively revalidate later.

#### Five-SELECT Target And Consistency

Validate auth/update permission/path before reads. No read transaction/row lock, model/table, Redis lock, cache or queue is added. Reuse lower-level query/pure validation helpers; do not call GET Detail plus multiple dropdown usecases to assemble this response.

| Read | Bounded query responsibility |
|---|---|
| 1 | Draft header/version/status plus required Yard configuration facts; stop early on missing/non-Draft target |
| 2 | Saved sources and referenced SO header/line + Product Master facts, with optional labels required by the form; map draft/current from the same batch |
| 3 | Saved bundle divisions grouped by source + Lane + piecesCount, scoped through loaded source IDs |
| 4 | Saved planning Lanes plus referenced Resource and Yard-Lane configuration facts, including availability versions/membership/capacity |
| 5 | Final fresh primary header version/status after all data reads have finished |

All joins in source/Lane reads are selected-column to-one lookups; keep unavailable optional references in LEFT JOIN ON so they can be reported, not filtered out. Only fetch the Draft's referenced sources/products/Lanes, not all masters or all SO lines. Current density/bundle rules use existing configuration helpers, not extra SQL. Remaining uses the existing SO counter, not a sum over planning history. Keep current SO snapshots separate from source's historical Draft snapshots and current Product Master values.

The compact bundle read can use:

```sql
SELECT pl.ProductionPlanningSourceId, pl.ProductionPlanningLaneId,
       b.piecesCount, COUNT(*) AS bundleCount
FROM tb_production_planning_po_line pl
JOIN tb_production_planning_bundle b
     ON b.ProductionPlanningPoLineId = pl.id
WHERE pl.ProductionPlanningSourceId IN (:sourceIds)
GROUP BY pl.ProductionPlanningSourceId, pl.ProductionPlanningLaneId, b.piecesCount
LIMIT :groupReadLimit;
```

sourceIds come only from the scoped Draft read, at most 100. Use source/Lane lookahead 101 and groupReadLimit 1001. Enforce at most 100 sources, 100 saved Lanes and 1000 total physical bundles (sum bundleCount), not just 1000 group rows. Grouping can have as many rows as bundles; its benefit is compact repeated division/placement data without individual IDs/codes, not a guaranteed row reduction. Never silently truncate, expand unbounded bundles or issue IN ().

All five reads use DB_PRIMARY fresh ordinary reads, without cached/replica snapshots. The final version/status pair must match the initial Draft pair. Every graph-changing Save/Process updates version atomically with child writes; deletion uses the same header protocol. After the guard, reconcile saved group IDs/PCS/counts with saved source/Lane data and evaluate current business facts in memory. Do not misclassify mid-read replacement as corruption. Snapshot corruption/bound violations are server-side errors; changed current business facts are 200 issues. Current master/SO facts are live reads, not a shared DB snapshot/reservation; submit protects authoritative mutable facts again. Keep query concurrency bounded and no automatic repeated retries.

The target is five data/consistency SELECTs excluding auth work, not measured capacity/latency. No new index or global pool/timeout/isolation change is approved. Query plans, timings, arithmetic implementation and concurrent runtime behavior remain owner-run verification, not evidence from this documentation.

#### Representative Response And Error Outcomes

This compact example uses synthetic UUIDs and the already documented healthy WITHOUT_SO source (8 PCS at 2250 mm), not a DB fixture or verified master response. draft.sources follows the saved Detail source field contract; no item materialization is implied.

```json
{
  "message": "Data retrieved successfully",
  "data": {
    "draft": {
      "id": "019a3210-0000-7000-8000-000000000001",
      "code": "PP-2611-00001",
      "version": 3,
      "productionDueDate": "2026-11-25",
      "YardConfigurationId": "019a3210-0000-7000-8000-000000000002",
      "sources": [
        {
          "id": "019a3210-0000-7000-8000-000000000011",
          "sourceType": "WITHOUT_SO", "OrderId": null, "OrderItemId": null,
          "ProductMasterId": "019a3210-0000-7000-8000-000000000021",
          "productCodeSnapshot": "PANEL-A", "itemCodeSnapshot": "PC10064076002250N00", "productNameSnapshot": "Panel A",
          "lengthMm": 2250, "plannedQty": 8, "thicknessMm": 100, "diameterMm": 64,
          "minPcsPerBundle": 4, "maxPcsPerBundle": 6, "widthMm": 760,
          "dryWeightPerM2": "79.00", "densityUsedKgPerM3": 2370, "isDensityEstimated": false,
          "concreteVolumeM3": "0.456000", "orderCode": null, "customerPoNumber": null,
          "displayOrder": null, "Project": null, "Customer": null
        }
      ],
      "lanes": [
        { "id": "019a3210-0000-7000-8000-000000000041", "BcResourceId": "019a3210-0000-7000-8000-000000000003", "laneCode": "M1-01", "capacityMm": 100000 }
      ],
      "bundleGroups": [
        { "ProductionPlanningSourceId": "019a3210-0000-7000-8000-000000000011", "ProductionPlanningLaneId": "019a3210-0000-7000-8000-000000000041", "piecesCount": 4, "bundleCount": 2 }
      ]
    },
    "current": {
      "sources": [
        {
          "ProductionPlanningSourceId": "019a3210-0000-7000-8000-000000000011",
          "ProductMasterId": "019a3210-0000-7000-8000-000000000021",
          "itemCode": "PC10064076002250N00", "lengthMm": 2250,
          "quantity": null, "qtyProductionPlanned": null, "qtyRemainingToPlan": null,
          "thicknessMm": 100, "diameterMm": 64, "panelType": "XS",
          "minPcsPerBundle": 4, "maxPcsPerBundle": 6,
          "minLengthMm": 1, "maxLengthMm": 9999, "lengthStepMm": 1,
          "widthMm": 760, "dryWeightPerM2": "79.00",
          "concreteDensityKgPerM3": 2370, "densityUsedKgPerM3": 2370,
          "isDensityEstimated": false, "concreteVolumeM3": "0.456000"
        }
      ],
      "yard": { "id": "019a3210-0000-7000-8000-000000000002", "name": "Main Yard", "status": "ACTIVE" },
      "lanes": [
        { "ProductionPlanningLaneId": "019a3210-0000-7000-8000-000000000041", "laneStatus": "CONFIGURED", "capacityMm": 100000 }
      ],
      "volumeState": "COMPLETE", "concreteVolumeM3": "0.456000"
    },
    "validation": { "requiresReset": false, "issues": [] }
  }
}
```

For a changed SO remaining of 12 PCS against requested 16, retain requested 16 and return a specific issue such as { path: "draft.sources.0.plannedQty", message: "The remaining quantity for SO ABC, item XYZ is now 12 PCS. Change the planning quantity to at most 12 PCS." }, with requiresReset true when its saved calculation/allocation is invalid. This illustrative English sentence is not hardcoded copy; use matching locale keys in locales/en.json and locales/id.json for every validation/issue/conflict/error. No new localization system is introduced.

| HTTP / result | Behavior |
|---|---|
| 200, checks valid | Preserved Draft + current projections; requiresReset false, issues [] |
| 200, user-correctable business issue | Preserved data + issue paths/messages; Reset only if derived result invalid |
| 401 / 403 | Unauthenticated / external or missing update permission |
| 422 | Invalid planning UUID |
| 404 | Missing/deleted/inaccessible planning initially or at the final check |
| 409, NOT_DRAFT category | Already Processed before/during opening; localized error plus Back to list is sufficient. View Detail is optional under the 23 November owner clarification below. |
| 409, CHANGED category | Draft version changed during reads; FE offers explicit reload without losing dirty input |
| 500 | Unexpected query/check failure or invalid persisted graph; do not return unchecked/partial success |

Use stable machine-readable codes for the two 409 categories, supported by existing TApiError/app.ts, so FE never parses translated sentences; exact constant spelling is finalized with Swagger/SDK. Partial volume alone leaves valid bundle/Lane state intact and allows Draft under the other checks. A false Reset flag does not certify every Process guard or reserve SO/Lane capacity. Save/Process repeats authoritative validation and retains Process idempotency.

Owner clarification, 23 November 2026 (Production Planning): for a Processed planning rejected when opening Edit, displaying the localized error with Back to list is sufficient; a dedicated View Detail action is optional. This supersedes the earlier requirement for that shortcut. The current generic manual Retry is accepted as a non-blocking UX detail; it cannot make Processed editable and does not perform automatic retries. No additional FE/BE guard, API change or code adjustment is required by this clarification. Processed immutability remains authoritative in BE. This is an approved UX decision and source review, not browser/runtime PASS.

Only this checkpoint is modified by recording. No code/model/migration, fixture, live API/DB/Redis/BC access, build/test/generator/server lifecycle, staging or commit is included. The five-SELECT target, UI behavior and example are not application/runtime PASS evidence. Combined PUT and Draft DELETE are subsequently agreed below; Monitor and final writer/DDL review remain next.

### Agreed Draft Save And Process PUT Contract — 22 November 2026

Owner approved recording the consolidated PUT discussion, bulk-persistence strategy and final review. These are future contract/design decisions, not an implemented writer, generated Swagger/SDK, migration/implementation plan or runtime evidence. This updates only the owned Draft; no QR/print/stock/BC operation, release or Processed editing is authorized.

#### Route, Request And Action Ownership

`PUT /v1/production-plannings/:id`, with required planning UUID, authenticated INTERNAL audience and inventory.production_planning.update for either action. Only DRAFT may be newly modified; recognized successful Process replay is the explicit exception to rejecting an already Processed target. Do not require a separate Process permission/route.

Reuse the Create body structure/validators and add required positive integer `version` from Edit-data. All body fields are required: version, status (DRAFT/PROCESSED), productionDueDate, YardConfigurationId, sources[] and lanes[].bundles[]. Same source identities, request-local sourceKey rules, quantity/division/Extra/volume rules, date behavior and 100-source/100-Lane/1000-bundle bounds apply. This is a complete result of the edited form, not sparse PATCH semantics; removed sources/placements do not remain in the accepted final graph.

```json
{
  "version": 3,
  "status": "DRAFT",
  "productionDueDate": "2026-11-26",
  "YardConfigurationId": "019a3210-0000-7000-8000-000000000002",
  "sources": [
    {
      "sourceKey": "input-1",
      "sourceType": "WITHOUT_SO",
      "ProductMasterId": "019a3210-0000-7000-8000-000000000021",
      "lengthMm": 2250,
      "plannedQty": 8
    }
  ],
  "lanes": [
    {
      "BcResourceId": "019a3210-0000-7000-8000-000000000003",
      "bundles": [
        { "sourceKey": "input-1", "piecesCount": 4 },
        { "sourceKey": "input-1", "piecesCount": 4 }
      ]
    }
  ]
}
```

This illustrative request reuses the documented 8-PCS WITHOUT_SO example, not live fixture/master verification. FE maps grouped Edit-data back to the bounded individual-bundle array: source UUID -> local sourceKey, planning Lane UUID -> BcResourceId, and piecesCount/bundleCount -> individual entries. Keep this write contract consistent with Create; grouping does not add a grouped-count write format. sourceKey remains an alias, never authorization to select/update arbitrary DB rows by caller-supplied IDs. It need not equal a persisted source ID; stable request keys are retained for unchanged Process retries.

| Requested status | Atomic result |
|---|---|
| DRAFT | Save complete valid edited graph/header summaries, keep Process fields null and advance version by one; no SO counter increment or bundle-code reservation. Partial volume remains allowed under other rules. |
| PROCESSED | Save final edited graph/summaries, issue bundle codes, increment only final submitted SO allocations, set Process actor/time/key/hash/status and advance version by one together. Confirmed density/complete volume and all Process rules required. |

Draft had no reservation to subtract/release. For example old Draft 24 PCS -> edited 18 PCS -> Process increments 18, not 24 or a delta of -6. WITHOUT_SO/EXTRA do not consume SO remaining. Preserve planning id, code, CreatedByAccountId and createdAt; do not regenerate its monthly header code even if date/month changed. Process fields identify the successful Process actor/time. No new update-actor column or audit subsystem is added by this contract.

#### Preliminary Work And Authoritative Transaction

- Outside the write transaction: auth/update permission, route/body schemas, UUID/date/integer/version/key bounds, duplicate source/Lane identities and payload references, PCS/bundle reconciliation, bounded preparation/maps, canonical normalization/hash, initial committed replay lookup and pure calculations independent of mutable facts. Reuse Create validators and existing constants/helpers/locales.
- A bounded primary-DB pre-read of the saved Draft/graph may prepare comparisons outside the transaction. Its captured header version must match the request; after locking, the header must still match both captured and requested version/status. Only then may those saved graph reads be reused. Child-only writes without the atomic version protocol are forbidden. Never extend this reuse assumption to independently mutable SO/Product/Yard facts without their authoritative protection.
- Inside one managed local transaction: lock/reload planning header, check visible existence/DRAFT/expected version, protect/revalidate relevant SO header/line status/remaining, current product/calculation inputs and selected Yard/Resource/Lane configuration using batch reads consistent with existing writers. Preliminary facts/current payload from GET Edit do not establish write eligibility. Follow the later Agreed Final Technical Review lock direction, including SO header-before-line and Yard candidate-before-configuration; concrete SQL and old/new reference integration remain implementation review gates.
- Complete known business validations before destructive replacement. Later sequence/constraint/write failures still roll back every local change. Relevant configuration changes preserving all allocation/Extra rules remain acceptable. Do not refresh confirmed SO identity/volume snapshots from current Product Master or skip validation just because only a header input changed.
- Keep the transaction short: only authoritative checks/protection, necessary cheap calculations on accepted facts, sequence work and persistence. No external API, queue/Redis reservation or per-row lookup/write loop. Avoid duplicate reads/calculation where accepted facts can safely be reused. No global pool/timeout increase is approved.

#### Effective-Graph Comparison And Bulk Writes

BE determines whether effective source identities, accepted snapshot values and allocation changed. Compare canonical business identities and placements, not array order or sourceKey spelling. No client flag or new stored Draft hash column is introduced.

| Accepted result | Persistence strategy |
|---|---|
| Same source/snapshot/allocation graph, Save Draft | Update only necessary header/summaries/version/timestamp; no child delete/reinsert. Business validations still run. |
| Same graph, Process Draft | Retain children, bulk-assign bundle codes and update SO counters/Process/header metadata atomically; no unnecessary child recreation. |
| Graph changed | Bulk-replace owned Draft details child-first within the same transaction, then bulk-insert the accepted complete result. Header identity remains. |

For replacement, delete owned Bundle -> PO Line -> PO -> Lane and Source; insert Source/Lane -> PO -> PO Line -> Bundle. Scope every ID/set to this planning. Delete only owned detail, never SO lines, masters or accounts. RESTRICT parent protections remain applicable. Detail UUIDs may change during replacement; no operational bundle/QR linkage exists for Draft in this scope. Do not apply replacement to Processed records.

This is the accepted KISS tradeoff instead of a general per-row reconciliation engine. Replacing a changed graph touches more rows than a selective diff; use it only when effective detail changed and retain the agreed bounds. It is not a proven fastest method at the maximum 2302-record structural planning size. Actual row/write/lock costs need owner verification; no new index is justified merely by choosing replacement.

Process uses batch SO counter updates with invariant/affected-row checks, not per-source writes. Reserve bundle-code ranges per distinct trusted item code in a bounded multi-key operation, with deterministic sequence-lock ordering. Target batch upsert + batch range read in existing sequence storage instead of calling the two-SQL single-sequence helper for every code. Bulk/chunk code assignment and inserts/updates use the same transaction. Exact SQL/chunk sizes/name normalization remain technical review; no fixed total query count is claimed for every update/Process path. Save Draft does not reserve numbers; exhaustion/invalid length/any failure rolls back allocations, counters, codes, version and sequence increments.

#### PUT Process Idempotency And Conflicts

- Header Idempotency-Key is required valid UUID for PROCESSED, unnecessary for DRAFT. Save Draft remains outside Process idempotency storage and keeps key/hash null. Use the same native FE key generation and normalized SHA-256 behavior as Create.
- The PUT hash includes action discriminator, target planning UUID, submitted expected version and full normalized operation content. Do not include derived/current master values, actor token, generated codes/timestamps or the key itself. Array reordering alone does not change content; retain physical bundle multiplicity. Preserve original indexes for field errors.
- After normal auth/permission/access and structural validation, recognize a committed same-key/content/action/target result before a new-operation stale-version, Processed-status or remaining rejection. Retry using the original request version, not a new version substituted under the old key. Return the original 200 business result/version with no new writes/codes/counters. Different content/action/target under a committed key is 409.
- Reconcile concurrent same-key attempts against committed results after rollback, including when a competing attempt encounters version/status/remaining changed by the first successful Process. Do not convert an identical committed replay into a generic unique-conflict error or swallow unrelated integrity errors. Uncommitted/in-flight results are not successful replays.
- A different operation on Processed is rejected. Optimistic version and header locking also coordinate Save/Delete/Process, preventing stale overwrite, resurrection or deletion after successful Process. Failed validation/write has no partial success. For uncertain Process timeout, retain input/key and resolve the unchanged operation before edited resubmission.

#### Success, Errors And FE State

After commit return HTTP 200 and existing localized DataUpdatedSuccessfully, with required non-null id (planning UUID), code (unchanged string), status (DRAFT/PROCESSED) and version (accepted version + 1):

```json
{
  "message": "Data updated successfully",
  "data": {
    "id": "019a3210-0000-7000-8000-000000000001",
    "code": "PP-2611-00001",
    "status": "DRAFT",
    "version": 4
  }
}
```

Process uses the same envelope with PROCESSED; replay returns the committed original version/status. Do not fetch/join full Detail solely to build this response. Never return success before commit or echo the request version as the new version.

Errors reuse Create's input/business rules and existing TApiError/app.ts envelopes:

| HTTP | PUT condition |
|---|---|
| 401 / 403 | Unauthenticated / external or missing update access |
| 422 | Invalid path/body/version/key, duplicate keys/Lanes, payload references, numeric/date/array bounds |
| 404 | Target no longer visible/deleted or required referenced entity absent within permitted scope |
| 400 | Source/product/Yard/Lane/division/Extra/capacity or other business validation; Process volume Partial/unavailable, code length/exhaustion |
| 409 | Expected version stale, new operation targets Processed, insufficient current SO remaining, committed Process key reused with different normalized operation |
| 500 | Unexpected errors through existing sanitized handler |

Use stable conflict categories/codes so FE distinguishes changed/non-Draft/remaining/idempotency cases without parsing sentences; exact constant names are finalized with Swagger/SDK. Field feedback uses original-request errors[].path/message. Every user-facing message/issue uses matching locales/en.json and locales/id.json keys through existing helpers. Preserve input on failure; do not auto-reduce quantity, clear Extra, reset or reallocate demand. Remaining changes still covering requested PCS do not fail merely because the value changed.

After successful Save, invalidate relevant planning List/Detail/Bundles/Edit data through existing FE patterns without duplicate/global broadening. Successful Process also refreshes affected SO/Monitor data whose counters/allocations changed. Replacement may issue new detail UUIDs, so do not combine old Detail maps with pages of the new version. If staying in Edit after successful Save, reload Edit-data while clean and use the new version/accepted IDs. Later refetch never overwrites dirty input.

Save Draft has no Process idempotency key. On timeout/unknown outcome, preserve entered values and inspect the latest saved state before retrying/overwriting. A reload shows current data/version; it does not prove the user's previous request succeeded rather than another writer having changed it. Do not assume timeout means rollback or auto-replace expected version to force an overwrite.

Only this checkpoint changes by acceptance. No code/model/migration, build/test/generator/server operation, fixture/live API/DB/BC/Redis access, stage or commit is included. Batch/query/latency behavior is not runtime PASS evidence. Draft DELETE is subsequently agreed below. Monitor contracts and final writer cross-domain locking/arithmetic/DDL design review remain before an implementation plan; runtime verification belongs to later owner-run execution, not a prerequisite to planning an unimplemented writer.

### Agreed Draft DELETE Contract — 22 November 2026

The owner approved recording the reviewed Draft deletion contract. It completes the earlier agreed hard-delete/reference policy; it does not authorize implementation or introduce a Processed cancellation/release action.

#### Route, Access And Input

```http
DELETE /v1/production-plannings/:id?version=3
```

- Require authenticated INTERNAL access and inventory.production_planning.delete through existing auth/permission patterns. Do not additionally require planning read/update permission solely to delete an eligible Draft.
- Path id is the planning UUID. Query version is required, a positive integer within the supported stored-version range, using the version already returned by List/Detail. Validate with existing shared UUID/Zod patterns and localized field errors before opening a transaction.
- No request body, new permission, idempotency key or additional storage column is needed. Accept only DRAFT at the expected version; List action flags are convenience projections, not authorization or a concurrency guarantee.

#### Atomic Deletion And Query Strategy

1. Perform auth, permission and structural input validation outside the transaction.
2. In one managed DB_PRIMARY transaction, load and lock the planning header by primary key, selecting only id/status/version and any fields strictly required for the existing access scope. Save/Process/Delete must coordinate through this same header lock protocol.
3. Reject a missing/inaccessible record with 404, a Processed record with 409, or a stale Draft version with 409, before deleting any detail.
4. Hard-delete owned records in bulk, child first: Bundle -> PO Line -> PO -> Lane -> Source -> Planning header. Every operation must remain scoped to the locked planning. Any failure rolls back the entire transaction; return success only after commit.

Bundle and PO Line do not have ProductionPlanningId directly. Scope Bundle through its PO Line and PO, and PO Line through its PO; never issue an unscoped child deletion or accept child IDs from the client. PO/Lane/Source are scoped by their planning ownership and the header by its primary key. Keep the agreed RESTRICT FKs; deleting child records must not delete or modify referenced SO/OrderItem, Product Master, Yard/Resource or Account.

- Do not load full Detail/bundle graphs, issue COUNT queries, or delete row by row. Target one locked header SELECT plus six set-based DELETE statements, excluding transaction-control statements, if the chosen SQL can scope descendants through their relationships directly. This is a design target, not a measured/guaranteed ORM query count. If ORM targeting requires bounded ID projections, review those explicit reads rather than hiding them or claiming a seven-statement total. Parameterize values and follow existing model/query-helper architecture.
- Do not revalidate current SO remaining, product eligibility, Yard status or Lane capacity. A Draft whose current business inputs have become invalid can still be deleted without Reset. Draft has no SO reservation; deletion never changes qtyProductionPlanned or remaining ownership.
- Do not issue/release bundle codes or rewind sequence values. A deleted committed planning code is not reused. No version increment is required for a row being physically removed.
- This operation needs no new Redis/queue/cache-lock mechanism or speculative index. Reuse PK/FK/parent-prefix indexes agreed for the six tables. Exact SQL/affected-row handling and final DDL remain part of the final writer review; existing initial graph bounds still apply.

#### Concurrency, Response And FE Behavior

- If Process commits first, Delete sees Processed and fails; if Save commits first, Delete sees a newer version and fails. If Delete commits first, a later Save/Process must find the target absent and must not recreate it. These outcomes depend on all writers honoring the shared header protocol.
- Retry after successful deletion returns 404 because the target is absent. There is no second deletion effect or stored replay response; a timeout is not proof of rollback. Retain the original id/version while resolving an uncertain request.
- FE disables repeated Delete submission while pending. On conflict or unknown outcome, refresh the relevant planning List/current record and explain the current state. Never automatically substitute a newer version and retry deletion: the user has not reviewed that newer content. Absence after refresh does not prove which user's request removed it.
- Successful deletion refreshes relevant planning views through existing FE patterns. It does not change SO/Monitor quantities or require a new counter-refresh mechanism. Keep localized changed/non-Draft conflict messages and stable machine-readable categories consistent with PUT; exact constant names are finalized with Swagger/SDK.

After commit return HTTP 200 with the existing localized DataDeletedSuccessfully envelope, without a detail payload:

```json
{
  "message": "Data deleted successfully"
}
```

| HTTP | DELETE condition |
|---|---|
| 401 / 403 | Unauthenticated / external or missing delete access |
| 422 | Missing/invalid version or invalid path UUID; errors identify the corresponding field |
| 404 | Planning missing, deleted or not visible within the permitted scope, including a retry after committed deletion |
| 409 | Planning already Processed or expected Draft version stale |
| 500 | Unexpected failure through the existing sanitized handler, with transactional rollback |

All user-facing success/error messages use matching locales/en.json and locales/id.json entries through existing helpers. Do not expose SQL, constraint internals or raw DB errors.

Recording updates this checkpoint only. No source/model/migration, application test/build/generator/server lifecycle, live API/DB/BC/Redis access, fixture, stage or commit is included. Static design review does not establish runtime performance or application PASS. Topic 6 subsequently settles Monitor List and the two Detail endpoints; next is consolidated lock/query/arithmetic/DDL review before one implementation plan.

### Agreed Final Technical Review — 22 November 2026

Status: owner approved recording points 1-3 after discussion and scoped source review. Core business/HTTP contracts are sufficient to proceed to one implementation plan. The following are accepted implementation directions, not existing feature behavior, an executed benchmark or authorization to code in this discussion. Concrete SQL/helper/DDL compatibility and verification criteria remain explicit work for that plan.

#### 1. Writer Lock Order And Transaction Boundaries

Use one consistent writer acquisition direction, taking only the records/domains actually needed:

```text
Existing Draft planning header, when applicable
  -> affected SO headers in ascending ID order
  -> affected SO lines in consistent ID order
  -> required mutable Product Master records in consistent ID order
  -> Yard Candidate
  -> Yard Configuration
  -> required Resource/Lane configuration records in consistent ID order
  -> sequence keys in consistent order
```

- Existing SO updates lock header before items; Yard Save locks Candidate before Configuration; Resource publication locks Candidate before Resource mutation. The planning writer must respect those protocols rather than introduce reverse acquisition. Existing-Draft Save/Process/Delete coordinate on the planning header. Direct Create has no existing Draft row to lock; do not invent a placeholder row or acquire numbering early solely to simulate that lock.
- Lock targeted records with indexed PK/FK lookups and bounded batches. Skip domains the operation does not use; a Yard-only writer does not need SO locks. Do not lock whole tables or add cross-planning Lane booking/reservation. A temporary database lock is not a persistent production booking.
- Re-read authoritative mutable status/quantity/configuration using current/locking reads after acquiring the required locks. A previous GET/preliminary read or an older repeatable-read snapshot is not authoritative merely because another row was subsequently locked. Reuse transaction-aware helpers where suitable; do not blindly reuse ordinary read helpers for a required current read.
- Perform structural validation, normalization and safe preliminary calculations outside the transaction. Keep authoritative eligibility checks and atomic writes inside; use bulk persistence. No BC/network/queue wait is allowed while holding these writer locks. Validate before reserving numbers; release locks promptly on commit/rollback.
- The accepted existing SO worker fix follows SO -> matching outbox for local finalization; its earlier outbox claim remains a separate short transaction. This does not merge BC HTTP calls into the finalization transaction or redesign unrelated worker flows.
- Consistent ordering reduces circular waits; it does not prove zero deadlocks/timeouts. Review generated/raw SQL, index/implicit FK lock behavior and every affected writer's overlap before coding that path. On DB deadlock/failure, roll back the whole transaction; a Process retry reuses its operation key and resolves committed success under the existing replay contract. Do not resume individual statements inside a failed transaction or blindly repeat external BC work.
- No worker/Redis lock is required specifically to solve this lock-order concern. Writer overlap/deadlock/lock-wait/pool-wait evidence remains Pending and owner-run.

#### 2. Batched Number Reservation And Synchronous Local Process

- Reuse tb_sequence. Add a scoped multi-key range-reservation helper while retaining existing single-key helpers for their current callers. Group required bundle counts by trusted item code in memory, sort canonical sequence keys consistently and reserve all required ranges in bounded chunks inside the Process transaction.
- Compatibility review: tb_sequence.name is VARCHAR(50). Use separate internal bundle sequence key pp_bundle:<trusted itemCode>, period 0. Prefix length 10 plus the accepted Process itemCode ceiling of 33 is at most 43 characters. Keep QR's existing bundle_code:<ItemId> namespace/callers intact; do not widen the sequence table merely to accommodate an unnecessarily long prefix.
- Target a multi-row atomic upsert plus one batch SELECT of final values per chunk. Read each key's result under the same transaction/connection, then derive its contiguous range; one LAST_INSERT_ID() value cannot represent all keys. Do not call the two-query single-key helper separately for up to 100 item codes or issue writes per bundle. Exact SQL/chunk size/key/collation compatibility remains technical implementation review, not a fixed two-query promise for the whole endpoint.
- Example: item A ending at 120 needs 10 -> 121-130; item B ending at 40 needs 5 -> 41-45. The sequence row locks remain held until commit; another compliant reservation cannot consume the same committed range. This is an illustrative example, not a DB test.
- Keep planning-month and bundle sequence acquisition compatible with the common ordering; do not reserve planning numbering before earlier domain locks just because code is required for insertion. Existing Draft code remains unchanged. Planning monthly numbering and the separate per-item, non-monthly bundle namespace retain their agreed formats/limits.
- Bundle counter exhaustion above 9999, invalid code length or any write failure rolls back the entire local Process including sequence increments, allocations, bundle rows, counters and status. Successfully committed codes are not reissued; same-operation replay returns the existing codes rather than reserving again. No new sequence table, index, dependency, Redis reservation or queue is approved.
- Baseline Save Draft and local Process remain synchronous. Reserve codes and bulk-create planning bundle records as part of the same atomic Process; do not mark Processed and fill missing bundles afterward. Record creation stores references/code/PCS and does not render QR images/PDFs or post BC.
- Owner allows workers when justified, but there is no measured requirement to move this bounded local Process to one now. If later evidence requires asynchronous execution, separately review the accepted/job/status/polling/error API contract before changing it. The unit would be one whole planning Process job with the same atomicity/idempotency, not independently committed numbering/bundle subjobs. Counter ownership changes on successful Process commit, not enqueue. Do not raise global timeout settings to retain synchronous behavior.

#### 3. Exact Arithmetic And Individual-Capacity Auto Lane

Arithmetic:

- Use integer mm for lengths, capacity and usage; for example 10.125 m converts to integer 10125 mm. Parse capacity's decimal-meter precision explicitly. Usage is lengthMm * PCS; validate safe-integer/storage bounds for source and aggregate fields.
- Use native BigInt/scaled-integer arithmetic for volume without a new package. Parse DB DECIMAL inputs as exact strings/scaled integers rather than first losing precision through floating Number conversion. Preserve the agreed dry-weight/width/length/PCS/density formula and perform exact intermediate multiplication/division before the single final source normalization.
- Compatibility review: BE tsconfig targets ES2016, declared runtime is Node >=22.19.0 and installed Node types reference ES2020. Use BigInt(...) constructors instead of literals such as 0n/1n; retain the global compiler target. Owner build verifies the actual implementation; source/type availability is not build PASS. FE already targets ES2022. No package/global target upgrade is authorized by this arithmetic choice.
- Normalize each source volume once with HALF_UP to six fractional digits, e.g. 0.1234564 -> 0.123456 and 0.1234565 -> 0.123457. Sum those normalized source values for the header, not two-decimal UI values. Compare source/header results against DECIMAL(16,6) bounds and reject overflow; never clamp, truncate or convert overflow to unavailable/Partial.
- BigInt is internal only. Serialize volume as a fixed six-decimal string/null and other fields as their agreed checked numeric/string types; do not expose raw BigInt to JSON. FE displays volume to two decimals. Preserve zero vs null and confirmed vs estimated density: missing confirmed density may use labeled 1000 only as an estimate, keeps volume PARTIAL, allows otherwise valid Draft and blocks Process.

Auto Lane:

- Keep Auto Bundle's existing max/min-target/remainder rules. Regular groups remain thickness + diameter; one physical Lane belongs to only one group within a planning. A source may span Lanes through whole bundles.
- FE preview uses a small best-fit-decreasing helper with each selected Lane's own integer-mm capacity. The existing prototype call uses uniform capacity and is a UX/rule reference, not a ready real allocator. No new dependency or packing worker is required.
- Sort regular bundles by usage descending. Equal usage uses stable source identity and local bundle ordinal as tie-breakers; do not introduce a persisted Source display-order column or random tie ordering. For each bundle, choose a compatible selected Lane that fits and leaves the smallest remaining capacity; equal fits use Lane code then BcResourceId. Define the comparator consistently in the helper and keep it repeatable for the same input.
- Example: capacities A=10000 and B=14000 mm, bundles 8000/6000/6000 -> 8000 on A (2000 left), then both 6000 on B (2000 left). This is explanation arithmetic, not a runtime result. At 1000 bundles/100 selected Lanes the straightforward candidate loop is at most approximately 100000 checks in memory, excluding sorting/other validation; it is not a timing guarantee.
- Do not split a bundle during Auto Lane. Preserve unallocated bundles with a clear reason when no fit exists; the user adjusts inputs/Lane choices through the existing flow. The greedy algorithm does not guarantee finding every feasible packing combination; no exhaustive search/solver is added.
- Save Draft and Process both require all regular bundles allocated under the complete-Draft rules. Remove unused selected Lanes from Summary/submission/persistence. Apply Extra only against the regular result and its existing positive-balance/at-most-10-percent/group/fit rules; keep physical origin Lane identity. No automatic booking across planning records is introduced.
- BE validates submitted source quantities, bundle division/group/placement, Yard/Lane identity/current eligibility/capacity, Extra and conservation rules, computes accepted snapshots/summaries and persists atomically. It need not repack to reproduce FE's exact greedy arrangement. Preview results do not authorize a write or override current master/SO validation.

#### Evidence And Next Action

Design direction/source review is complete for these three points; no SQL/helper/allocator is implemented by this record. Exact chunk SQL, deterministic comparator details, FK types/collations, overflow boundaries and integration with existing writers must be explicit implementation-plan outputs/review gates. Correctness, boundary, idempotency/retry, writer overlap, read snapshot, query plan/latency and lock/pool-wait verification remain Pending; no existing foundation/Yard PASS is inherited.

The former implementation plan's batches and acceptance were consolidated into
this checkpoint, the README and canonical live checklists. Preserve owner-run
lifecycle boundaries and verified-LOCAL evidence rules. Uncertain-result BC
recovery, planning BC posting, operational QR/printing/stock and unrelated
refactors remain outside scope.

Only this checkpoint changes. No application source/model/migration, implementation plan, automated test/build/generator/server lifecycle, fixture, live API/DB/BC/Redis access, stage or commit is included. Source availability/design readiness is not an executed application test or performance PASS.

### Scoped Source Findings And Dependencies

These findings come from the scoped source reviews recorded in this discussion; they are not new runtime verification.

| Area | Source/reference and consequence |
|---|---|
| SO foundation | `src/models/OrderItemModel.ts` and `src/usecases/order/UpdateOrderUseCase.ts` already provide the counter and preservation guards. The real allocating writer remains to be designed. Existing ordered/fulfillment fields retain their meanings. |
| Deprecated delivery scope note | `src/routes/v1/OrderRouter.ts` still registers delivery transitions; `MarkOnDeliveryUseCase` is deprecated but calls the transition helper using APPROVE_ADMIN. Hidden UI actions/deprecation do not disable the route. Owner confirms this legacy flow is unused and requests a note only: preserve it outside scope, without planning-specific workarounds or changing its behavior. Source inspection only; no live endpoint/security verification was performed. |
| Yard dependency | Topic 5 and the [Yard guide](yard-configuration.md) own the real model/API and current implementation/evidence. Planning must consume real configured Lane identities/capacities and revalidate authoritative mutable facts when processing; List/Detail live-read responses are not a concurrency guarantee. Production Planning closure/cutover is separate. |
| Prototype allocator | FE `app/lib/production-plan-demo-lanes.ts` still uses uniform Yard capacity; the Agreed Final Technical Review above approves individual-capacity best-fit placement and stable ordering. The demo guard is 5000 bundles; the real initial bound is 1000. No allocator/prototype code is changed by recording. |
| Prototype remaining and Monitor | FE `app/routes/_dashboard.inventories.production-plan-demo/planning-state.ts` uses simulated remaining fixtures. `app/lib/sales-order-planning-monitor-preview.ts` aggregates shared Processed samples. Topic 6 records approved firstConfirmedAt/legacy, existing SO worker local-finalization and List/Overview/Lines read contracts; all remain unimplemented. |

### Open Questions And Proposals

- Core endpoint and final technical design discussions are complete for the agreed scope. Topic 6 and the Agreed Final Technical Review own the accepted Monitor, lock, batch-sequence, arithmetic, allocator and synchronous local Process directions. Only Monitor Lines adds a short snapshot read transaction; planning readers and Monitor List/Overview remain without read transactions. Exact SQL/chunks/helper/comparator integration, parent-compatible DDL, concrete locale/constants and verification evidence are outputs/gates for one subsequent implementation plan, not reasons to treat unimplemented work as PASS. Runtime lock/transaction/performance verification remains pending; uncertain-result BC recovery remains separate. No implementation plan or code is created by this record.

### Execution And Evidence Boundary

This recording changes this checkpoint only. No application source, migration, generator, test, API/DB/Redis/BC operation or fixture is executed. Existing owner-reported results and accepted Deferred cases remain scoped to their recorded revisions; they do not verify the future Production Planning writer or the latest density-estimate behavior. Preserve staged/unstaged work and the retained SO 67 synthetic-outbox restriction.

## Current Stage: Product Master, SO, Dropdowns And Permissions

Foundation is implemented. Its only new column is server-owned unsigned integer
`tb_order_item.qtyProductionPlanned`, NOT NULL/default zero, initialized independently
for new/SPLIT lines and preserved on retained rows. Remaining is derived; no master
parameter columns, RBAC schema, new index or real planning tables/actions were added.
Current test SO data needs no historical allocation backfill or blanket reset.

| Surface | Authoritative current reference |
|---|---|
| Product Master detail parameters | [Product Master guide](../item/product-master-item.md#detail-production-parameters); Detail/Edit share disabled parameter displays in Panel Configuration. List/Add and write contracts remain unchanged. |
| SO full edit, locked fields, snapshots, flags and separate shipping PATCH | [Edit guide](../order/cancel-edit/edit-order-flow.md) and [column lifecycle](../order/cancel-edit/order-column-lifecycle.md). Confirmed customer full edit is always rejected, including legacy allowances; internal changes are limited to shipping, delivery dates and lorry crane. |
| Allow / Cancel | Existing visibility is retained, but Allow grants are rejected; Cancel enforces internal/status/history/allocation guards. [Cancel guide](../order/cancel-edit/cancel-order-flow.md). No BC reversal or counter release. |
| SO contexts, nullable metadata and shared-response exclusion | [Foundation reads](README.md#implemented-product-master--so-foundation) and the [supporting read reference](README.md#supporting-planning-reads). |

### Module Permissions

| INTERNAL permission | Future-module action ownership |
|---|---|
| `inventory.production_planning.read` | List/detail and supporting data within the access contract. |
| `inventory.production_planning.create` | New planning: Save Draft or direct Process. |
| `inventory.production_planning.update` | Edit/save Draft or Process an existing Draft. |
| `inventory.production_planning.delete` | Delete Draft only. |

Each write implies read; there is no separate Process/prototype permission. Status
and dependency guards remain authoritative. Existing QR permission codes stay
intact. The prototype now consumes planning page/action permissions as documented
in its current Scope; dropdown internal audience remains independent of module
permissions. Registry sync and specific QA-role verification are evidence in the
handoff, not proof of adoption by every business role.

### Deferred Real Planning Reference

The owner supplied a newer prototype-thread handoff with Draft/Processed semantics and then explicitly retained the foundation-only stage. Keep this as the future-module direction; it does not authorize planning schema or writer implementation now. The earlier no-Draft/direct-create-only assumption must not be treated as the final real-module contract.

Owner-relayed PM update, 18 November 2026: when any regular or Extra source volume cannot be calculated, or the combined volume is Partial, only Draft is allowed. Process requires complete concrete volume for every source. Draft still requires all other source/date/quantity/allocation checks. Missing density remains null. The FE prototype disables Process Planning, explains the reason and guards the action handler. Main retains ownership of authoritative backend validation when the real module is implemented. This feedback supersedes the earlier open question about processing with missing density.

#### Density Estimate And Process Eligibility — 20 November 2026

Owner-relayed PM direction and owner clarification: when configured density is missing, use **1000 kg/m³ as an estimate for planning volume calculation**. Preserve the missing configured value as null and visibly distinguish the default/estimated density from confirmed configuration; do not persist the fallback as a confirmed master value.

- Apply this distinction to regular and Extra sources. If any included source uses the default estimate, the combined volume remains **Partial**, even when all estimated numeric volumes can be calculated. A numeric result alone does not establish Process eligibility.
- **Save Draft remains allowed** if all other source/date/quantity/bundle/allocation validations pass. The owner clarified that the submission restriction applies to **Process only**.
- **Process is blocked** while any source relies on an estimated density or has unavailable volume inputs. FE must explain/disable the action; the future real BE writer must enforce the same rule against authoritative inputs.
- Other missing/invalid calculation inputs remain subject to their existing validation; default density does not make an otherwise unavailable volume valid.
- This supersedes the earlier no-density-fallback calculation direction for planning estimates, while preserving null master/configuration semantics and the existing Process restriction. It is an approved future change, not a claim that current prototype/source or API contracts already implement the estimate. No application code, build/test or runtime verification is included in recording this decision.

- A complete Draft can be edited/deleted and does not reserve SO quantity. Draft processing goes through the edit form to Summary; direct Process of a new planning is also contemplated.
- Only Process commits SO allocation. It must revalidate remaining, prevent duplicate/racing processing, and commit allocation, counter increments and the Processed status atomically. Processed records are immutable even when update/delete permissions are present.
- The 20 November Production Planning clarification above defines Process as the business production point, using the existing planned counter and Processed status without a separate completion step. Operational QR/bundle creation, stock movement and BC posting remain deferred. The finalized concurrency/idempotency behavior, snapshots and HTTP contracts are recorded in the real Planning decisions above; historical pending statements do not reopen completed implementation.

## Topic 1: Product Master Production Parameters

Confirmed direction: reuse exact panel-type density and thickness min/max bundle
configuration, shown read-only on PANEL Detail and Edit in the shared Panel Configuration section (owner-approved display adjustment, 20 November 2026). Missing attributes/mappings and
ACCESSORY values are null, never zero/inferred density. The existing detail query
is sufficient; no extra query, BC call or writable Add/Edit parameter is required. Detail/Edit retain density information and its missing-value warning; Add is unchanged. Source is
[configuration/helpers](../../src/constants/AppConstants.ts) and the
[detail use case](../../src/usecases/productMaster/GetProductMasterUseCase.ts).
BC/import and manual creation both exist; not every master is proven BC-derived.
`dryWeightPerM2` is weight per area, not concrete density.

### Short Panels And Open Data Questions

- Real planning uses the same thickness-based min target/max for lengths below 500 mm; smaller remainders are allowed. Existing Create QR short-panel exemption is a separate unchanged rule.
- [Panel confirmation](panel-data-confirmation.md) owns missing Waterproof/UL density and unsupported prefixes. Do not invent confirmed density or sync mappings. The owner-approved 1000 kg/m³ default above is a planning estimate only; it does not resolve those missing configured mappings.
- Still clarify whether density is constant across dimensions/wiring, whether the six configured thicknesses cover operational needs, and whether later admin editing/configuration is required. No missing operational thickness is proven by the audit.
- Missing density versus Draft/Process follows the latest 20 November PM clarification above: Draft may use the labeled density estimate under the other validations; estimated/Partial volume still blocks Process. Every regular/Extra source requires confirmed density and calculable volume before Process.
- The owner PM image `worktrees/1793777712389.png` supports the four configured density groups/weight-to-volume example, but supplies no Waterproof/UL answer. Product Master has length bounds; actual Item/SO-line length determines applicable validation. Missing bundle ranges need explicit real-writer validation.

## Topic 2: SO Status Eligibility

Owner clarification, 16 November 2026: real planning selects currently confirmed
SOs only. Prototype any-status reads were enabled for testing because confirmation
connects to BC; this does not broaden real eligibility. Implemented SO contexts
require authenticated internal scope from trusted auth/CustomerId, not role names
or request flags, with no additional module-permission lookup.

Generic lookup is preserved. Real context filters confirmed parents before LIMIT,
rejects conflicting status filters with 422 and direct-ID non-confirmed line reads
with 400. Prototype SO requests/query keys use `PRODUCTION_PLANNING_PROTOTYPE`;
product dropdown retains `PRODUCTION_PLANNING`. Planning lines expose ordered,
committed and derived remaining PCS; headers have no quantities. Zero remaining
is returned, without a new exhausted-order filter. Error keys/envelopes are settled
in the foundation reads and matching locales.

### Remaining Real-Module Read And Write Considerations

- Revalidate persisted SO status, source identity and remaining at Process; cached selection/refresh and dropdown results are not a concurrency guarantee. Any later exhausted-order filtering needs an explicit contract.
- Existing writes cap 50 combined SO rows; the FE line request is bounded to 50 with no continuation metadata. Legacy/imported orders above that bound are not established or excluded. Resolve completeness without silently dropping demand or removing limits.
- The 100-header/product option windows are search results, not complete datasets; do not fetch lines per option or infer eligibility totals from window length.
- Validate Without SO/Extra current product eligibility and technical rules server-side. Context alone does not enforce PANEL/PUBLISHED candidate filters. Missing/deleted masters or cached metadata must not silently pass write validation.
- SO volume uses saved width/dry-weight with current master thickness/diameter/panelType and configuration density. Preserve this provenance; historical metadata consistency remains a future question, not proof current values are wrong.
- Shared SO detail/list intentionally omit planning quantities. Any future progress view needs its own contract; QR/stock/qtyOut do not supply remaining-to-plan.

## Topic 3: SO Planning Quantity And Future Writer

The owner approved `qtyProductionPlanned` on `tb_order_item` on 16 November 2026.
It counts Processed/committed PANEL PCS, including already-produced portions of those
commitments. Under the 20 November Production Planning clarification, Processed quantity
is considered production by the business; this counter does not independently
measure physical completion, Stock In or fulfillment. ACCESSORY stays zero.
Derive remaining as `quantity - qtyProductionPlanned`, with invariant
`0 <= qtyProductionPlanned <= quantity`. Do not persist redundant remaining,
planned flags/header totals, use decimal/string quantities or add a counter index
for primary-key/OrderId reads. Source allocation detail must live in the future
planning module; the counter is its read-efficient summary, not its replacement.

Existing create/update compatibility assignments (`qtyOut`, `fulfillmentStatus`,
`isFulfilled`) retain their meanings. BC approval/retry, Item binding, replacement
claims and legacy order-linked Stock Out do not allocate/release planning. Existing
deprecated routes can remain callable. Production dates are not delivery dates;
print/reports continue to use their existing ordered quantities. Current lifecycle
and preservation rules are in the column/edit/cancel guides above.

The 17 November current-confirmed restriction supersedes the earlier suggestion
that allocated quantity could increase: confirmed technical fields are locked
even at zero commitment. At another permitted status, allocated removal/identity
replacement or quantity below commitment fails before destructive reconciliation.
New rows start at zero; retained counters/bindings stay server-owned. Full customer
edit and Allow cannot reopen confirmed approval, including legacy/test records
without BC history/planning. All BC-history states, including failures, still
participate in applicable dependency guards; failure does not prove no BC write.

### Future Process Lock And Idempotency Guidance

These are design inputs, not an implemented writer or executed schema/index changes. Production Planning's six-table design and agreed Create contract above own the subsequent decisions; final physical DDL review remains open.

- Process must revalidate confirmed/PANEL status and remaining, then atomically persist allocations, increment counters and mark Processed. Draft reserves nothing. Production Planning's finalized Process controls and Agreed Create Planning Contract above own the approved replay and Create HTTP behavior; other endpoint contracts remain for subsequent discussion.
- Coordinate with SO edits/cancel using header-before-line locking or an equivalent authoritative atomic protocol. For multiple SOs, sort headers by numeric OrderId and target lines by OrderId/id. Recheck mutable status/eligibility after locks; a preliminary read cannot decide the outcome.
- Load only bounded target PANEL lines/columns (identity, product/hash/category/length, ordered and committed PCS). Validate duplicate/missing IDs. Check product metadata outside long transactions where possible and authoritative mutable facts inside them.
- Prefer bulk allocation persistence and conditional bounded counter updates with affected-row checks, avoiding per-line write loops and repeated detail aggregation. Exact query counts depend on the deferred schema.
- Production Planning subsequently finalized a durable DB-unique Process key: identical committed retries return the existing success, while key reuse with different content conflicts without a second increment. The later Agreed Create Planning Contract supersedes the earlier no-preflight suggestion: recognize a committed replay before mutable business validation and resolve concurrent attempts using the DB backstop. Key transport, normalized hash, Create responses and existing-Draft PUT/DELETE contracts are agreed above; exact cross-domain writer locks/SQL remain for final review.
- Reuse model/query helpers accepting the transaction rather than calling use cases from use cases. SO ordinary reconciliation already reads locked counters; avoid another counter query. Allow rejects confirmed from the locked header without unnecessary PANEL/history reads. Keep existing claims, processing, ownership/project and BC history guards.
- Actual produced events, any future release/correction mechanism and historical linkage remain separate decisions. Existing QR, stock, claims or BC retry must not become implicit counter writers.

## Other Topics — Not Yet Decided

- The Agreed Final Technical Review above closes writer lock/batch/arithmetic/allocator design direction. Exact SQL/helper/chunk/comparator integration, parent-compatible DDL and BE/FE/worker dependency execution/verification remain outputs and gates of the subsequent single implementation plan. Endpoint contracts and numeric transport are agreed; this does not certify concrete implementation or runtime performance. Every retained-graph Save/Process advances version atomically; DELETE removes the whole Draft under its version/header-lock protocol.
- Any separately requested physical-completion/partial-completion event or correction/release mechanism beyond Process, outside the current scope.
- Real planning allocator integration with the approved Yard model, individual capacities and resource bounds; Yard ownership/configuration and user-managed booking rules are already decided in Topic 5/Production Planning.
- QR generation, printing, inventory, adjustment, undo and historical-data linkage.

The current business production point is Process as clarified under Production Planning. Its six-table design direction and Create contract are recorded above, with remaining physical DDL/writer review explicit. No separate physical-completion event or BC integration contract is approved by these local decisions. Historical impact-map questions about later production events/corrections do not add another required step to the current scope.

### Cross-Module Impact Map For Later Scope Decisions

Consolidated on 18 November 2026 from the 15 November workspace scope TXT. This
preserves relevant audit context and discussion questions, not approved features,
current runtime verification or an implementation checklist. Later decisions in
this checkpoint supersede the original baseline.

| Area | Preserved boundary and remaining decision |
|---|---|
| Product Master / Item | Reuse existing masters/dimensions/length rules. Foundation detail parameters are implemented; editable density/bundle configuration is a separate scope. Missing density/prefix answers and the agreed short-panel rule belong to [panel confirmation](panel-data-confirmation.md). |
| Yard / Lane | Topic 5 owns the approved real Yard persistence, precision, availability/configuration and stale-save contracts; retain its separate implementation/evidence ledger. Planning still needs the individual-capacity allocator/read integration. Booking/date/shift conflicts are user-managed; the old conditional automatic-booking suggestion adds no requirement. |
| Real planning | Reuse the multi-SO/partial, Without SO and Extra UX. Production Planning above owns approved Draft Edit/reset, Process controls, empty-Lane handling, local PO grouping and minimal snapshots. Physical persistence, numbering, bounded read/write and HTTP contracts remain to be designed. Processed has no cancel/release action in this scope. A separate local Production Order module is not automatically required. |
| SO quantity and progress | Foundation commits/remaining and SO guards are documented above. Preserve source-line identity: retained OrderItem IDs can survive ordinary snapshot edits, while product/length replacement can insert a new row. Process is the agreed business production point. qtyOut and compatibility fulfillment flags retain their separate meanings. |
| Actual production recording | Production Planning defines Process as the business production point without a separate completion action/counter. Any later independent physical-completion, partial-completion or corrections/reversal model needs a new scope decision. QR/Stock In and replacement claims do not implicitly write or release planning quantity. |
| QR / bundle / printing | Decide creation timing, source/lane relationships, regeneration/idempotency and treatment after a plan change. The audited QR Batch flow represents one Item and has no new SO-line/lane relationship from foundation. Reuse existing numbering/PDF worker only after agreeing the contract; local planning must not invoke an existing BC-posting writer implicitly. |
| Scan QR | Existing bundle scan is a lookup, not a completed-production record. Decide whether plan/SO/lane metadata and action eligibility are required while preserving existing API consumers. Keep lookup, actual production and stock movements distinct. |
| Stock In / Out | Decide whether Stock In participates in actual production and how re-IN avoids double counting. Preserve bundle/movement/cached Item balance consistency. The audited active Stock Out is a manual movement without SO fulfillment linkage; adding such linkage needs its own decision. |
| Adjustment | Define source/result traceability for repacking/recutting, crushing/waste/invalid-bundle effects, possible replacement production and whether commitments remain or release. Avoid counting source and result as two production completions. Invalidating a bundle does not implicitly restore remaining-to-plan. |
| Undo movement | Decide whether undo corrects stock alone or also an explicitly defined production event. Preserve original history and eligibility; undo does not implicitly release planning quantity or reverse BC posting. |
| Reporting / traceability | Topic 6 owns the agreed Sales Order planning-allocation Monitor scope. Actual production views, SO → Plan → Lane → Bundle tracing beyond that scope, lane utilization and production history remain separate decisions. Existing Stock Report Planned refers to QR Batch creation. Preserve Scan History as IN/OUT activity history; report changes remain conditional. |
| Access / history / API | The four foundation planning permissions and Draft/Processed action ownership are recorded above. Define any future production-record/correction access separately, retain actor/time audit, enforce BE authorization and align Swagger/SDK/FE without widening unrelated permissions. |
| Navigation / coexistence | Preserve existing QR access and data. Prototype navigation is documented in the [current feature reference](README.md); coexistence or retirement when the real module arrives needs an explicit transition decision. |
| Historical data | Old QR/Stock In records have no new SO-line/plan relationship from this scope. Confirm how real-module progress starts and whether any historical linkage is needed. No automatic relationship backfill or counter reset is authorized. |

Initial real-module work remains local-only without new BC posting. These topics
do not authorize changes to QR, stock, adjustment, undo or unrelated workers, add
indexes without query evidence, or relax owner-run command and live-target
guardrails. The later Topic 6 decision is a scoped exception for the existing SO
worker timestamp/local-finalization fix only; it does not authorize new planning
BC posting or implementation during this discussion.

## Topic 4: Prototype List And Detail Scope — Agreed Preview Scope

The next working goal is a read-only List and Detail prototype for the new Production Planning module. The prototype uses sample data shaped like the intended local module and does not create planning records or change SO counters.

The prototype may include Yard and Lane using the existing FE dummy data:

| Yard | Name | Lane count | Dummy lane capacity |
|---|---|---:|---:|
| `M1` | Manual Yard 1 | 20 | 100,000 mm per lane |
| `M2` | Manual Yard 2 | 32 | 100,000 mm per lane |
| `A1` | Automatic Yard 1 | 1 | 100,000 mm per lane |

Lane codes follow the current FE helper. `M1` produces `M1-01` through `M1-20`, `M2` produces `M2-01` through `M2-32`, and `A1` produces `A1-00`.

Prototype planning detail should be able to display:

- selected yard code and name;
- selected lane codes;
- lane capacity, used length and balance;
- lane group thickness and diameter;
- bundles assigned to each lane, including PCS and usage in mm;
- unallocated bundle reason when applicable;
- extra item lane code when the existing prototype source is retained.

These Yard/Lane values are display and interaction fixtures. They are not an authoritative master, BC resource mapping or production capacity rule. Topic 5 now records the approved real Yard Configuration/Resource sync design; connecting that real master to the planning allocator remains future scope.

The owner agreed that the first prototype supports all existing source types: `SO`, `WITHOUT_SO` and `EXTRA`. The source type is required for traceability. SO sources carry `OrderId`, `orderCode` and `OrderItemId`. WITHOUT_SO sources carry the selected Product Master and generated length/item identity. EXTRA sources carry the selected Product Master, generated length/item identity and assigned `laneCode`. Shared product snapshots, `plannedQty`, bundle data and technical calculation fields remain available according to the source type.

The preview uses dummy fixture values for planning code, createdBy, createdAt and totals. The implementation may finalize exact labels, pagination threshold and menu route while preserving this scope. The existing prototype provides UX rules that should be carried into the preview where applicable:

- use the Production Due Date concept and Singapore business date formatting;
- show regular and Extra totals separately when Extra rows exist;
- count each Extra row as one extra bundle and retain its lane code;
- show `Unavailable` for a source with missing volume input and `Incomplete` for a combined volume total with unavailable sources;
- retain regular bundle allocation completeness and show unallocated reasons `OVERSIZED` or `NO_LANE`;
- display selected Yard and Lane as sample data with a visible sample indication;
- keep source snapshots stable in the fixture so the detail view represents the planning result at creation time.

The preview also needs a concrete fixture contract for `planningCode`, `createdBy`, `createdAt`, source summaries, totals, bundle summaries and lane allocations. These are UI/data-shape decisions for the preview and do not approve real persistence or the authoritative Yard/Lane model.

### List And Detail UI

The List preview shows bounded planning summaries:

- Planning Code;
- Production Due Date;
- source summary for `SO`, `WITHOUT_SO` and `EXTRA`;
- Yard and Lane count;
- regular PO group count and shared Extra PO indicator;
- total PCS, bundle count, total length and volume state;
- QR state;
- created by, created at and Detail action.

List filters cover planning code/SO search, Production Due Date, source type, Yard and Created By. The List does not load source rows, bundles, QR codes or per-Lane data.

The Detail preview uses tabs or collapsible sections:

- Overview with planning information, totals, source summary, PO count, Lane count and QR/BC summary;
- Sources with source type, SO/source reference, product, length, `plannedQty`, bundle count, Lane and volume;
- PO & Yard/Lane with regular PO groups per Lane and one shared Extra PO group;
- Bundles with Planning Bundle ID, source, product, length, PCS, Yard, Lane, PO group, usage and QR state;
- QR with `Not Generated` summary and future batch/bundle counters.

Planning Bundle is a local planning allocation result. It is distinct from an existing QR Bundle. The prototype does not call QR endpoints per Lane or bundle and does not render actual QR codes.

### PO Grouping For Preview

- One regular PO group is shown per Lane allocation.
- All Extra items in one planning are shown under one shared Extra PO group.
- Extra bundle rows retain their originating `laneCode` inside the shared group.
- BC PO number and posting status are not populated. The preview may label the grouping as intended or `Not sent to BC`.

### Prototype Boundary

- The preview is read-only and uses dummy data shaped like the intended local response.
- It does not create planning records, update `qtyProductionPlanned`, call BC, create QR batches, update stock or invoke Worker jobs.
- The new menu and route are separate from the existing QR Generator flow. Exact route naming is an implementation detail for the FE preview.
- Large bundle/QR views may use a bounded summary and a child view with pagination. FE must not issue a request per PO, Lane, bundle or QR code.

## Topic 5: Yard Configuration Prototype - 18 November 2026

Reading precedence: implemented behavior and source routing now belong to the [permanent Yard guide](yard-configuration.md); [LOCAL evidence](../smoke-test/yard-configuration-resource-sync-local-live-testing.md) owns verification, retained fixtures and residual coverage. Topic 5 preserves dated design rationale and future planning integration decisions. Earlier prototype-only/not-implemented/pending statements describe their recorded stage, not current delivery status.

Execution tracking: main accepted the final Production Planning BE/worker/FE handoff and closed C2 on 21 November 2026; see the [main acceptance receipt](../smoke-test/yard-configuration-resource-sync-local-live-testing.md#main-thread-acceptance---21-november-2026). The evidence checklist retains owner command results, runtime observations and remaining C1 coverage, including NOT RUN/DEFERRED distinctions. Latest env restoration/restart/build completion is Owner-reported. This is not full-matrix PASS or production acceptance. Shared/untracked reference packaging remains main-owned as recorded in the receipt; no new planning/Monitor implementation is authorized.

Implementation clarification: the Resource publication guard uses LastPublishedRunId/run-ID comparison, not captured-baseline snapshot comparison from the earlier proposal below. Atomic initial canonical-run creation during overlapping stalled scheduled execution remains owner-accepted Deferred. Use the permanent guide for current queue, API, permission and query boundaries.

### Ownership And Status

This section preserves owner/PM decisions and dated Yard design/prototype history. The permanent Yard guide owns implemented API/DB/worker behavior; the LOCAL checklist owns verification and finalization status. Future planning integration decisions remain active here. This does not expand the Product Master/SO foundation scope or connect the planning simulation to the persisted Yard master.

Yard Configuration groups production lane resources, sets lane capacity and controls which configured Yards are offered for new planning. It is not a booking/scheduling engine and does not create BC resources or post to BC.

### Resource Sync Separation And PO Pull Deactivation - 19 November 2026

Historical discussion status (at the recorded design stage): owner-approved Production Planning discussion decision; not implemented or runtime-verified. This records the agreed scope and deactivation direction, not an implementation plan or authorization to run deployment/Redis operations.

- Separate BC Resource pull from the existing combined Released Production Order pull. Backend schedules/enqueues the standalone Resource job; the integration worker reads Resources from the BC Production company and maintains the local reference data.
- Standalone Resource sync continues serving both Yard candidates and the existing Actual Resource dropdown. Yard-specific eligibility must not narrow the shared Resource mirror or implicitly change QR Resource choices. The lifecycle and final consolidation below record the agreed queue/API names, schedule, sync permission and successful-snapshot behavior.
- Deactivate full Released Production Order header/line pull through every trigger: automatic scheduling, the manual API and Log Center pull retry. This retires execution of the full pull while retaining its source code and dependencies; deletion of the hidden old PO-selection capability is separate cleanup scope.
- Globally pause `BC_PROD_ORDER_PULL_SYNC` using the existing queue-control pattern. Disable registration/upsert of `bc-prod-order-pull-daily` and remove that scheduler's persisted Redis definition with `removeJobScheduler`; retain its source code. Removing a source registration alone does not remove an existing Redis scheduler.
- Disable the worker registration for this queue while retaining the handler and shared helpers. Global pause protects the transition while older worker instances may still exist; manual enqueue and pull retry must also be disabled in backend.
- Preserve remaining queued jobs for inspection and retain existing history. Do not drain, clean or obliterate the queue as part of this scope. A paused queue does not abort an active job: allow it to finish or fail, and consider deactivation complete only after no job remains active and all backend/worker instances use the disabled behavior.
- Keep `BC_PUSH_OUTBOX` active. Existing Production Order creation, its targeted BC readback, SO Staging and Stock In Production Entry remain operational. Targeted readback of the newly created PO is separate from full PO pull and still uses shared PO mapping/persistence helpers.
- Preserve PO reference tables, historical data, QR Batch snapshots and helper dependencies. Existing QR creation, printing and Stock In/Out flows remain within their current contracts; Yard work does not authorize changes to these writers or BC posting behavior.
- No code, configuration, queue, scheduler or runtime state was changed by this discussion record. Build/test/migration/generator/server lifecycle remain owner-run; live API/DB/Redis access and new fixtures require the existing authorization and target-verification guardrails.

### Resource Grouping And Membership

- Owner-approved Production Planning decision, 19 November 2026: persist Yard candidates in a dedicated table maintained by the Resource sync worker. Reuse `tb_bc_resources` as the Lane reference source and relate eligible Resources to their candidate header. This supersedes the earlier discussion suggestion to calculate candidate grouping only when serving a dropdown. The agreed physical schema is recorded below; no candidate table, relationship or API is implemented by this discussion record.
- Candidate data and business configuration have separate ownership. The worker maintains candidate identity, suggested name, available Lane count and availability. Admin Save creates/updates the related Yard configuration with its saved name, individual Lane capacities and local Active/Inactive status. Discovering a candidate does not create a business configuration, and sync must not overwrite admin-owned fields. Representative-name fallback is agreed under Name, Capacity And Status below. The sync-control and safe-write sections below record the agreed publication design; implementation remains pending.
- BE dropdowns read available, unconfigured candidate headers; the selected candidate supplies its eligible Resource/Lane list. Use bounded reads without a query per candidate. Candidate headers that lose all eligible Lanes remain available as historical references but are unavailable for new selection. Missing/returning behavior follows the approved lifecycle below; the version-based transition storage is agreed below.
- The known BC actJGPResources contract supplies no, name and name2, not an authoritative Yard entity, Yard name, lane count or capacity. Prefix grouping is an E-Ordering rule.
- Owner approved dynamic eligibility for the code families `M<number>-<number>` and `A<number>-<number>`, including Lane suffix `00`. A future Resource such as `M4-01` automatically supplies candidate M4 without an application whitelist change; the admin still configures it explicitly. Eligibility uses the latest successful Resource snapshot, with publication semantics agreed in the sync-control and safe-write sections below. Prototype M1-M3/A1-A3 sample filtering is not the real whitelist.
- Group eligible Resource codes by the part before the hyphen. Example: M2-01 and M2-03 belong to Yard candidate M2 and retain their complete codes as Lane identities.
- Count actual eligible records, not the largest numeric suffix; that example has two lanes, not three. Historical counts such as M1=20, M2=32 and M3=13 are observations, not fixed business constants.
- BC Resource grouping provides candidates; it does not automatically create configured Yards. List shows configurations explicitly created by the admin.
- Exclude BT-*, G-* and other formats from Yard candidates in this scope. Continue mirroring the shared BC Resources for existing consumers; candidate eligibility must not narrow the Actual Resource choices used by existing QR flows. Additional code families require a separate business decision.
- All eligible lanes in the selected group are included when Create/Edit is saved. No subset selection, checkbox or Select All action is needed. This supersedes the earlier proposal to let admins pick some lanes.
- A refreshed resource snapshot does not by itself replace saved configuration rows. Latest availability is nevertheless overlaid immediately in List/Detail/Edit: Missing capacity is excluded and New/returning lanes may make the displayed total incomplete. Edit previews the latest group; Save applies full current membership and retains Missing rows as reset history, while Cancel leaves saved configuration unchanged. Example: saved M2 has 32 available lanes; BC later has 34; the two New lanes appear in the preview, but become configured only after capacity entry and Save. This prototype simulates snapshots; real sync/storage ownership follows the agreements below, with implementation pending.
- This is the agreed prototype interaction and intended configuration behavior, not an implemented DB synchronization contract. Handling removed/inactive resources already used in planning remains a real-implementation question below.

### Resource Sync Lifecycle And Read Reconciliation - 19 November 2026

Historical discussion status (at the recorded design stage): owner-approved Production Planning discussion direction; not implemented or runtime-verified. The agreed schema, API discussion contracts and concurrency/publication design are recorded below; implementation and Swagger/SDK freeze remain pending.

- Use one standalone Resource sync flow for the daily schedule and the manual Sync Resources action on Yard Configuration. Owner confirmed 03:00 Asia/Singapore / 02:00 Asia/Jakarta as the daily schedule. Backend enqueues; worker executes. Owner subsequently approved reusing `settings.system_setting.manage` for manual Sync and its operational status, following existing BC sync authorization; see Navigation And Permission Direction below.
- The subsequent queue/write review below supersedes the original strict one-queued-or-running proposal: use Resource-queue global concurrency 1 across worker instances; deduplicate manual triggers and reuse/report an existing queued/running operation. A schedule/manual collision may produce two sequential syncs. Retry identity and stale-publication behavior are agreed in the sync-control decision below; implementation remains pending.
- Publish a consistent Resource/candidate snapshot only after the complete BC pull and local application succeed. A failed attempt must not expose a partially updated snapshot or change availability based on incomplete input. Preserve the last fully successful snapshot, including candidate relationships and counts. Perform BC network requests outside the DB publication transaction and use bounded bulk writes; the sync-control and safe-write sections below define atomic publication.
- Owner explicitly confirmed that an empty Resource response is an anomaly/failed attempt: retain the previous successful snapshot instead of marking all Resources Missing. With no previous successful snapshot, report data as not yet available. Log failed attempts and expose the latest attempt result separately from the last successful sync time.
- After a successful snapshot, newly discovered eligible Lanes enter candidates; absent Lanes become unavailable; a candidate with zero available Lanes remains as a historical reference and is unavailable for new selection. Keep an availability-transition trace sufficient to recognize a previously configured Lane returning even if the admin never saved its Missing state. Returning Lanes require fresh capacity; sync does not overwrite saved business configuration or Processed planning snapshots.
- During sync, the worker compares BC input with the previous Resource/candidate state and records source availability transitions. During GET Edit/Detail, BE compares the current candidate children with saved configuration children and uses the transition trace to derive New, Configured, Missing from BC and Needs Configuration. GET does not write configuration; FE renders server-derived status. Version fields are agreed in the schema below; the shared Detail/Edit and final consolidation below define read shape and response enums.
- List shows the existing summary fields rather than four per-Lane status columns. Available Lanes comes from the worker-maintained candidate count. Effective Yard Capacity sums only available, validly configured Lanes; any available New/returning Lane without valid configuration makes the total Needs Configuration. Missing Lanes are excluded from count/capacity. Local Active/Inactive status remains admin-owned and separate from sync availability.
- Owner approved paginating the Yard header list first, then aggregating only configuration children for those page IDs with Resource eligibility/validity checks. Use a fixed set of queries for count, page headers joined to candidates, and one grouped COUNT/SUM query; skip aggregation for an empty page. Merge summaries in BE. No request/query per Yard or Lane, no full-detail fan-out, no raw payload loading and no GET writes. Owner-approved List revision on 20 November 2026: use live reads without a transaction, following existing List patterns. Count, page headers and capacity may briefly reflect different committed states during concurrent sync/Save; accept that display discrepancy until the next fetch. Retain Resource/configuration availability-version comparison. Owner subsequently approved the same live-read tradeoff for Detail/Edit on 20 November; writer transactions remain unchanged. Persisted capacity totals or extra cache are not required for the initial design; new indexes still require query evidence.

### Yard Persistence And Ownership Direction - 19 November 2026

Historical discussion status (at the recorded design stage): owner-approved Production Planning discussion direction; not implemented. Physical table/column names, keys, types and minimum indexes are agreed below. Migration implementation and transaction mechanisms remain pending.

- Use the existing BC Resource table plus four new tables: Yard candidate, Yard configuration header, Yard Lane configuration and the subsequently approved Resource sync-control table. BC Resources are the candidate's Lane children; do not add another Lane master that duplicates them.
- Each candidate has at most one Yard configuration. The configuration header references its candidate; each Lane configuration references its Yard configuration and the existing BC Resource. Worker owns candidate/source data; admin Save owns configuration data.
- Yard identity remains fixed after creation. Admin may edit the business name, local Active/Inactive status and individual Lane capacities. Use the agreed Resource/configuration version fields below to determine whether saved capacity remains valid after a Missing/returning transition.
- Save the header and all applicable Lane configuration changes atomically. Include the complete currently eligible group, not an admin-selected subset. New/returning Lanes become configured only after valid capacity entry and Save. Retain Missing configuration rows as history with null capacity on Save. GET and Cancel do not mutate saved configuration.
- Do not persist a separate Yard capacity total; derive effective capacity using the bounded read aggregation agreed above. This table direction does not authorize implementation of planning writers or changes to QR/Stock In/Out/BC flows.
- Owner approved stale-form protection: if another admin saves the same Yard after the form was loaded, reject the older Save to prevent overwrite. Also reject Save when the selected group's Lane membership/availability changes through New, Missing or returning transitions after form load; require review of fresh data. A sync with unchanged relevant Lane state must not invalidate the form merely because its sync timestamp changes. FE must explain the conflict and must not automatically discard entered values. Version markers are agreed below; conflict responses and atomic validation/write direction are agreed in the Create/Update and final consolidation sections below.

### Agreed Yard Schema And Minimum Indexes - 19 November 2026

Historical discussion status (at the recorded design stage): owner approved recording the reviewed schema; not implemented, migrated or runtime-verified. This is a schema decision, not an implementation plan. Subsequent sections record transaction/publication, atomic Save and final discussion contracts; implementation remains pending. Any concrete schema adjustment requires explicit review.

Conventions:

- Three Yard tables plus the subsequently approved Resource sync-control table below make four new tables in total, with two new columns on existing `tb_bc_resources`. Do not replace Resource data or change existing IDs.
- New-table PKs use application-generated UUID v7 in `CHAR(36)`. FK names use PascalCase; ordinary fields use camelCase.
- All four new tables include `createdAt DATETIME NOT NULL` and nullable `updatedAt DATETIME`, maintained automatically by the existing Sequelize timestamp pattern in UTC. No `deletedAt` is added.
- Yard configuration persists `CreatedByAccountId` only. It does not persist `UpdatedByAccountId`, `lastEditor`, or another last-update actor column; the authenticated actor remains request/authorization context, while `updatedAt` records the update time.
- All new FKs use `ON UPDATE CASCADE`, `ON DELETE RESTRICT` to retain source/configuration references. FK character types/collation must match their parent columns.
- A dash in the Default column means application-supplied, with no DB default. Include comments on all migration columns per repo rules.

**`tb_yard_candidate` (new; worker-owned)**

| Column | SQL type | Nullable | Default | Constraint / meaning |
|---|---|---|---|---|
| id | CHAR(36) | No | - | Primary key |
| code | VARCHAR(20) | No | - | Unique Yard candidate code |
| suggestedName | VARCHAR(100) | No | - | Representative Resource label, falling back to Yard code |
| availableLaneCount | INT UNSIGNED | No | 0 | Available eligible Resource count |
| membershipVersion | INT UNSIGNED | No | 1 | Changes when group membership/availability changes |
| lastSyncedAt | DATETIME | No | - | Candidate refresh in a successfully published sync |

- Indexes: `PRIMARY KEY (id)`, `UNIQUE (code)`.
- Candidate availability is derived from `availableLaneCount > 0`; no separate availability boolean or business status. Do not persist capacity here.

**`tb_bc_resources` (existing; retain existing columns/indexes)**

| Column | SQL type | Nullable | Default | Constraint / meaning |
|---|---|---|---|---|
| id | CHAR(36) | No | - | Existing primary key |
| bcId | CHAR(36) | Yes | - | Existing optional BC identity |
| no | VARCHAR(20) | No | - | Existing unique full Resource code |
| name | VARCHAR(100) | Yes | - | Existing BC name |
| name2 | VARCHAR(50) | Yes | - | Existing additional BC name |
| rawPayload | JSON | No | - | Existing raw payload; exclude from normal Yard reads |
| lastSyncedAt | DATETIME | No | - | Existing last-seen sync timestamp |
| isActiveFromBc | BOOLEAN | No | true | Existing source availability flag |
| YardCandidateId | CHAR(36) | Yes | NULL | New FK to tb_yard_candidate.id; null for non-Yard Resources |
| availabilityVersion | INT UNSIGNED | No | 1 | New source availability transition counter |
| createdAt | DATETIME | No | - | Existing creation timestamp |
| updatedAt | DATETIME | No | - | Existing update timestamp |

- Retain `PRIMARY KEY (id)`, `UNIQUE (no)` and existing `INDEX (isActiveFromBc, no)`.
- Do not add an explicit FK-only index for `YardCandidateId`; InnoDB supplies the required child index when the FK is created. Do not add a new availability/version index.
- A successful complete sync sets `isActiveFromBc=false` for absent Resources without deleting them. Returning Resources reuse the retained identity. Increment `availabilityVersion` for availability transitions, not ordinary label/timestamp refreshes.

**`tb_yard_configuration` (new; admin-owned)**

| Column | SQL type | Nullable | Default | Constraint / meaning |
|---|---|---|---|---|
| id | CHAR(36) | No | - | Primary key |
| YardCandidateId | CHAR(36) | No | - | Unique FK to tb_yard_candidate.id |
| name | VARCHAR(150) | No | - | Saved admin name; required after trimming |
| status | ENUM('ACTIVE','INACTIVE') | No | ACTIVE | Local business status |
| version | INT UNSIGNED | No | 1 | Configuration Save conflict marker |
| CreatedByAccountId | CHAR(36) | No | - | FK to tb_account.id |

- Indexes: `PRIMARY KEY (id)`, `UNIQUE (YardCandidateId)`. The FK-only index for `CreatedByAccountId` is supplied by InnoDB.
- The unique FK enforces one configuration per candidate. `CreatedByAccountId` identifies the creator; `updatedAt` is maintained automatically by the existing Sequelize timestamp pattern on later saves.
- Read Yard code from the candidate. Do not duplicate Yard code or persist total capacity on this header.

**`tb_yard_lane_configuration` (new; admin-owned)**

| Column | SQL type | Nullable | Default | Constraint / meaning |
|---|---|---|---|---|
| id | CHAR(36) | No | - | Primary key |
| YardConfigurationId | CHAR(36) | No | - | FK to tb_yard_configuration.id |
| BcResourceId | CHAR(36) | No | - | FK to tb_bc_resources.id |
| capacityMeters | DECIMAL(7,3) | Yes | NULL | Saved capacity; null for Missing |
| resourceAvailabilityVersion | INT UNSIGNED | No | - | Resource version captured on Save |
| resourceNameSnapshot | VARCHAR(100) | No | - | Saved Lane display label; fallback Resource code |

- Indexes: `PRIMARY KEY (id)`, `UNIQUE (YardConfigurationId, BcResourceId)`.
- Do not add a separate `INDEX (YardConfigurationId)`; the unique composite already supports lookup/aggregation by its leading column and satisfies that FK. The FK-only index for `BcResourceId` is supplied by InnoDB.
- BE validates that each Resource belongs to the header's candidate and that Save covers all eligible Lanes. Available Lanes require capacity in `0.001..9999.999 m` with at most three decimals, despite the column being nullable for Missing history. Do not silently round excess precision.

**Version and read rules**

- Candidate `membershipVersion` invalidates stale forms when membership/availability changes, including disappearance/return even if the final Lane count is unchanged. An ordinary successful sync with unchanged relevant Lane state does not invalidate the form.
- Resource `availabilityVersion` and Lane `resourceAvailabilityVersion` determine whether saved capacity remains valid. A version mismatch prevents automatic reuse after a Missing/returning transition. No per-event history table is required for this rule.
- Configuration `version` detects another admin's Save. Validation and writes must be atomic; the sync-control, safe-write and Create/Update sections below define the lock/publication direction.
- Derive Lane statuses in BE: saved child with unavailable Resource -> Missing; available Resource with no saved child -> New; available saved child with mismatched version or no valid capacity -> Needs Configuration; otherwise Configured. Missing/invalid capacity is exposed as null, not as usable saved capacity. GET does not mutate stored values; Save retains Missing rows with null capacity.
- Both List and Detail use candidate `availableLaneCount`. List aggregates valid available configuration capacities only for page IDs; Detail may calculate the same summary from its loaded Lane rows without another aggregation query. If any available Lane lacks valid configuration, return an incomplete/Needs Configuration summary rather than a complete-looking partial capacity. The shared Detail/Edit and final List contracts below define field names/types.
- No extra indexes on names, status, capacity, version fields or timestamps are approved. Assess any future performance index against final queries and EXPLAIN evidence. No live DB query or performance certification is claimed here.

### Resource Sync Control And Retry Identity - 19 November 2026

Historical discussion status (at the recorded design stage): owner approved the additional control table and simplified retry/publication design. Not implemented or runtime-verified. This explicitly extends the previous three-new-table schema to four new tables; no coding or runtime operations are authorized by this record.

**`tb_bc_resource_sync_state` (new; BE/worker-owned)**

| Column | SQL type | Nullable | Default | Constraint / meaning |
|---|---|---|---|---|
| id | CHAR(36) | No | - | PK, application-generated UUID v7 |
| tenantId | CHAR(36) | No | - | BC tenant identifier |
| environment | VARCHAR(100) | No | - | BC environment name |
| companyId | CHAR(36) | No | - | BC Production company identifier |
| snapshotVersion | INT UNSIGNED | No | 0 | Successfully published full Resource snapshot version |
| LastPublishedRunId | BIGINT UNSIGNED | Yes | NULL | FK to tb_bc_integration_runs.id |
| createdAt | DATETIME | No | - | Application-populated UTC creation timestamp |
| updatedAt | DATETIME | No | - | Application-populated UTC update timestamp |

- One row per server-configured target: `PRIMARY KEY (id)` and `UNIQUE (tenantId, environment, companyId)`. The FK-only index for `LastPublishedRunId` is supplied by InnoDB. No version/date index. FK uses `ON UPDATE CASCADE`, `ON DELETE RESTRICT` and matches the existing unsigned BIGINT run PK. Target values do not come from FE. No standalone CRUD/menu is requested.
- Read last successful publication time from the referenced run; do not duplicate it on the control row. This table holds control metadata, not Resource copies or snapshot history.
- Automatic BullMQ retry preserves the same job/run identity. In a short transaction locking the target control row, find/reuse the run for the queue/job or establish it once for a scheduled job. Reuse the existing `(queueName, queueJobId)` lookup index; the control-row lock serializes lookup/creation because that index is not unique. Resolve concurrent initial control-row creation through the target unique constraint.
- Current implementation: automatic retry recovers its existing run by run ID or queue/job identity. Manual Log Center retry creates a new operation/run linked to its predecessor. The older captured-baseline proposal was not implemented; no per-attempt token was added.
- BC reads run outside the publication transaction. A known SUCCESS is acknowledged before fetch; other attempts may fetch again unless the current run is already superseded. Atomic scheduled-run initialization during stalled overlap retains its separate accepted Deferred disposition.
- During publication lock the target control row first, then deterministic candidate/resource locks. LastPublishedRunId greater than the current run means superseded; equality means already published. Only a newer unpublished run applies a snapshot. snapshotVersion remains a publication counter, not a captured retry baseline.
- On a match, publish Resource/candidate changes, increment snapshotVersion, set LastPublishedRunId and finalize the run's publication success in the same transaction. Rollback preserves the old snapshot/control state. Late failure handlers must not downgrade a committed successful run.
- A superseded operation may finish BullMQ handling normally but must not be shown as having successfully published a snapshot. The final consolidation below maps this to CANCELLED/Skipped with RESOURCE_SYNC_SUPERSEDED and retryable false; no new status enum is introduced.
- The control row works even with no Yard candidates. Its snapshotVersion is separate from candidate membershipVersion, Resource availabilityVersion and configuration version. No dispatcher, custom Redis lock, per-attempt token or additional history table is approved by this decision.

### Resource Queue And Safe Write Direction - 19 November 2026

Historical discussion status (at the recorded design stage): owner approved the queue/write direction and subsequent control-table/retry design above; not implemented or runtime-verified. This does not authorize coding, Redis changes or lifecycle commands. The final consolidation below records the subsequently agreed HTTP, cache and operational-bound contracts.

**Queue and connection configuration**

- Use one dedicated Resource queue for scheduled and manual sync. Its agreed name is BC_RESOURCE_PULL_SYNC. Configure `queue.setGlobalConcurrency(1)` through the backend's existing QueueManager during Resource job initialization; the Resource worker also uses local concurrency 1. This setting is scoped to the queue and its BullMQ prefix, not every queue or the shared ioredis client.
- Manual submissions use BullMQ Simple Mode deduplication with a stable Resource-domain/target key. While queued/running, manual requests should return the existing operation. A future daily scheduled occurrence must not block manual requests merely because it exists as a delayed job. The final consolidation below records the response and canonical queue/run reconciliation requirements.
- The installed BE and worker JobSchedulerTemplateOptions exclude deduplication. Schedule/manual collisions may therefore leave two syncs to execute sequentially. Global concurrency serializes their processing; it does not deduplicate them. Owner accepted recording this simpler direction without adding a dispatcher or a separate custom distributed lock solely to eliminate sequential collision syncs. DB retry/publication safety still requires its own guard.
- Keep existing ioredis connection settings: BE producer `maxRetriesPerRequest=1`, `enableOfflineQueue=false`; worker `maxRetriesPerRequest=null`, `enableOfflineQueue=true`. Both have reconnect strategy and ready checks. Job `attempts` is separate from Redis command retry behavior. No shared Redis-client tuning or unrelated queue-concurrency change is approved by this direction.
- Reuse matching BE/worker `BULLMQ_PREFIX` and native BullMQ prefix handling; do not introduce ioredis keyPrefix. Source review found installed BullMQ BE 5.67.2 / worker 5.63.0 and ioredis BE 5.9.2 / worker 5.8.2. Required global concurrency support was inspected in local packages; no upgrade or runtime configuration verification was performed.

**Resource publication write**

- Fetch all BC pages outside the DB transaction. Validate completeness, business keys and uniqueness, with technical row/size bounds to prevent unbounded memory/publication work. Empty, invalid, incomplete or over-limit input must not replace the successful snapshot; the agreed limits are 10,000 Resource rows and total payload 10 MiB per sync, with no silent truncation.
- Once input is ready, publish candidate and Resource changes, availability transitions, counts/versions and the successful publication run marker in one DB transaction. Bulk/chunk statements share that transaction; do not commit each chunk separately. Preserve existing Resource/candidate IDs during upsert and do not mutate admin-owned configuration.
- Roll back the full new publication if a write fails before commit. Record the failed attempt separately without replacing the last successful snapshot. Source audit found existing reference sync commits per chunk and finalizes the run separately; Resource-specific write integration must be adjusted to satisfy the new guarantee without refactoring unrelated sync domains.
- Lock relevant candidate rows during publication using a deterministic order. Save must use the same candidate locks so source membership cannot change between authoritative validation and configuration commit. Keep locks scoped and transactions short; do not hold DB locks/connections for BC network calls.
- Use the agreed version rules: Resource availabilityVersion changes only on availability transitions; candidate membershipVersion changes on membership/availability transitions, including same-count substitutions and returning Lanes. Ordinary label/sync-time refreshes do not invalidate form versions. Sync does not increment the admin configuration's version.

**Configuration Save write**

- Validate request format first, then lock candidate and configuration header in that order inside one transaction. Re-read authoritative membership/availability and versions before applying writes. If a relevant sync change or another admin Save has committed first, reject the stale form. If Save owns the candidate lock first, source publication waits until Save completes.
- Validate Resource-to-candidate ownership, complete eligible membership, duplicate inputs and capacity rules together. Bulk save Lane changes with header/name/status/version changes in the same transaction. Unique/FK constraints remain integrity backstops; no query/write per Lane and no implicit subset Save.
- List and Detail/Edit use owner-approved live reads without a transaction as of 20 November 2026. Header/count, memberships and capacities may briefly reflect different committed states during concurrent sync/Save; the next fetch reads current data. Writers retain atomic version/membership revalidation and reject stale Save with 409. Supporting dropdown behavior remains within its agreed contract.

**Retry, completion and DB-load boundaries**

- Current retry/publication safety uses the control-row/run-ID guard and committed-SUCCESS protection described in the permanent guide. Queue concurrency or upsert alone is not a replay guarantee; live unexecuted branches and stalled-overlap Deferred remain in the evidence checklist.
- After commit, cache invalidation and BullMQ acknowledgement are outside the publication transaction. A failure there does not roll back committed DB data or permit downgrading a committed success to an unpublished failure. The final consolidation below records cache freshness/retry decisions.
- Use bounded comparison reads, selected attributes and bulk/chunk writes; keep normal success logs at run-summary level, with anomaly detail only where needed. Preserve page-scoped List aggregation and minimum agreed indexes. Do not add a cache or staging table by default. Runtime EXPLAIN/query timing/transaction-duration verification remains pending and owner-run; the inspected 87-Resource BC sample is scale context, not a permanent count or performance certification.
- Discussion sources checked: [BullMQ global concurrency](https://docs.bullmq.io/guide/queues/global-concurrency), [deduplication](https://docs.bullmq.io/guide/jobs/deduplication), [connections](https://docs.bullmq.io/guide/connections), [idempotent jobs](https://docs.bullmq.io/patterns/idempotent-jobs), [ioredis retry/offline queue](https://github.com/redis/ioredis) and [MySQL locking reads](https://dev.mysql.com/doc/refman/8.0/en/innodb-locking-reads.html). Local installed source was used to confirm version-specific behavior; no live Redis/DB access, test, build or implementation accompanied this note.

### Name, Capacity And Status

- Owner explicitly confirmed during Production Planning on 19 November 2026 that every M-family and A-family Lane uses meters for real Yard capacity, following the prototype. The real form has no unit selector. Admin enters capacity in meters; this decision does not define or authorize automatic conversion of historical PCS capacities. This supersedes the earlier real-unit uncertainty for A-yards.
- Owner approved real capacity validation: minimum `0.001 m`, at most three decimal places; reject excess precision rather than silently rounding. Every available Lane, including New/returning, requires a valid capacity on Save; Missing rows use null and are excluded from capacity validation/totals. Agreed storage is `DECIMAL(7,3)` with technical maximum `9999.999 m`, reduced from the earlier `DECIMAL(9,3)` proposal. No additional business maximum is approved. These rules are not implemented by this record.
- Create initially fills Yard Name from the Resource with the smallest eligible Lane code. Use the first nonblank trimmed value from that Resource's `name`, then `name2`, then the Yard code. PM accepts that the suggestion may be a Lane-specific name rather than a distinct Yard name.
- Yard Name remains editable and is required after trimming, with a maximum of 150 characters. Edit loads the saved admin value rather than replacing it from BC; sync does not overwrite it. Owner approved these name/default rules for the real module; endpoint/schema implementation remains pending.
- Type (Manual/Automatic) and a unit selector remain outside this scope. Use meters explicitly for all M/A capacities; other-unit support and any historical PCS conversion are not defined.
- Latest PM feedback supersedes the uniform-capacity rule: each lane has its own editable capacity. Initial Lane Capacity (m) is a one-time helper with Apply to Lanes, filling only untouched/new lanes before hiding. It never overwrites customized or cleared values. Yard Capacity is the read-only sum of actual lane capacities, not helper x lane count. Example: 100 + 80 + 120 = 300 m.
- Status is Active/Inactive, controlled locally by the admin and separate from isActiveFromBc. Only an Active configured Yard with eligible lanes is intended to be offered for new planning; Inactive remains visible in the master List/history.
- Inactivation must not implicitly cancel existing planning or erase history. Exact existing-plan eligibility and snapshot behavior remain part of the real lifecycle design.
- Owner approved default Active for Create, subject to all Save validations. If no eligible Lanes are available, Edit may Save only Inactive. Schema and HTTP discussion contracts are agreed above/below; implementation and Swagger/SDK freeze remain pending.

### Navigation And Permission Direction

- One admin sidebar entry: Master Data -> Yard Configuration, recommended after Product. Lane is managed within Yard Configuration, not as another sidebar menu.
- List, Create, Detail and Edit are views under that entry. Create/Edit share one form; the owner also accepted a read-only Detail view although the old brief required only List and Create/Edit.
- The FE route family follows the existing prototype path /master-data/yard-configuration with add/detail/edit variants following existing master patterns.
- Owner approved the dedicated permission codes master_data.yard_configuration.read, .create and .update during the Monitor discussion on 19 November 2026; see Topic 6 for the combined permission set. Registry registration, dependency details and real BE/FE authorization wiring remain implementation work. The temporary Yard prototype Project permissions described below remain its current wiring.
- Production Planning permission review confirmed four new registry codes in total: the three Yard codes above and `inventory.sales_order_planning_monitor.read` for Monitor List/Detail/allocation drilldown. Registering the Monitor permission alongside Yard foundation does not authorize implementing the real Monitor APIs or writers in this scope. Reuse the four existing `inventory.production_planning.read/create/update/delete` codes; no separate Process permission is required.
- Follow existing permission policy: Yard create/update imply Yard read through registry dependencies and the existing role-assignment expansion. Routes use `AuthMiddleware` plus `requirePermission` for the action; FE menu/page/button guards use the matching codes. Keep the Monitor read permission separate from full Production Planning detail access. Role grants continue through existing role management; new registry entries do not grant access to all users automatically.
- Owner approved reusing `settings.system_setting.manage` for manual Resource Sync and its operational status, matching Customer/Product/Project BC sync. Yard page access requires Yard read; the Sync button additionally requires system-setting manage. Do not introduce a fifth permission for Sync, new dropdown permissions, or a separate candidate-management permission. Shared dropdowns retain the existing authenticated-access pattern; revalidate submitted identities and eligibility on writes. Scoped source review confirmed the same system-setting manage permission for Log Center retry; the final consolidation records Resource support and old full PO PULL retry deactivation.
- No Delete action is proposed; use Inactive. Do not silently reuse Product or planning permissions for a future real Yard writer. No permission registry/schema change is executed by this record.

### Agreed Create Yard Supporting Endpoints - 19 November 2026

Historical discussion status (at the recorded design stage): owner approved these two Create Yard supporting read contracts and the 1,000-available-Lane safety bound. Not implemented, generated or runtime-tested. They are separate from future Production Planning Yard selection. Subsequent Detail/Create/Update and final List/Sync/error/cache agreements are recorded below.

**1. Candidate selector**

`GET /v1/dropdown/yard-candidates`

- Use AuthMiddleware, following existing authenticated dropdown access without a new dropdown permission. FE Create Yard page access continues to use its own approved Yard permission.
- Optional search: trim, maximum 150 characters, matching candidate code/suggestedName. Optional pageSize follows existing configured dropdown default/maximum, currently both 100. Return a bounded array, ordered by candidate code; no total-count query is needed.
- Include only candidates with availableLaneCount > 0 and no Yard configuration. An existing Inactive configuration also excludes its candidate; do not filter the existence check by business status.
- Response uses the existing localized message/data envelope: `data` is an array of `{ id: string, code: string, suggestedName: string }`. No Lane children, availableLaneCount, membershipVersion or extra value/label aliases are needed in selector results. FE uses id as the option value and code/suggestedName for display.
- One bounded SELECT; optional search predicates use parameter binding. Base query:

```sql
SELECT c.id, c.code, c.suggestedName
FROM tb_yard_candidate c
WHERE c.availableLaneCount > 0
  AND NOT EXISTS (
      SELECT 1
      FROM tb_yard_configuration y
      WHERE y.YardCandidateId = c.id
  )
ORDER BY c.code ASC
LIMIT :pageSize;
```

- The configuration unique index on YardCandidateId supports the existence check. No per-candidate Resource lookup, COUNT or GROUP BY is required.

**2. Available Lanes for the selected Create candidate**

`GET /v1/dropdown/yard-candidates/:id/lanes`

- The route ID is the candidate UUID, not a configuration ID. This endpoint loads the full Lane group for capacity entry; it is not a Lane subset selector and not the Edit/Detail configuration reader. Auth follows the same dropdown pattern above.
- Response uses the localized message/data envelope. Data fields are `YardCandidateId: string`, `code: string`, `suggestedName: string`, `membershipVersion: number` and `lanes: Array<{ BcResourceId: string, no: string, name: string }>`. Lane name is a nonblank display value using name -> name2 -> Resource code fallback. Capacities do not exist yet; FE initializes capacity inputs empty and retains membershipVersion for Create Save.
- Do not return availableLaneCount here: the complete available-only Lane array lets FE display lanes.length. The candidate count remains stored and useful for internal validation and configuration List summaries.
- No pagination/pageSize or standard dropdown limit applies to this full group. Owner approved a technical maximum of 1,000 available Lanes per candidate. Query up to 1,001 rows; if more than 1,000 are found, reject with a localized error, never return a silently truncated group. Read overflow uses HTTP 400 YardLaneLimitExceeded, as recorded in the final error consolidation below. This is not a fixed BC Lane count or a storage cap on historical Missing rows. Detail/Edit has its own combined read bound; agreed Save limits are recorded below.
- Use two bounded SELECTs without a transaction. Query 1 loads/validates the header and existing configuration; execute Query 2 only when valid. Candidate absent -> 404; already configured -> 409; unavailable -> 400. Create revalidates membership/version atomically before writing. Invalid UUID/query inputs follow existing validation conventions. Final errors use locales/en.json and locales/id.json.

Query 1, using candidate PK and the configuration unique candidate key:

```sql
SELECT
    c.id,
    c.code,
    c.suggestedName,
    c.membershipVersion,
    c.availableLaneCount,
    y.id AS existingConfigurationId
FROM tb_yard_candidate c
LEFT JOIN tb_yard_configuration y
    ON y.YardCandidateId = c.id
WHERE c.id = :candidateId;
```

Validate that the candidate exists, availableLaneCount is positive and existingConfigurationId is null. Count and configuration-existence fields are internal validation data, not additional response fields.

Query 2, using the Resource candidate FK index:

```sql
SELECT
    r.id AS BcResourceId,
    r.no,
    COALESCE(
        NULLIF(TRIM(r.name), ''),
        NULLIF(TRIM(r.name2), ''),
        r.no
    ) AS name
FROM tb_bc_resources r
WHERE r.YardCandidateId = :candidateId
  AND r.isActiveFromBc = TRUE
ORDER BY r.no ASC
LIMIT :maxLanesPlusOne;
```

- maxLanesPlusOne is the server-owned bound of 1,001; it is not an FE-controlled pagination parameter. No COUNT/aggregation, raw payload loading or query per Lane is required. GET writes nothing and calls neither BC nor a worker job.
- Configuration Edit/Detail will read a configuration by its own ID and reconcile saved children with current candidate Lanes, including New/Missing/Needs Configuration. The shared GET /v1/yard-configurations/:id route/response below is agreed; do not use this available-only Create endpoint as the full historical configuration reader.
- The existing BC Actual Resource dropdown remains within its current contract. Eligibility and complete membership must still be revalidated atomically by the future Create writer even if these supporting reads succeeded.

### Agreed List Response And Detail Read Bound - 19 November 2026

Historical discussion status (at the recorded design stage): owner approved the existing List pagination envelope/query direction and combined Detail/Edit read bound. Subsequent Detail/Create/Update and final-contract consolidation are recorded below. Not implemented or runtime-tested; Swagger/SDK contract freeze remains pending.

**List envelope and query scope**

- Follow existing Truck/Project List responses exactly: HTTP 200, a localized `message` from DataRetrievedSuccessfully and `data: { count, records, page, pageSize, pageNum }`.
- count is the total configuration count matching filters before pagination; records contains the requested page; page is the requested current page; pageSize is its size; pageNum is `Math.ceil(count / pageSize)`. The existing empty-result convention is count 0, records [], pageNum 0. No renamed pagination wrapper or fields are introduced.
- Use three SELECTs for a nonempty page: matching-header count, paginated configuration headers joined to candidates, and one Lane capacity aggregation restricted to the returned configuration IDs. Skip aggregation if the page is empty. List uses live reads without a transaction (20 November owner decision), with no per-Yard/per-Lane query or full Detail fan-out.
- Available Lane count continues to come from the candidate header. Effective capacity includes only available, validly configured Lanes; preserve the previously agreed incomplete/Needs Configuration behavior. The final consolidation below records the reviewed List route, record fields and filters; the accepted Detail route/fields are recorded below.

**Detail/Edit completeness and safety bound**

- GET Detail used by both Detail and Edit must provide the complete reconciled Lane set: currently available Lanes plus saved historical Missing rows, without pagination or silent truncation. GET remains read-only and preserves history.
- Owner accepted simplifying the proposed 2,000-row combined bound to 1,000 total reconciled Lane rows for one Yard Detail/Edit response. Count each Lane identity once in the union of current available Resources and saved configuration children; do not add duplicate counts for a configured Lane present on both sides.
- If the combined result exceeds 1,000 rows, reject the request with a clear localized error. Do not return only the first 1,000 or delete stored history. Bounded reads/lookahead must detect overflow rather than load an unbounded history. The shared Detail response and final consolidation below define the response fields and HTTP 400 YardLaneLimitExceeded overflow behavior.
- Keep the two bounds distinct: Create candidate Lane reads permit up to 1,000 available Lanes; Detail/Edit permits up to 1,000 available-plus-Missing rows in total. These are technical read limits, not a fixed physical Lane count or permission to prune history. Create/Update writer limits are now agreed below; read overflow is mapped in the final consolidation below.
- Source review for List checked TruckController.handleReadAll, ProjectController.handleReadAll, their List use cases and the EN/ID DataRetrievedSuccessfully keys. Static inspection only; no live API/DB request or owner-run lifecycle command accompanied these decisions.

### Agreed Detail, Create And Update Contracts - 19 November 2026

Historical discussion status (at the recorded design stage): owner accepted a shared Detail/Edit read response and the Create/Update contracts below. Discussion agreements only; no implementation, migration, Swagger/SDK generation or runtime verification. The final consolidation below records the subsequently approved Sync/List/error/cache decisions and scoped review.

**Shared Detail/Edit reader**

- `GET /v1/yard-configurations/:id`, where id is the configuration UUID. Require AuthMiddleware and `master_data.yard_configuration.read`. Detail renders read-only; Edit initializes its form from the same response. No /edit endpoint or mode parameter.
- Return the localized message/data envelope. Agreed data fields:

| Field | Response type | Meaning |
|---|---|---|
| id | UUID string | Configuration identity |
| YardCandidateId | UUID string | Candidate reference |
| code | string | Candidate Yard code |
| name | string | Saved admin name |
| status | ACTIVE / INACTIVE | Local business status |
| version | positive integer | Configuration Save conflict marker |
| membershipVersion | positive integer | Candidate membership conflict marker |
| availableLaneCount | nonnegative integer | Current available Lane count |
| yardCapacityMeters | number or null | Complete effective total, or null if configuration is incomplete |
| lanes | array | Complete reconciled available-plus-Missing Lane set within the agreed bound |

- Each Lane returns BcResourceId (UUID string), no (string), name (nonblank display string), laneStatus (`CONFIGURED`, `NEW`, `NEEDS_CONFIGURATION`, `MISSING_FROM_BC`) and capacityMeters (number or null). New/returning/Missing capacities are exposed as null; do not leak an invalid old capacity as usable configuration.
- Available Lane names use the current Resource fallback label; Missing uses the saved label. If any available Lane is not validly configured, yardCapacityMeters is null (Needs Configuration). With zero available Lanes, count and effective capacity are 0; do not change local business status automatically.
- Keep Resource availability versions server-internal: the form receives configuration version and candidate membershipVersion; Save re-reads authoritative per-Resource versions. Filter Lane status in FE for presentation without changing whole-Yard totals or Save membership.
- Owner-approved Detail revision on 20 November 2026: read without a transaction. Fetch header joined to candidate first, then available Resources and saved children joined to Resource via Promise.all. Accept temporary cross-query display differences during concurrent sync/Save; Save revalidates versions/membership atomically. Missing no comes from the retained Resource, while name uses resourceNameSnapshot. Keep three SELECTs with 1,001-row child lookahead and reject union overflow above 1,000. Merge and union checking use Set/Map identity lookups with no per-Lane query; calculate Detail summary from loaded rows without another aggregation. Convert DECIMAL values explicitly to JSON numbers, retaining nulls, as in existing numeric response mapping.

**Create**

- `POST /v1/yard-configurations`; require AuthMiddleware and `master_data.yard_configuration.create` (existing policy expands its implied Yard read permission).
- Body: YardCandidateId (required UUID), membershipVersion (required positive integer), name (required, trimmed 1-150 characters), status (optional ACTIVE/INACTIVE, default ACTIVE), lanes (required array of 1-1,000 objects). Each object contains required BcResourceId (UUID) and capacityMeters (finite number, 0.001-9999.999 inclusive, at most three decimals, not null). No duplicate Lane IDs.
- Require a currently available, unconfigured candidate and its complete available eligible Lane set, even for an Inactive Create. Do not accept a subset or another candidate's Resources. BE supplies configuration/child IDs, Resource label snapshots and captured availability versions. Yard code and total capacity are not writable inputs.
- Create source refinement approved on 20 November 2026: schema validation, header UUID and payload capacity Map are prepared before the transaction. Reuse that Map for exact membership checking after the Resource read under the candidate lock; input duplicates remain schema-invalid. Existing-configuration lookup stays inside the transaction without an extra FOR UPDATE. Query count remains three SELECTs plus two inserts; use YARD.MAX_LANES constants. Owner build/tests for this revision remain pending.
- Explicit write lock is the selected candidate row by PK. Revalidate version, availability, exact membership and absence of configuration under that lock; insert header and bulk insert children in one transaction. The unique candidate FK remains the duplicate-create backstop. No explicit lock per Lane or sync-control-row lock is needed for this writer; ordinary DB insert/FK locks still apply.
- Success: HTTP 201, localized DataCreatedSuccessfully message and `data: { id: <configuration UUID> }`.
- Agreed error categories: 422 format/field/capacity validation; 404 absent candidate; 400 unavailable candidate or wrong/ineligible Lane membership; 409 already-configured candidate or stale membership; 401/403 auth/permission. Use existing EN/ID locale/error conventions; exact keys are recorded in the final consolidation below.

**Update**

- `PUT /v1/yard-configurations/:id`; require AuthMiddleware and `master_data.yard_configuration.update`. The route id is the configuration UUID. YardCandidateId and Yard code are immutable and not Update inputs.
- Required body fields: version (positive integer), membershipVersion (positive integer), name (trimmed 1-150 characters), status (ACTIVE/INACTIVE), lanes (array of 0-1,000 objects). Lane objects have the same required BcResourceId/capacityMeters rules as Create; duplicate IDs are invalid.
- Send all currently available eligible Lanes, including hidden rows under a presentation filter. Configured Lanes may retain/change capacity; New/returning Lanes require explicit valid input. Missing rows are omitted from the request: BE retains their historical records/labels and resets capacity to null on Save. If no Lanes are available, allow lanes [] only with INACTIVE; Inactive with available Lanes still requires complete valid capacities.
- Apply the 1,000-row combined bound to the post-Save union of available Lanes and retained Missing history as well as the 1,000-item payload bound. Reject overflow without pruning history, so a successful Save remains within the Detail read contract.
- Update source refinement approved on 20 November 2026: validate both route/body, prepare payload Map and resolve only immutable YardCandidateId before the transaction. Re-read/lock the header after locking candidate and validate versions/membership inside. Reuse Map identity lookups and assertLaneLimit to avoid nested scans. Total five SELECTs (one outside/four inside), at most one bulk upsert and one header UPDATE; child read lookahead and writer guarantees remain unchanged. Owner build/tests for this revision remain pending.
- Validate request format before opening the transaction. Lock candidate first, then the configuration header. Recheck both versions and authoritative membership/capacity validity; bulk update existing children and insert new children while preserving existing child IDs. Save header name/status and increment configuration version in the same transaction; Sequelize maintains `updatedAt` automatically. No per-Lane explicit FOR UPDATE or sync-control-row lock is required.
- Success: HTTP 200 with localized DataUpdatedSuccessfully message, following existing update response shape; no extra data wrapper is required for the successful result.
- Agreed error categories: 409 stale configuration/membership; 404 absent configuration; 422 invalid format/capacity; 400 incomplete/wrong membership, Active with no available Lanes, or combined-row overflow; 401/403 auth/permission. FE explains a conflict and preserves entered values pending review/reload rather than discarding them automatically.
- Both writers only manage Yard configuration. They do not create planning/QR, alter stock, publish BC records or overwrite Processed planning snapshots. Save does not change source-owned candidate counts/versions or the global Resource snapshot version.

### Yard Final Contracts And Scoped Review - 19 November 2026

Historical discussion status (at the recorded design stage): owner approved the following discussion decisions and requested recording after the scoped final review. No implementation plan, real Yard code, migration, Swagger/SDK generation, runtime operation or new fixture was created by this consolidation. No new business blocker was identified by source review; implementation and verification remain pending.

**Final List contract**

- `GET /v1/yard-configurations`; AuthMiddleware plus `master_data.yard_configuration.read`.
- Query: page positive integer, default 1; pageSize integer 1-100, default 10; optional trimmed search up to 150 characters against candidate code/admin name; optional status ACTIVE/INACTIVE. Fixed candidate code ASC ordering.
- HTTP 200 with localized DataRetrievedSuccessfully and existing `data: { count, records, page, pageSize, pageNum }`. Each record is `{ id, code, name, status, availableLaneCount, yardCapacityMeters }`; capacity is a JSON number or null when available membership needs configuration. Zero available Lanes yields count/capacity 0, without automatically changing business status.
- Include all saved configurations matching filters, including Inactive and configurations with no available Lanes. Preserve the agreed count/page/page-scoped aggregation reads and empty-result convention. List uses live reads without a transaction, accepting brief cross-query display differences during concurrent changes (20 November owner decision). Do not load full Detail for each row or add indexes beyond the agreed minimum.

**Resource trigger and status**

- `POST /v1/bc/resource-sync/resources`; AuthMiddleware plus `settings.system_setting.manage`. No query parameters; no business body (empty or {}). Target is server-configured BC Production company; this performs a full Resource pull only.
- HTTP 202 with localized DataSavedSuccessfully and `data: { runId: string, queueName: "BC_RESOURCE_PULL_SYNC", jobId: string, reusedActiveRun: boolean }`. Report a real canonical run/job, reusing a queued/running manual operation. Enqueue failure returns the existing 5xx error behavior rather than a successful acceptance response. A future daily scheduled occurrence must not block a manual request.
- Queue name is BC_RESOURCE_PULL_SYNC, shared by BE and worker. Keep daily 03:00 Asia/Singapore / 02:00 Asia/Jakarta, Resource global concurrency 1 and worker concurrency 1. Retain previously accepted sequential schedule/manual collision behavior and manual deduplication; no custom dispatcher/Redis lock is added.
- `GET /v1/bc/resource-sync/resources/status`; same authorization, HTTP 200 localized envelope. Current lightweight contract (20 November owner/FE direction): data contains only queueName, isQueuedOrRunning, counts `{ waiting, active, delayed }` and lastSuccess.
- lastAttempt is removed from this response; attempt status, errors and finish times remain available in unchanged Log Center endpoints. No attempt history is deleted.
- lastSuccess is null until a publication marker exists, otherwise `{ runId: string }` from control-row LastPublishedRunId. No snapshotVersion or finishedAt in this response; both stored data and worker publication behavior are unchanged. The marker remains available after a failed sync.
- Operational busy includes actual queued/running work and automatic-retry backoff, excluding the future scheduled occurrence. FE consumes isQueuedOrRunning rather than delayed count (which may include the future occurrence). Keep the three bounded existing Redis reads and one DB SELECT of LastPublishedRunId by the unique tenantId/environment/companyId target; no JOIN, latest-attempt query, extra index or migration.
- FE polls status every 5 seconds only while busy, including retry backoff, and stops on completion. A failure after acceptance is inspected through unchanged Log Center; status remains HTTP 200 with the prior lastSuccess and does not retroactively change HTTP 202.

**Superseded publication and retry**

- Preserve an already committed SUCCESS when a duplicate/replayed execution returns. Otherwise a newer LastPublishedRunId supersedes the current run: CANCELLED/Skipped, retryable false, lastErrorCode RESOURCE_SYNC_SUPERSEDED and safe message "Skipped because a newer Resource snapshot has already been published."
- A superseded operation does not publish source/control changes. BullMQ handling completes normally; do not classify it as FAILED, trigger a failure alert or retry automatically. No new run status enum is introduced.
- Automatic retries retain the same job/run; the implemented stale-publication check uses run IDs. A newly enqueued manual Log Center retry creates a new operation/run linked to the original. Deduplicated requests must still resolve to the canonical existing operation; do not leave a duplicate pending run pointing to another run's job.
- Resource Log Center retry reuses `settings.system_setting.manage`. Register Resource support in domain constants, schema/filter options, labels and retry dispatch in BE/FE. Disable full Production Order PULL retry eligibility and dispatch while retaining existing push retries.

**Resource and scheduler audit fixes - 20 November 2026**

- Resource scheduler POST/DELETE uses the existing settings.system_setting.manage guard; other queues retain existing permission behavior. Full PO pull scheduler upsert rejects 400 BcProdOrderPullDisabled; inspection/removal remain available.
- A Resource run protected by the shared grace period but still lacking queueJobId returns localized 503 until job metadata is available. Preserve that in-flight run; do not cancel it or enqueue a replacement. After the shared guard releases a stale run, normal recovery may create a new operation. Shared helper behavior for other domains is unchanged.
- Resource enqueue uses bc-resource-run-<runId> as its submitted job ID. A different returned ID proves deduplication; cancel the surplus run before resolving the canonical operation. Resolution failure returns localized 503, never acceptance with the surplus run. The normal path needs no canonical Redis read.
- Scheduled automatic-retry backoff remains busy (attemptsMade > 0); only future scheduled occurrences are excluded. The later reduced status contract removes the latest-attempt read; attempts remain in Log Center and status reads the unique-target publication marker only.
- Resource scheduler target components are trimmed consistently with manual sync. A missing/stale target or trigger template is reconciled even with unchanged cron/timezone.
- Source and focused unit coverage updated; runtime verification and operational cutover remain separate owner-run gates. Worker, Yard CRUD, other sync queues and database schema are unchanged.

**Resource publication lock-order refinement - 20 November 2026**

- Before Resource reads/writes, publication locks all existing candidate headers in code order, including absent/unavailable Yards. This matches the existing final availability refresh which updates all candidate headers and aligns with BE Save's candidate-first order. The initial candidate lookup is replaced; only id/code/membershipVersion are read. No per-Lane lock, new index or BE writer change is introduced.
- Source fix and two mocked regression cases are implemented. Later owner worker build/source lint and 35 suites / 256 tests PASS include these cases. Test-file lint is skipped by configuration; selected live Save-first overlap was subsequently verified in the LOCAL checklist; other overlap variants remain unverified.

**Resource retry and publication safety refinement - 20 November 2026**

Hayo follow-up, 23 November 2026: owner authorized aligning Resource publication Candidate locks with planning's PK `id ASC` order, including Draft changes across old/new Yards. This supersedes the earlier `code` acquisition order above; the all-existing-Candidates-before-Resources boundary remains. The two worker Candidate locking queries and the focused mocked regression were adjusted. New owner build/test and live overlap verification are pending; earlier Production Planning PASS evidence does not certify this changed revision. No schema/index/queue/Redis or business eligibility change is introduced.

- Every Resource page must have a value array of objects; invalid continuation values and cyclic pagination fail without publication. Invalid-page errors are non-retryable.
- Scheduled retry recovers the existing Resource run by queue/job identity from the writer connection. Already committed SUCCESS is acknowledged before fetching BC. Resource-only SQL guards prevent processing/finalization from overwriting committed SUCCESS; unrelated domains retain their behavior.
- Source fixes and mocked tests are implemented and included in later owner worker build/source lint and 35 suites / 256 tests PASS. Subsequent selected live concurrency evidence and residual variants belong to the LOCAL checklist. No planning/QR/stock/BC push scope or accepted run-ID guard changes.

**Owner disposition: remaining concurrency gaps - 20 November 2026**

- Approved minimal BE guard: final run UPDATE must not overwrite an already-SUCCESS Resource run, including cancellation based on stale BE state. Other domains retain existing behavior; no extra read or lock is added.
- Atomic initial canonical-run creation under overlapping stalled scheduled execution is accepted Deferred for the current scope. Normal sequential retry reuses its run and Resource global concurrency remains one. The remaining overlap can produce duplicate run records/additional publication; full stalled-duplicate guarantees are not claimed. No custom lock, new table/index or concurrency redesign is introduced for this deferred case.
- BE guard and focused mocked tests are implemented. Owner BE build and correct-repository Vitest PASS: 2 files / 22 tests (run writer 9; Resource sync 13); Swagger regeneration PASS. Latest scoped BE/worker static review identified no further mandatory Critical/High/Urgent/Medium finding. Subsequent LOCAL verification and scoped FE handoff acceptance are recorded in the [LOCAL checklist](../smoke-test/yard-configuration-resource-sync-local-live-testing.md); production and full-matrix acceptance remain separate.

**Owner direction after LOCAL verification - 20 November 2026**

- Selected BE/worker coverage is sufficient to proceed to FE testing; owner agreed to record this transition. No further BE/worker live tests are requested now. This does not mean full-matrix PASS or production/final acceptance.
- Use the [single live checklist](../smoke-test/yard-configuration-resource-sync-local-live-testing.md#current-disposition-and-next-action) for executed evidence, NOT RUN/partial cases and retained IDs; use the [Yard guide](yard-configuration.md) for current behavior. Do not duplicate the matrix here.
- At this 20 November transition, scoped FE acceptance was complete and documentation/finalization remained pending. Main subsequently accepted the final delivery and closed C2 on 21 November as linked in Execution tracking above; residual coverage retains its status. Owner reports test env restored, services restarted and build completed; this is not independent runtime-identity proof.

**FE handoff accepted by main - 20 November 2026**

- Main accepted the scoped Yard FE handoff after source/SDK/evidence review and receipt of exact retained M3 UUIDs. Current status contract matches BE; browser evidence and UUID lookup remain in fe/docs/testing/master_data/yard-configuration-browser-test.md. See the [LOCAL checklist](../smoke-test/yard-configuration-resource-sync-local-live-testing.md#fe-handoff-receipt---20-november-2026) for that receipt; the later 21 November main receipt records C2 closure and remaining coverage/packaging ownership.
- Preserve reported NOT RUN/DEFERRED browser coverage (changed-resource refresh, stale409, candidate Retry, full lane lifecycle, mobile and dedicated combined role). Owner-reported build/typecheck are not full browser or production acceptance. No new business decision, live test or real planning scope is implied.

**Errors and locales**

- Reuse ErrorHelper, Zod validation, LangHelper and locales/en.json plus locales/id.json. Keep existing message/error envelope; 422 validation uses errors entries `{ path, message }`. No additional business-error response code/details contract is needed for Yard.
- 401/403: existing auth/permission behavior. 404: reuse EntityNotFound for absent candidate/configuration.
- 400 locale keys: YardCandidateUnavailable, YardLaneMembershipInvalid, YardActiveRequiresAvailableLanes and YardLaneLimitExceeded.
- 409 locale keys: YardConfigurationAlreadyExists, YardConfigurationChanged and YardLaneMembershipChanged. Map duplicate-configuration uniqueness races to the domain error, not a raw DB/index message.
- 422 covers UUID/field/enum/number/capacity/duplicate-Lane validation and payload array length above 1,000. GET read overflow and Update combined available-plus-retained-history overflow use 400 YardLaneLimitExceeded, without truncation or history deletion.
- Redis/enqueue/DB failures follow existing sanitized server-error handling. The old full PO pull POST becomes disabled with HTTP 503 using the existing serviceUnavailable helper; its code/history are retained.

**FE freshness and cache**

- Follow existing React Query mutation meta.invalidates and navigation patterns. Create invalidates Yard List; Update invalidates Yard List plus the current Detail; both successful saves return to List.
- Resource POST acceptance invalidates Resource status only. When lastSuccess.runId changes, refresh the active Yard List after publication. Do not eagerly fetch all inactive Details or dropdowns.
- Keep default fetch-on-mount freshness for readers. Edit must wait for the initial fresh response before initializing form values and conflict versions; later refetch must not overwrite dirty form input. A stale-save conflict preserves entered values for user review/reload.
- New Yard BE reads do not need Redis caching. Existing Actual Resource dropdown cache remains within its contract, with worker invalidation after successful publication only, scoped to the Resource cache tags and deployment namespace.
- Worker currently lacks the complete shared tag-invalidation capability; add the smallest gateway/registry adapter consistent with both repos, without global flush or raw business-code Redis access. Invalidation failure is logged as a warning, preserves committed DB success and relies on the existing 300-second TTL fallback; it must not trigger another BC pull solely for cache cleanup.

**Operational pull limits**

- Reuse existing default HTTP timeout 30 seconds per request, BullMQ attempts 2 (initial attempt plus one retry) with exponential backoff base 30 seconds, and page/bulk-write chunk size 500. Apply these to the dedicated Resource flow without tuning unrelated queues or shared Redis settings.
- Owner accepted maximum 10,000 Resource rows and total payload 10 MiB per full sync, as Resource-specific constants. This total covers the shared Resource mirror, not only Yard-eligible rows. The separate 1,000-Lane Create/Detail/Save bounds remain unchanged.
- Enforce bounds/completeness during fetching/validation before publication; never silently truncate. Empty total Resource input, invalid/incomplete input or overflow fails and retains the previous successful snapshot. A nonempty valid Resource snapshot with zero eligible M/A Lanes is distinct from an empty Resource response.
- Fetch BC pages outside DB transactions, then publish all bulk chunks in one transaction together with candidate relationships/counts/versions, global snapshot version and run SUCCESS. An HTTP timeout is per request, not a claimed total job deadline.
- Retry temporary network/timeout/429/5xx failures. Configuration and invalid-data/limit errors stop without automatic retry. Reuse the existing API error classifier and explicitly honor it in the new Resource handler.
- Keep normal success logging at run-summary level, with bounded anomaly details. Existing success-per-row logging stays disabled by default.

**Final source-review dependencies and evidence**

- BE existing active-run search includes PENDING/PROCESSING; existing PO status ignores delayed work for its busy flag. Resource enqueue/status must reconcile canonical job/run identity and automatic-retry backoff explicitly instead of copying those paths unchanged.
- Worker runLog processing/finalization updates are currently unconditional and its generic failure helper marks errors retryable. Resource publication and failure handling need scoped transaction/status guards so a committed SUCCESS cannot be downgraded. Preserve unrelated sync-domain behavior.
- Current Yard FE is sample/in-memory, uses code-based route/store identity and temporary Project permissions, and derives reconciliation locally. Real wiring uses configuration UUIDs, BcResourceId identities, Yard permissions, authoritative BE Lane statuses, agreed capacity limits/nulls and server pagination. Prototype input handling alone is not the real validation contract.
- Full PO pull cutover must pause the old queue, remove/disable its scheduler, disable manual/retry/worker execution and verify no active old pull before the new Resource writer runs. Retain historical queued jobs and code. Production Order Create readback imports shared prodOrderPullSync mapping/upsert helpers; keep these and BC_PUSH_OUTBOX/QR/stock behavior intact.
- Reviewed scoped source: BE BcIntegrationRouter, permission registry/policy, enqueue/status and Log Center use cases, QueueManager/dedup/scheduler, BcResource model and cache/locale/error conventions; worker queue registration, BC API configuration, Resource/PO pull persistence, runLog, Redis gateway and Create PO readback; FE Yard prototype, React Query provider, Product create/update/sync patterns and Log Center filters/status presentation.
- The original 19 November review was read-only and did not itself authorize runtime work. Subsequent implementation and selected LOCAL/browser verification are separately recorded in the permanent Yard guide and linked evidence; preserve their exact scope and actor distinctions.

### Create And Edit Form

| Field | Create | Edit |
|---|---|---|
| Yard Code | Searchable dropdown from eligible BC Resource groups | Read-only; identity cannot change |
| Yard Name | Autofilled suggestion, editable | Saved name, editable |
| Lanes | Read-only count and full group list | Read-only latest eligible group/count; show the difference from saved membership |
| Initial Lane Capacity (m) | One-time helper; Apply to Lanes fills untouched rows only | Available for untouched New/returning lanes; existing or cleared values are never overwritten |
| Lane Capacity (m) | Editable in each lane row | Saved capacity per lane, editable |
| Yard Capacity (m) | Read-only calculated total | Read-only recalculated preview |
| Status | Editable Active/Inactive | Editable Active/Inactive |

Save applies form changes and the group shown in the preview, retaining Missing rows as reset informational records. Cancel leaves the saved configuration unchanged. No Type, unit selector, separate BC Resource Link or manual lane add/remove controls are included. Latest decision supersedes the previously open dropdown: one Yard Code has one configuration, so Create offers only unconfigured eligible Yards. Save retains a duplicate guard. If none remain, show "All available yards are already configured." Use Edit for existing configurations.

### List And Detail UI

- List columns: Yard Code, Yard Name, Available Lanes, Yard Capacity (m), Status and Actions. The old uniform Per-Lane Capacity column is removed because row values may differ.
- Filters: code/name search and status. Add Yard Configuration opens Create; row actions are Detail and Edit. No Delete action.
- Saved membership changes only on Save, but latest availability is overlaid for display: List shows Available Lanes and excludes Missing capacity immediately. New/returning lanes without capacity show Needs Configuration rather than a complete total. This supersedes the earlier saved-count-only List rule. Inactive configurations remain visible and filterable.
- Detail has two read-only sections: Yard Information (code/name, Available Lanes, Yard Capacity and Yard status), then Lanes (Lane Code, Lane Name, lane availability Status and Capacity (m)). Available lanes use the current sample resource labels; Missing rows retain their saved labels. Individual capacities appear in the lane table, not as a uniform Yard field.
- Detail uses label/value fields, not disabled form inputs. Put Edit at the top right and Back navigation above the content. No Save or manual lane mutation actions appear in Detail.
- Follow existing master-data typography, spacing, table and status-badge patterns. Dummy examples are illustrative, not verified BC names or operational capacities.

### Deferred Real Contracts And Prototype Safety

- The Production Planning sections above now record approved ownership, dynamic eligibility, representative-name fallback, capacity validation and the agreed physical schema/minimum indexes. Sync publication/overlap, atomic Save enforcement and final HTTP contracts still require design before coding the real API.
- Decide how resource additions/removals/inactivation, stale Edit forms and concurrent saves are reconciled when applying the group. Do not infer permission to use a missing resource merely because a saved count is unchanged.
- Booking/date/shift conflicts are managed by users; no automatic booking guard is requested. New planning uses latest configuration; Processed planning retains snapshots. Production Planning subsequently refined Draft checks: opening Edit performs one current-data check, Next uses local validation without another freshness request, and Save Draft/Process authoritatively reject unsupported configuration with specific errors. Do not silently reallocate or reduce demand. These real-planning rules are not implemented by the Yard prototype.
- Prototype configuration interaction remains non-operational: no real master writes, planning-counter mutation, QR/stock/BC calls or worker changes are included. The implemented prototype uses isolated sample data, not live resource APIs.
- No live runtime/BC verification is claimed for these Yard changes. The subsequently authorized FE implementation is recorded below. Reuse this checkpoint for the next scope decision; do not create a duplicate QA/handoff document.

### Yard Prototype Source Implementation - 18 November 2026

- Owner subsequently authorized the FE prototype. List/Create/Edit/Detail routes now exist under /master-data/yard-configuration, with one Master Data sidebar entry after Product.
- Dummy resources/configurations are isolated in fe/app/lib/yard-configuration-demo.ts. M1/M2/M3 are saved examples; candidates include M1/M2/M3 and A1/A2/A3, with one -00 resource for each A-yard. To match documented BC observations more closely, candidate counts are M1=20, M2=32 and M3=13; the former 32-to-34 M2 change scenario is no longer the default fixture. Resource labels and local configuration names/statuses remain illustrative, not verified BC labels or operating status. No live snapshot was retrieved.
- Initial lane capacity examples follow the workbook: M1 lanes start at 100 m, M2 at 50 m and M3 at 120 m, and may subsequently be customized independently. Totals sum eligible lane capacities, not the workbook's independent yard-header capacities. With the latest availability fixtures, M1 displays 2,000 m, M2 displays Needs Configuration until its New and returning lanes receive capacity and are saved, and M3 displays 1,560 m excluding its historical Missing row. These are demo values, not measured operational capacities. A-yard PCS conversion is not guessed; its Create capacity remains owner input in the agreed prototype meter unit.
- Create/Edit lane tables have no pagination, a 440px vertical scroll area and one final Save/Cancel footer with lane count, filled count and complete Yard total. Each eligible lane requires a positive finite capacity before Save; Missing rows are exempt and invalid edited rows show errors. Apply only edits the form. Save commits all rows to the demo store together; Cancel changes none. Detail overlays availability on saved per-lane values and List uses the same reconciliation and total helpers. Type and Unit selector fields are removed from scope, not merely hidden; meter labels remain.
- Compact styling is scoped under yard-config-demo in fe/app/components/yard-configuration-demo.css, without global theme edits. Main fields use a three-column wide-screen layout, two columns at medium width and one at narrow width; inset-label controls remain 64px tall. Helper/lane capacity controls are 40px with 16px text, table padding is reduced and the sticky footer uses 44px buttons. List uses filled search/status controls and simple pagination. These are source changes; browser/visual verification remains pending.
- Visible Prototype badges remain removed. The later one-Yard-one-config decision supersedes enabling all options: Create now excludes configured Yards. BT/G sample resources remain excluded; removing badges does not turn this into a persisted master feature.
- Temporary access uses Project read/create/update permissions for the corresponding views/actions, explicitly approved for this prototype only. No Yard permission registry or backend change is included.
- Save changes an isolated browser-memory store exposed through fe/app/lib/use-yard-demo.ts. The shared hook subscribes directly with useSyncExternalStore and is not exported from a router-managed module. Cancel leaves saved simulation data unchanged. State survives navigation both within and outside Yard views until full reload resets it. No local-storage persistence, API writes, BC/stock/planning mutations or worker calls are added.
- Form capacity supports three decimal places with en-SG display; this describes the demo behavior. Real DECIMAL(7,3), capacity limits and default Active are separately approved in the Production Planning schema/contracts above.
- Source ownership: fe/app/components/yard-configuration-demo-page.tsx (shared form/detail), fe/app/lib/use-yard-demo.ts (shared store subscription), fe/app/routes/_dashboard.master-data.yard-configuration/route.tsx (Outlet shell), sibling index/add/$id index/$id edit routes, and sidebar.tsx. Existing openapitools.json changes were left untouched.
- Verification: source inspection and FE git diff --check were executed. The owner subsequently reported FE build/typecheck PASS and successful prototype operation on 18 November 2026. Detailed scenario and visual coverage remain limited to the [historical evidence](../smoke-test/real-production-planning-monitor-local-live-testing.md#historical-prototype-evidence). Owner retains command execution.
- Follow-up source review corrected actual prefix grouping of flat sample resources (including excluded BT/G examples), state retention across navigation outside the module, and the cleared-capacity Edit preview. These are source changes, not executed browser evidence.

### Latest Lane Availability Decisions And Source Adjustment

- Lane status is derived against the latest successful resource snapshot: Configured (available and saved), New (not previously configured), Needs Configuration (previously missing and now returned), Missing from BC (saved but unavailable). A failed sync is not evidence of removal.
- Create omits the status column because every offered lane starts unconfigured. Edit/Detail show status. Missing capacity is reset to null, read-only, excluded from required-field checks, helpers, available counts and total; its row remains for traceability. This supersedes the earlier last-capacity display suggestion.
- Returning lanes require fresh capacity, never automatic restoration. The demo retains missing markers on Save; once the returned lane receives a valid capacity and is saved it becomes Configured. New status persists until Save even after input is filled.
- If no eligible lanes exist, Edit may Save only Inactive; Active cannot be saved. Real BE validation, successful-sync ownership and processed history preservation still require implementation contracts; the prototype reads sample snapshots only.
- Local fixtures demonstrate M2-32 New, M2-31 returning/Needs Configuration, and historical M3-14 Missing. M3-14 is a deliberately synthetic historical row, not a claimed BC resource. Default candidate codes/counts remain based on earlier documented observations. List/Detail display Needs Configuration rather than a misleading complete total if eligible capacity is missing.
- Source adjusted in the Yard prototype only. No planning flow, persistence, BE/worker or BC call was changed. Syntax parsing and diff checks are static evidence. The later owner-reported build/typecheck and prototype operation results are recorded in the dated verification update.
- Follow-up review added route-identity remounting to prevent draft form values leaking between Yard routes, a minimum 0.001 m numeric guard matching input precision, distinct no-search-match versus all-configured empty states, and breadcrumbs. Status counts/badges now wrap within compact layouts; Missing rows are visually muted and actions match existing outlined master buttons. Browser/keyboard/mobile validation and the zero-eligible-lane runtime branch remain unexecuted.
- Edit/Detail lane tables provide a clearable status filter: Configured, New, Needs Configuration and Missing from BC. Default shows all lanes, with a shown/total count and a specific no-match empty state. Filtering changes visible rows only; draft capacity values, whole-Yard totals, required-capacity validation and Save membership remain unchanged. Create has no lane-status filter. Runtime verification remains pending.
- Lane header counts distinguish Available from BC, New / Returning and Missing from BC. Edit footer labels current draft progress as Valid Lane Capacities (for example 30 of 32) and Yard Capacity as Pending (2 lanes incomplete) until all eligible capacities are valid. New / Returning reflects saved membership and remains unchanged until Save; it is not the draft's remaining-input count. All counts ignore the presentation filter.
- Final filter styling uses a scoped Ant Design ConfigProvider: 40px control height, 224px width capped by its container, and 18px effective horizontal padding. Component tokens replace the earlier CSS height/padding overrides so selected text, arrow and clear affordances share the same sizing rules; the global theme is unchanged.
- Filter toolbar spacing supports wrapping and keeps the shown/total count together. The Edit footer separates labels from values, highlights incomplete capacity in amber, and wraps totals/actions on narrow layouts. Capacity displays and lane inputs use tabular numerals. Duplicate scoped CSS rules were consolidated. These are source-reviewed changes, not browser-verified results.

### Main-Thread Handoff: Yard API And Persistence Design

- Start with this Topic 5 for the agreed owner/PM rules and fe/docs/README.md for prototype entry points. Read the shared form, sample reconciliation/store and route permissions before freezing contracts. Do not treat mock names/counts/capacities or FE-only validation as authoritative BC data or server enforcement.
- Preserve the agreed baseline: one configuration per Yard Code; grouped full lane membership; editable Yard Name; individual lane capacities with a non-persisted initialization helper; calculated total; Active/Inactive without Delete; explicit New/returning/Missing handling. Type and unit selectors are removed from this scope. Owner has now confirmed meters for all M/A Lane capacities in the real module; no historical PCS conversion is defined.
- Carry the PM lifecycle decisions into real planning design: new planning uses current eligible configuration, Processed retains snapshots, unsupported Draft configuration blocks progression for user correction, and booking conflicts remain user-managed. The Yard prototype does not implement any of these planning integrations.
- The durable Yard behavior, ownership, schema/query/permission boundaries and source map have transferred to the [Yard guide](yard-configuration.md). Decision history and future planning interactions remain here; test results and retained fixtures remain in the [LOCAL evidence](../smoke-test/yard-configuration-resource-sync-local-live-testing.md).
- The 18 November Yard prototype delivery was FE-only/in-memory. It was subsequently replaced on real Yard routes by the persisted module described in the permanent guide. The planning simulation remains separate; no Yard allocator/QR/stock/BC-post integration is implied.
- Verification: source inspection and git diff --check were executed. The owner reports FE build/typecheck PASS and successful prototype operation on 18 November 2026. Detailed layout/interaction, keyboard/mobile and zero-eligible-lane coverage retain their individual verification status. This handoff remains design input for main-thread review. Owner retains build/test/generator/migration/server lifecycle execution.

## Topic 6: Sales Order Planning Monitor - 19 November 2026

### Scope And Ownership

- Owner approved the menu name Sales Order Planning Monitor and a read-only List/Detail scope. The owner-provided spreadsheet image at worktrees/1794974432078.png is the initial reference.
- This view monitors committed planning allocation per Sales Order and PANEL line. Only Processed planning contributes to Planned Qty. Draft contributes zero. Quantity ownership follows Topic 3.
- Main retains ownership of final technical contracts, implementation planning and real backend implementation. The subsequently authorized FE sample prototype is recorded below. Real Monitor APIs and firstConfirmedAt persistence remain unimplemented. The 22 November decision below approves the timestamp/legacy policy and a scoped existing SO worker local-finalization fix. The dedicated Monitor read permission is now present in the BE registry; real Monitor route/FE wiring remains pending.

### Sales Order Eligibility And First Confirmation

- Owner approved adding nullable firstConfirmedAt to the Sales Order header as a permanent first-successful-confirmation timestamp. It is a future field, absent from the audited Order model and migrations.
- Set it when the SO first successfully becomes Confirmed, atomically with the local confirmation transition. Preserve the original timestamp through status changes and subsequent confirmations.
- The monitoring scope includes every SO with firstConfirmedAt present and at least one PANEL line. Current SO status does not remove the record from this view. This supersedes the earlier status-list or current-status-plus-allocation OR suggestions.
- Existing header BC Blanket Sales Order references can be present at creation. SO staging status/document references live in the integration outbox. This monitoring scope uses the agreed future firstConfirmedAt field and line planning quantities.
- The later 22 November owner decision leaves legacy data untouched in this scope, with no history backfill authorized. Legacy without valid confirmation history remains NULL and does not appear in Monitor. Do not invent timestamps; the detailed policy below supersedes the earlier proposal to initialize legacy timestamps from history.

Agreed base selection predicate, before user search and planning-status filters:

```sql
WHERE o.firstConfirmedAt IS NOT NULL
  AND EXISTS (
      SELECT 1
      FROM tb_order_item oi
      WHERE oi.OrderId = o.id
        AND oi.category = 'PANEL'
  )
```

This is the agreed eligibility predicate. Final SQL, response shape, pagination/count strategy and query-plan verification belong to main.

### Agreed SO Timestamp And Existing Worker Local Finalization — 22 November 2026

Status: owner approved the consolidated SO/worker scope after source and timeout review and authorized recording it. These are future changes, not implemented behavior, an implementation plan or runtime acceptance. They are a narrow extension to the existing SO confirmation flow supporting Monitor, not authorization to connect the new planning writer to BC/QR/stock.

#### SO Storage, Ownership And Legacy

- Add tb_order.firstConfirmedAt as DATETIME NULL, default NULL, stored in UTC following existing timestamp conventions. Reflect it in the BE Order model and an alteration migration scoped to tb_order. Do not add a separate ever-confirmed flag, Monitor table or speculative timestamp index.
- The server owns this field. Create/Edit/Approval request bodies need no new timestamp input; ordinary edits/status changes must preserve a stored value. No existing SO response expansion is implicitly frozen here; Monitor response contracts follow separately.
- Record the first successful local transition to order_confirmed, not admin approval click, queue creation or a staging-item POST. Preserve an already-populated value using COALESCE(firstConfirmedAt, CURRENT_TIMESTAMP), or equivalent guarded assignment, within the successful local confirmation transaction. No separate timestamp lookup/write is needed solely for this assignment.
- Leave legacy data untouched in this scope. Do not run a historical backfill or substitute order createdAt, updatedAt, BC references, current status or the deployment date as confirmation evidence. Legacy without valid confirmation history remains NULL and is excluded by the agreed eligibility predicate. Any future legacy initialization requires a separate decision; this record does not authorize data repair.
- Reuse the existing tb_order_item.qtyProductionPlanned foundation counter. Ordered quantity remains unchanged; remaining is quantity minus that counter. Draft contributes zero; only successful planning Process commits the affected increments atomically. Preserve existing confirmed-edit restrictions and permission flags rather than reimplementing foundation.

#### Scoped Source Findings And Accepted Local Fix

- BE src/usecases/order/flow/AdminApprovalUseCase.ts enqueues SO staging and keeps the local order at order_sent. Worker src/handlers/bc/soStagingPush/handler.ts posts staging entries and calls the BC process function before src/handlers/bc/soStagingPush/db.ts finalizes the local SO.
- Existing finalizeOrderAfterSoStagingSuccess locks the SO and commits status, confirmation log and staging-log processing markers in one transaction. The handler currently marks its outbox SUCCESS afterward, through a separate query. A failure in that gap can leave a Confirmed SO with an unsuccessful outbox. A later Log Center failure also enters the broad failure handler, which can attempt to downgrade an already-successful outbox.
- SO staging currently fails fast: the handler writes FAILED and throws an UnrecoverableError rather than scheduling automatic retry. BE src/usecases/order/RetryBcSoStagingUseCase.ts permits manual retry based on outbox state without requiring order_sent. Successful staging items are skipped, but the BC process function can be called again before the finalizer rejects an already-Confirmed SO. This is a source-level failure-window finding, not evidence of an observed duplicate BC document or an executed failure test. Manual retry UI visibility is separate from the endpoint capability.
- Owner approves combining SO Confirmed, firstConfirmedAt, confirmation log, staging-log processing markers and SUCCESS for that same outbox into the existing local finalization transaction. Pass the caller-owned transaction through the relevant persistence helpers. Scope the result to the actual outbox/Order operation; current SO Confirmed status alone is not proof that any supplied outbox succeeded.
- Separate post-commit Log Center/error handling so a later reporting failure cannot downgrade committed outbox success or trigger another BC call solely to repair logging. Reuse existing outbox SUCCESS claim/retry guards; no new queue, Redis lock, generic idempotency table or request key is required for this local fix.
- This closes the identified local commit-to-outbox-success gap only. BC success followed by local transaction failure, lost/timeout BC responses, and end-to-end recovery based on BC operation correlation remain separate design scope. Do not blindly retry an uncertain external result, infer remote rollback from timeout, or acknowledge an unrelated outbox solely from SO status. No claim of full BC idempotency/recovery is made.

#### Transaction Duration, Timeout And Deployment Boundaries

```text
BC staging POSTs and process call: outside the local finalization transaction
    -> accept/normalize the successful response and prepare persistence payload
    -> short local transaction: SO + timestamp + audit/staging logs + same outbox SUCCESS
    -> commit
    -> Log Center/reporting, isolated from committed business success
```

- Retain external calls outside the transaction. Do not wrap staging loops, token refresh, BC processing, queue waits or Log Center work in the finalization transaction. Prepare pure calculations/response serialization beforehand where possible. Moving the existing outbox UPDATE into the transaction need not add a BC request or per-row write loop; retain targeted bulk staging-log updates by outbox.
- Exact SO/outbox lock order, conditional writes/affected-row checks and transaction-helper propagation require technical review against existing writers. No exact additional SQL count, lock-wait ceiling or runtime duration is certified here. Do not hold DB locks while waiting for BC or globally increase pool/isolation/timeout settings as part of this change.
- Source defaults are different deadlines: worker BC_REQUEST_TIMEOUT_MS is 30000 per HTTP request; FE actions-order-approval.tsx uses a default BC_CONFIRM_POLL_TIMEOUT_MS of 120000; DB pool acquire defaults to 30000 for connection acquisition, not transaction duration. Actual deployment settings were not inspected. Existing staging requests are sequential, so total job duration can exceed FE polling without a long finalization transaction.
- Owner reports a previous timeout caused by a long-running process, but its exact layer/root cause is not verified from an incident log here. This local consistency fix does not establish that BC/FE/DB timeouts are eliminated. A FE polling deadline does not cancel or prove failure of the worker, and a BC timeout does not prove remote rollback.
- The column must exist before a worker version writes it; deployment/migration ordering remains for the eventual owner-run execution. No server lifecycle or migration is run by this discussion.

This dated SO decision is documentation, not implementation evidence. Source review is Executed; application/failure/concurrency/performance verification is Pending and owner-run. Foundation/Yard PASS does not verify this scope. Later sections settle Monitor contracts/final technical direction; the single linked implementation plan now owns execution tracking. No source/model/migration, automated test/build/generator, live API/DB/BC/Redis operation, fixture, stage or commit is included by recording.

### List And Filters

- One row per Sales Order. Approved column order is Order ID, Customer PO, Project, Company Name, Panel Lines, Full, Partial, Not Planned and Action (Detail). Order ID displays application orderCode, as clarified in Prototype Wording.
- Project shows code and name, following Sales Order Tracking. Delivery Period is omitted following owner feedback.
- Panel Lines counts distinct saved PANEL lines. Multiple allocations of one line still count as one line. Accessories are excluded.
- Full counts lines whose Planned Qty equals Sales Order Qty. Partial counts lines with positive Planned Qty and positive Remaining to Plan. Not Planned counts lines with zero Planned Qty. Full + Partial + Not Planned equals Panel Lines under the quantity invariant in Topic 3.
- Example: five PANEL lines can show two Full, two Partial and one Not Planned. For a 100 PCS line, 100 planned is Full, 50 planned is Partial and zero planned is Not Planned.
- Four filter controls are approved: Search Order ID or Customer PO, Search Company Name, Search Project Name and Planning Status (All, Not Planned, Partial, Full).
- The Planning Status filter classifies the whole SO. All lines Full means Full; all lines Not Planned means Not Planned; every other valid combination means Partial, including a mix of Full and Not Planned lines.
- Text search uses the existing 500 ms debounce pattern. Filters apply before pagination and reset to page one. Reuse existing table/search/pagination components.
- List needs aggregate line counts, with bounded reads and no detail request/query per Sales Order. Compute counts over all PANEL lines of each matching SO. Query performance and any index proposal require evidence from the real implementation.

### Agreed Monitor List Contract — 22 November 2026

Status: owner approved recording parameters, response, three separate SELECTs, live-read consistency and error/empty behavior after review. This is the future real API contract, not an implemented route or runtime evidence. The final choice is separate count/page/aggregate queries; combining page and aggregation in one derived-table SELECT is not the accepted strategy.

#### Route, Access And Query Parameters

GET /v1/sales-order-planning-monitors requires authenticated INTERNAL access and the existing inventory.sales_order_planning_monitor.read permission. No new permission or additional Production Planning read permission is required solely for this List. Reuse existing auth/access scope; this does not broaden unrelated SO access.

| Parameter | Contract |
|---|---|
| page | Positive integer, default 1; validate safe pagination arithmetic |
| pageSize | Integer 1-100, default 10 |
| search | Optional, trimmed, maximum 150 characters; orderCode OR customerPoNumber contains search |
| companyName | Optional, trimmed, maximum 150 characters; Customer.company contains search |
| projectName | Optional, trimmed, maximum 150 characters; Project.name contains search |
| planningStatus | Optional NOT_PLANNED / PARTIAL / FULL; omitted/empty means all |

Empty text searches are treated as absent. Reuse shared Zod/query patterns and bound values. All filters combine with AND except the explicit orderCode/customerPoNumber OR. planningStatus is distinct from the current SO status; no SO-status, date, Yard, Lane, BC, QR, context or public sort parameter is introduced. Text filters use the agreed 500 ms FE debounce; filter/page-size changes reset page to one and preserve URL state through existing patterns. FE prototype URL names are adapted to this API contract rather than silently treated as generated SDK names.

Base eligibility remains firstConfirmedAt IS NOT NULL plus at least one saved PANEL line, regardless of current SO status. Filter before pagination. Default order is o.createdAt DESC, o.id DESC. Labels are current optional Project/Customer projections, not new snapshots. LEFT JOIN with deletedAt IS NULL in each relationship's ON clause preserves eligible SOs whose labels are unavailable; requested label searches naturally require a matching visible label.

#### Response And Count Semantics

HTTP 200 uses localized DataRetrievedSuccessfully and the existing pagination envelope:

```json
{
  "message": "Data retrieved successfully",
  "data": {
    "count": 1,
    "records": [
      {
        "id": 101,
        "orderCode": "PRJ-2026-0001/2026/11/000101",
        "customerPoNumber": "CUSTOMER-PO-001",
        "Project": {
          "id": "019a3210-0000-7000-8000-000000000001",
          "code": "PRJ-2026-0001",
          "name": "Example Project",
          "Customer": {
            "id": "019a3210-0000-7000-8000-000000000002",
            "company": "Example Construction"
          }
        },
        "panelLineCount": 5,
        "fullLineCount": 2,
        "partialLineCount": 2,
        "notPlannedLineCount": 1,
        "planningStatus": "PARTIAL"
      }
    ],
    "page": 1,
    "pageSize": 10,
    "pageNum": 1
  }
}
```

- id is the existing numeric SO ID, transported as a checked JSON integer consistent with existing SO readers. It is not a planning UUID or orderCode. Example values are illustrative, not fixtures or evidence of existing data.
- customerPoNumber is string/null. Project is object/null; Project.Customer is object/null independently. Available objects expose the selected existing identity/code/name/company fields shown above. FE displays unavailable labels as a dash without suppressing the SO.
- count is the number of matching SOs, not PANEL lines/PCS/allocations. pageNum is ceil(count / pageSize); zero matches yields count 0, records [], pageNum 0. Preserve requested valid page/pageSize. A valid page beyond available results also returns 200 with actual count/pageNum and empty records.
- The four LineCount fields are nonnegative checked JSON integers counting saved PANEL rows across the whole SO; ACCESSORY is excluded. Driver COUNT/SUM representations must be normalized consistently. Under the agreed positive-quantity/counter invariant, fullLineCount + partialLineCount + notPlannedLineCount = panelLineCount. Do not clamp invalid counters or invent a valid summary; final anomaly handling remains technical review.
- Derive planningStatus in BE from that same per-SO aggregate: all Full -> FULL; all Not Planned -> NOT_PLANNED; every other valid combination -> PARTIAL. No extra status column or Monitor summary table is needed.
- Action Detail uses the same Monitor permission. No edit/delete row flags, firstConfirmedAt/current SO status display fields, individual lines, allocations or operational QR/stock placeholders are added to this List. Detail contracts remain separate.

#### Three Separate Query Strategy

Target at most three SELECTs for a populated page, with no query per SO:

1. Count matching SOs. Use the common eligibility/search/status predicate; join Project only for project/company filtering and Customer only for company filtering. To-one joins and EXISTS avoid child-row multiplication; no DISTINCT/global PANEL GROUP BY is required.
2. Fetch the ordered page of SO headers plus optional Project/Customer labels with the exact same common predicate and LIMIT/OFFSET. Select only response/mapping/sort fields. These label joins are many-to-one and do not duplicate SO rows.
3. Aggregate all PANEL lines belonging to the returned SO IDs in one query, at most 100 IDs. Skip this query when the page is empty. Map by OrderId and merge in memory, without per-SO reads or loading individual lines.

Planning-status predicate fragments (each line subquery is scoped to oi.OrderId = o.id AND oi.category = 'PANEL'):

| Filter | Predicate before count/page |
|---|---|
| All | EXISTS at least one PANEL |
| FULL | EXISTS PANEL AND NOT EXISTS PANEL whose qtyProductionPlanned <> quantity |
| NOT_PLANNED | EXISTS PANEL AND NOT EXISTS PANEL whose qtyProductionPlanned > 0 |
| PARTIAL | EXISTS PANEL with qtyProductionPlanned > 0 AND EXISTS PANEL with qtyProductionPlanned < quantity |

PARTIAL's predicates already establish PANEL membership, so omit a redundant third base EXISTS in that case. FULL/NOT_PLANNED must retain membership checking so an empty SO does not match vacuous NOT EXISTS. These formulas assume the agreed quantity > 0 and 0 <= qtyProductionPlanned <= quantity invariant; the MIX of Full and Not Planned lines is PARTIAL even with no individually Partial line.

Representative third-query SQL:

```sql
SELECT
  oi.OrderId,
  COUNT(*) AS panelLineCount,
  SUM(oi.qtyProductionPlanned = oi.quantity) AS fullLineCount,
  SUM(oi.qtyProductionPlanned > 0
      AND oi.qtyProductionPlanned < oi.quantity) AS partialLineCount,
  SUM(oi.qtyProductionPlanned = 0) AS notPlannedLineCount
FROM tb_order_item oi
WHERE oi.OrderId IN (:visibleOrderIds)
  AND oi.category = 'PANEL'
GROUP BY oi.OrderId;
```

Build count/page predicates in one reusable query helper/builder to prevent drift; parameters remain bound rather than interpolated SQL input. Reuse OrderItem.quantity and qtyProductionPlanned without joining planning Source/PO/Lane/Bundle, Product Master, Yard, BC outbox or confirmation logs for these summaries. Only successful Process owns counter increments; Draft adds zero. Existing OrderId-prefix indexes support the proposed lookup direction; this is not EXPLAIN evidence or approval of another index.

The page bounds aggregate SO IDs/result groups, not the number of physical PANEL rows examined. Exact count and planning-status filtering may still inspect many matching SOs/lines. No unbounded full allocation graph is fetched, and no performance guarantee follows merely from a small query count. Runtime SQL plans/timing and final helper/arithmetic review remain pending; no global cache/pool/timeout tuning or package installation is required by this design.

#### Live Reads, Errors And Verification Boundary

- Use ordinary primary reads without a read transaction, row locks, per-SO version checks or automatic reconciliation retries for List. These three statements do not form one snapshot. Count can differ temporarily from the page, and a SO selected as NOT_PLANNED can show PARTIAL/FULL from the later aggregate if another user Processes in between. The owner accepts this live List behavior; refresh reapplies filters. Do not claim filter/aggregate snapshot consistency. Each returned SO's counts and derived planningStatus come from its one aggregate result.
- 401/403 cover unauthenticated/external/missing Monitor read access; 422 covers invalid query enums, lengths, integers, page sizes or unsafe pagination; 500 covers unexpected errors through the existing sanitized handler. Empty/out-of-range results are 200, not 404. Existing localized success/validation/error helpers and matching locales/en.json/locales/id.json entries apply.
- This dated List acceptance is documentation only, not an endpoint/model/migration or generated Swagger/SDK. Both Monitor Detail endpoints are subsequently agreed below; final technical direction is recorded above and execution tracking is now in the single linked implementation plan. Owner-run correctness/concurrency/query-plan/performance verification remains Pending. No application build/test/generator/server operation, fixture/live API/DB/BC/Redis access, stage or commit is performed by recording.

### Detail And Allocation Drilldown

- Two sections are approved: Overview and an expandable Panel Lines table.
- Overview shows Order ID, Customer PO, Project, Company Name, current Order Status, Planning Status and the Panel Lines / Full / Partial / Not Planned summary.
- Panel Lines columns are Sales Order Line, Product / Item Code, Length (mm), Sales Order Qty, Planned Qty, Remaining to Plan and Planning Status. Remaining equals Sales Order Qty minus Planned Qty.
- Expanding a line shows its Processed allocations with Planning Code, PO Number (BC) when available, Yard / Lane and Allocated Qty. One SO line may span several planning records, Yards and lanes.
- A missing BC PO number displays a dash. It does not prevent an otherwise valid Processed allocation from appearing. A line with no allocation shows No planning allocations yet.
- Planning Code links to the corresponding Production Planning detail. Detail filters are Search Item Code and Planning Status.
- Display aggregation grain is Planning + PO + Yard/Lane, summing the related allocated quantity for the expanded SO line. This is implemented and owner-accepted for the prototype; real API/query contracts remain main-owned.
- Owner clarification: regular PO grouping is one PO per lane, so each Monitor allocation row shows one physical lane. Multiple lanes appear as separate rows, and one SO line can span multiple planning/PO rows. Extra is grouped into one PO but excluded from this SO allocation Monitor.
- Example: a 100 PCS SO line allocated as 25 PCS in one planning/PO/lane and 25 PCS in another displays 50 Planned, 50 Remaining and Partial.

### Agreed Monitor Detail Contract — 22 November 2026

Status: owner approved recording two Detail endpoints, batched inline allocations, bounds, query/snapshot strategy, response/parameters and errors after review. Together with List, Monitor has three real routes. The earlier separate per-line allocation endpoint and live/no-transaction Lines proposals are superseded. No endpoint, model, migration or implementation plan is created by recording.

#### Routes, Scope And Parameters

| Route | Purpose | Read strategy |
|---|---|---|
| GET /v1/sales-order-planning-monitors/:id | SO Overview and summary of all PANEL lines | Two ordinary primary SELECTs without a read transaction |
| GET /v1/sales-order-planning-monitors/:id/lines | Paginated PANEL lines with allocations for the visible lines | Up to three primary SELECTs in one short REPEATABLE READ snapshot transaction |

Both require authenticated INTERNAL access and inventory.sales_order_planning_monitor.read using existing authorization/scope patterns. Path id is the existing numeric SO ID, validated as a supported positive safe integer. Apply the same eligibility as List: firstConfirmedAt present plus at least one PANEL, independent of current SO status. No additional Production Planning read permission is required merely to inspect Monitor data.

Overview has no pagination/filter parameters. Lines accepts page (positive integer, default 1), pageSize (integer 1-20, default 10), optional itemCode (contains search, trimmed, maximum 40 characters; blank omitted) and optional planningStatus (NOT_PLANNED/PARTIAL/FULL; omitted/empty means all). Validate safe pagination arithmetic. Filters combine with AND and apply before count/page; sort displayOrder ASC, id ASC. Adapt existing FE search URL state to these API names. No per-line allocation pagination parameter, public sort or all-lines mode is introduced.

#### Overview Response And Queries

Return 200 with localized DataRetrievedSuccessfully. Reuse the Monitor List record fields and add current SO status as status; the summary always covers the whole SO, regardless of Lines filters/page:

```json
{
  "message": "Data retrieved successfully",
  "data": {
    "id": 101,
    "orderCode": "PRJ-2026-0001/2026/11/000101",
    "customerPoNumber": "CUSTOMER-PO-001",
    "status": "order_confirmed",
    "Project": {
      "id": "019a3210-0000-7000-8000-000000000001",
      "code": "PRJ-2026-0001",
      "name": "Example Project",
      "Customer": {
        "id": "019a3210-0000-7000-8000-000000000002",
        "company": "Example Construction"
      }
    },
    "panelLineCount": 5,
    "fullLineCount": 2,
    "partialLineCount": 2,
    "notPlannedLineCount": 1,
    "planningStatus": "PARTIAL"
  }
}
```

customerPoNumber, Project and Project.Customer retain List's nullability/display rules. firstConfirmedAt is an eligibility input, not an added display field. Counts are PANEL-line counts, not PCS. Example values are illustrative and are not fixtures/live evidence.

1. Fetch one eligible SO by PK, selecting response identity/current status and optional to-one Project/Customer labels. Use LEFT JOIN with relationship deletedAt predicates in ON, as for List. Missing labels do not suppress the SO unless access scope itself rejects it. Missing/ineligible target returns 404.
2. Aggregate all saved PANEL lines WHERE OrderId = :orderId AND category = 'PANEL': COUNT(*), Full/Partial/Not Planned conditional sums using quantity and qtyProductionPlanned. Normalize aggregate numeric representations, COALESCE empty SUM values appropriately and derive overall planningStatus in memory. Do not join planning, bundles, Product Master or Yard for this summary.

#### Lines Response

Return 200 with localized DataRetrievedSuccessfully and the usual pagination envelope. count is matching PANEL lines, not allocation rows. Each record embeds all accepted Processed allocations for that line, within the response safety cap:

```json
{
  "message": "Data retrieved successfully",
  "data": {
    "count": 1,
    "records": [
      {
        "id": "019a3210-0000-7000-8000-000000000011",
        "displayOrder": 1,
        "snapProductCode": "PX0750000600XXXXN00",
        "snapProductName": "Example Panel",
        "itemCode": "PC07500006002900N00",
        "lengthMm": 2900,
        "quantity": 100,
        "qtyProductionPlanned": 50,
        "qtyRemainingToPlan": 50,
        "planningStatus": "PARTIAL",
        "allocations": [
          {
            "id": "019a3210-0000-7000-8000-000000000031",
            "planningId": "019a3210-0000-7000-8000-000000000041",
            "planningCode": "PP-2611-00001",
            "bcProdOrderNo": null,
            "yardCode": "Y1",
            "laneCode": "Y1-M1",
            "allocatedQty": 25
          },
          {
            "id": "019a3210-0000-7000-8000-000000000032",
            "planningId": "019a3210-0000-7000-8000-000000000042",
            "planningCode": "PP-2611-00002",
            "bcProdOrderNo": null,
            "yardCode": "Y2",
            "laneCode": "Y2-M1",
            "allocatedQty": 25
          }
        ]
      }
    ],
    "page": 1,
    "pageSize": 10,
    "pageNum": 1
  }
}
```

- Record id is the existing OrderItem UUID; displayOrder is the saved SO line number. Reuse snapProductCode/snapProductName and quantity/qtyProductionPlanned/qtyRemainingToPlan naming from the existing planning-context SO-line dropdown, without invoking its current-master metadata enrichment for this reader. itemCode and lengthMm retain existing nullability; missing values display a dash rather than fabricated defaults.
- Allocation id is the local PO Line UUID. planningId supports navigation; planningCode, saved header Yard code and saved planning Lane code provide display labels. bcProdOrderNo is string/null and initially NULL in this local scope. allocatedQty is the positive PO Line quantity in PCS. Do not add QR/stock/BC retry fields or full planning graphs.
- allocations is always an array, [] when none. Source type must be SO and parent planning PROCESSED; WITHOUT_SO, EXTRA and Draft are excluded. Preserve the actual SO-line identity even when products/lengths match.
- Counter/quantity/length/display/count values use checked JSON integers or the stated nullable representation. Remaining is quantity minus qtyProductionPlanned, never clamped. For valid data, each line's allocation sum must equal its counter. The 50 PCS example reconciles as 25 + 25; it is not runtime evidence.
- Matching count 0 returns records [], pageNum 0. A valid out-of-range page returns actual count/pageNum and empty records, not 404. Retain requested valid page/pageSize. Do not repeat Overview inside this response.

#### Three Lines SELECTs And Allocation Bound

1. Validate eligible SO and count matching PANEL lines in one statement scoped by the SO PK. INNER JOIN all PANEL lines and GROUP BY o.id establishes membership; use COUNT(*) without line filters or SUM(CASE WHEN the shared line filter THEN 1 ELSE 0 END) with filters. A valid SO whose filters match nothing still returns count 0, while missing/ineligible/no-PANEL target yields no group and 404. This replaces the earlier LEFT JOIN plus separate PANEL EXISTS proposal. It does not aggregate the entire orders table.
2. Select only paginated line fields from tb_order_item WHERE OrderId = :orderId AND category = 'PANEL', applying the exact same filter expression as count, ORDER BY displayOrder ASC, id ASC, LIMIT/OFFSET. Derive remaining and line status from the saved quantity/counter values. Do not join allocations into this page or fan out line rows before pagination.
3. Fetch allocations in one batch for OrderItemId IN (:visibleLineIds), at most 20 IDs, additionally scoped by source.OrderId = :orderId and sourceType = 'SO'. Resolve Source -> planning (PROCESSED), PO Line, PO (REGULAR) and saved planning Lane. Enforce matching planning ownership through the joins. Select only allocation response fields plus OrderItemId for mapping. Use planning-header yardCodeSnapshot and planning-Lane laneCodeSnapshot; do not filter using current Yard/Resource availability or join master Yard/Lane configuration/Product Master.

Use pl.allocatedQty directly. Unique (planning, OrderItem) on Source and unique (PO, Source) on PO Line make one local PO Line the SO-line allocation for one PO/physical Lane; the approved prototype display grain therefore needs no bundle scan or extra SUM/GROUP BY in this reader. Order allocations deterministically by source.OrderItemId ASC, planning.createdAt DESC, planning.id DESC, PO Line.id ASC. Bind all values; do not accept child ownership IDs from FE as authorization.

Read at most 1001 allocation rows as lookahead for a hard maximum of 1000 across the entire Lines response, not per line. Detect overflow before reconciling sums or returning data. Overflow fails the whole request with localized 400, without truncated allocations, partial success or hidden hasMore. Lower pageSize may help a large page; a single line exceeding the cap still cannot be displayed through this initial design and would require a separately decided allocation-pagination extension. The owner accepts a safety cap with an error for this initial scope; it is not an allocation business limit or permission to modify stored data.

Skip allocation SELECT when the page is empty; target up to three SELECTs, not a mandatory fixed count for empty results. A returned line with no allocation gets []. Group/map results in memory, check quantity/counter bounds and reconcile allocation sums; no extra query or per-line read is needed. Inconsistent saved data fails through the sanitized internal-error path rather than silently rewriting counters or inventing quantities.

#### Snapshot, FE Behavior, Errors And Evidence

- List and Overview remain ordinary live primary reads without read transactions. Lines uses one short primary transaction with statement-consistent snapshot across all its SELECTs, explicitly REPEATABLE READ for this transaction rather than relying on an unverified global isolation default. Use the same caller transaction/connection for count, page and allocation helpers. Do not set global isolation/pool/timeout values or route one SELECT to a replica/cache.
- Use ordinary SELECTs without FOR UPDATE/LOCK IN SHARE MODE and no INSERT/UPDATE. Perform auth/parameter validation before opening the transaction; run only the necessary DB reads inside, release it promptly, and assemble/check the loaded response in memory afterward. Query failures roll back the read transaction and no success response is returned before all checks pass. Transaction setup/commit/isolation statements are additional to the three-SELECT target.
- Under MySQL/InnoDB snapshot semantics this avoids explicit row-lock contention with Process writers; it is not a guarantee of no timeout/deadlock/metadata-lock/pool wait. Snapshot duration, actual engine/configuration, plans and latency still require verification. The 20-line/1001-allocation limits bound returned data, not every physical row the optimizer may examine. Reuse appropriate PK/FK/OrderId-prefix indexes; no speculative index or package installation is approved.
- Overview and Lines are independent requests and can reflect different moments. There is no shared page-wide snapshot or global Monitor version. Only one Lines response reconciles its counters with allocations in its own snapshot, provided stored invariants hold. No extra polling/retry/version subsystem is introduced.
- Opening Detail loads Overview and Lines (target five SELECTs for a populated page); filtering/paging reloads Lines only (up to three SELECTs). Expand/Collapse All operates on already-returned allocations and requires no per-line HTTP request. Follow existing debounce/URL/loading/error patterns. Monitor access alone does not grant Planning Detail read: render the planning link only when the existing FE permission context permits it, otherwise show code as text; the destination still enforces its own authorization. No per-row permission query is needed.

| HTTP | Overview / Lines condition |
|---|---|
| 200 | Successful reads; Lines also uses 200 for no filter matches or valid out-of-range pages |
| 401 / 403 | Unauthenticated / external, missing Monitor access or access denied under existing scope |
| 404 | Target SO missing/not visible/not eligible for Monitor, not merely absent optional labels |
| 422 | Invalid SO ID/query, itemCode length, status enum, integer/page bounds or unsafe pagination |
| 400 | Lines response would exceed 1000 allocation rows; fail clearly without partial data |
| 500 | Unexpected query/handler failure or inconsistent quantity/allocation data, sanitized |

Use existing success/error/validation envelopes and matching locales/en.json/locales/id.json keys for all user-facing messages. Field errors identify the invalid parameter; exact new locale/constant spellings are finalized with Swagger/SDK. Do not expose DB internals or automatically reduce quantities, change stored data, repeat BC operations or add a third endpoint as part of this error handling.

This dated Detail contract is documentation, not code/model/migration, generated Swagger/SDK or runtime evidence. Source/design review and illustrative JSON arithmetic are not application/concurrency/performance PASS. Final technical direction is recorded above and the single linked implementation plan now owns SQL/DDL/integration and verification outputs. No further core endpoint is pending. Owner-run verification remains Pending; no build/test/generator/server lifecycle, fixture/live API/DB/BC/Redis operation, stage or commit is performed by recording.

### Permissions And Main-Thread Handoff

- Owner approved inventory.sales_order_planning_monitor.read for Monitor list, detail and allocation drilldown. Read-only scope requires one permission.
- The owner-approved new-module permission set comprises four existing Production Planning codes (inventory.production_planning.read/create/update/delete), three Yard Configuration codes awaiting implementation (master_data.yard_configuration.read/create/update) and the Monitor read code awaiting implementation (inventory.sales_order_planning_monitor.read). Yard has no Delete action.
- Production Planning codes already exist in the audited BE catalog and are wired in its FE prototype. Yard prototype temporarily reuses Project permissions by prior owner approval. Main must confirm registry availability and implement the dedicated Yard/Monitor permission wiring when authorized.
- Owner subsequently authorized the Monitor prototype with temporary inventory.production_planning.read access. The dedicated Monitor read permission remains the agreed real-module direction.
- The 22 November sections above settle firstConfirmedAt storage/legacy policy, the scoped existing SO worker local-finalization direction, Monitor List and both Detail route/parameter/response/query/consistency/error contracts. They remain unimplemented; the linked implementation plan tracks concrete helper/lock/DDL integration and owner runtime verification. No separate per-line allocation endpoint is included.
- Evidence for this topic is scoped source review and owner decisions only. No new live API/DB access, runtime tests, build/typecheck, generators or server lifecycle commands were run.

### Monitor Prototype Source Implementation - 19 November 2026

- FE List and Detail routes exist under /inventories/sales-order-planning-monitor, with an Inventory sidebar entry after Production Planning. Both pages and sidebar use inventory.production_planning.read temporarily, as approved by the owner.
- Source data is in fe/app/lib/sales-order-planning-monitor-preview.ts. It derives Processed SO-line commitments from shared planning bundles and groups drilldown rows by OrderItem identity, planning, PO and physical Yard/Lane. Custom sources and Draft are excluded. Ordered quantities, confirmation timestamps and current SO statuses are explicit preview assumptions.
- The sample includes 12 SOs with Full, Partial and Not Planned outcomes, over ten rows for pagination review, multi-lane allocation, a previously Confirmed SO currently shown as Order Created, unplanned demand and missing BC PO numbers. PP-2611-00005 is a new shared sample with 6 PCS / one bundle / 18 m for the first SO line, demonstrating allocation across two planning records. Item, source, PO and planning identities match the linked detail.
- List columns and filters follow the agreed scope. Summary counts are projected once for local list filtering/rendering. Detail uses shared Card, DisplayItemValue, order-status display and planning-status tags, with paginated PANEL lines, Expand All / Collapse All for visible lines, and allocation tables. Summary always covers the whole SO rather than only filtered lines.
- Numeric display reuses formatNumber with the existing en-SG separators. PCS, line counts and panel length in mm are integers, with no forced decimal places. Missing/blank Customer PO and BC PO numbers display a hyphen, matching existing Sales Order readers. Project uses code above name in both List and Overview. The agreed Monitor layout has no date column; sample firstConfirmedAt remains a UTC ISO timestamp used for eligibility.
- Search uses existing filled controls/SearchIcon, 500 ms debounce, coordinated filter updates and cleanup. URL state retains search, status, pagination and page size across reload/Back/Forward. Invalid pagination/status shows Reset Filters; valid out-of-range pages offer Go to first page. Text/status changes and page-size changes reset the page to one.
- Shared controls are in fe/app/components/sales-order-planning-monitor-controls.tsx. The list preserves its query in router state when opening detail. Planning Code links open existing Production Planning detail, where a scoped return action restores the Monitor detail URL and its list-return state. Normal planning navigation retains its existing destination.
- This delivery uses static samples with in-memory filtering. FirstConfirmedAt exists only in the sample view model. No actual SO, master, planning, worker, BC or stock writes are introduced, and no automatic booking or Yard allocator connection is added.
- Executed verification is TS/TSX syntax parsing, in-memory sample arithmetic/reconciliation and scoped source/diff checks. Verified sample identities, Processed-only allocation totals, remaining invariants, line-status totals, all three overall statuses, cross-plan allocation, missing PO display data and shared planning lane capacities. Final source recheck on 19 November 2026 reconciled 12 SOs, 35 PANEL lines and 37 allocation rows; every line satisfied ordered = planned + remaining and planned = sum of allocations. Allocation quantities matched the linked Processed planning bundles, with unique sample route IDs. Syntax parsing passed for all three Monitor TSX files; staged/unstaged diff checks passed. Owner build/typecheck and browser layout/interaction, navigation, debounce, pagination and keyboard/mobile verification remain pending for this revision. Earlier owner PASS reports predate this addition.

## Prototype Display Formats - 19 November 2026

- Production Planning, Yard Configuration and Sales Order Planning Monitor reuse the existing formatNumber helper and en-SG numeric separators. Displayed PCS and line/bundle/lane counts are whole numbers with zero shown explicitly.
- Production Planning displays volume in m³ with two decimal places. Meter lengths and Yard/lane capacities display up to three decimal places, matching the existing prototype precision. Length in mm remains a whole number. Formatting is applied at display time.
- Missing references/codes use a hyphen across the three prototypes, including the draft Bundle Code placeholder with Item Code beneath. Missing calculation or configuration values retain explicit Not calculated, Partial and Needs Configuration states.
- Production Due Date retains YYYY-MM-DD with date-only semantics. Created At retains the existing DD/MM/YYYY HH:mm:ss A browser-local display. Yard Configuration and the agreed Monitor layout have no date fields on display; Monitor firstConfirmedAt samples remain UTC ISO values.
- Source review aligned numeric list/detail cells, Yard status/progress counters, volume unit labels and missing-code placeholders. Underlying quantities, allocation rules, density null semantics and input precision retain their existing behavior.
- This formatting revision has source/syntax and diff-check evidence only. Earlier owner build/typecheck/runtime PASS reports predate this revision; latest owner verification remains pending.

## Prototype Wording - 19 November 2026

- Order ID identifies application orderCode in Planning Bundles and Monitor list/detail/search. Existing Sales Order detail separately labels bcSalesOrderNo as SO Number; these identifiers must not be conflated. PO Number (BC) remains the BC Production Order identifier.
- Prototype labels use Order Status for the current SO status, Sales Order Count across planning list/detail, Lanes for source allocations, Action for action columns and View detail for detail tooltips. Sales Order Line, Sales Order Qty and source types Sales Order / Without Sales Order / Extra retain their distinct meanings.
- Planning search uses Search Planning Code or Order ID, Monitor search uses Search Order ID or Customer PO and item search uses Search Item Code. Filter wording uses consistent title case. The form section Product Without Sales Order uses the full source name.
- Sources and Monitor use Company Name for the same company value. Form remaining quantity is labeled Remaining to Plan (PCS), and PCS / Bundle is consistent across bundle tables. Planning Bundles explicitly labels its filter All QR Statuses.
- Summary breakdowns attach m and m³ only to numeric values; unavailable text carries no unit. Volume remains two decimals and partial values retain their marker. Planned Qty (PCS) in planning Sources means this plan only, while Monitor Planned Qty (PCS) sums Processed allocations; their tooltips preserve this distinction.
- Matching data uses Planning Code, Production Due Date, Sources, Concrete Volume and Product / Item Code across list, detail and form. Compact table headers use explicit line breaks without changing the column widths. Units stay mm for individual panel length/dimensions, m for total length/lane capacity, m³ for concrete volume and PCS for panel quantities. Units appear in either the heading or value as appropriate; identifiers are not number-formatted.
- Source and scoped diff checks only. Owner build/typecheck and browser verification remain pending for this wording revision.
- Table sizing after the wording update keeps Sales Order Count on two lines with space for its hint and Sources at 195px with source badges allowed to wrap. Sources uses a two-line Sales Order Line header. Planning Bundles Type is 195px. Horizontal scroll widths match declared column totals, including the SO-selection, Auto Bundle, Summary and Sources line tables.
- Yard list uses fixed columns with bounded space for names, counts, capacity, status and actions. Yard lane tables use fixed layout with the remaining width assigned to lane names; long names can wrap. Monitor retains its existing separate widths for references, project/company and counts. Static TSX parsing, column-total reconciliation and diff checks passed for the sizing revision; owner browser/build/typecheck verification remains pending.

## Verification And Execution Boundaries

The following bullets describe the original foundation decision review, not the subsequently authorized Yard FE implementation. Topic 5 owns Yard-specific source changes and pending verification; it does not claim runtime acceptance.

- Evidence: source/document review and inspection of the owner-provided image only. Existing documents may contain historical live evidence; this discussion performed no live verification.
- No application changes, runtime tests, benchmarks, API/DB access, fixtures, migrations, generation, installation or server lifecycle actions were performed for this decision.
- Lookup cost is supported by the source structure; runtime performance has not been measured.
- The owner runs build/test/migrate/generator/install/server commands. Live actions require explicit authorization and a verified target.
- Preserve unrelated and staged changes; do not add indexes without query evidence.

## Prototype UI Scope Checkpoint — 17 November 2026

- The prototype UI feedback is complete for the current scope. It covers Select All Sales Order Lines, regular and Extra summary breakdowns, explicit unavailable density and volume states, the Draft/Processed confirmation flow, Sales Order wording, PO and lane display, Planning Bundles search/pagination/Bundle Code behavior, QR thumbnail preview and FE Production Planning permissions.
- Summary Submit presents Save Draft and Process Planning. The prototype keeps both actions local and shows explanatory simulation feedback. It does not add temporary records to the list, persist local state, update SO counters, create operational bundles or QR, call Business Central, or create stock movements.
- FE permission mapping uses inventory.production_planning.read, create, update and delete. Create and update are combined only at the form route so the route supports both new planning and draft editing.
- Remaining work moves to the BE discussion. Define persistence, endpoint contracts, Draft/Process transaction boundaries, SO remaining validation, locking order, idempotency, quantity ownership and future QR/PO/BC/Stock integration.
# FE Prototype Route Retirement - 24 November 2026

Owner approved removing the obsolete standalone Production Planning demo route
and synthetic SO selector after selected real/debug smoke. Real Create/Edit and
their debug modes remain. Shared components, CSS and fixtures under the former
demo folder remain live dependencies and must not be deleted as a directory.
Earlier prototype-preservation statements are historical; this decision
supersedes route preservation only. Post-cleanup FE build/typecheck are
owner-reported PASS on 24 November 2026. QA continues on real/debug routes using
the existing FE checklist; full-matrix/release acceptance remains separate.
No endpoint, persistence, QR/Stock/BC or writer scope changes.


## Regular Bundle Division Reference

| Thickness (mm) | Target minimum PCS | Maximum PCS |
|---|---:|---:|
| 75 | 5 | 8 |
| 90 | 4 | 6 |
| 100 | 4 | 6 |
| 125 | 2 | 5 |
| 150 | 2 | 4 |
| 200 | 2 | 3 |

For each source line, use the fewest bundles: `ceil(quantity / maximum)`. If the quantity can fit within that count's minimum/maximum range, fill earlier bundles toward maximum while reserving the minimum for the remainder. Otherwise use maximum-sized bundles plus a smaller remainder. Preserve every PCS exactly; minimum is a target, never a rejection rule for a remainder.

| Quantity, range 4-6 | Division | Grouped display: bundles x PCS |
|---:|---|---|
| 5 | 5 | 1 x 5 |
| 7 | 6 + 1 | 1 x 6; 1 x 1 |
| 8 | 4 + 4 | 2 x 4 |
| 10 | 6 + 4 | 1 x 6; 1 x 4 |
| 13 | 5 + 4 + 4 | 1 x 5; 2 x 4 |
| 20 | 6 + 6 + 4 + 4 | 2 x 6; 2 x 4 |

All regular planning lengths use this range, including below 500 mm. Do not revalidate saved SO length against current Product Master length bounds, regenerate its saved item code or parse dimension strings. Missing thickness/range stays visible and blocks a selected source; uncheck it or correct data/config rather than silently skipping it. Without SO and Extra inputs use selected master length min/max/step and generated item-code preview; extras bypass bundle PCS range only.

Real Create QR is unchanged: below 500 mm it exempts the thickness maximum; at 500 mm and above the maximum applies. Generic quantity/length rules remain active and no minimum enforcement was added. For the new real planning module, the owner confirmed the same thickness range at every length; see [panel data confirmation](panel-data-confirmation.md#4-auto-bundle-for-short-panels-500-mm). Existing QR validation remains separate.


## Future BC / QR / Stock Integration Questions

These questions are outside the completed local planning scope, not missing
requirements for its acceptance. Existing QR/Stock/BC flows remain unchanged.

- Confirm BC multi-item PO staging, grouping/correlation keys, trigger scope and
  readback of PO and line identities before integrating local planning PO groups.
- Define consolidation versus separate SO/Without SO lines while retaining reverse
  quantity correlation by source, not item code alone.
- Define lane/resource/location snapshots and PO identity when a physical lane is
  reused; Extra may span lanes and must retain each bundle's original lane.
- Define per-bundle Stock In mapping for multi-PO planning and whether QR actions
  may proceed after partial PO success.
- Define uncertain-outcome reconciliation and recovery without recreating
  successful POs or blindly retrying ambiguous writes.

The current Create Production Order BC contract does not establish these
multi-item capabilities. Local Draft/Process ownership and idempotency are already
implemented; these future questions do not reopen them or authorize new writers.
