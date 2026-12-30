# Requirement changes

Every change to [workflow/requirement.md](../../workflow/requirement.md) is logged here, **newest first**, with the
plan tasks it caused. The tasks themselves live in each menu doc under **"Requirement changes — <date>"**, so one
menu = one doc to work from.

How to record a change:
1. Update `workflow/requirement.md` (the SSOT).
2. Add an entry below: date, what changed, source (meeting / notes / decision), requirement IDs, tasks added,
   changed or struck.
3. Add or edit the tasks in the menu doc. Never delete a task: strike it (`~~…~~`) and give the reason and date.
4. When a task is done, tick it `[x] (YYYY-MM-DD)` in the menu doc and update the status table below.

## Log

### 2026-12-30 — Incomplete product data and repack length

Owner decision amending PM-INV-07 and PM-INV-08: the stricter behaviour of the live app stays. INV-04. Prototype,
web and mobile.

- **Repack length (PM-INV-07):** the length rule applies to every result bundle, also a repack at the source's own
  length. Replaces "Repacking at the source's own length is not a recut and is not checked by this rule".
- **Length settings missing (PM-INV-07):** a product without a valid minimum, maximum and step cannot produce a result
  bundle, also when all sources are Extra. Replaces "A product without a configured minimum and step has no rule to
  apply".
- **Maximum missing (PM-INV-08):** a product without a known maximum pieces cannot produce a result bundle, unless all
  source bundles are Extra. Replaces "When the product has no known maximum, nothing is enforced".
- **Full Crushing** has no result bundle and is not blocked, in the backend (`e5de0c0`) and in the web form. Owner
  answer 2026-12-30: keep it as the app does now, so it stays allowed for a product with incomplete data.
- **Messages differ** between backend and web form, so the prototype texts are provisional. Length settings:
  backend "Panel length configuration is unavailable or invalid. Please contact an administrator.", web "Product
  length constraints unavailable" (used). Maximum: backend "The maximum PCS for this bundle is unavailable.", web
  "Product PCS maximum unavailable" (used). Out of range or step: backend "Panel length is out of allowed range" /
  "Panel length must follow the allowed step increment", web "Check the product length range and step"; the prototype
  keeps its own text with the range and step, now starting "Length must be".
