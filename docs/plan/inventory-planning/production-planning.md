# Production Planning

See [Shift and lane reservations in the mock](production-planning-shifts.md).

PM review: [prototype information and pending EO confirmations](../../confirmations/production-planning.md).
The confirmation file separates review questions from current implemented behavior.

Extra review sample: open processed plan **PP-20261227-013**, production date **2026-12-28**, **M2 / Day**.
Lane **M2-02** contains its regular sales-order allocation plus one **500 mm Extra bundle** of the same product
(`PX2006414600XXXXW30`, using the catalog's maximum PCS per bundle). Inspect **Lanes**, **Sources → Extra**, and
**Bundles → source type Extra**. In **Production Plan Report**, select the same date, yard and shift, then open
lane M2-02. The existing short stock bundle is reclassified as Extra; quantities and lane utilisation are unchanged.
Browser seed 27 includes an upgrade path for supported older saves; the legacy upgrade check exceeded its simulated
1,000,000-character quota (1,179,480 characters), so persistence verification is incomplete. Owner reported the
Regular/Extra PO and product breakdown visible in Lanes; other views remain visually **Pending**.

The same sample's **Lanes** tab includes a mock-only BC retry preview: Regular retains its saved status and Extra
starts as Failed. **View error → Retry (demo)** in its modal shows Processing, then Success. Preview state is keyed by
PO ID, resets when Lanes is reopened and never changes saved PO status or calls BC. It is a presentation example,
not an EO retry endpoint or permission decision. Owner reported the preview visible; automated verification after
the preview changes and verification of the final modal retry flow remain **Not run**.
Failed preview POs also expose **View error**, opening a modal with a synthetic safe message and the same
PO-specific Retry action. The table shows only View error; Retry is available inside that modal.
No raw BC response, credentials or private request payload is displayed.

Print/Download visibility requires the real Planning permissions. The permission generator now defaults to the
Owner's BE checkout (`backend-166-crt-integration-mapping`); from HTMLPM run `node scripts/build-permissions.mjs`,
then reload without cache and sign in again as Admin to refresh session permissions. Owner reported generation
completed with 95 permissions (88 internal/both, 10 external/both), then confirmed Print/Download became visible.
This verifies reported visibility only; file output and actual PDF/BC behavior are not verified. Existing per-lane
mock output remains printable HTML / HTML download, not a real PDF artifact.

| | |
|---|---|
| Menu path | `/inventories/production-planning` (sidebar group: Inventory) |
| Visible to | INTERNAL |
| Permission | `inventory.production_planning.read` (list, detail); `/add` needs `.create`; `/:id/edit` needs `.update`. Also used: `.delete`, `.print`, `.download` |
| Work package | WP-6 |
| Depends on | WP-0 `modal.js`, `steps.js`, `filter-bar.js`, `image-zoom.js`, `lib/format.js`, `status-badge.js` MAP extension. `bundleMilestone()` + `generateItemCode()` from `pages/inventories/qr-generator-logic.js` (see `qr-generator.md`) |
| Size | Route folders ~1350 LOC + the shared wizard in `_dashboard.inventories.production-plan-demo/` (~1900 LOC without `debug/`) + libs (~900 LOC). Complexity **High** |
| Status | Implemented with mock API; browser NOT RUN |

Read first: `fe-feat-166/docs/features/stock_movement/production-planning.md`. The real Create/Edit form
(`production-planning.add/route.tsx`) imports its step components and reducer from the **demo folder**
(`_dashboard.inventories.production-plan-demo/*.tsx`, `planning-state.ts`). Port those files but drop every
`real === false` (prototype) branch and every `debug/` import. Port only the real behaviour.

## Routes

| Hash path | Page file to create (`fe-html/js/pages/inventories/`) | Source (`fe-feat-166/app/routes/`) | Permission |
|---|---|---|---|
| `/inventories/production-planning` | `production-planning-list.js` | `_dashboard.inventories.production-planning._index/{route,planning-list,planning-list-filter}.tsx`, `hooks/usePlanningListSearchParams.ts` | `inventory.production_planning.read` |
| `/inventories/production-planning/add` | `production-planning-form.js` (create mode) | `_dashboard.inventories.production-planning.add/{route,real-so-selection}.tsx` + demo-folder steps | `inventory.production_planning.create` |
| `/inventories/production-planning/:id` | `production-planning-detail.js` | `_dashboard.inventories.production-planning.$id._index/*` | `inventory.production_planning.read` |
| `/inventories/production-planning/:id/edit` | `production-planning-form.js` (edit mode, `params.id`) | `_dashboard.inventories.production-planning.$id.edit/route.tsx` (renders the same form) | `inventory.production_planning.update` |

Register `/add` before `/:id`. The step partials go next to the form as `production-planning-sources.js` (step 0),
`production-planning-lanes.js` (step 2 + its modals) and `production-planning-summary.js` (steps 1 and 3).
Pure logic goes in `production-planning-logic.js`. Formatters, hints and badges shared with the Monitor/Report
menus go in `planning-shared.js`.

**Back-link state.** The source passes `location.state.planningListSearch`. Instead, store the list query string in
`sessionStorage["planning-list-search"]` (wrapped in try/catch) and build "Back to Production Planning" from it
(`lib/production-planning-navigation.ts:2-7`). A Monitor → Detail link adds `?monitor=<orderId>` and the detail
then shows "Back to SO Monitor" (`$id._index/route.tsx:31-32`).

## Screens

### List (`_index/route.tsx`, `planning-list.tsx`, `planning-list-filter.tsx`)

- Title "Production Planning". Description "Manage production plans and track bundle progress." (`route.tsx:19`).
- Header action (`.create`): dark button with a plus icon, "Create Production Planning" → `/add` (`route.tsx:20-24`).
- Filters (`planning-list-filter.tsx:33-47`). Text inputs commit after a 500 ms debounce. Every filter change resets `page=1`.
  | Control | Placeholder / label | Query param | Options |
  |---|---|---|---|
  | search input | "Search Planning Code or Order ID" | `search` | — |
  | search input | "Search Item Code" | `itemCode` | — |
  | searchable select | "All Yards" | `yard` (UUID) | `api.productionPlannings.historicalYards({search})`, label = yard `code`. An unknown retained id shows "Selected Yard" |
  | select | "All Sources" | `sources` | `SALES_ORDER_ONLY` "Sales Order Only", `SALES_ORDER_CUSTOM` "Sales Order + Custom", `WITHOUT_SALES_ORDER` "Without Sales Order" (`lib/production-planning-prototype.ts:18-22`) |
  | select | — | `status` | "" "All Planning Statuses", `DRAFT` "Draft", `PROCESSED` "Processed" |
- URL validation (`hooks/usePlanningListSearchParams.ts:20-48`). When it fails, show the error alert with a "Reset filters" button and make no API call. Messages: "Enter a valid page and page size (1-100)." / "Select a valid planning source category." / "Select a valid Planning Status." / "Select a valid Yard or reset filters.". Defaults: `page=1`, `pageSize=10`.
- Table columns (`planning-list.tsx:36-64`). Headers are two-line, uppercase and exactly as written. An ⓘ marks a header hint whose text is at that line:
  1. PLANNING CODE: `code`, truncated with a title tooltip.
  2. PLANNING STATUS ⓘ: badge. Draft = orange, Processed = green (`components/production-planning-preview.tsx:16-18`).
  3. PRODUCTION DUE DATE: `YYYY-MM-DD`.
  4. SOURCES ⓘ: source-category badge. Sales Order Only = blue, Sales Order + Custom = purple, Without SO = lime (`production-planning-preview.tsx:20-22`).
  5. SALES ORDER COUNT ⓘ (right).
  6. YARD: `yardCode`.
  7. LANES (right).
  8. TOTAL PCS (right).
  9. TOTAL BUNDLES ⓘ (right).
  10. CONCRETE VOLUME ⓘ: "Not calculated" when null, otherwise `formatPlanningVolume` + " m³", plus an orange "Partial" badge when `volumeState==="PARTIAL"`.
  11. QR STATUS: Draft shows "-". Otherwise `qrStatus` GENERATED shows a green "Generated" badge and NOT_GENERATED a default "Not Generated" badge (`components/planning-qr-status.tsx`).
  12. STOCK IN ⓘ (`reportHints.stockIn`): Draft shows "-". Otherwise `bundleMilestone(planningOperationalProgress(r).stockIn, totalBundles)`.
  13. CREATED BY: `CreatedByAccount.fullName` or "-".
  14. ACTION (sticky right, centered):
     - Edit icon, shown when DRAFT + `permissions.canEdit` + `.update`. Title "Edit draft" → `/:id/edit`.
     - Delete icon, shown when DRAFT + `permissions.canDelete` + `.delete`. Opens `confirm()` with title "Delete Confirmation" and description "Delete this Draft production planning?" (`components/confirm-action.tsx:20-23`). It calls `api.productionPlannings.remove(id, version)`. Disable the button while pending. On success, reload the list (the source shows no toast). On error, show an alert with the API message, "Deletion could not be confirmed. Refresh the list before trying again.", and a "Refresh list" button (`planning-list.tsx:68`).
     - View icon, title "View detail" → `/:id`.
- States: empty "No production plans found.". If page > 1 returns no rows but total > 0, show the info alert "No production plans on this page." with a "Go to first page" button. On API error, show an alert with the message and "Retry" (`:66-68`). The table scrolls horizontally (it is about 1895 px wide).

### Create / Edit form (`production-planning.add/route.tsx`)

- Title: create "Create Production Planning". Edit "Edit Production Planning - {code}" (once loaded). Back link "Back to Production Planning" (`route.tsx:348-353`).
- Edit only: an invalid UUID shows the "Invalid Draft link." alert (`$id.edit/route.tsx:8`). While loading it shows "Loading Draft…". On load error it shows an alert with the API message, a "Retry" button and a "Back to list" button (`route.tsx:346-347`).
- Stepper (`demo/planning-steps.tsx:4-9`): "Select Sources", "Auto Bundle", "Auto Lane", "Summary". Steps up to the current one are highlighted.
- **Step 0: Select Sources**
  - Section "Planning Information" (`real-so-selection.tsx:99-110`):
    - Date input "Production Due Date *" (`id=selection-date`). It defaults to yesterday in Asia/Singapore (`route.tsx:53`). Changing the date clears selected SOs, pending selections and calculations, but keeps the Without SO rows (`route.tsx:130-137`).
    - Field "Shift *" (`id=planning-shift`, Day/Night).
    - Field "Yard *" (`id=yard`, searchable select, one control). All three fields are required before source selection or slot lookup; changing any of them clears lane allocation and bundle results.
    - Buttons "Select Sales Orders" (primary, plus icon) and "Select Urgent Sales Orders" (outline, lightning icon). Both are disabled when the slot is incomplete or locked.
  - Section "Selected Sales Orders", with an "{n} SO" badge and these actions:
    - "Expand All" / "Collapse All".
    - "Clear All Sales Orders" (destructive; tooltip "Remove all selected SOs and their requested quantities"). It opens a confirm with title "Clear Selected Sales Orders?", the body text at `real-so-selection.tsx:86-90`, OK "Clear All SO" and "Cancel".
    - When no SO is selected, show the empty text "No sales orders selected".
  - **SO picker modal** (`real-so-selection.tsx:119-161`, about 1400 px wide):
    - Title "Select Sales Orders" or "Select Urgent Sales Orders".
    - Info box: "Delivery starts on or before|after **{DD MMM YYYY}**", then "Select outstanding orders to include in this planning." (normal) or "Select urgent orders for earlier production." (urgent).
    - Search "Search Order ID or Customer PO" (500 ms debounce, max length 150) and the counter "Available slots: N".
    - Table with checkbox rows, 10 per page, "a-b of N". Columns: ORDER ID (adds a badge "Already Added" with a check icon when already selected; that row is disabled), CUSTOMER PO, PROJECT (code in small muted text, then name), COMPANY NAME, DELIVERY START DATE (`YYYY-MM-DD`), PANEL LINES ⓘ, FULL ⓘ, PARTIAL ⓘ, NOT PLANNED ⓘ. The hint texts are `monitorHints` (`components/sales-order-planning-monitor-controls.tsx:13-27`).
    - Pending picks persist across pages and searches. The pending count + selected count must stay ≤ 20, so when it is reached the unchecked boxes are disabled. "Select all" is only offered when the whole page fits.
    - Footer: "{n} sales order(s) selected", "Total after adding: **x / 20**", and buttons "Clear Selection" (destructive), "Cancel", "Add Selected".
    - Empty texts: "No outstanding sales orders for this date" / "No matching sales orders" / "Sales orders unavailable". On error, show the alert "Unable to load sales orders" with "Retry".
  - **Per-SO block** (`demo/select-so-lines-step.tsx:81-122`): a `<details>` element, open by default.
    - Summary row: "{orderCode} / Customer PO: {po|-}", a badge "{n} lines selected", an icon "Refresh Lines" (outline) and an icon "Remove SO" (destructive). Remove SO opens a confirm with title "Remove Sales Order?", the body at `:196-200` and OK "Remove SO".
    - Metadata `<dl>`: Project (name, then "Project Code: x"), Customer (company, then "Customer Code: x"), Delivery Period ("DD MMM YYYY" or "start – end"; `route.tsx:138-142`).
    - Lines table, loaded from `api.productionPlannings.salesOrderLines(orderId)`. It shows checked rows and rows with remaining > 0. Columns:
      - Checkbox. The header checkbox selects all lines and can be indeterminate.
      - "Product / Item Code": name (bold), item code, "Line n", and the inline error in red.
      - "Product Dimension": `lineDimension()`. This is the spec text plus "Current Thickness" ⓘ "{t} mm" and "Bundle Range" ⓘ "{min} - {max} PCS" (`demo/line-dimension.tsx:14-18`).
      - "Length (mm)".
      - "Sales Order Qty (PCS)".
      - "Remaining to Plan (PCS)": shows "Unavailable" when inconsistent.
      - "Qty to Plan (PCS)": integer input, enabled only when the row is checked.
    - Load error: "Unable to load order lines" with the description "Refresh the order or uncheck its selected lines before continuing.".
    - Row validation messages (`demo/planning-state.ts:96-107`): "No remaining quantity. Uncheck this line." / "Enter a whole quantity from 1 to {remaining}." / "Sales Order quantities are unavailable or inconsistent. Refresh the lines." / "This line is no longer available. Uncheck it or refresh the order.", plus `realSourceError` and `planningLineError` texts (`lib/production-planning-real.ts:35-40`, `lib/production-plan-demo-bundles.ts:49-62`).
  - Section "Product Without Sales Order" (`demo/without-so-section.tsx:127-148`):
    - Action "Add Product" (outline).
    - Table columns: Product / Item Code, Product Dimension, Length (mm), Qty to Plan (PCS) (editable, with the inline error), Action (delete icon, title "Delete Row").
    - **Add Product modal** (`:28-125`). Fields:
      | Label | Input | Req | Messages / notes |
      |---|---|---|---|
      | Product | searchable select, "Select a product" | yes | `api.productionPlannings.products({category:"PANEL",status:"PUBLISHED",search})`. The option shows the name in bold with the code under it. Empty: "No products found". The selected product's name shows under the field |
      | Length (mm) | integer, "Enter panel length", step = `lengthStepMm` | yes | Help "({min} - {max}, +{step})". Errors come from `getPanelLengthError` (`lib/order-panel-length.ts:26-45`), or "Panel length configuration is unavailable." |
      | Item Code | readonly, placeholder "-" | — | `generateItemCode(code, length)` |
      | Product Dimension | readonly | — | `displaySpecification` |
      | Qty to Plan (PCS) | integer, "Enter quantity" | yes | "Enter a positive whole quantity." |
      - Alerts: "Unable to determine the item code. Check the product and panel length." / "This product and length are already in Product Without Sales Order.".
      - Footer: Cancel / Add (disabled until the form is valid).
  - Below step 0: an error alert "Select up to 100 sources, including Extra." or the first source error (`route.tsx:412`).
- **Step 1: Auto Bundle** (`demo/auto-bundle-step.tsx`)
  - Section "Auto Bundle" with the action "Process Auto Bundle" (dark).
  - When the step is blocked, show the warning "Planning sources are not ready" with "Review the due date and selected sources.".
  - Table columns: Source / Product (source label, name, code), Product Dimension, Length (mm), Bundles ⓘ "Number of bundles in this group. Total PCS = Bundles × PCS per Bundle.", PCS / Bundle (gold "Remainder" badge when below min, tooltip "Below the target minimum to preserve Qty to Plan."), Total PCS.
  - A summary row "Total". Empty text: "No bundle results".
- **Step 2: Auto Lane** (`demo/auto-lane-step.tsx:200-286`)
  - Section "Products" with actions "Reset" (tooltip "Clear lane allocation results and Extra items. Selected lanes are kept.") and "Process Auto Lane" (dark).
  - Yard identity summary: Production Due Date, Shift, Yard (read-only) carried from Step 0; Yard is no longer selected here.
  - Active yards appear in the picker on Step 0. If a draft's yard has since become inactive, the planner must select an active yard and recalculate Auto Lane.
  - Group table columns: Product (one row per Product ID), Bundles, Required (m), Lane, Cement Type *,
    Customization, Packing Instruction, and Select Lanes. The Cement Type *, Customization and Packing Instruction
    labels are column headers shown once; each lane row shows only its input/dropdown.
  - **Select Lanes modal** (`demo/select-lanes-modal.tsx:38-81`, 720 px wide):
    - The title identifies the selected product. The dialog shows the yard, production date, shift and number of lanes selected.
    - Each lane shows its code, available metres, capacity and status. Lanes used by a processed plan in the same date and shift are marked Used this shift. A lane already selected for another product in this plan shows that product's name and cannot also be selected here.
    - Lanes marked Missing from BC are excluded. Newly synced lanes that still need configuration remain visible as Not ready.
    - Alerts: "Select up to 100 lanes across all groups." / "**All lanes are full.** Select another Yard or try again later." / "No lanes available".
    - Footer: Cancel / Apply.
  - Alerts below the table:
    - "Bundle results are no longer available" (with "Return to Auto Bundle and process the selected sources again.").
    - "Planning sources are not ready".
    - "Planning limit: 1,000 bundles".
    - Lookup error "Unable to load Yard or lane options." with "Retry".
    - "{n} bundle(s) unallocated". It lists "{t x d mm}: n bundles / n PCS - Bundle exceeds lane capacity|Insufficient assigned lane capacity" and has the action "Reduce Plan Qty to Fit" (`:185-198`).
  - **Reduce Plan Qty to Fit modal** (`demo/reduce-plan-modal.tsx`): a table with Source / Item, Current Qty (PCS), New Qty (PCS) and Reduction (PCS). A row reduced to 0 gets the orange badge "Excluded on Apply". Below it: "Total PCS: a → b (reduced c)" and "Bundles: a → b", the info text, and the stale warning. Footer: Cancel / Apply.
  - Section "Lane Visualization", with a badge "All Bundles Allocated" (green), "Incomplete", "Review Lanes" or "Previous results" (orange) (`:245`):
    - "Lane Configuration" table: Lane, Group (mm), Capacity (m), Other plans (m), Bundles, PCS, This plan (m), Balance (m). The balance is red when invalid. Empty text "No lanes selected".
    - "Lane Usage": one card per lane. The header shows "{code} [t x d mm]" and "{other} m other plans + {used} / {cap} m". Below it is a horizontal bar: a gray segment for other plans, then one segment per bundle (width = usage/capacity %, colour per source, a pattern for Extra; the hover title is the source label, item code and "{len} mm / {pcs} PCS / {m} m"). Captions: "Balance: x m", "{n} bundles / {n} PCS", and "Regular: x m / Extra: y m" when an Extra exists. An "Add Extra" (green, plus icon) button shows when `canAddLaneExtra` applies and the balance is > 0 (`:41-93`). Empty text "No lane allocation results".
    - A `<details>` "Source Lines" legend with swatches.
  - **Add Extra modal** (`demo/add-extra-modal.tsx`):
    - Title "Add Extra - {lane}". A `<dl>` shows Lane Group and Available Length.
    - Fields: Product (the Product ID already allocated to the lane, subject to available length), Length (mm) (help "{min} - {max} mm, +{step} mm"), Item Code (readonly), Product Dimension (readonly), Qty (PCS).
    - Errors: `laneExtraError` (`lib/production-plan-demo-extras.ts:19-31`), "An Extra bundle supports up to 65,535 PCS.". Info: "Adds PCS to the existing extra bundle ({n} PCS).". Preview line "Used: x m" / "Remaining after Add: y m".
  - Section "Extra Items" (only when extras exist; `demo/extra-items-section.tsx`). Columns: Lane, Product / Item Code, Product Dimension, Length (mm), Bundles ("1"), PCS / Bundle, Used (m), Action (delete).
  - Lane issues alert "Review the selected Yard and lanes" (`lib/production-planning-issues.ts:9-32`).
- **Step 3: Summary** (`demo/summary-step.tsx`)
  - When not ready, show the warning "Planning results are not ready".
  - "Planning Information" `<dl>`: Production Due Date, Yard "{code} - {name}", Selected Lanes (badges).
  - "Plan Totals", with a badge "Regular Bundles Allocated: a / b". Tiles: Total PCS, Total Bundles, Total Panel Length (m), Concrete Volume (m³). When extras exist, also show the regular + extra breakdown lines (`:75-80`). Warning "Concrete volume needs confirmation" with the text at `:83`.
  - "Selected Sources" table: Source / Product, Product Dimension, Length (mm), Qty to Plan (PCS), Concrete Volume (m³). The volume cell is `concreteVolumeCell` (`demo/concrete-volume-cell.tsx`): the value, or "Estimated volume" ⚠ with the density tooltip, or "⚠ Not calculated" plus the reason. Then a "Total" row, then Extra Items with a volume column.
- **Footer**, on all steps (`route.tsx:450-463`):
  - Totals: "Sales Orders **n**", "Sources **n**", "Total PCS **n|Unavailable**", "Bundles **n|-**", and "Extra **n PCS / x m**" when extras exist.
  - Buttons "BACK", "NEXT" (dark) and, on step 3, "SUBMIT". Gating is in `route.tsx:245-270`. NEXT on step 1 needs bundles; on step 2 it needs `laneReady`.
- **Confirm modal** (`route.tsx:467-478`):
  - Title "Confirm Production Planning".
  - Body: "**Save Draft:** Save the plan for further review or editing. Sales Order quantities remain available for planning." and "**Process Planning:** Confirm the plan and allocate the selected Sales Order quantities to production. Once processed, the plan cannot be edited or deleted.". When the volume is null, add the warning "Complete and confirm the required product data before processing. You can save this plan as a Draft.".
  - Footer: "Save Draft" and "Process Planning" (primary; disabled when the volume total is null).
  - On success, show the success toast "Production planning draft saved" or "Production planning processed", with the `code` as description, then navigate back to the list. On error, show the error alert at the top of the form with the message and a list of `issues[].message` (`route.tsx:373-377`), and keep the form state. While saving, show the status "Saving production planning…" and lock the form (`inert`).
- **Edit-only alerts** (`route.tsx:380-398`):
  - When `validation.requiresReset` is true: warning "Draft data has changed". It contains the issue list, "**Cleared:** Auto Bundle, Auto Lane, Summary calculations and Extra items.", "**Kept:** Selected sources, requested quantities, production due date and Yard.", and the red outline button "Reset calculations". The form stays locked until Reset is pressed.
  - Otherwise, when issues remain: warning "Review Draft Sources" with the text at `:394-397`.

### Detail (`$id._index/*`)

- Title = `code`. Description "View production planning details and bundle progress." Back link "Back to Production Planning" (`route.tsx:36`).
- Header actions:
  - Processed only: "Print" (`.print`) and "Download PDF" (`.download`), from `components/planning-lane-pdf-actions.tsx`.
  - "Back to SO Monitor", when it came from the Monitor.
  - "Edit Draft" (dark), when DRAFT + `canEdit` + `.update`.
- **PDF modal** (`planning-lane-pdf-actions.tsx:79-85`):
  - Title "Print Lane PDF" / "Download Lane PDF". Text "Select a lane to continue. Only lanes marked Ready are available.".
  - Select "Select a lane", options "{laneCode} — Ready|Pending|Processing|Failed|Unavailable". Only Ready options are enabled; the hints are at `:12-18`.
  - Buttons Cancel / Print or Download PDF. The trigger buttons are disabled when no lane is ready (tooltip "No lane PDFs are ready — reload the page later to check again").
  - Error toasts: "Unable to print PDF" / "Unable to download PDF".
- States: an invalid UUID shows "Invalid production planning link." with "Back to list". While loading, "Loading production planning…". If not found, "Production planning not found." with "Retry" and "Back to list" (`route.tsx:33-35`).
- **Overview card** "Overview", with the status badge on the right (`real-planning-overview.tsx:17-41`):
  - Grid 1: PLANNING CODE, PRODUCTION DUE DATE, YARD ("code - name"), SOURCES (badge), SALES ORDER COUNT, LANES.
  - Grid 2:
    - QR STATUS: Draft "-". Processed shows "Generated" when every export lane is READY, otherwise "Not Generated". While checking it shows "Loading…"; on error "Status unavailable".
    - STOCK IN ⓘ and STOCK OUT ⓘ: milestones.
  - Grid 3: CREATED BY, CREATED AT ("DD/MM/YYYY hh:mm:ss A").
  - Tile row: TOTAL PCS, TOTAL BUNDLES, CONCRETE VOLUME, TOTAL PANEL LENGTH ("x m").
- **Tabs**: Lanes, Sources and Bundles, plus Stock In & Validation when report access is available for a processed plan. The active tab is stored in `?tab=` and defaults to Lanes from Production Planning.
  - **Sources** (`real-planning-sources.tsx`):
    - "Expand All" / "Collapse All", then a grouped table (`groupSources`, `:30-62`; groups ordered SO, then Without SO, then Extra).
    - Columns: TYPE (badge: Sales Order blue, Without Sales Order purple, Extra orange), SOURCE (order code + "Customer PO: x"), PROJECT, COMPANY NAME, LINES, PCS / BUNDLES, CONCRETE VOLUME (orange "Partial" badge with a tooltip).
    - The expanded row is a lines table: SALES ORDER LINE (SO only), PRODUCT / ITEM CODE, LENGTH (mm), PLANNED QTY (PCS) ⓘ, BUNDLES, LANES (badges), CONCRETE VOLUME (m³). The volume error texts are at `:136-140`.
    - Empty text "No planning sources.".
  - **Lanes** (`?tab=po-lane`, also the default):
    - One row per physical lane, ordered by lane code. Columns: LANE, PRODUCTION ORDER, PRODUCTS, TOTAL PCS / BUNDLES, USED / CAPACITY (m).
    - The Production Order cell shows the number, the allocation's purpose (From plan sources or Extra for stock), and the order creation status in Business Central. The product cell shows Product ID, item code, length and quantities directly. Used length includes both Regular and Extra allocations. Show the lane's remaining metres or metres over capacity. Empty text "No lanes assigned.".
  - **Planning Bundles** (`planning-bundles.tsx`). Load it only when this tab is opened.
    - Search "Search Bundle, Item, Order ID or PO" (500 ms; info tooltip "Search by Bundle Code, Item Code, Order ID or PO Number (BC).").
    - Select "All Types": Sales Order / Without Sales Order / Extra.
    - Select "All Bundle Statuses": QR Generated / In Stock / Stock Out / Invalid.
    - Table with page sizes 10 / 20 / 50 / 100. Columns: QR CODE, BUNDLE CODE and item code, YARD / LANE, SOURCE with order ID, PO NUMBER (BC), PCS and BUNDLE STATUS. On processed plans, generated bundles get a zoomable 64 px thumbnail. The mock builds it from the saved bundle code when the uploaded image is absent. Draft, pending and invalid bundles omit the thumbnail.
    - Empty texts: "No bundles match the selected filters." when a filter is set, otherwise "No planning bundles.". On error, show an alert with the message, "Bundles could not be loaded. Your filters are retained." and "Retry Bundles" (`:60`).

## Data (mock API)

- Source calls (`app/queries/production-plannings.ts`):
  - `list`, `detail`, `exportStatus`, `bundles({id,version,page,pageSize,search,sourceType,status})`, `editData`.
  - `salesOrderCandidates({productionDueDate,selectionMode:NORMAL|URGENT,search,page,pageSize:10})`, `salesOrderLines(orderId)`, `products(filters)`, `yards({search})`, `yardLanes(yardId)`, `historicalYards({search})`.
  - Mutations `createProductionPlanning`, `updateProductionPlanning`, `deleteProductionPlanning` (`hooks/use-production-planning-mutations.ts`), plus `printProductionPlanningLanePdf` and `getProductionPlanningLanePdfDownloadUrl` (`hooks/use-planning-pdf-action.ts`).
- `js/api/production-plannings.js`, key `productionPlannings`, owned here. Lists return `{ data: records, meta: { page, pageSize, total } }`. The source reads `{records,count}`; map it to the repo convention.
  - `list({page,pageSize,search,itemCode,yardConfigurationId,sourceCategory,status})` → `RealPlanningListRecord[]`. `search` matches `code` or any source `orderCode`; `itemCode` matches source `itemCodeSnapshot`.
  - `get(id)` → `RealPlanningDetail`, or `fail("Production planning not found.")`.
  - `bundles(id, {version,page,pageSize,search,sourceType,status})` → `RealPlanningBundle[]`.
  - `exportStatus(id)` → `{ lanes: [{ id, exportStatus: PENDING|PROCESSING|READY|FAILED, ExportUploadId }] }`.
  - `editData(id)` → `{ draft, current, validation }`. Fail with "Production planning is already processed." when not DRAFT.
  - `salesOrderCandidates({productionDueDate,selectionMode,search,page,pageSize})`: NORMAL keeps `deliveryStartDate <= date`, URGENT keeps `> date`. Only include SOs with remaining PCS > 0.
  - `salesOrderLines(orderId)` → panel lines (shape below).
  - `products({search,thicknessMm,diameterMm,availableLengthMm,pageSize})`: `availableLengthMm` keeps products with `minLengthMm <= availableLengthMm`.
  - `yards({search})` → `[{id,code,name}]`. `historicalYards({search})` → `[{id,code}]`. `yardLanes(yardId)` → `{YardConfigurationId,code,name,lanes:RealPlanningLaneOption[]}`.
  - `create(input)` / `update(id,{...input,version})` → `{id,code,status,version}`. Build the detail from the input (sources, lanes, pos, poLines, bundles), generate `code` as `PP-YYYYMMDD-NNN` (assumed), and `version++` on update. Reject an update when the version is stale or the plan is not DRAFT. For PROCESSED, also subtract the PCS from the SO line `qtyRemainingToPlan` and add them to `qtyProductionPlanned`, so the Monitor reflects it.
  - `remove(id, version)`: DRAFT only.
  - `printLanePdf(id, laneId)` / `downloadLanePdf(id, laneId)`: see Business logic.
- `js/mock/production-plannings.js`. Shapes follow `app/sdk/model/real-planning-*.ts`:
  - `plannings`: **22** records (3 pages at 10). Mix DRAFT/PROCESSED, all 3 `sourceCategory` values, `volumeState` COMPLETE/PARTIAL, a few `concreteVolumeM3: null`, 2 Drafts with `permissions.canDelete=false`, varied `stockInBundles` (0, partial, full), and 2–3 yards.
    - Each record holds its detail arrays:
      - `sources[]`: `RealPlanningSavedSource`, i.e. id, sourceType SO|WITHOUT_SO|EXTRA, OrderId, OrderItemId, ProductMasterId, itemCodeSnapshot, productNameSnapshot, lengthMm, plannedQty, thicknessMm, diameterMm, widthMm, dryWeightPerM2, densityUsedKgPerM3, isDensityEstimated, concreteVolumeM3 (string|null), orderCode, customerPoNumber, displayOrder, Project{id,code,name}, Customer{id,company}.
      - `lanes[]`: {id, BcResourceId, laneCode, capacityMm, usedMm, balanceMm}.
      - `pos[]`: {id, poType REGULAR|EXTRA, ProductionPlanningLaneId, bcProdOrderNo|null, bcProductionOrderCreateStatus 1-4|null}.
      - `poLines[]`: {id, ProductionPlanningPoId, ProductionPlanningSourceId, ProductionPlanningLaneId, allocatedQty, bundleCount}.
    - Generate `bundles[]` from the poLines: {id, ProductionPlanningPoLineId, bundleCode, piecesCount, status, File{url}|null}. At least one Processed plan has > 20 bundles.
    - `exportStatus` per lane: one plan with all lanes READY and one mixed.
    - `editData` is built from a draft. Make one Draft return `validation.requiresReset: true` with 2 issues.
  - `salesOrders`: **26** candidates (3 pages). `deliveryStartDate` spreads ±10 days around today, so both NORMAL and URGENT have rows. Use `PlanningSalesOrderCandidate` fields plus `lines[]`.
    - Each line is `V1DropdownOrdersOrderIdItemsGet200ResponseDataInner`: id, itemCode, snapProductCode, snapProductName, snapDisplaySpecification, category "PANEL", lengthMm, quantity, qtyProductionPlanned, qtyRemainingToPlan, ProductMasterId, displayOrder, thicknessMm, diameterMm, minPcsPerBundle, maxPcsPerBundle, snapWidthMm, snapDryWeightPerM2, concreteDensityKgPerM3.
    - Give each SO 2–5 lines, some fully planned (remaining 0) and one with null density.
    - The Monitor and Report menus import this array.
  - `products`: about 10 PANEL products (`V1DropdownProductMastersGet200ResponseDataInner`) with 2–3 thickness/diameter combos, `minLengthMm`/`maxLengthMm`/`lengthStepMm`, min/max PCS per bundle, and one with null density. Use item-code templates valid for `generateItemCode`.
  - `yards`: 3 yards with 8–14 lanes each. Cover CONFIGURED (AVAILABLE, PARTIAL with `occupiedGroupKey "t:d"`, FULL), NEW and NEEDS_CONFIGURATION (`disabledReason`). Keep `availableMm === capacityMm - occupiedMm` or the lane reads as unavailable (`lib/production-planning-real.ts:10-22`).

## Business logic to port

Port into `production-planning-logic.js`, verbatim apart from removing types. Add `console.assert` self-checks for the bundle split and the lane allocation.

- `lib/production-plan-demo-bundles.ts`: `isPositiveInteger`, `planningSourceLabel`, `planningLineError`, `planningLineSignature`, `processAutoBundles` (min/max split with remainder).
- `lib/production-planning-real.ts`: `PLANNING_LIMITS`, `planningLaneAvailability`, `planningLaneCapacity`, `realSourceError`, `realAutoBundles`, `realAutoLanes` (bounded best-fit decreasing), `planningCreateInput` (request payload).
- `lib/production-plan-demo-lanes.ts`: port **only** `describeLaneGroups` and the types/helpers it uses (`dimensionsOf`, `groupKey`). `processAutoLanes` there is the prototype path and the only `bin-packer` user, so skip it. **bin-packer needs no replacement.**
- `lib/production-plan-demo-extras.ts`: all of it. `lib/production-plan-demo-summary.ts`: `summarizeConcreteVolume`, `plannedLengthMm`.
- `lib/production-planning-reduce.ts`: `balancedSplit`, `reducePlanToFit`.
- `lib/order-panel-length.ts`: `getPanelLengthRules`, `getPanelLengthError`. Check whether WP-3/WP-4 already ported it.
- `demo/planning-state.ts`: the reducer (`planningReducer`, actions at `:176-347`), `remainingQty` (real branch only), `salesSourceError`, `productSourceError`, `calculationSources`, `previewPlanningReduction`, `planningLaneOptions`, `hasUnreadyOrders`. Model it as `let state = reduce(state, action); render()`.
- `lib/production-planning-edit.ts`: `planningEditSeed` (hydrate edit-data into form state). `planningEditCorrections` and `lib/production-planning-issues.ts` `editPlanningIssues` are optional. Without them, show `validation.issues[].message` as-is.
- `lib/production-planning-progress.ts`: `planningOperationalProgress`, into `planning-shared.js`.
- `planning-shared.js`:
  - `formatPlanningCount`, `formatPlanningMeters`, `formatPlanningVolume`, `formatPlanningPercentage` (`lib/production-planning-format.ts`; en-SG; "< 0.01" with a title tooltip).
  - `headerHint(label, hint)`.
  - Badge helpers: planning status, source category, QR status, bundle status.
  - `reportHints` (`lib/production-plan-report-hints.ts`) and `monitorHints`.
- The source colour hash is `sourceColor(id)` (`demo/auto-lane-step.tsx:30-39`). Map the 6 hex colours to `var(--chart-1..5)` and allow repeats, so the markup contains no raw hex.
- **PDF** (`lib/pdf.ts`, `planning-lane-pdf-actions.tsx`): the backend renders the lane PDFs. Use the same mock approach as `qr-generator.md`. Print builds printable HTML (the lane's bundle codes and QR images) in a hidden `iframe.srcdoc` and calls `print()`. Download opens the same HTML in a new tab. Mark it `// shortcut: mock lane PDF is printable HTML, swap for backend blob/URL when wired`.
- Skip: availability recovery (`route.tsx:196-229`), uncertain-outcome retry and idempotency keys (`lib/production-planning-api.ts:58`), `planningApiError` parsing (use `err.message` + `err.issues`), and all debug fixtures.

## Basecoat mapping notes

- Stepper → WP-0 `steps.js` with the 4 titles.
- DatePicker → `input type=date` (value `YYYY-MM-DD`, matching the source format).
- Integer inputs (`PlanningIntegerInput`) → `input type=text inputmode=numeric`. Parse `/^\d+$/`, otherwise null.
- SO picker → `openModal({size:"xl"})` with an inner `.table-container` (`max-h-[420px] overflow-auto`) and a Prev/Next pager. Row checkboxes are `input type=checkbox`, keeping the pending `Map` outside the re-render.
- Per-SO collapsible → native `<details>`/`<summary>`, as the source does.
- Searchable product/yard selects → Basecoat `.select` combobox, or an `input` + `datalist` driven by debounced `api` calls.
- Segmented tabs (detail) → `.button-group` with `aria-pressed`, synced to `?tab=`.
- Lane usage bar → `div.flex.h-6.rounded.overflow-hidden` with child `div`s whose `style="width:%;background:var(--chart-n)"`. Use `bg-muted-foreground` for other plans, and `opacity-60` plus a dashed border for Extra.
- Expandable table rows (Sources, PO & Lanes) → an extra `<tr hidden><td colspan>` toggled by a chevron button, plus the Expand All button.
- Tooltip hints → a focusable ⓘ `span` with `data-tooltip` (if the shipped CSS lacks it, use `title`).
- `inert` while locked → set `el.querySelector("#form").inert = true`.

## Acceptance checklist

- [ ] List filters write `search,itemCode,yard,sources,status,page,pageSize` to the URL. A bad `status=X` shows "Select a valid Planning Status." + "Reset filters", with no request.
- [ ] Create, Edit and Delete icons appear only for DRAFT rows with both the BE flag and the FE permission. Delete confirms and the row disappears.
- [ ] Create: the date defaults to yesterday. Changing the date clears SOs but keeps the Without SO rows.
- [ ] SO picker: NORMAL and URGENT show different rows for the same date. The 20-SO cap disables extra checkboxes. "Already Added" rows are disabled.
- [ ] Qty to Plan above remaining shows "Enter a whole quantity from 1 to N." and NEXT is disabled.
- [ ] Add Product validates length steps, generates the item code, and rejects a duplicate product + length.
- [ ] Auto Bundle splits e.g. 23 PCS with min 4 / max 6 into 6,6,6,5 (assert).
- [ ] Auto Lane: Select Lanes disables Not ready, Full, Used this shift and lanes assigned to another Product ID in this plan. Process allocates. Insufficient capacity shows unallocated bundles and "Reduce Plan Qty to Fit".
- [ ] Add Extra appears only on eligible lanes and respects the remaining capacity and the 65,535 cap.
- [ ] Summary shows "Concrete volume needs confirmation" for a null-density product, and "Process Planning" is disabled while "Save Draft" works.
- [ ] Save Draft and Process show their toasts and return to the list with its previous query. A processed plan's SO remaining decreases in the Monitor.
- [ ] Edit loads a draft at step 0 with its saved data. The `requiresReset` draft shows "Draft data has changed" and the form is locked until "Reset calculations".
- [ ] Detail tabs persist in `?tab=`. The Bundles tab loads only when opened and its filters work. Print / Download PDF show only for Processed plans with `.print` / `.download`.
- [ ] Invalid id URLs show their exact error copy.

## Out of scope / deviations / open questions

- Skip: everything under `production-plan-demo/debug/`, `production-planning.add/so-selection-debug.ts`, `lib/production-plan-demo.ts` (sample yards), `production-plan-demo-fixtures.ts`, `production-planning-prototype.ts` (keep only the label maps), `production-planning-{product,project}-samples.ts` and the `production-plan-demo` route itself.
- Cannot be mocked meaningfully: timeout/uncertain Process retry, 409 version conflicts on Bundles ("Reload detail"), and availability rejection recovery. Keep a plain error alert.
- Edit corrections/issue mapping are simplified to BE `issues[].message`. Open: is that acceptable for this port?
- Hash routing has no `location.state`, so the back links use sessionStorage and `?monitor=`.
- The planning code format and the mock PDF content are assumptions.


## Execution status — 2026-11-30

Implemented list, four-step create/edit, source-line selection/quantity/refresh/removal, NORMAL/URGENT SO picker, Product Without SO, auto bundle, lane allocation/reduction/Extra, Draft/Process/version guards, detail tabs/bundles and lane print/download. Auto Lane exposes the grouped lane requirements and Select Lanes dialog with disabled availability/size choices and the 100-lane limit. The duplicated inline lane grid has been removed. Product and Yard selectors expose search inputs with ID-valued select controls. Lane settings (Cement Type *, Customization, Packing Instruction) are column headers shown once; each lane row shows only its input/dropdown. The final SUBMIT opens the Save Draft / Process Planning confirmation. SO sources are grouped in expandable per-order sections with individual checks, quantity edits, Refresh Lines and Remove SO. Extra rows can be added, merged and deleted, and changing sources/Yard/lanes clears stale Extra calculations. Source and PO detail rows are expandable. Mock PDF uses printable/downloadable HTML as documented. Availability recovery, uncertain Process retries and debug routes remain skipped per scope.

- **Executed / PASS:** JavaScript syntax checks and dynamic imports for all 13 inventory routes.
- **Executed / PASS:** `node scripts/inventory-check.mjs` — pure allocation/QR/item-code/date logic, stock balances/history, adjustment mutations, Broken Product validation, planning Draft/Process/version behavior, report conflict/validation and Monitor quantity consistency.
- **NOT RUN:** browser interaction, console, 390px layout and dark-mode visual acceptance. Host sandbox blocks Chrome/Chromium process startup; no browser PASS is implied. The acceptance checklist above remains the browser QA handoff.


### Source parity correction pass — 2026-11-30

Auto Bundle uses the shared non-empty renderer tested through the real Draft wizard. Concrete volume is projected dry mass divided by density, following `production-plan-demo-summary.ts`, including 1,000 kg/m³ estimates, partial totals and Process gating. Draft edit hydrates saved placements; selecting SO checkboxes does not refetch. Sources group by SO identity / Without SO / Extra with correct per-source lanes. PO & Lanes groups repeated item/length rows, computes distinct-lane capacity and uses one Extra PO. Summary separates regular sources and Extra Items, with regular/extra totals. See [verification](../../testing/wp5-wp6-checks.md). Browser visual parity is still NOT RUN.


## Requirement changes — 2026-12-07

- [x] (2026-12-07) PRD-09 expands product rows by default in the Production Planning list. Show the saved draft quantities or the processed allocations, grouped by product, item code and length. The planning-code row toggles its product list.
- [x] (2026-12-07) PRD-09 opens Lanes by default in the shared plan detail. Users with report read permission also see Stock In & Validation for processed plans. See [Production Plan Report](production-plan-report.md#requirement-changes--2026-12-07).
- [x] (2026-12-07) Production Planning Detail shows lane, PO numbers, products and quantities in the main Lanes table. The Bundles tab previews issued QR codes in the mock.
- [x] (2026-12-07) PRD-05 excludes inactive yards and lanes missing from BC from the planning pickers. Reopened drafts require the planner to replace unavailable assignments.
- [x] (2026-12-07) PRD-03/05 groups allocation by Product ID and checks availability by production date and shift. Show dimensions from the allocated product in planning and reports. Verify that a lane can take a different product in another slot.

## Requirement changes — 2026-12-05

From [workflow/requirement.md](../../../workflow/requirement.md). Tick `[x]` with the date when done; never delete a task, strike it (`~~…~~`) and say why. Log in [requirement-changes.md](../requirement-changes.md). Line numbers are from 2026-12-05.

### PRD-03 One Product ID per lane — Change

- [x] **PRD-03.1** (2026-12-05) Lane matching uses Product ID instead of thickness + diameter.
  Where: `production-planning-logic.js` `allocateLanes` and `production-plannings.js` `verifySlotCapacity`.
  Done when: two lines with the same thickness / diameter but different Product ID never share a lane.
- [x] **PRD-03.2** (2026-12-05) Within a lane, bundles are ordered by length, longest first.
  Where: same function, bundle sort. Done when: lane contents are length-descending.
- [x] **PRD-03.3** (2026-12-05) Add an assert-based check: wire and non-wire of the same thickness go to different lanes.
  Where: `scripts/inventory-check.mjs`. Done when: the check passes.

### PRD-04 Lanes filled in selected order — Change

- [x] **PRD-04.1** (2026-12-05) Keep the planner's lane selection order (not sorted by balance).
  Where: `production-planning-form.js` `laneAssignments` (a `Map`, keeps insertion order) → pass ordered lanes to
  `allocateLanes`. Done when: lanes reach the allocator in selection order.
- [x] **PRD-04.2** (2026-12-05) Fill the current lane before moving to the next (no best-fit sort).
  Where: `allocateLanes` lane `.sort((a, c) => a.balanceMm - c.balanceMm)`. Done when: with lanes 1–6 selected, the
  occupied lanes are a contiguous prefix (subject to PRD-03).
- [x] **PRD-04.3** (2026-12-05) Add an assert-based check for the prefix rule. Where: `scripts/inventory-check.mjs`.
- Result updated 2026-12-07: `allocateLanes` (`production-planning-logic.js`) assigns one Product ID
  (`ProductMasterId`) per lane, fills lanes first-fit in the given order, and sorts bundles product by
  product, longest first. The form passes lanes in selection order and the lane
  dialog keeps that order when reopened. `inventory-check.mjs` asserts one product per lane, used lanes are a prefix
  of the selection, the first selected lane fills first, longest first in a lane, overflow to the next lane.
  Browser (:54316, Yard 1, lanes picked L07 → L04 → L01): filled L07, then L04, then L01; one product per lane.

### PRD-05 One yard per plan — Verify

- [x] **PRD-05.1** (2026-12-09) Check: one yard per plan; a lane used on the same date + shift cannot be selected; changing
  products clears lanes; "reduce" lowers the quantity and the rest stays open on the SO line; legends show.
  Where: `production-planning-form.js:17` (`yardId`), `production-planning-po-lanes.js`. Done when: all five hold.
- Result 2026-12-09 (PRD-05.1): [`scripts/prd05-planning-check.mjs`](../../../scripts/prd05-planning-check.mjs) drives the wizard in
  headless Chrome at 1440×900 and passes all five, with `page.errors` empty. Mock slot PP-20261202-002 (M1, 2026-12-07, DAY)
  leaves lanes 01–03 disabled with "Used this shift" while 04 stays "Available"; on real SO-C015/03/2026/12/000001
  (delivery 2026-12-23, `PS10064076003000N00` remaining 156) there is one `#yard` select, the Source Lines legend lists all
  six SO lines with colour swatches, changing qty 156 → 154 clears the selected lane, and Reduce to Fit lowers 154 → 16 so
  processing consumes 16 PCS and leaves 140 open on the SO line. Also re-ran `check-modules`, `inventory-check`,
  `journey-1-acceptance-check`, `planning-draft-check` and `smoke` — all pass.

### PRD-06 Save draft and auto-save — Change

- [x] **PRD-06.1** (2026-12-05) Show "Save Draft" on every step, not only the summary.
  Where: `production-planning-form.js:112` (summary only today). Done when: the button is on steps 1–4.
- [x] **PRD-06.2** (2026-12-05) Saving a draft stores date, shift, yard, selected SO lines with quantities, and lanes.
  Where: `api/production-plannings.js` create / `update`. Done when: the draft holds all six.
- [x] **PRD-06.3** (2026-12-05) Reopening a draft restores the step data.
  Where: `production-planning-form.js:20` (draft load). Done when: fill steps 1–3, leave, reopen → same state.
- [x] **PRD-06.4** (2026-12-05) Auto-save the wizard as a draft every N minutes (N from MD-05), only when something changed.
  Done when: after N minutes a draft exists without pressing Save; the timer stops on leaving the page.
- [x] **PRD-06.5** (2026-12-08) Warn before leaving with unsaved changes. The page Back link, browser Back and
  other app links show **Keep Editing** and **Leave Page**. Reloading or closing the tab uses the browser warning.
  **Keep Editing** preserves the current step, selections and allocations. Leaving restores the last saved draft
  when reopened. After Save Draft or auto-save, navigation proceeds for a clean form.
- [x] **PRD-06.6** (2026-12-11) Show an optional Customisation input for each selected lane in Auto Lane. The
  note survives saving and reopening the draft and processing it. Processed notes show on the assigned lanes
  in the Production List summary.
  Verified in Chrome 1440×900 on M2-01, including saving before Auto Lane allocation and checking both PDF sizes.
- [x] **PRD-06.7** (2026-12-11) Let the planner select OPC or GGBS per assigned lane in Auto Lane. Save the choice
  with the draft and processed plan. An unselected lane shows a neutral column in the Production List.
- [x] **PRD-06.8** (2026-12-18) Lane settings labels are column headers in the Auto Lane group table, aligned
  with Product, Bundles and Required (m). Labels appear once; each lane row shows only its input/dropdown. Cement Type
  is required and defaults to OPC. Customization is optional. Packing Instruction defaults to None, with None first.
  Presentation only; Draft save/reopen and Processed behavior are unchanged. Verified in Chrome 1440×900 by saving
  and reopening a draft: Cement Type, Customization and Packing Instruction values persisted.

- Result 2026-12-05 (PRD-06): footer has **Save Draft** on every step plus a "Draft saved / Auto-saved hh:mm" status.
  The first save creates the draft and switches the URL to its edit link; later saves (button or auto) update the
  same draft. Auto-save runs every `planning.autoSaveMinutes` (MD-05) and skips when nothing changed; the timer stops
  when leaving the page. Browser (:54316): saved on step 1 and on step 3 (Yard 1, lanes L01 / L04 / L07); reopening
  restored sources, quantities, bundles, yard and lanes; with the interval set to 3 s for the test, auto-save created
  the draft, saved a shift change (version 2) and did not save again when idle. At the time, the mock only kept data
  in memory.
- Verified 2026-12-08 in Free Use with [planning-draft-check.mjs](../../../scripts/planning-draft-check.mjs).
  Set the interval to 2 minutes in Delivery Calendar, select an SO with two panel lines, adjust one quantity and
  allocate the bundles to a lane. Auto-save creates the draft on the new interval and shows the edit title. Closing the
  tab and opening the draft from the list restores the due date, Night shift, selected lines, quantities, yard, and
  lane allocation. The same test covers keeping and discarding changes, Back and Forward, and Back during the
  first Save Draft request.

### PRD-10 Debug tools hidden — Verify

- [x] **PRD-10.1** (2026-12-05) Confirm no Debug or plan-generator control in any planning page.
  Done when: none found (already true on 2026-12-05).

### PRD-11 Lane utilization — Later

- [x] **PRD-11.1** (2026-12-09, mock) Lane bar shows metres used / left and a state: Under (< 95%), Optimal (95–100%),
  Over (> 100%) per Q9 (2026-12-06); lane length = net casting length from Yard Configuration. Implemented in
  `js/pages/inventories/production-planning-po-lanes.js` (`laneUtilization` + bar/badge) and verified in
  `scripts/inventory-render-check.mjs`; wizard blocks over-length allocation and offers Reduce Plan Qty to Fit (`prd05-planning-check.mjs`).

### Integrated staging samples (2026-12-07)

- [x] Generate five processed SO plans and one draft for the linked December examples using their BSO lines,
  Product IDs, reference yard and standard allocator. Keep order and item IDs, Customer POs, PO lines and bundles
  joined. Generate the separate A1 stock sample from the reference lane, panel and scan shape. The Sources tab can
  open the order for staff with order access.
- [x] Verify original order, open balance, allocation, source, lane and QR bundle through the API and the
  Order → Monitor → Production Planning path at 1440×900.
- [x] Add processed plan `PP-20261218-008` for M3, Day on 18 December 2026. Five existing SOs contribute nine
  lines, 156 pieces and 37 bundles across six lanes. Use the configured 120 m lane capacity. The allocator fills
  lanes in sequence, groups each lane by Product ID, and combines compatible lines from different SOs.

### Grouped Sales Order samples (2026-12-08)

- [x] Expand the six plans that had one SO to three or four released SOs from the existing December sample.
  Preserve plan IDs and original allocations. Move `PP-20261202-002` to 7 December so three SOs are due by the
  slot. Use M1, M2 or M3 for configured lanes with enough capacity and no competing processed plan in the slot.
- [x] Apply new processed allocations to the corresponding Monitor lines and show all four SOs in the draft
  without reserving them. Preserve drafts already edited and plans with printed QR or stock history in older saves.

### Varied customer and panel sample (2026-12-08)

- [x] Add five confirmed sample orders from the staging BSO lines for Chip Eng Seng, CMC, Debenho, Gammon
  and Incorporated Builders. Each order has its own Customer PO, SO and confirmation history.
- [x] Process all 11 order lines in `PP-20261229-009`, M2 Day on 30 December. The 101 pcs form 21 bundles
  across 10 lanes. The report shows 99% use on lane 01 and 96% on lane 10.
- [x] Check that the Cutting List shows the four recorded panel types, matches the report's 12.98 m³, and combines
  the shared 3,300 mm item for Chip Eng Seng and CMC on lane 01. The 2,200 mm order line splits across lanes 01
  and 02. The Packing List keeps customer and SO visible for each QR and shows a two-size bundle allocation.

### BC Production order sample (2026-12-08)

- [x] Build five simulated confirmed orders from open Production BSO references in JOE Green Marketing Pte Ltd.
  The eight line items were checked in the standard BC Items API as unblocked. Their mapped panel types are
  XS, X1, X2 and X3, and the wire combinations are T45, W45, W30 and N00.
- [x] Use 18 pcs of `PC20000006004600T45` and one pc of `PC20000006005500T45` from BSO-JGMPL26-00040
  for Cheng Ji Builder's FONDA CHANGI CAMP S1 order. Keep all sample quantities within the verified BSO balances.
- [x] Verify `PP-20261230-010` for M2 Night on 31 December shows 76 pcs, 20 bundles, 8 lanes,
  224.1 m planned length and 18.42 m³. The T45 Product Master is `PX2000000600XXXXT45`.
- [x] Show both packing instructions on `PP-20261230-010`. The T45 4,600 mm source has the sample note
  "Double-pack each bundle." on lanes 01 and 02. The 5,500 mm source uses Standard. In a new plan the planner
  enters the note per line in **Summary → Selected Sources → Packing instruction** before processing.
  [WhatsApp packing brief](../../../workflow/feedback/wa-feedback.md#L3).