- Task INV-04.20 / SYNC-04.10 in [Adjustment](inventory-stock/adjustment.md#requirement-changes--2026-12-30).
  INV-04.17 and INV-04.18 amended. No seed changed.

### 2026-12-30 — Adjustment only after Stock In

Owner decision. INV-03, INV-04, SYNC-04, SYNC-06, §4 status table. Prototype, web and mobile.

- **Stock In follows the plan** as far as possible. A different count at Stock In stays with Adjust quantity. Unchanged.
- **In Stock only:** repacking, recutting, crushing and combining accept only `IN_STOCK` bundles. A `QR_GENERATED`
  bundle, planned or an unscanned Adjustment result, is rejected at scan, on Save and in the API with
  "This bundle is not in stock yet. Stock In it first." Replaces "sources may be `QR_GENERATED` or `IN_STOCK`".
- **One group:** same product, Item and source length. Lane and planning do not matter once bundles are in stock.
- **PM-INV-04:** the part on originals adjusted before Stock In no longer applies to new Adjustments. Records saved
  before this rule still read, stock in and validate. Validate lane, statuses and SO returns stay.
- Unchanged: PM-INV-03, PM-INV-05 to PM-INV-09.
- Tasks INV-04.19 / SYNC-04.9 in [Adjustment](inventory-stock/adjustment.md#requirement-changes--2026-12-30) and
  INV-03.9 in [Production Plan Report](inventory-planning/production-plan-report.md#requirement-changes--2026-12-30).
  SYNC-04.2 amended; SYNC-04.5 and SYNC-04.6 superseded.

### 2026-12-29 — Historical shortfall measures the first receipt

Owner decision on PM-INV-09. INV-03. Prototype, web.

- **Historical shortfall (PM-INV-09):** planned pieces minus pieces received at Stock In. Pieces received and later
  returned to the SO by an Adjustment do not add to it: planned 6, received 6, Adjustment returns 2 → shortfall 0,
  Adjustment Return 2, Returned to SO 2. Replaces the prototype rule that subtracted those returns (the example gave 2).
- Unchanged: a bundle received short through Adjust quantity (6 → 5 is a shortfall of 1), an original adjusted before
  Stock In (PM-INV-04), Validate lane, lane status, Returned to SO, Adjustment Return and Undo.
- Task INV-03.8 in
  [Production Plan Report](inventory-planning/production-plan-report.md#requirement-changes--2026-12-29).

### 2026-12-29 — Adjustment: one SO line per result bundle, lane completion, BC correction, labels, recut length, maximum pieces

Owner decisions on PM-INV-03 to PM-INV-08. INV-01, INV-03, INV-04, SYNC-03, SYNC-04, SYNC-06. Prototype, web and mobile.

- **One result bundle, one Sales Order line (PM-INV-03):** sources from several SO lines are rejected whenever
  original-length pieces are kept; replacements come from stock without a Sales Order. Crushing only or recutting only
  across SO lines stays allowed. Replaces the 2026-12-28 rule that rejected only when pieces were missing.
- **Lane completion (PM-INV-04):** an original adjusted before Stock In is received once its original-length
  replacements in stock cover its planned pieces. A lane left short by recutting, crushing or a short repack is closed
  by Validate lane as Not Completed, also with nothing pending. Original-length result QR still unscanned at
  validation become invalid and their SO pieces return once; recut results stay valid. A result QR over two lanes is
  voided whole by either lane. Unscanned replacements show as pending before validation.
- **BC stock (PM-INV-05):** corrected manually in BC; the system sends nothing. New in the requirement. Person
  responsible not decided.
- **Label text (PM-INV-06):** result labels print REPACKING or RECUTTING in place of the lane. Source lanes are shown
  in Adjustment Detail.
- **Recut length (PM-INV-07):** a recut outside the product's minimum, maximum or step is rejected on Save; steps
  count from the minimum. Replaces the amber warning of 2026-12-23. Same-length repacking is not checked.
- **Maximum pieces (PM-INV-08):** a result bundle may not exceed the product maximum unless all source bundles of the
  group are Extra.
- Tasks INV-04.14 to INV-04.18, SYNC-03.5, SYNC-04.7, SYNC-04.8 and INV-01.10 in
  [Adjustment](inventory-stock/adjustment.md#requirement-changes--2026-12-29); INV-03.5 to INV-03.7, SYNC-06.4 and
  SYNC-06.5 in [Production Plan Report](inventory-planning/production-plan-report.md#requirement-changes--2026-12-29).
  INV-04.10 amended.

### 2026-12-29 — Stock In Summary per planning, Extra without a maximum

Owner decisions on PM-INV-01 and PM-INV-02. SYNC-05, INV-02. Prototype, web and mobile.

- **Summary grouping:** Stock In Summary groups per item + planning, the same as the backend. Replaces item + BC order +
  line (2026-12-23), which stays for bundles without a planning.
- **Extra:** always one bundle, whatever its quantity. The product maximum does not apply, so its count can change to any
  whole number of at least 1 at Stock In. Reason and permission stay required; nothing returns to an SO.
- Tasks INV-02.9 and INV-02.10 added, INV-02.7 and INV-02.8 amended in
  [Stock Management](inventory-stock/inventory-management.md#requirement-changes--2026-12-29).

### 2026-12-28 — Undo stops after BC posting

User decision. INV-01. The prototype follows the backend: a Stock In can be undone only while its BC production output is still pending and unsent. After that, correct the count from Adjustment. History shows why an undo is blocked. Journey 1.22 now undoes a mistaken Stock Out.

### 2026-12-28 — Stock In reconciliation proposal

[Internal review](../../journal/2026-12-28.md) · INV-02, INV-03, INV-04. [Implementation sequence and linked menu tasks](inventory-stock/inventory-management.md#stock-in-reconciliation-implementation-plan). Prototype reconciliation implemented. Owner approved 1A, 2A and 3A. Summary replaces the scanner shortcut. See the linked menu tasks and journal for verification.

### 2026-12-23 — Web Stock In and Adjustment follow the mobile flow

Source: `project-management/wbs/joegreen-web-stock-in-adjustment-multi-worker.md` (S1–S8, A1–A8) and the code in
`joegreen-html`. Prototype work is done and checked in the browser on 2026-12-23:
`web-stock-in-adjustment-check`, `check-modules --complete`, `inventory-check`, `access-check` and journeys 1.18, 1.26
and 2.2 pass. Open: at 390 px wide the web Adjustment number fields are too narrow to read (already so before this
change). The owner approved commit, push and deploy on 2026-12-23.

- **INV-01:** web Stock In scan list (confirm Remove, Clear All), draft kept on the device and cleared on signout or
  confirmed submit, receipt totals and pieces, and one shared BC-order rule: a bundle with no BC production order and
  not from an adjustment fails Stock In as `BC_MAPPING_INCOMPLETE` in the API for web and mobile, including
  mobile-built bundles (the check in `mobile/data.js` is removed). Tasks INV-01.6 to INV-01.9 in
  [Stock Management](inventory-stock/inventory-management.md#requirement-changes--2026-12-23).
- **INV-02, SYNC-05:** web Stock In review shows planned vs packed per item + BC order + line with the packing
  instruction, caps the packed count at the product maximum and requires a reason; Confirm Stock In stays locked
  while the count is over the maximum or the reason is blank (journey 1.26). Tasks INV-02.7, INV-02.8, SYNC-05.5.
- **INV-04, SYNC-04:** web Adjustment scan limit 100, Remove / Clear All with confirmation, draft; default result row
  (source length, 1 bundle, max pcs); Repacking / Recutting / Crushing labels; mobile length warnings (amber does not
  block, red does); Confirm Adjustment dialog and Discard Changes guard; result QR and Print QR labels in the detail
  (`inventory.qr_batch.print`); Adjust from Stock In on web with its own draft. Tasks INV-04.7 to INV-04.13 and
  SYNC-04.6 in [Adjustment](inventory-stock/adjustment.md#requirement-changes--2026-12-23).
- **Decisions:** camera / torch and NIIMBOT are not built on web; Stock Out flow unchanged; no new menu, route, role
  or permission.

### 2026-12-19 — Create Order keeps a blank project postal code blank

Source: owner decision after WA feedback #3, point 3.

- **ORD-10, MD-03:** Create Order no longer fills a blank project postal code from the customer, because that code can be
  wrong for a new site. This replaces the 2026-12-07 rule. A project's own postal code is still filled in. Task ORD-10.3 in
  [Create Order](projects/create-order.md); see also [Customer Management](master-data/customer-management.md).

### 2026-12-19 — WA feedback #3: order type names, product image, postal code, lane capacity 0

Source: WA feedback #3 and an owner decision on density. The prototype tasks are done. The
FE / BE tasks below are open needs.

- **ORD-04, ORD-05:** `REPEAT` is now **Bulk Order** and `SPLIT` is **Duplicate Order**. Only names change. Tasks
  ORD-05.2 and ORD-05.3 in [Create Order](projects/create-order.md), 1-13 in
  [Journey 1](guided-journey/journey-1-order-to-delivery.md).
- **ORD-10 (new):** postal code is optional on orders and saved as `null`. Tasks ORD-10.1 and ORD-10.2 in
  [Create Order](projects/create-order.md); see also [Project Management](master-data/project-management.md).
- **MD-12 (new):** product image in Edit Product, for BC products too. This changes the 2026-12-07 rule that a product
  edit changes only its status. Tasks MD-12.1 and MD-12.2 in [Product](master-data/product.md).
- **MD-13 (new):** lane capacity accepts 0. Such a lane is configured but cannot be planned. Tasks MD-13.1 and MD-13.2
  in [Yard Configuration](master-data/yard-configuration.md).
- **MD-06 (confirmed, no change):** the owner confirmed on 2026-12-19 one density per panel type. The current rule
  stays and Admin can still change the value. No density code changed.

### 2026-12-18 — Guided journeys Sample Data tab and Preview

- Add a **Sample Data** tab to `#/journeys` (`js/pages/journey-samples.js`) that lists staged records by area with
  a **Preview** button. Preview opens a read-only local dialog with the record's code, status and relevant fields.
  No transaction, seed or BC data is changed. Scenario tab, search, filters and Start remain unchanged.
- Coverage: Production Planning, Production Plan Report, SO Monitor, Orders, Replacement, Bundles, Stock Correction,
  BC Integration, Yards, Products. Cases without staging records are shown as local simulations with a short reason.

### 2026-12-18 — Production Planning identity and Yard placement

- Production Planning list columns are grouped as Planning Code, Production Due Date, Shift, Yard, Status. Draft actions read "Edit Draft".
- Production Planning form moves the searchable Yard control to the first step with Production Due Date and Shift; all three are required before source selection or slot lookup. Slot responses are ignored when stale. Auto Bundle, Auto Lane and Summary show the same identity summary.
- Requirement: PRD-05, PRD-06, PRD-09. Plan task: docs/plan/inventory-planning/production-planning.md.

### 2026-12-15 — Role notification settings and sample inboxes

- The client wants to review which roles receive order alerts. Start [Role Management](master-data/role-management.md)
  with eligible events enabled. Keep permissions, recipient scope and read history intact when alerts change.
- Connect [Notifications](settings/notifications.md) to order actions and demonstrate the saved settings
  in [Journey 3](guided-journey/journey-3-access.md). The source backend supplies event rules. The role
  preferences are a proposed extension in the mock.

### 2026-12-14 — Notification preview

- User request for [WP-8 Notifications](settings/notifications.md). Limit the header preview to the five newest
  unread entries and open the paginated inbox with **View all notifications**. Follow the source header's
  read behavior for previewed items. Extend the sample inbox using existing order events.

### 2026-12-14 — Production List wire labels

- User request for [PRD-08.28](inventory-planning/cutting-list.md). Use bold uppercase **WIRE KECIL**
  for W30 and **WIRE BESAR** for W45 and W60 in the summary and detail, on screen and in print.

### 2026-12-12 — Mobile Plan Detail and Adjustment printing

- User decision superseding D1 for [SYNC-01.2](inventory-planning/production-plan-report.md) and SYNC-08.
  Mobile Plan Detail shows Stock In progress only, matching Penpot 07. Shared Stock Out data and web reports stay unchanged.
- User feedback on [SYNC-04.4](inventory-stock/adjustment.md). Workers with QR print permission can print result
  labels from Adjustment Detail via browser print or the mobile NIIMBOT simulation. Both changes are implemented in the mock.

### 2026-12-11 — Mobile redesign decisions D1–D4 (no requirement text change)

- User approved the four implementation decisions of the Penpot mobile redesign (handoff in
  [progress](progress.md)): D1 Plan Detail shows a read-only Stock Out progress row (as SYNC-07 / SYNC-08 already
  ask); D2 the quantity-change reason reads "Reason for quantity change" on mobile only (web keeps "Reason for
  adjustment"); D3 a Repacking / Recutting / Crushing flag per adjustment result row replaces the "New Length" pill on
  mobile; D4 Adjust from Stock In uses its own draft so the Adjustment tab draft is untouched. Requirement IDs:
  SYNC-04, SYNC-05, SYNC-07, SYNC-08. Task changed: the "New Length" line in
  [Adjustment](inventory-stock/adjustment.md) (struck for mobile).

### 2026-12-11 — Adjust a bundle from Review Stock In

- A bundle that needs repack, recut or crush in the middle of Stock In can be sent to Create Adjustment from the Stock In
  scanned list (not from Review Stock In, corrected 2026-12-11); it leaves the Stock In list and is not scanned again. Source: user decision 2026-12-11 after checking
  `inventory-scanner` (separate drafts per flow; the adjusted source stays in the Stock In draft and fails at
  Confirm). Requirement: SYNC-04. Task: SYNC-04.5 in [Adjustment](inventory-stock/adjustment.md). Designed in
  Penpot (boards 06, 06c, 06d, 09b). Implemented in `mobile/` 2026-12-11; verified by
  `scripts/mobile-acceptance-check.mjs`.

### 2026-12-11 — Mobile Planning filters: date, yard, shift

- Mobile Planning list gains Date (production due date), Yard and Shift filters next to search and Stock In status.
  Source: user request 2026-12-11 during the Penpot mobile redesign. Requirement: SYNC-01. Task: SYNC-01.5 in
  [Production Plan Report](inventory-planning/production-plan-report.md). Designed in Penpot (board 03); implemented in
  `mobile/screens/planning.js` 2026-12-11 and verified by `scripts/mobile-acceptance-check.mjs`.

### 2026-12-11 — Clarified: quantity change vs Adjustment, and what "manual" stock out means

- No behaviour change; wording added to INV-02 and INV-05 after checking `inventory-scanner` and `backend-feat-166`.
  INV-02: a wrong count is fixed at Stock In on the same QR; Adjustment (INV-04) replaces the source QR with new QR.
  INV-05: "manual" stock out = not linked to an order or DO, still a QR scan from the Stock Out button (scan → review →
  confirm → receipt); the order-linked backend stock out is deprecated (client request 2026-02-05). No new tasks.

### 2026-12-11 — Mobile Stock History date filter

- Mobile Stock In / Stock Out History gains a transaction-date filter (Today by default, Yesterday, Last 7 days, All,
  From–To) with a count and Stock In / Stock Out pieces for the chosen dates. Source: user request 2026-12-11 during
  the Penpot mobile redesign. Requirement: SYNC-08. Designed in Penpot (board 11); implemented in
  `mobile/screens/stock-history.js` 2026-12-11 and verified by `scripts/mobile-acceptance-check.mjs`.
- Mobile Home gains **Recent activity** (the worker's last 3 history entries, link to Stock History), replacing the
  Stock History row. Same source and requirement (SYNC-08); Penpot board 02, implemented in `mobile/screens/home.js`
  2026-12-11 and verified by the same check.

### 2026-12-11 — Lane cement selection and worksheet totals

- Added optional OPC or GGBS selection to each lane in Auto Lane and carried the saved choice to the Supervisor
  summary as a column colour with a legend. The user selected OPC for lanes 01–14 and GGBS for lanes 15–32
  in the 28 December M2 Day sample. The colour scheme comes from the client Excel lane header.
  [WhatsApp feedback](../../workflow/feedback/wa-feedback%232.md#item-10-the-lane-header-client-excel)
- Removed the subtotal row from each lane and bolded the wire size descriptions. Both tables show BLOCK below
  the lane number. Centred the detail columns except Customer and Packing.
- Set **Print A3** as the Production List print action. Browser print also uses A3 landscape and the full lane summary.
  [PRD-06.7](inventory-planning/production-planning.md#prd-06-save-draft-and-auto-save--change) ·
  [PRD-08.28, PRD-08.32](inventory-planning/cutting-list.md#requirement-changes--2026-12-08-cutting-list-review)

### 2026-12-11 — Production List headings and table frames

- Matched the Marking & Cutting and Packing & QR Labelling headings to Supervisor. Thickened the table frames
  and the divider between the detail groups on screen and in print.
  [PRD-08.28–08.29](inventory-planning/cutting-list.md#requirement-changes--2026-12-08-cutting-list-review)

### 2026-12-11 — Solid flags in the diameter column

- **DIA (mm)** in both Production List tables displays **SOLID** or **X2 SOLID** for a diameter of 0 mm.
  [PRD-08.28](inventory-planning/cutting-list.md#requirement-changes--2026-12-08-cutting-list-review)

### 2026-12-11 — Production List panel flags

- The Production List marks X1, X2 and X3 individually when present in the shift and shows G40 for other panel types.
  [PRD-08.4](inventory-planning/cutting-list.md#prd-08-cutting-list-new--gap)

### 2026-12-11 — Production date in Start / End

- Moved the production date to the **Start / End** column in the Production List summary on screen and in print.
  [PRD-08.4](inventory-planning/cutting-list.md#prd-08-cutting-list-new--gap)

### 2026-12-11 — Block flag on the Production List

- The Supervisor lane summary puts a small **BLOCK** label below the lane number. Its **WIRE** row shows the wire
  code or a dash. In the detail table, a wired cut of 500 mm or less shows **BLOCK + WIRE**, a non-wired block
  shows **BLOCK** alone, and a regular non-wired cut shows a dash. The M2 Day sample on 28 December exercises both block cases.
  [PRD-08.31](inventory-planning/cutting-list.md#requirement-changes--2026-12-08-cutting-list-review)

### 2026-12-11 — Lane customisation

- Added optional free text per selected Auto Lane assignment and a **Customisation** row below **Wire / Non**
  in the Production List Supervisor summary. The note is stored with the plan lane.
  [Production Planning](inventory-planning/production-planning.md#prd-06-save-draft-and-auto-save--change) · [Production List](inventory-planning/cutting-list.md)

### 2026-12-11 — Draft lane utilisation in Production Plan Report

- Replaced the lane visualisation with a table. Saved Draft allocations have their own used length, balance,
  utilisation and status. For planners with update access, the Draft item opens its lane in Auto Lane. A
  Processed plan opens the existing Stock In & Validation flow. [PRD-09](inventory-planning/production-plan-report.md)

### 2026-12-11 — Single Production List worksheet

- The user removed the Packing List tab. Production List opens directly with its filters and A4/A3 print actions.
  Journey 1.4 and 1.27 now reach QR codes through the plan's Bundles tab. [PRD-08](inventory-planning/cutting-list.md)

### 2026-12-11 — Production List A3 printing

- Added A3 Landscape for Production List. The A3 Supervisor summary shows all configured lanes across the top,
  with compact spacing for yards such as M2 or layouts with more than 32 lanes.
  [PRD-08.29](inventory-planning/cutting-list.md#requirement-changes--2026-12-08-cutting-list-review)

### 2026-12-11 — Production List team layout

- The user clarified that the Production List only needs visual segmentation. Add **Supervisor** to the
  existing lane summary and group the existing detail columns under **Marking & Cutting** and **Packing &
  QR Labelling**. Machine No. / Operator stays below, Packing shows the saved option, and Bundle QR stays in
  the Packing List tab. [PRD-08.28–08.29](inventory-planning/cutting-list.md#requirement-changes--2026-12-08-cutting-list-review)

### 2026-12-11 — Production List lane layout

- The user restored the horizontal lane summary on screen and added **DIA (mm)** above **THICK (mm)**.
  The detail table starts with Lane, Panel Type, DIA, and Wire / Non, with Actual Cut and Short after PCS.
  Updated the screen and print layouts under [PRD-08.28–08.29](inventory-planning/cutting-list.md#requirement-changes--2026-12-08-cutting-list-review).

### 2026-12-11 — Mobile Planning, Adjustment, and personal stock history

- Farzana's [mobile feedback](../../workflow/feedback/wa-feedback%232.md) and user confirmation supersede the admin
  fallback in Q16 and Q24. Production plans are created on the web. Mobile Planning keeps web plan access and bundle
  QR printing (PRD-07, SYNC-01, SYNC-03).
- Mobile Adjustment contains the new bundle QR after repack or recut (SYNC-04). Mobile Stock In / Stock Out history
  shows each worker their own movements with type, panel description, length, quantity in pcs, date and time (INV-01, SYNC-08).
- Struck SYNC-01.3 and the mobile creation picker instruction in SYNC-01.1. Added implementation tasks SYNC-01.4
  and SYNC-08.4 and verification tasks SYNC-03.4 and SYNC-04.4.

### 2026-12-11 — Product descriptions in mobile Planning

- Updated SYNC-01 so operators see product names and specifications alongside codes in the mobile Planning list
  and the Create Production Plan picker. Source: [WhatsApp feedback](../../workflow/feedback/wa-feedback%232.md).

### 2026-12-10 — Seeded replacement-claim sample for Order Replacement

- No requirement changed. The staging dump has 0 rows in `tb_order_replacement_claim(_item)`, so `/orders/order-replacement`
  seeded 14 claims instead on real staging / BC Production confirmed orders (`js/mock/staging-replacement-claims.js`):
  all 5 statuses x both types, 13 projects, one 3-item claim, one claim on a new self-collection order built from the
  `BSO-JGMPL23-00053` / C042/02 `bsoDeliveredLines` (same lines as order 25). Footer stays `1-10 of 14`.
- Mock claim lifecycle now matches the backend (`app-source/backend-feat-166`): `code` is generated only on approval as
  `RPLC-{orderCode}-{approvalSequence}` per order (`ApproveOrderReplacementClaimUseCase.ts:241-243`), reject resets every
  `approvedQty`, and `ReviewedByAccountId` is stamped on approve/reject. Seed version 23 upgrades older saves in place.
- Journey 1.28-1.31 unchanged: it still creates its own claims on the Journey 1 order at runtime; the 7 counted seeded
  PANEL rows keep those claims on page 1 of the Customer Complaint report. Checks that asserted an empty claim table
  now assert the seeded counts / deltas. See [Order Replacement](orders/order-replacement.md#data-mock-api).

### 2026-12-10 — EO blocker & alignment note for PRD-02 (Sales Order Planning Monitor)

- Recorded EO implementation blocker for **PRD-02** (`B4`, `B17`): BC APIs for pulling closed Sales Order status from BC and closing SO lines in BC on plan confirmation are not yet available, so `order_closed` and the sync worker are deferred.
- Confirmed EO Monitor keeps its existing `firstConfirmedAt IS NOT NULL` eligibility (no intermediate `order_confirmed`-only filter change) because confirmed orders cannot be cancelled or item-edited and delivery transitions are disabled; filtering will ship together with `order_closed` and `B17`. See [Sales Order Planning Monitor](inventory-planning/sales-order-planning-monitor.md#decision-2026-12-05-open-question-11-closed-so-by-sync-kept-for-audit).

### 2026-12-09 — Compact report and User Guide filters

- Applied the existing 36 px control standard to report filters, report grouping buttons, User Guide search and
  format controls, and the search inputs inside both shared dropdowns. [Report filters](reports/order-trend.md#filter-bar-order-trend-list-filtertsx117-166) · [User Guide filters](settings/user-guide.md#filters-filter9-61-url-sp30-109)

### 2026-12-09 — Journey phases in the journey list

- The `#/journeys` list now groups Journey 0 by its setup phase: **Catalog setup and item review** (0.1–0.5),
  **Product import and sync** (0.6–0.9) and **Customer, project and yard** (0.10–0.12). A phase name is searchable,
  and the chapter table in the plan uses the same three groups. No requirement changed.
  [Journey 0](guided-journey/journey-0-master-data-setup.md)
- Journey 1 is grouped by the five workflow stages: **Create order** (1.1, 1.8–1.11), **Approval and Sales Order
  confirmation** (1.2, 1.12–1.16, 1.24), **Production planning** (1.3, 1.4, 1.17, 1.27), **Stock In and monitoring**
  (1.5, 1.18–1.23, 1.25, 1.26) and **Lane validation to Stock Out** (1.6, 1.7, 1.28–1.31). The list follows the stage
  order; the plan table keeps chapter order. [Journey 1](guided-journey/journey-1-order-to-delivery.md)
- Re-checked `journey-0-workflow.mmd` against `js/tour/journeys.js`: chapter numbers, chained `next` and the Journey 1
  handoff match; Truck and Delivery Calendar settings are marked as local settings, not a chapter.
- Journey 1 stage membership comes from `journey-1-workflow.mmd`; each chapter is listed in the stage where most of its
  walkthrough runs, so 1.3 (confirm, then plan) sits under Production planning and 1.24 under Sales Order confirmation.

### 2026-12-08 — Create and Edit Order browser verification

- Completed ORD-04.4, ORD-06.1 and ORD-08.1–08.3 in the prototype. The order-type cards, Review order count and
  load-weight breakdown display the requested red emphasis. Chrome checks both customer and admin wizards against
  the selected products' length rules and verifies the titles and empty states. [Plan Create Order](projects/create-order.md#client-feedback-2026-12-06-workflowfeedbackclient1md)

### 2026-12-08 — Production Planning unsaved changes

- Completed PRD-06.5. Back and in-app navigation warn before leaving a modified wizard. Keeping the wizard open
  preserves its step and inputs. The browser navigation test covers leaving after a completed save and Back
  while the first Save Draft request is in flight. [Production Planning](inventory-planning/production-planning.md#prd-06-save-draft-and-auto-save--change)

### 2026-12-08 — Deletion in Panel Types and Wire Types

- MD-09.8 and MD-11.5 show Delete only for user-added types. The API protects seeded types and keeps the reference checks before deleting a custom type.

### 2026-12-08 — Standard lengths in Panel Types

- MD-01.11 retires the BC Mapping editor. Panel Types and Wire Types provide input codes for BC import and sync. Standard lengths are editable in Panel Types and retain the previous saved value. Known BC compatibility rules remain automatic. Journey 0 verifies new lookups and catalog recovery.
- Panel Types shows the active standard lengths and planning defaults side by side above the catalog. The user removed the on-page guide.

### 2026-12-08 — Wire Type labels

- Renamed the tail format choices to **Wired, Wire Code** (`F30`, `F45`) and **Non Wire, Fixed Tail** (`N00`, `N0V`) in MD-11.4.

### 2026-12-08 — Panel Types search, dry weight and density

- Internal feedback merged density and planning defaults into **Panel Types**. The user confirmed Dry Weight uses
  kg/m², as in Product Master. Type-level dry weight is a reference. Planning uses the saved density to calculate m³.
  Import Product From BC accepts Product Prefix and searches the configured item prefixes. [Product plan](master-data/product.md#md-09-panel-types)

### 2026-12-08 — Effective prefix labels in Panel Types

- Rename the columns to **Standard Prefix** and **Custom Prefix**. Each column displays the Product Prefix when
  its own prefix is unset, matching the generated Item No. [Plan Product](master-data/product.md#md-09-panel-types)

### 2026-12-08 — Product naming and Panel Type deletion

- MD-09.6 uses the Panel Type Description as the Product Master name and adds deletion for unused types.
  G8T10 is retired from the catalogue. BC items with prefix PG continue under G2R1. [Plan Product](master-data/product.md#md-09-panel-types)

### 2026-12-08 — Panel Types descriptions and prefix uniqueness

- MD-09.5 adds an optional description to the list and editor. Product, Standard Item and Custom Item prefixes
  are reserved across all three fields for new types. The user confirmed that G2R1 and G8T10 keep their shared
  Product Prefix PG. Blank item prefix fields appear as blank in the list and inherit the Product Prefix during
  code generation. [Plan Product](master-data/product.md#md-09-panel-types)

### 2026-12-08 — Panel Type detection guide

- Added **How it works** under **How to fill Panel Types** to explain R1a precedence, the default PG fallback,
  and why G2R1 and G8T10 display the same three prefixes. [Panel Types guide](master-data/panel-types-guide.md#3-mengisi-bc-mapping)

### 2026-12-08 — Production Planning auto-save and draft recovery

- Verified PRD-06.1–06.4 and MD-05 in Free Use with the interval changed from one to two minutes. Reopening the draft
  from the list after closing the tab restores the due date, shift, SO lines, quantities, yard, and lane allocation.
  The form displays its draft title as soon as the save succeeds. [Production Planning](inventory-planning/production-planning.md#prd-06-save-draft-and-auto-save--change)

### 2026-12-08 — Repack Stock In and Web audit

- Journey 2.4 now checks the invalid source QR and stocks the replacement. Journey 2.5 follows the same adjustment
  into Web stock history and the original SO. Verified SYNC-04.1, SYNC-04.3, and INV-04.5 in the prototype.
  [Journey 2](guided-journey/journey-2-stock-correction.md)
- The user increased the damage claim sample to three pieces on one of the two panel lines. The two-piece Short
  Delivery claim continues to use the missing quantity on the sample delivery note. [ORD-09](orders/order-replacement.md)
- Journey 2.3 reports three damaged pieces on a six-piece bundle. The Broken Product list fits the quantity and
  its status in the desktop viewport. [Broken Product](inventory-stock/broken-product.md#desktop-verification--2026-12-08)

### 2026-12-08 — Order Replacement after Stock Out

- Fixed the walkthrough overlay in 1.28–1.31. The dropdown and review dialogs stay readable and the guide scrolls to
  the complaint rows once the report is visible. [Tour engine E-8](guided-journey/engine.md#tasks)
- Verified ORD-09 on one sample order from Journey 1.7. A simulated delivery note records quantities from the
  plan's dispatch. Chapters 1.28–1.31 cover a damage claim, a short-delivery claim, approval/rejection, and the
  report. The report reads the same claim item records and follows the backend's reviewed-status counting rules.
  [Journey 1](guided-journey/journey-1-order-to-delivery.md#acceptance-coverage)

### 2026-12-08 — Concrete volume by panel type

- The user clarified that the PDF feedback refers to different product types. Use the existing panel-type
  subtotals in PRD-08.26. Struck PRD-08.27 and MD-06.7 and removed the proposed mix code setting.
- PRD-08.30 adds the compact floor printout.
- Completed customer User Guide visibility in the mock (MD-07.1–2) and the mock repack shortfall in Journey 2.4
  (SYNC-04). Backend B12 and staging verification remain open.

### 2026-12-08 — Standard and Special packing sample

- Exercise the existing PRD-08 distinction in the M2 Night sample. Use a planner's double-packing note for the
  4,600 mm T45 line and leave the 5,500 mm T45 line on Standard. See [Production Planning](inventory-planning/production-planning.md#bc-production-order-sample-2026-12-08).

### 2026-12-08 — Cutting List summary and floor printout

- Show Machine No. next to Lane. Group the yard and shift, planned pieces, concrete volume and panel-type
  breakdown in the screen summary. Use an A4 landscape sheet with writing room, a print timestamp and
  page numbers for the yard. See [PRD-08.28–29](inventory-planning/cutting-list.md#requirement-changes--2026-12-08-cutting-list-review).

### 2026-12-08 — Journey 1 branch and scenario audit

- Map existing decisions from Create Order through Stock Out under ORD-01–08, PRD-01–09, INV-01–03,
  INV-05 and SYNC-01–10. Link each branch to a chapter, a Free Use control, an automated check or an external
  handoff. Business rules come from the existing baseline.
- Link the Mobile short bundle to the same Web SO allocation. Use distinct QR guard and missing reason
  walkthroughs, and add the multi-customer T45 plan review. See [Journey 1, task 1-11](guided-journey/journey-1-order-to-delivery.md#tasks).

### 2026-12-08 — Verify T45 against BC Production

- Add a curated BC Production item and UOM sample. Use the existing T and 45 mappings in Product import and
  show the generated Product ID and linked variants in Check BC Item. See
  [Product](master-data/product.md#bc-production-catalog-review-2026-12-08).
- Use open BSO references for five simulated orders and a processed shift with active T45, W45, W30 and N00
  items. See [Production Planning](inventory-planning/production-planning.md#bc-production-order-sample-2026-12-08).

### 2026-12-08 — Open the lane report from Cutting List

- PRD-08 carries the production date, yard and shift to Production Plan Report. PRD-09 shows the total planned
  length for those lanes beside the existing usage and concrete figures. See
  [Cutting List](inventory-planning/cutting-list.md#prd-08-cutting-list-new--gap) and
  [Lane Usage](inventory-planning/production-plan-report-lane-usage.md#report-layout).

### 2026-12-08 — Varied customer and panel sample

- Add five linked confirmed orders and a processed M2 shift for the lane usage, Cutting List and Packing List
  review. The existing product master and BSO references supply XS, X1, X2 and X3. See
  [Production Planning](inventory-planning/production-planning.md#varied-customer-and-panel-sample-2026-12-08).

### 2026-12-08 — Link production samples through the report and cutting sheets

- The existing December plans now demonstrate QR printing, Stock In, and a validated shortage using the same
  lanes, SO allocations, and bundles in Planning, Report, Cutting List and Packing List. The report and
  Cutting List use the quantity allocated to each lane when a source spans multiple lanes.
  See [Production Plan Report](inventory-planning/production-plan-report.md#linked-production-samples-2026-12-08).

### 2026-12-08 — Group the single Sales Order planning samples

- Expand the six single-SO examples to three or four available released SOs each. Keep the existing SO allocations
  while placing compatible lines in configured lanes. Update Monitor balances for processed plans, and keep draft
  quantities available. See [Production Planning](inventory-planning/production-planning.md#grouped-sales-order-samples-2026-12-08).

### 2026-12-07 — Order edit rules documented from `app-source`

- Documented the exact order and item editability rules (`canEdit`, `canEditTruckFields`, `canEditBcRelevantFields`,
  `updateConfirmedOrder`, and `OrderBcSyncGuardHelper`) verified against `app-source/backend-feat-166` and
  `app-source/fe-feat-166`. See [Order List & Tracking — Order Edit Rules](orders/order-list-and-tracking.md#order-edit-rules-source-app-sourcebackend-feat-166--fe-feat-166).

### 2026-12-07 — Five Sales Orders in one Production Planning sample

- Add a single processed M3 plan for five SOs already in the Monitor. It has nine lines, 156 pieces, 37 bundles,
  and six lanes. Build it with the existing allocator and use the same line quantities and references in both views.
  See [Production Planning](inventory-planning/production-planning.md#integrated-staging-samples-2026-12-07).

### 2026-12-07 — Compose Order and Planning scenarios from staging references

- Generate the delivery and A1 stock scenarios with mock transaction numbers and quantities. Add single-plan and
  split-shift allocations and a draft that leaves its SO balance open. Each confirmed sample has an SO Number and
  uses a consistent sample Customer PO across views. Repair missing SO references when restoring mock saves.
  See the [SO Planning Monitor](inventory-planning/sales-order-planning-monitor.md#integrated-staging-samples-2026-12-07).

### 2026-12-07 — More linked SO samples and postal codes

- Release the confirmed December sample orders in the mock so the Monitor has 30 panel SOs across three pages.
  Keep user edits when restoring a save from the three-row seed. See the [SO Planning Monitor](inventory-planning/sales-order-planning-monitor.md#integrated-staging-samples-2026-12-07).
- Check postal codes for all 63 sampled customers, use a staging-referenced fallback for blank samples, and
  ~~initialize Create Order from the customer's code when the project code is blank~~ (struck 2026-12-19, owner decision:
  it stays blank, ORD-10). See [Customer Management](master-data/customer-management.md#requirement-changes--2026-12-07-md-03).

### 2026-12-07 — Linked Order, SO Monitor and Production Planning samples

- The user asked for a continuous sample across all three screens. The staged order illustrates Not Planned, and two
  existing orders based on BC BSO lines illustrate Partial and Full through simulated releases and A1 plans. Monitor
  quantities use those plans and link to the allocations. See the [SO Planning Monitor](inventory-planning/sales-order-planning-monitor.md#integrated-staging-samples-2026-12-07).

### 2026-12-07 — Use a linked staging sample

- The user asked to use staging as a reference for sample data after the full snapshot approached browser quota.
  The extractor retains the projects, BSO lines and products needed for the existing December orders, journeys,
  and representative Master Data views. Browser saves and Journey handoff store edits against that seed. See
  [Free-use auto save](guided-journey/auto-save.md#tasks) and [Product](master-data/product.md#staging-catalog-review-2026-12-07).

### 2026-12-07 — Sample orders from staging references

- Order List gets 62 sample orders in December 2026, built from staging references: BSO lines with delivered
  quantity, active trucks, internal accounts by permission, project ship-to fields. One order per customer, two
  a day. Statuses stop at the order stage. Source: user decision 2026-12-07. See
  [Order List & Tracking](orders/order-list-and-tracking.md#requirement-changes--2026-12-07).

### 2026-12-07 — Master Data Product from staging

- Reviewed the full Product Master catalog against the dump for MD-01. Display saved panel and accessory weights
  in their respective units. Link staged BC accessories by their Product Master key and keep length variants under
  the existing master. See [Product](master-data/product.md#staging-catalog-review-2026-12-07).

### 2026-12-07 — Master Data customers with projects

- Use staging project ownership to scope the customer seed for MD-03. Project Management loads all 353 staged
  projects and Customer Management loads their 188 distinct customers. The customer-scoped project list and BC
  customer fixtures use the same owners. See [Customer Management](master-data/customer-management.md) and
  [Project Management](master-data/project-management.md).

### 2026-12-07 — Run Journey 1 from staging references

- Complete the customer order in 1.1 using the actual staging project, ship-to information, truck and allowed
  products. Next Chapter carries the order, plan and bundle records through 1.7. Alternatives run against the
  same staging references in local simulations. See [Journey 1 tasks 1-8 to 1-10](guided-journey/journey-1-order-to-delivery.md#tasks).

### 2026-12-07 — Staging identities for demo products

- Replaced 28 synthetic catalog entries with published staging products and kept their local IDs for the demo
  projects. Journey 1 now uses **Joe Green Wall Panel - Custom Hollow (V)** and its two staging item codes.
  See [MD-01 demo product identities](master-data/product.md#requirement-changes--2026-12-06-md-01-widened-md-08-new).

### 2026-12-07 — Product catalog samples from BC staging

- Connected 9 Product Masters and 18 BC item examples to Product and Import From BC. The sample uses `tb_product_master`, `tb_item`, `tb_bc_items` and `tb_bc_item_uoms` from the dump in `app-source/data/`. Used `tb_bc_sync_logs` to select the real prefix, wire tail and dimension cases. See [Product](master-data/product.md#md-01-product-code-mapping-for-new-bc-products--gap).

### 2026-12-07 — Cutting List PDF feedback

- The WhatsApp PDF review asks for packing instructions, a blank Machine No. field, and concrete volume by product
  type as clarified on 2026-12-08. The Cutting List labels the item code and shows volume by recorded panel type.
  See [PRD-08.25–27](inventory-planning/cutting-list.md#requirement-changes--2026-12-07-whatsapp-pdf-review).

### 2026-12-07 — Self Collection dates control item selection

- The user requested that Panel and Accessories each require their own collection dates before selection.
  The wizard explains the missing dates in the corresponding selection step. Review and the saved order
  show the dates for the categories ordered. See [ORD-07.8](projects/create-order.md#requirement-changes--2026-12-07).

### 2026-12-07 — Packed quantity in mobile Stock In review

- Show the planned and actual bundle counts together in the mobile review. Keep the proposed count and reason in the scan draft until Stock In is confirmed. The existing shared stock movement applies the adjustment. See [SYNC-05](inventory-stock/inventory-management.md#sync-05-bundle-quantity-change-at-scan--gap).

### 2026-12-07 — Customer PO duplicate check and Individual Loads

- The user clarified the local recording. ORD-02 compares the exact Customer PO input before any generated suffix.
  Added ORD-02.5 for the create validation and shared wizard error. Comparison scope across projects and customers
  is still open. [Create Order plan](projects/create-order.md#ord-02-customer-po-number-mandatory--change)
- The user confirmed that 24 Individual Loads go into one order under one PO. ORD-05 and its existing verification
  task now include this example. [Create Order plan](projects/create-order.md#ord-05-order-types--verify)

### 2026-12-07 — Products visible in the Production Planning list

- The user asked for each plan row to show its products by default. The expanded row includes item codes, lengths and pieces. See [Production Planning](inventory-planning/production-planning.md#requirement-changes--2026-12-07).

### 2026-12-07 — Packing List bundle preview

- The user requested a per-bundle table that expands directly below its Packing List row. The transcript calls out
  the number of QR labels issued and the customer on each assigned bundle. The client's packing instruction appears
  in the packing row alongside the planned quantities. See [PRD-08.24](inventory-planning/cutting-list.md#client-feedback-2026-12-06-packing-instruction).

### 2026-12-07 — Shared Production Plan Detail

- The user approved one plan detail for both menus. Keep the existing permission checks, open Lanes from Production Planning, and open Stock In & Validation at the selected lane from the report. See [PRD-09](inventory-planning/production-plan-report.md#requirement-changes--2026-12-07).

### 2026-12-07 — Lane-first Production Planning Detail

- The user requested a lane-first detail table with products and quantities visible on each row, plus generated QR previews in Bundles. See [Production Planning](inventory-planning/production-planning.md#requirement-changes--2026-12-07).

### 2026-12-07 — Standard packing for the Journey 1 example

- Removed the unsupported packing note from the XS Panel 2 demo. The 12-piece allocation uses Standard with one QR per bundle. See [PRD-08.22](inventory-planning/cutting-list.md#client-feedback-2026-12-06-packing-instruction).
- Added a Special packing note to the four-piece spare stock example for replacement of broken panels, based on the meeting discussion at 1:20:11. See [PRD-08.23](inventory-planning/cutting-list.md#client-feedback-2026-12-06-packing-instruction).

### 2026-12-07 — Editable concrete volume limit per shift

- The user selected Concrete Density as the location for the Cutting List's overtime reference. Seed 80 m³ and use the saved value for the display and overtime flag. See [PRD-08.21](inventory-planning/cutting-list.md#client-feedback-2026-12-06-packing-instruction) and [MD-06.6](master-data/product.md#md-06-concrete-density).
- A Cutting List row for multiple customers shows a bulleted list in the Customer column. See [PRD-08.3](inventory-planning/cutting-list.md#prd-08-cutting-list-new--gap).

### 2026-12-07 — Configuration review and setup guidance

- Product Master reads the same wire thickness codes as BC Mapping R3. Planning summaries point to the fallback
  setting and saved source details show the density used at save time. Added on-screen setup instructions for
  Product Settings, yard capacity, project load caps, lead times and planning auto-save. See
  [configuration review](master-data/product.md#configuration-review-2026-12-07).

### 2026-12-07 — Panel Weight configuration

- The workbook seeds initial dry weights. Administrators maintain profiles in the app. Local products can
  link a matching profile and BC-linked products keep their BC weight. See
  [MD-10](master-data/product.md#panel-weight-configuration-workbook-review) and
  [Journey 0.9](guided-journey/journey-0-master-data-setup.md).

### 2026-12-07 — BC Mapping staging verification

- Add an item check to the existing BC Mapping editor using the same rules as import. Preserve confirmed
  defaults and expose staging item evidence in the mapping link. Journey 0.1 restores the confirmed Rear
  mapping in its own session, and 0.3 traces a real unresolved PG item. Journey 0.10 follows a confirmed
  mapping from import preview through sync and Integration Logs. See
  [Product Settings](master-data/product.md#configuration-review-2026-12-07).

### 2026-12-07 — Panel dimensions in millimetres

- Clarified the units in ORD-06. Product Master uses whole mm and a 50 mm default length step. Order Review and Order Detail display the ordered length in mm. See [Create Order](projects/create-order.md) and [Product](master-data/product.md).

### 2026-12-07 — Close the completed guide

- Every chapter's completion card offers a close button that keeps the current Web or Mobile screen open. See [tour engine task E-7](guided-journey/engine.md#tasks).

### 2026-12-07 — More bundle and length examples in Journey 1.4

- Expanded the PRD-08 example with another released Sales Order and stock lines so the walkthrough includes several bundle sizes on one packing row. See [Journey 1](guided-journey/journey-1-order-to-delivery.md#acceptance-coverage).

### 2026-12-07 — Journey 1 example with two panel lengths

- The walkthrough demonstrates the existing PRD-03 and PRD-08 rules with two lengths of XS Panel 2 allocated to the same lane. See [Journey 1](guided-journey/journey-1-order-to-delivery.md#acceptance-coverage).

### 2026-12-07 — Lane assignment by Product ID and production slot

- The user clarified PRD-03 and PRD-05 using the lane discussion at 48:20–54:44. Assign each lane to one Product ID in its production date and shift. An available lane can take a different product in another slot. See [Production Planning](inventory-planning/production-planning.md#requirement-changes--2026-12-07).

### 2026-12-07 — Production Planning yard and lane choices

- The user requested that inactive choices be hidden. PRD-05 limits planning choices to active yards and excludes lanes missing from BC. See [Production Planning](inventory-planning/production-planning.md#requirement-changes--2026-12-07).

### 2026-12-07 — Packing List bundle quantities

- The user's packing-floor example clarified how PRD-08 should display bundle counts and size. The row shows how many bundles to make at each size. View bundles shows the planned pieces for each QR, and different items keep separate rows. See [PRD-08.18](inventory-planning/cutting-list.md#client-feedback-2026-12-06-packing-instruction).

### 2026-12-07 — Cutting List quantities

- The Cutting List shows pieces to cut in its rows and summary. Bundle and QR quantities belong on the Packing List. Source is the production-floor discussion in [the transcript](../../workflow/transcript.md#L61) and [PRD-08](inventory-planning/cutting-list.md#prd-08-cutting-list-new--gap).

### 2026-12-06 — Mobile Journey Exit

- Exit on Mobile keeps the current screen and closes the guide, matching Web. See [tour engine task E-6](guided-journey/engine.md#tasks).

### 2026-12-06 — Cutting List walkthrough

- Journey 1.4 reviews the Cutting List and Packing List on screen. The fixture combines the Sales Order plan with a stock plan in the same slot, showing five Product IDs. See [Journey 1 task 1-7](guided-journey/journey-1-order-to-delivery.md#tasks).
- Single-yard planning and list views display short lane labels, such as `L03`. The Cutting List explains SHORT with a 24-planned and 22-cut example. See [PRD-08.3](inventory-planning/cutting-list.md#prd-08-cutting-list-new--gap).

### 2026-12-06 — Guided Journey playback

- The journey popup now offers Next and Auto with a configurable delay. This affects the prototype walkthrough controls. See [tour engine task E-5](guided-journey/engine.md#tasks).

### 2026-12-06 — Journey 1 scenario and acceptance coverage

- Applied the existing order, production and inventory decisions to 1.8–1.26 in [Journey 1](guided-journey/journey-1-order-to-delivery.md). The browser scenarios use the same routes and actions as Free Use. The API check verifies resulting order, stock, planning and audit records.
- Updated the mock status and aligned the S4 summary with the existing cancellation-only decision under INV-03. No new business rule was added to the baseline.
- Verified mock ORD-01, PRD-02, PRD-05, INV-01–03, SYNC-05, SYNC-06, SYNC-08 and SYNC-10 behaviors. Live endpoint and integration tasks B13, B14 and B17 remain tracked below.

### 2026-12-06 — Journey 1 order to delivery

- Wired the order, approvals, released Sales Order, plan QR, packing, stock-in, lane validation and stock-out across
  Web and Mobile. The walkthrough uses one set of records through Next chapter, independent of Free Use.
- Applied ORD-04, ORD-05, ORD-07 and ORD-08 to the shared order form and PRD-08.17 to plan and packing instructions.
  SYNC-01, SYNC-02, SYNC-03, SYNC-06, SYNC-07 and SYNC-08 are demonstrated in the mock. See
  [Journey 1](guided-journey/journey-1-order-to-delivery.md).

### 2026-12-06 — Product Settings sidebar navigation

- Source is the user's request to reduce the Product header buttons. MD-04 now places Product Settings beside
  Product in Master Data. MD-01, MD-06 and MD-09 use the new entry point.
- Added MD-04.1–04.2 in [Product](master-data/product.md#md-04-product-settings-navigation) and 0-13 in
  [Journey 0](guided-journey/journey-0-master-data-setup.md).

### 2026-12-06 — Manage Panel Types

- Source is the user's request to manage the list under Product. MD-09 defines the shared catalog and MD-06
  refers to it for density rows.
- Added MD-09.1–09.4 in [Product](master-data/product.md) and 0-12 in [Journey 0](guided-journey/journey-0-master-data-setup.md).
  Production catalog and migration are tracked as B21.

### 2026-12-06 — BC product sync: why it skips, configurable rules, inactive when gone from BC

- Source: user request + code check of `backend-feat-166` and `fe-feat-166`.
- Found: every rule that decides a skip is hard-coded (prefix → panel type, wire tail, wire thickness codes, accessory
  pattern, standard lengths; `SearchBcItemsUseCase.ts`, `ProductWireHelper.ts`, `AppConstants.ts`). The pull-sync
  worker itself is not in `backend-feat-166` (only the enqueue and schedule). Letter T is already mapped (twelve).
  `ProductMaster.status` has INACTIVE but no sync sets it. The FE import modal gives one generic skip tooltip.
- Changed: **MD-01** widened to "all mapping rules configurable, each skip names its rule". New **MD-08**: a BC-sourced
  product missing after a complete successful sync becomes INACTIVE; restored when it returns.
- Tasks: added MD-01.6–01.8, MD-08.1–08.5 in [master-data/product.md](master-data/product.md). Backend B20.
- Decided (user, same day): today's hard-coded mapping values become the **seeder's initial data** (insert missing
  rows only, constants removed from code); a product back in BC returns to its **previous status**, and a hand-set
  INACTIVE is not undone by sync.
- Same rule applied to **MD-06** (density): hard-coded densities and the 1,000 kg/m³ fallback become seeder initial
  data (B15 updated).

### 2026-12-06 — NIIMBOT app only

- Source: user, "untuk niimbot cukup di apps aja, gak perlu ke web, di web hanya untuk monitor hasil live qty /
  monitoring data".
- Requirement: PRD-07 / SYNC-03 / Q28 updated; the Web Bluetooth decision from earlier today is struck.
- Tasks: SYNC-03.3 struck; backend B18 dropped.

### 2026-12-06 — All remaining open questions decided (follow recommendation)

- Source: user, "ya pertanyaan lainnya follow recommendation".
- Decided: Q4 lead time + calendar enough; Q8 PRD-09 enough; Q9 Under < 95 %, Optimal 95–100 %, Over > 100 %;
  Q17 no Repeat Delivery; Q18 keep M1 Extra + stock plans without SO; Q19 planned vs scanned in Production Plan
  Report; Q20 Master Data own group; Q21 row per lane (mock to Akhma); Q22 net casting length per lane in Yard
  Configuration; Q23 no manual entry of floor actuals now; Q29 planner enters Special packing instruction.
- Feedback follow-ups: bundle qty up to `maxPcsPerBundle`; extra pieces add stock only; empty states renamed; MD-07.3
  struck; web NIIMBOT via Web Bluetooth, porting the app's own BLE protocol code (B18).
- Tasks: PRD-08.10 struck, PRD-08.11, PRD-08.17, PRD-11.1 unblocked, SYNC-03.3, INV-02.6, ORD-08.2, MD-07.3 struck.
  §12 of `requirement.md` has no open question left.

### 2026-12-06 — Open question 1: Replacement / Repacking covered by name

- Source: user, "harus eksplisit mengcover replacement, repacking karena term itu cukup sering muncul di transcript".
- Requirement: §4 "Floor terms" table (Replacement ×3 meanings, Repacking, Recutting → screens and requirement IDs);
  new **ORD-09** Order Replacement (customer claim, Verify); INV-04 renamed and its acceptance asks for type names.
- Tasks: ORD-09.1–09.3 (orders/order-replacement.md), INV-04.5–04.6 (inventory-stock/adjustment.md).

### 2026-12-06 — Fix: decisions for open questions 3, 5, 6, 7 had landed in the wrong list

- The 2026-12-05 edit matched the milestone acceptance steps 3, 5, 6, 7 (§0.3) instead of open questions 3, 5, 6, 7,
  struck those steps and the sidebar table below them. Restored §0.3 (step 6 now says scan out without a DO number,
  per Q6 / Q25) and struck Q2, 3, 5, 6, 7 in §12. No requirement content changed.

### 2026-12-06 — Client feedback (`workflow/feedback/client#1.md`) checked against the requirement

- Source: 8 WhatsApp messages (2026-12-05 11:23–12:03) + 5 screenshots; user decisions 2026-12-06 ("1 tambah, 2 merah
  bold dan highlight, 3 ya follow, 4 follow feedback").
- Already covered: collection dates (ORD-07), cutting list (PRD-08), lane rules (PRD-03/04), Chita ↔ Farzana (§10).
- Changed: ORD-04 red + bold + highlighted incl. review TOTAL WEIGHT line (reverses the 2026-12-05 "not red");
  ORD-07 date titles; INV-02 quantity up or down; packing instruction Standard / Special (PRD-08, INV-01; open
  question 29). New: **ORD-08** section titles, **MD-07** User Guide for customers.
- Tasks: ORD-04.4, ORD-07.7, ORD-08.1–08.3 (projects/create-order.md); MD-07.1–07.3 (settings/user-guide.md);
  INV-02.6, INV-01.5, INV-02.1 struck (inventory-management.md); PRD-08.17 (cutting-list.md). Backend B19, B20.

### 2026-12-05 — Q2 decided; Warehouse role added to the web mock

- Source: user, "ya lakukan, role yg ada di inventory-scan tambahkan ke web".
- Q2 decided: cancel unused QR via Validate lane + quantity change at scan (INV-03.4, SYNC-06.3).
- Done: INV-06.3. `js/mock/roles.js` gets **Warehouse** (`ROLE_ID.WAREHOUSE`) with the scanner's codes minus
  `inventory.qr_batch.create`; `js/mock/users.js` gets `warehouse@joegreen.test`; `AGENTS.md` roles rule updated.
  The scanner has no roles of its own, only permission checks (`inventory-scanner/src/constants/permissions.ts`).
  Checks: check-modules, smoke, orders, orders-parity, master-data, master-data-render, inventory: PASS.

### 2026-12-05 — Open questions decided (user)

- Source: user answers to open questions 2–28.
- Decided: Q3 cap per project; Q5 quantity change in app and web (one action); Q6 DO / picking list from BC; Q7 m³ =
  weight ÷ density, density configurable (new **MD-06**); Q10 Role Management + seeded **Warehouse** role (no QR
  Authorization page); Q11 SO closed in BC → Closed by sync, hidden, kept for audit; Q12 old QR labels still scan;
  Q14 one order, two dates; Q15 current under/over-load behaviour is right; Q16 / Q24 app create hidden, admin-only;
  Q25 no DO for the milestone; Q26 reason + pieces back to the SO; Q27 end-to-end flow first; Q28 NIIMBOT first on app
  and web. **Q2 proposed** (cancel via Validate lane + quantity change at scan), waiting for the user's OK.
- Found in code: no bundle quantity-change endpoint anywhere; density hard-coded in `AppConstants.ts`; only Admin
  can log in to the app (Warehouse role never seeded); no NIIMBOT print on the web.
- Tasks: struck INV-06.1, MENU.4; decided INV-02.5, INV-05.4, SYNC-01.3, SYNC-02.2, SYNC-04.3, SYNC-05.3, SYNC-07.2,
  ORD-07.6; proposed INV-03.4, SYNC-06.3; added ORD-03.6, ORD-05.2, PRD-02.3, PRD-08.16, SYNC-03.3, INV-06.3,
  MD-06.1–06.3. Backend B15–B18.

### 2026-12-05 — ORD-04 clarified: highlight, not red

- User: "bukan angka load merah, tapi mau di highlight supaya user aware".
- `workflow/requirement.md` ORD-04, goal G2 and the transcript row reworded from "red" to "highlighted".
- Plan: ORD-04.1 / 04.2 struck, ORD-04.3 added (info callout on the order-type step and review). Code: red badge and
  red review text removed; `loadsNotice()` in `order-form.js`.

### 2026-12-05 — Requirement cross-links checked

- Change (no new requirement, no new task): SYNC linked from goals G4 / G7, new problem P9, PRD-07, INV-01 to INV-06,
  §7.0, §9 (web ↔ app consistency), §10 (app work in the milestone; Q27 blocks the live trial) and Appendix A.
  Check: every requirement ID is defined, in a goal, and in the status table below; every § and open question
  reference exists. PRD-11 and INV-07 stay out of the milestone (Later).

### 2026-12-05 — SYNC: web and mobile use the same QR (§3.2)

- Source: transcript `[55:15]`–`[1:47:13]` (plan once on the web, packer scans the same QR in the app); user: "mobile
  memang belum diimprove", plan first, code later.
- Finding: the backend has two inventory paths. The app reads QR batches (`/qr/bundle`, `/stock-movements`,
  `/adjustments`); web plans write plan bundles (`/inventory-bundles/lookup`, `/inventory-movements`). A web-plan QR
  cannot be scanned by the app today. In the mockup, `mobile/data.js` copies the web bundles and the two pages keep
  separate in-memory data, so nothing a phone does reaches the web.
- Requirement: `workflow/requirement.md` §3.2, SYNC-01 … SYNC-10; open questions 24–28.
- Tasks added (plan only): SYNC-01, 03, 06, 10 in
  [inventory-planning/production-plan-report.md](inventory-planning/production-plan-report.md#requirement-changes--2026-12-05-sync-web--mobile);
  SYNC-02, 05, 07, 08 in [inventory-stock/inventory-management.md](inventory-stock/inventory-management.md#requirement-changes--2026-12-05-sync-web--mobile);
  SYNC-04 in [inventory-stock/adjustment.md](inventory-stock/adjustment.md#requirement-changes--2026-12-05-sync-web--mobile);
  SYNC-09 in [inventory-stock/qr-authorization.md](inventory-stock/qr-authorization.md#requirement-changes--2026-12-05-sync-web--mobile).
  Backend B11 … B14 below. Suggested order: SYNC-08.1 (shared mock store) → SYNC-02, 03 → SYNC-06, 10 → SYNC-01, 04,
  05, 07.

### 2026-12-05 — Login role switcher; mock roles made real

- Source: user request (switch role on login and see its menu; mock data must follow reality).
- Change (mockup only, no requirement change): login page lists Role Management roles, previews each role's sidebar
  and signs in as it; landing page = first menu item. Mock roles cut to the 3 seeded ones with real permissions; login
  users, accounts, user-guide roles, notifications and checks follow. Rules recorded in `AGENTS.md`.
- Effect: the customer login is a Customer Creator (cannot approve; no User Guide, as seeded).

### 2026-12-05 — Sidebar plan detailed

- Source: user request to start with the sidebar groups so the app is easier to use.
- Change: Menu section rewritten with today vs target, the order of items inside each group (follows the work), and
  tasks MENU.1 … MENU.8 (MENU.7, MENU.8 new; MENU.6 now waits for MD-03.3 and Q20). Cutting List page already existed.

### 2026-12-05 — Excel cutting list is reference only

- Source: user, "ya that just for reference".
- Change: PRD-08 keeps the meeting's requirements; the Excel ideas move to "Ideas from the Excel (proposed)". Default
  layout is one row per lane (Q21). PRD-08.3 and PRD-08.6 restored; PRD-08.10 … 08.15 are proposals, built only after
  review.

### 2026-12-05 — PRD-08 Cutting List detailed from the Excel in use

- Source: `workflow/Manual Yard - 05 Dec '26 (DAY).xlsx` (one sheet per yard, morning shift).
- Change: PRD-08 now specifies the matrix layout (order lines × lanes 1–30), lane header (thickness, machine, net
  casting length), full line identity (client, project, PO, SO, Product ID, size, wire), packing instruction and PO /
  stock split, per-lane metres used and balance, totals per thickness and m³, blank floor columns (actual, reject
  lifting, reject storing, storing row), sign-off row, A4 landscape, "page x of y". New open questions 21–23.
- Tasks: PRD-08.3 and PRD-08.6 changed (struck and replaced), PRD-08.10 … PRD-08.15 added in
  [inventory-planning/cutting-list.md](inventory-planning/cutting-list.md).

### 2026-12-05 — ORD-07 self-collection dates decided

- Source: user decision, "panel pakai yg blockout date, self collection today" (notes.md 36–38).
- Change: panels use the Delivery Calendar block date (Delivery lead time + Blackout Dates); accessories can be
  collected today. Proposed: blackout days do not block accessories. Open question 13 closed; 14 still open.
- Tasks: ORD-07.1 … ORD-07.6 in [projects/create-order.md](projects/create-order.md#requirement-changes--2026-12-05),
  ORD-07.4 also in [orders/order-list-and-tracking.md](orders/order-list-and-tracking.md#requirement-changes--2026-12-05).

### 2026-12-05 — Baseline: requirement.md vs the mockup

- Source: meeting transcript 2026-12-05, notes.md, code check of `fe-html` on 2026-12-05.
- Change: first gap analysis; tasks added to every affected menu doc (table below). New screens: Cutting List
  (PRD-08), QR Authorization (INV-06). Menu regrouped into Order / Plan / Inventory Management (§0, MD-04).

## Status by requirement

| Req | Status | Tasks in |
|---|---|---|
| §0 / MD-04 Menu groups | Done, including both Project Management paths (MENU.10) | [Menu](#menu--0-md-04) below |
| ORD-01 Day / Week, lead time, blackout | Done (verify) | [projects/create-order.md](projects/create-order.md#requirement-changes--2026-12-05) |
| ORD-02 PO mandatory | Done 2026-12-05 | same |
| ORD-03 Load cap per project | Done 2026-12-05 (admin edit of the cap = MD-03) | same; admin bit in [orders/create-order.md](orders/create-order.md#requirement-changes--2026-12-05) |
| ORD-04 Highlight load count | Done 2026-12-08 (red emphasis for two or more loads) | [Create Order](projects/create-order.md#client-feedback-2026-12-06-workflowfeedbackclient1md) |
| ORD-05 Order types | Done (verify) | same |
| ORD-06 Length from master data | Done (verify) | same |
| ORD-09 Order Replacement (customer claim) | Done (verify) | [orders/order-replacement.md](orders/order-replacement.md) |
| ORD-08 Create Order section titles | Verified in the mock 2026-12-06 | [projects/create-order.md](projects/create-order.md#client-feedback-2026-12-06-workflowfeedbackclient1md) |
| ORD-07 Self-collection dates | Done 2026-12-05 (Self Collection lead-time setting now unused; Q14 default: one order, two dates) | same + [orders/order-list-and-tracking.md](orders/order-list-and-tracking.md#requirement-changes--2026-12-05) |
| PRD-01 "Order Line" | Done (verified 2026-12-05) | [inventory-planning/sales-order-planning-monitor.md](inventory-planning/sales-order-planning-monitor.md#requirement-changes--2026-12-05) |
| PRD-02 Monitor follows BC | Mock close reconciliation and read-only audit verified 2026-12-06 (live sync B17) | same |
| PRD-03 One Product ID per lane | Verified in the mock 2026-12-06 | [inventory-planning/production-planning.md](inventory-planning/production-planning.md#requirement-changes--2026-12-05) |
| PRD-04 Lanes in selected order | Done (2026-12-05) | same |
| PRD-05 One yard per plan | Same-date/shift lane exclusivity verified in the mock 2026-12-06 | same |
| PRD-06 Save draft + auto-save | Done 2026-12-05 (no warning on in-app navigation) | same |
| PRD-07 QR from plan | Done (verify) | [inventory-planning/production-plan-report.md](inventory-planning/production-plan-report.md#requirement-changes--2026-12-05) |
| PRD-08 Cutting / packing list | Done for the meeting scope (2026-12-05). Updated web summary and A4 floor printout (2026-12-08). Re-cut and re-pack lists remain proposed | [inventory-planning/cutting-list.md](inventory-planning/cutting-list.md) |
| PRD-09 Plan report summary + m³ | Done (verified 2026-12-05; was already built) | [inventory-planning/production-plan-report.md](inventory-planning/production-plan-report.md#requirement-changes--2026-12-05) |
| PRD-10 Debug hidden | Done (verified 2026-12-05) | [inventory-planning/production-planning.md](inventory-planning/production-planning.md#requirement-changes--2026-12-05) |
| PRD-11 Lane utilization | Partial (later) | same |
| INV-01 Scan in | Mock scan, packing instruction, audit, Undo and retry verified 2026-12-06. Web Stock In flow (draft, Clear All, receipt totals, shared BC-order rule) built and checked in the browser 2026-12-23 | [inventory-stock/inventory-management.md](inventory-stock/inventory-management.md#requirement-changes--2026-12-23) |
| INV-02 Adjust QR quantity | Verified on Web and Mobile mock 2026-12-06 (live endpoint B13). Web Stock In planned vs packed summary and locked Confirm added 2026-12-23 | same |
| INV-03 Unused QR | Mock listing, Validate Lane and scan rejection verified 2026-12-06 | [inventory-planning/production-plan-report.md](inventory-planning/production-plan-report.md#requirement-changes--2026-12-05) |
| INV-04 Repack / recut / broken | Done (verify). Web Adjustment flow (defaults, labels, warnings, Confirm dialog, Discard Changes, detail QR/print) built and checked in the browser 2026-12-23; number fields too narrow at 390 px (older issue, open). Sources In Stock only since 2026-12-30 (INV-04.19 / SYNC-04.9) | [inventory-stock/adjustment.md](inventory-stock/adjustment.md#requirement-changes--2026-12-23), [inventory-stock/broken-product.md](inventory-stock/broken-product.md#requirement-changes--2026-12-05) |
| INV-05 Scan out | Partial | [inventory-stock/inventory-management.md](inventory-stock/inventory-management.md#requirement-changes--2026-12-05) |
| INV-06 QR access via Role Management + Warehouse role | Partial (Warehouse role in mock; backend seed B16) | [inventory-stock/qr-authorization.md](inventory-stock/qr-authorization.md) (new) |
| INV-07 Production report | Later | — |
| SYNC-01 Web plan creation and mobile plan access | Web plans appear in the mobile mock. Removal of mobile creation access is open under SYNC-01.4. | [inventory-planning/production-plan-report.md](inventory-planning/production-plan-report.md#requirement-changes--2026-12-05-sync-web--mobile) |
| SYNC-02 App scans plan QR | Verified in the mock 2026-12-06 (production app B11) | [inventory-stock/inventory-management.md](inventory-stock/inventory-management.md#requirement-changes--2026-12-05-sync-web--mobile) |
| SYNC-03 Same label web / app | Verify printing from Mobile Planning under SYNC-03.4. | [Production Plan Report](inventory-planning/production-plan-report.md#sync-03-same-label-on-web-and-app--verify) |
| SYNC-04 Adjustment on plan bundles | Prototype repack verified. Mobile result QR verification and production backend B12 remain open. Web Adjust from Stock In added 2026-12-23. Sources In Stock only since 2026-12-30 (INV-04.19 / SYNC-04.9) | [inventory-stock/adjustment.md](inventory-stock/adjustment.md#requirement-changes--2026-12-23) |
| SYNC-05 Quantity change at scan (app) | Verified in the mock 2026-12-06 (live endpoint B13). Web Review Stock In matches mobile 2026-12-23 | [inventory-stock/inventory-management.md](inventory-stock/inventory-management.md#requirement-changes--2026-12-23) |
| SYNC-06 Unused QR seen on both | Mock validation and mobile rejection verified 2026-12-06 | production-plan-report.md (SYNC) |
| SYNC-07 Stock out (DO open) | Partial | inventory-management.md (SYNC) |
| SYNC-08 One stock and history | Shared movements verified in the prototype. Personal mobile history is open under SYNC-08.4. | [Inventory Management](inventory-stock/inventory-management.md#sync-08-one-live-stock-and-one-history--change) |
| SYNC-09 Same users / permissions | Done (verify) | [inventory-stock/qr-authorization.md](inventory-stock/qr-authorization.md#requirement-changes--2026-12-05-sync-web--mobile) |
| SYNC-10 BC from one path | Mock posting and retry verified 2026-12-06 (live posting B14) | production-plan-report.md (SYNC) |
| MD-01 BC item recognition and standard lengths | Mock complete 2026-12-08, including catalog detection, per-row skip logs and re-pull | [master-data/product.md](master-data/product.md#requirement-changes--2026-12-05) |
| MD-02 BC clean-up | Data | same |
| MD-03 Project under Customer + cap | Mock complete 2026-12-06, including customer-scoped import and both navigation paths | [master-data/project-management.md](master-data/project-management.md#requirement-changes--2026-12-05), [master-data/customer-management.md](master-data/customer-management.md#requirement-changes--2026-12-05) |
| MD-08 Product gone from BC → INACTIVE | Mock complete 2026-12-06 | [master-data/product.md](master-data/product.md) |
| MD-09 Panel Types catalog | Mock complete 2026-12-06, production implementation tracked as B21 | [master-data/product.md](master-data/product.md#md-09-panel-types) |
| MD-07 User Guide for customers | Missing (menu exists, customer roles lack the permission) | [settings/user-guide.md](settings/user-guide.md) |
| MD-06 Concrete density setting | Mock complete 2026-12-06, under Product Settings | [master-data/product.md](master-data/product.md#md-06-concrete-density) |
| MD-05 Auto-save interval | Done 2026-12-05 (on the Delivery Calendar settings page) | [settings/setting-calendar.md](settings/setting-calendar.md#requirement-changes--2026-12-05) |

Suggested order: Menu → Production Planning → Cutting List → Create Order → Stock / Plan Report → Master data.

## Menu (§0, MD-04)

No menu doc exists; `js/menu.js` changes are tracked here. Only `js/menu.js` changes the sidebar: the layout
(`js/layouts/dashboard-layout.js`) renders whatever groups it gets, opens the group of the current page and highlights
the item with the longest matching path. **URLs and permissions stay the same**, so bookmarks, routes, breadcrumbs and
role setups keep working. The customer menu (Projects, User Guide) does not change.

### Today (admin, 2026-12-05)

| Group | Items, in order |
|---|---|
| Orders | Order List & Tracking, Create Order, Order Replacement |
| Inventory | Production Planning, Sales Order Planning Monitor, Stock Management, Production Plan Report, Cutting List, Adjustment |
| Master Data | Truck, User Management, Customer Management, Product, Yard Configuration, Project Management, Role Management |
| Reports | 4 reports |
| Settings | Delivery Calendar, BC Integration Logs, User Guide |

Problems: planning and stock are mixed in one group, in no particular order; Broken Product has a page but no menu
item; group icons repeat (Master Data and Settings both use the gear; "trend" and "boxCheck" are used twice).

### Target

Groups follow the flow **Order → Planning → Operation → Inventory**; items inside a group follow the order of the work.

| # | Group (icon) | Items, in order (path unchanged) | Why this order |
|---|---|---|---|
| 1 | **Order Management** (`box`) | Order List & Tracking, Create Order, Order Replacement | Unchanged |
| 2 | **Plan Management** (`calendarPlus`) | Sales Order Planning Monitor → Production Planning → Production Plan Report → Cutting List | See what is open to plan → plan → check the result → print for the floor |
| 3 | **Inventory Management** (`warehouse`) | Stock Management → Adjustment → Broken Product → QR Authorization *(when built)* | Daily stock first, corrections after |
| 4 | Master Data (`book`) | Customer Management, Project Management, Product, Truck, Yard Configuration, User Management, Role Management | Project Management is also reached from Customer → Projects |
| 5 | Reports (`note`) | Unchanged | — |
| 6 | Settings (`settings`) | Unchanged | — |

Group ids (`details data-path`): `/orders`, `/plans` (new), `/inventories`, `/master-data`, `/reports`, `/settings`.

### Tasks

- [x] **MENU.1** (2026-12-05) Rename group "Orders" → **Order Management**, icon `box`. Where: `js/menu.js` `adminMenus`.
  Done when: sidebar shows "Order Management" with the same 3 items.
- [x] **MENU.2** (2026-12-05) New group **Plan Management** (id `/plans`, icon `calendarPlus`) with SO Planning Monitor,
  Production Planning, Production Plan Report, Cutting List, in that order. Move the items out of Inventory; keep
  their paths and permissions. Drop the "Moves to Plan Management" comment. Done when: the 4 items show under Plan
  Management; opening any of their pages (including `/inventories/production-planning/:id`) opens and highlights
  Plan Management.
- [x] **MENU.3** (2026-12-05) Rename "Inventory" → **Inventory Management**; items Stock Management, Adjustment. Done when: sidebar
  shows "Inventory Management" with those items.
- [ ] ~~**MENU.4** QR Authorization under Inventory Management (`/inventories/qr-authorization`) once INV-06.1 exists.~~
  Struck 2026-12-05: Q10 decided, QR access stays in Role Management.
  ~~Cutting List part~~ done before 2026-12-05 (page and route exist); it only moves group in MENU.2.
- [x] **MENU.5** (2026-12-05) Broken Product (`/inventories/broken-product`, icon `alert`) under Inventory Management after
  Adjustment, permission `inventory.repacking.read` (no dedicated code in `js/mock/permissions.js`); add the same
  `permission` to its route in `js/routes.js` (none today). Done when: visible to admin; 403 without the permission.
- [x] ~~**MENU.6** (2026-12-06) Remove Project Management from Master Data after Customer → Projects became the
  entry point for import and setup.~~ Superseded on 2026-12-06 by the user clarification to keep both paths (MENU.10).
- [x] **MENU.7** (2026-12-05) Master Data order: Customer Management, Product, Yard Configuration, Truck, User Management, Role
  Management; group icon `book` (from `js/lib/icons.js`) so it differs from Settings (`settings`). Done when: no two groups share an icon.
- [x] **MENU.9** (2026-12-06, user) Master Data submenu reordered to group related flows while Project Management remains in the menu (`MENU.6` still open): Customer Management → Project Management → Product → Truck → Yard Configuration → User Management → Role Management.
- [x] **MENU.10** (2026-12-06, user) Restore Project Management beside Customer Management. The global menu and the customer Projects tab use the same project details and editor. Back returns to the originating list.
- [x] **MENU.8** (2026-12-05) Checks: `node scripts/check-modules.mjs` and `node scripts/smoke.mjs` pass; log in as admin and as
  customer: every item opens, the right group opens on deep links, a user without a permission does not see the item
  or an empty group (handled by `filter()` in `menu.js`).
  Result 2026-12-05: both scripts PASS; on the live server (:54316) as admin, all 6 groups show in the new order, and
  each Plan / Inventory page (incl. `/inventories/production-planning/add`) highlights its item and opens its group.
  Not checked in the browser: customer login (customer menu code unchanged) and the 403 on Broken Product without the
  permission.

Out of scope: renaming URLs (`/inventories/...` → `/plans/...`), a collapsed-icon rail, favourites or search in the
sidebar.

## Backend changes the mockup assumes

The mockup fakes these in `js/api/*`. The real backend (`backend-feat-166`) needs them before the screens can go
live. One line per item; the task that depends on it is in brackets.

| # | Backend change | Requirement | Mockup task |
|---|---|---|---|
| B1 | Project field `maxLoadsPerOrder`; order create and edit validate against it (today a fixed 20) | ORD-03, MD-03 | ORD-03.4, MD-03.1 |
| B2 | Customer PO required on create | ORD-02 | ORD-02.3 |
| B3 | Self collection: two dates (panels, accessories); panels use the Delivery lead time + blackout, accessories allow today. Today one lead time and one blackout check per order (`OrderValidationHelper.ts:128`) | ORD-07 | ORD-07.5 |
| B4 | Hide SOs closed in BC from monitor and planning sources *(Deferred 2026-12-10: blocked by BC API; shipped together with B17/`order_closed` — no intermediate `order_confirmed`-only filter change needed on EO Monitor)* | PRD-02 | PRD-02.2 |
| B5 | Lane allocation by Product ID, in selection order (if done server side) | PRD-03, PRD-04 | PRD-03.1, PRD-04.2 |
| B6 | Planning drafts store full wizard state; auto-save interval setting | PRD-06, MD-05 | PRD-06.2, MD-05.1 |
| B7 | Cutting list / packing list per date, yard, shift | PRD-08 | PRD-08.2 |
| B8 | QR quantity adjust (down or up with reason, capped by Product Master except Extra, 2026-12-29) with shortfall back to the SO | INV-02 | INV-02.3 |
| B9 | Cancel unused QR with reason, quantity back to the SO; cancelled QR rejected on scan | INV-03 | INV-03.2 |
| B10 | BC product code mapping and re-sync of skipped items | MD-01 | MD-01.4 |
| B11 | Mobile app: Stock In / Out look up and submit plan bundles (`/inventory-bundles/lookup`, `/inventory-movements/*`); keep QR-batch bundles scannable; Planning tab lists production plans (app change in `inventory-scanner`) | SYNC-01, 02 | SYNC-01.1, SYNC-02.1 |
| B12 | `/adjustments` accepts plan bundles as sources; results are plan-path bundles | SYNC-04 | SYNC-04.2 |
| B13 | One bundle quantity change action for app and web (down or up with reason, capped by Product Master except Extra, 2026-12-29) with shortfall back to the SO | SYNC-05, INV-02 | SYNC-05.1 |
| B19 | Seed `settings.user_guide.read` for Customer Creator and Customer Approver | MD-07 | MD-07.1 |
| B20 | Preview and worker use Panel Types, Wire Types and the standard-length setting. Preserve known BC compatibility rules and log each skip. A complete pull inactivates products missing from BC and restores their previous status when they return | MD-01, MD-08 | MD-01.11, MD-08.5 |
| B15 | Concrete density per panel type stored as a setting; seeder inserts today's `CONCRETE_DENSITY_KG_PER_M3_BY_PANEL_TYPE` values + default 1000 (`ESTIMATED_DENSITY_KG_PER_M3`) as initial data, missing rows only; constants removed; read by planning volume | MD-06, PRD-08 | MD-06.1 |
| B16 | Seed the Warehouse role (`ROLE_ID.WAREHOUSE`) with the app permissions | INV-06 | INV-06.3 |
| B17 | BC sync sets SOs closed in BC (and their orders) to Closed; kept for audit *(Deferred 2026-12-10: blocked — no BC API yet to pull closed SO status or close SO lines on plan Process)* | PRD-02 | PRD-02.3 |
| B18 | ~~NIIMBOT label print from the web (Web Bluetooth, port of the app's protocol)~~ dropped 2026-12-06: NIIMBOT app only | PRD-07, SYNC-03 | ~~SYNC-03.3~~ |
| B20 | Recognize BC items from the panel and wire catalogs and preserve standard lengths. Log skips and retain the inactive and reactivation lifecycle | MD-01, MD-08 | MD-01.11, MD-08.5 |
| B14 | Stock in of a plan bundle posts BC production output against the lane's Production Order, with retry | SYNC-10 | SYNC-10.1 |
| B21 | Seed the Panel Types catalog, migrate existing references and use its codes and prefixes in Product Master, BC item preview and worker, item generation and density settings | MD-09 | MD-09.4 |

Already in the backend (verify only): stock movement undo (`/stock-movements/:id/undo`), BC production entry retry
(`/stock-movements/:id/bc-production-entry/retry`), adjustments repack / recut (`/adjustments`), mobile login limited
to stock-in / stock-out permissions.

## Journey 0 screen parity (2026-12-06)

Journey 0 and Free use share the implementation screens. The guide uses the normal sync controls, the Production Plan Report lane details, and the regular order date fields. Only the tutorial overlay and test data setup belong to the journey. See the [Journey 0 plan](guided-journey/journey-0-master-data-setup.md).

## Concrete Density placement (2026-12-06)

The user moved the density editor beside BC Mapping on Master Data → Product. The Delivery Calendar continues to hold lead times, blackout dates, and planning auto-save. Chapter 0.7 now opens the same Product subpage. The density setting, seed values, and access codes are unchanged.

### 2026-12-07 — Staging as the prototype data reference

- Replace business fixtures across web and scanner with the 7 December staging snapshot. Keep the catalog
  and customer lists, sample the larger tables, and preserve the actual order, production, bundle, and
  stock references. Record the shared-source and simulation rules in [the requirement baseline](../../workflow/requirement.md).
- Guided previews can exercise a local workflow against a staged product, project, yard or bundle. A workflow
  without a supportable example appears as unavailable. See [Guided Journey 1](guided-journey/journey-1-order-to-delivery.md).

### 2026-12-07 — BC Mapping: panel codes, literal tails, groove

- Add R1a (BC panel code → panel type and groove, wins over the prefix) and literal tails that carry wire type and wire
  code. The product keeps the BC tail (N0B no longer becomes N00) and a read-only Groove Count. Rows come from the
  staging dump's sync logs and BC items: panel types G2R1 and G8T10, panel codes U2002, U8003, U8004, U3004, and 13
  tails. PG items now import, so Journeys 0.3 and 0.10 start from an isolated copy without the G2R1 rows. See
  [Product Settings](master-data/product.md) (MD-01.9) and [Journey 0](guided-journey/journey-0-master-data-setup.md) (0-16).

### 2026-12-07 — Wire Types catalog (MD-11)

- Wire types move from a fixed list to **Product Settings → Wire Types**, like Panel Types. Product Master, BC Mapping
  read the catalog. See [Product Settings](master-data/product.md#md-11-wire-types).

### 2026-12-07 — Every product comes from BC: Panel Weight removed

- MD-10 (Panel Weight) and local product creation removed: staging has no local product, so weights always come from
  BC's `kgPerM2`. Add Product now shows that products come from BC; a product edit changes only its status (and image since 2026-12-19, MD-12). The
  panel weight workbook is a reference for BC Mapping and Panel Types. Journey chapter 0.9 removed.
  See [MD-10.4](master-data/product.md#panel-weight-configuration-workbook-review).
