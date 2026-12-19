# Create Order

| | |
|---|---|
| Menu path | `/projects/create-order` (sidebar group: Projects) |
| Visible to | EXTERNAL (customer). Menu item hidden when the active project is not orderable (`isProjectBsoOrderable`) |
| Permission | `order.order.create` |
| Work package | WP-4 |
| Depends on | WP-0: `steps.js`, `modal.js`, `image-zoom.js`, `lib/format.js`. WP-3: `api.orders` (config, availableProducts, create). Foundation: `api.trucks` (dropdown), active project from `api.projects` |
| Size | 3691 LOC source + 413 LOC `app/lib`; **High** (4-step wizard, conditional steps, live weight/tolerance math) |
| Status | Implemented; math/API checks PASS; browser NOT RUN |

Implementation evidence (2026-11-30): shared `mountOrderForm` in `order-form/order-form.js` contains the Information, Product, Accessories and Review steps, including conditional self-collection steps, live item/weight rules, date/blackout validation, repeat/split projection, shipping edit and underload confirmation. Pure helpers live in `projects/order-logic.js` and are re-exported from `orders/order-logic.js`. `node js/pages/projects/order-logic.test.js` and `node scripts/orders-check.mjs` PASS. Browser acceptance below remains NOT RUN because Chrome launch is denied by the environment. Step renderers are colocated in the shared form module rather than split into four files.

Parity follow-up: catalog now joins the canonical Master Data products and live project allowed-products/BSO mappings, honors fulfillment eligibility, and retains existing saved snapshot items on edit. Information and Review markup now follow source field visibility, PO card, self-collection switch, truck cards, period radios and icon stepper. `scripts/orders-parity-check.mjs` executes actual Information/Review renderers for DAY/WEEK/SPLIT, delivery/self-collection, create/edit and overload/underload states, and checks catalog mutations and listener cleanup. These API/template checks pass; browser/mobile/dark-theme rendering is NOT RUN.

The wizard is **shared**: `/projects/order-history/:id/edit` (order-history.md) mounts it in edit mode. `/orders/create-order` (WP-3) mounts it with `informationBefore` / `informationContext` / `shippingDefaults` / `selfCollectionMode` / `useProfileShippingDefaults=false`. Build it as a reusable module, not inline in the page.

## Routes

| Hash path | Page file to create (fe-html/js/pages/...) | Source (fe-feat-166/app/routes/...) | Permission |
|---|---|---|---|
| `/projects/create-order` | `projects/create-order.js` | `_dashboard.projects.create-order/route.tsx` | `order.order.create` |

Supporting files (domain-only, owned here):

| File | Port of |
|---|---|
| `projects/order-form/order-form.js` — `mountOrderForm(el, opts) → { destroy }` | `order-form.tsx` |
| `projects/order-form/step-information.js` | `1-information-step.tsx` |
| `projects/order-form/step-product.js` | `2-product-step.tsx` |
| `projects/order-form/step-accessories.js` | `3-accessories-step.tsx` |
| `projects/order-form/step-review.js` (incl. shipping modal + underload modal) | `4-review-step.tsx`, `popup-underload-confirmation.tsx` |
| `projects/order-logic.js` + `projects/order-logic.test.js` | `app/lib/order-*.ts`, `truck-tolerance.ts`, `generateItemCode` (`app/lib/utils.ts:39-135`), `isProjectBsoOrderable` |

The stepper is the custom one in `create-order-steps.tsx`, not AntD Steps. Use WP-0 `components/steps.js`.

## Screens

### Page (`route.tsx`)

- If the active project is not orderable: render a result block instead. Document title `Create Order Unavailable`, title `Create Order Unavailable`, text `This project is completed and can no longer be used to create a new order.`, button `Back to Order History` → `/projects/order-history` (`route.tsx:35-56`).
- Otherwise: `pageTitle({ title: "Create Order", description: "Follow the steps below to create your order. You can navigate between completed steps at any time." })`, then the wizard. Remount it when the active project changes (`key={activeProject.id}`).
- Submit → `api.orders.create(buildCreateOrderPayload(values))`.
  - Success: `n = response.orders.length`. Toast `Order Created` / `Your order has been created successfully`, or for n > 1 `Orders Created` / `${n} orders have been created successfully`. Then `navigate("/projects/order-history", { replace: true })`.
  - Error: toast `Failed to create order` / `getCreateOrderErrorMessage(err)` (`route.tsx:71-91`).

### Wizard shell (`order-form.tsx`)

State: `currentStepKey`, `selfCollection`, `information`, `product {items,totalWeight}`, `accessories {items,totalWeight}`, `shippingAddress`.

- Steps (`:113-138`). Each step has key, title, description and icon:

  | Key | Title | Description | Icon |
  |---|---|---|---|
  | `information` | Information | Project Information | truck |
  | `select-product` | Product | Browse Product You Want | shop-add |
  | `select-accessories` | Accessories | Choose Accessories | box |
  | `review` | Review | Review Order | eye |

  When self collection is on, Product shows only if the mode allows panels (`PANEL_ONLY|BOTH`) and Accessories only if it allows accessories (`ACCESSORY_ONLY|BOTH`) (`getSteps :146-169`). Keep the current step valid when the step list changes (`getSafeStepKey :175-195`).
- Stepper rendering: step `i` is "finished" (green circle) when `currentIndex >= i`. The arrow between steps turns green when `currentIndex > i`. Steps are not clickable.
- `selfCollectionMode` = `opts.selfCollectionMode ?? activeProject.selfCollectionMode ?? (selfCollection ? "BOTH" : "NONE")`.
- **Self Collection card** (rendered at the top of Information, `:564-588`). It shows when the mode ≠ NONE or self collection is already on. Title `Self Collection` + switch.
  - Description per mode (`:207-234`):
    - ACCESSORY_ONLY: `Pick up your order yourself. This project supports self collection for <strong>accessories only</strong>.`
    - PANEL_ONLY: same text, ending with `panels only`.
    - BOTH: same text, ending with `panels and accessories`.
    - NONE: `Self collection is currently unavailable for the active project.`
  - Toggling on with mode NONE: info toast `Self Collection Unavailable` / `The active project does not support self collection yet.`, no change.
  - Toggling clears product + accessories and runs `resetOrderFulfillmentInformation`. The switch is disabled when `bcFieldsReadOnly || fulfillmentReadOnly`.
- Step submit handler (`onFormFinish :405-507`), in this order:
  1. On any step except information: if panel rows + accessory rows > 50, error toast `Item Limit Exceeded` / `An order can contain at most 50 panel and accessory rows combined.`, then stop.
  2. On the last selection step (Accessories, or Product when Accessories is hidden) or on review: if 0 items, error toast `Selection Required` / `Please add at least one Panel or Accessory to continue.`, then stop.
  3. information: save `normalizeCreateOrderInformation({...values, selfCollection})` (edit: raw values). In edit mode with invalid dates: toast `Delivery dates are unavailable` / `Enter valid start and end dates before continuing.`
  4. review: call `onSubmit({ information: {...information, selfCollection, orderCreationMode: selfCollection||isEdit ? "COMBINE" : mode}, product, accessories, shippingAddress })`.
  5. Otherwise save the step values and go next. BACK saves the current step values and goes to the previous step.
- Edit flags: `isEdit = !!initialValues.information`, `bcFieldsReadOnly = isEdit && canEditBcRelevantFields !== true`, `truckFieldsReadOnly = isEdit && canEditTruckFields === false`, `preserveSavedWeights = both`. `repeatLoadCount = !isEdit && !selfCollection && mode==="REPEAT" ? numberOfTrucks : undefined`.
- Shipping defaults (create only, `:540-562`), from the profile / active project:
  - `shippingName = activeProject.shipToContact`
  - `shippingCompany = Customer.company`
  - `shippingProjectName = activeProject.name`
  - `shippingPhone = Customer.phone`
  - `shippingAddress = activeProject.siteAddress`
  - `postalCode = activeProject.postalCode`
  - `shippingOtherDetails = ""`

### Step 1 — Information (`1-information-step.tsx`)

Defaults: `numberOfTrucks=1`, `orderCreationMode="COMBINE"`, `deliveryPeriod = !isEdit && !selfCollection ? "DAY" : null`. Cards in order:

1. Self Collection card (above).
2. **Choose Truck Capacity** card (title `Truck Capacity` when truck fields are read-only), hidden for self collection (`:494-619`).
   - Truck cards come from `api.trucks.dropdown()` (ACTIVE trucks). They sit in a horizontal radio group of 313px cards. Each card has the image (`ImageUpload.url` or `assets/truck.png`), a round badge `{maxLoadTon}` / `Tons`, the heading `Capitalize(size) (N tons)`, and a non-interactive button `SELECT` (or `SELECTED` when chosen).
   - Required message `Please select truck capacity`. Selecting a truck copies `maxLoadTon`, `size`, `belowToleranceTon` and `aboveToleranceTon` into hidden fields.
   - Read-only: plain text `Capitalize(truckSize||"Truck") (N tons)`.
   - Checkbox `Lorry Crane (Optional. Additional charge applies)`. When checked, a helper line appears: `Transfer via Lorry/Lorry Crane requires further delivery coordination schedule by Local Transporter to site.`
3. Create + delivery: **Delivery Details** card (`:638-647`), laid out as a grid of:
   - **Number of Loads**: integer 1–20, placeholder `Enter number of loads`. Extra text `Enter the total number of loads for the selected period.` Messages: `Please enter number of loads` / `Number of loads must be between 1 and 20`.
   - **Delivery Period**: radio `Day | Week | Month` (`DAY|WEEK|MONTH`), required.
   - **Delivery Date** (when DAY) / **Start Date**: date input, placeholder `Select Delivery Date` / `Select Start Date`.
   - **End Date (Read-only)**: disabled, placeholder `Automatic`. Hidden when DAY. Its value is `getOrderDeliveryEndDate(start, period)`, recomputed on every change.
   - Helper text: `Minimum {leadTimeDays} days lead time required. Earliest available: {DD MMM YYYY}`.
   - Start-date validation (`:234-247`):
     - invalid date or config not ready: `Please select a valid delivery date.`
     - before `earliestDeliveryDate`: `Earliest delivery date is DD MMM YYYY.`
     - [start, end] overlaps a blackout: `Delivery period overlaps {Holiday|Operational Issue}: {startDate} - {endDate}{ (reason)}. Choose another start date or period.`
4. Create + self collection: **Choose Collection Period** card (`DeliveryPeriodField` non-embedded).
   - Start date uses `collectionLeadTimeDays` / `earliestCollectionDate`.
   - End date is editable, placeholder `Select End Date`.
   - Messages: `Please enter delivery start date` / `Please enter delivery end date`.
   - End must be after the start, and blackout days are disabled.
5. Edit: **Choose Delivery Period** card (start + end both editable, same required messages). If not self collection, also a **Number of Trucks** card: placeholder `Enter number of trucks`, extra `Enter the number of trucks needed.`, messages `Please enter number of trucks` / `Number of trucks must be between 1 and 20`. Read-only: plain value.
6. Create + delivery + `numberOfTrucks >= 2`: **Order Type** card, radio cards (`:649-697`). The selected card gets a primary border with a green tint.

   | Value | Title | Text | Pill |
   |---|---|---|---|
   | `COMBINE` | Individual loads | `Enter the total items for all {n} loads. Creates one order.` | `1 order` |
   | `REPEAT` | ~~Duplicate loads~~ Bulk Order (2026-12-19) | `Enter items and quantities for one load. The same items and quantities are used for every load in one order.` | `1 order` |
   | `SPLIT` | ~~Bulk Order~~ Duplicate Order (2026-12-19) | `Enter items and quantities for one load. Creates {n} orders with the same items and quantities, one per load.` | `{n} orders` |

   Required message: `Please select how to create the orders`. If n drops back to 1, the mode is forced to COMBINE.
7. **Customer PO Number** card (`:698-737`):
   - input `customerPO`, placeholder `e.g PO-2026-001`, maxlength 25, extra `Optional - Enter your purchase order reference number`. Message: `Customer PO base must not exceed 25 characters`.
   - Edit: label `PO Base`, input addon `-{customerPoSuffix}`, live line `Final PO: {base-suffix | -}`.
   - Legacy edit (no suffix): read-only `Customer PO Number` showing the stored value. The base is hidden.
   - Read-only when `bcFieldsReadOnly`.
8. Button `NEXT`. Disabled while `nextDisabled`, and on create-delivery when the config is not ready.

Order config states (`:203-210`): show a skeleton while loading. On failure (create delivery / edit): error alert `Delivery configuration is unavailable` with a **Retry** button. The hidden validator message is `Delivery configuration is unavailable. Please retry.`

Blackout dates: the source colors calendar cells (holiday red, operational blue, with a tooltip `Holiday: reason` / `Operational: reason` / `Holiday` / `Operational Issue`) and disables them. A native `input type=date` cannot do that (see Basecoat notes).

### Step 2 — Product (`2-product-step.tsx`)

- **List of Panel** card (hidden when `preserveSavedWeights`):
  - search input, placeholder `Search panel by name or code...`, 500 ms debounce. Focusing it opens the selection table. A close (x) button closes it again.
  - Closed state text: `Click the search field above to browse and add panels`.
  - Selection table: `api.orders.availableProducts({ category:"PANEL", search, fulfillmentMethod: selfCollection?"SELF_COLLECTION":undefined, projectId })`, no pagination, scroll at 250px height.
  - Columns:
    - `ADD`: + button. Each click adds a NEW row (the same product can appear twice), with `length` empty, `quantity=1`, `itemCodeRef=code`, `key=crypto.randomUUID()`. Disabled at 50 rows total, with tooltip `Maximum 50 panel and accessory rows combined` (else `Add Item`).
    - `ITEM NAME`: zoomable image + name + code in primary color.
    - `DESCRIPTION`: `displaySpecification`.
    - `DRY WEIGHT/M²`: `${v} KG/M²`.
- **Chosen of Panel** card:
  - When `repeatLoadCount` is set, a note: `Quantities are per load. The same items will be repeated across {n} loads.`
  - Empty state: `assets/empty.svg` + `Select List of Panel First`.
  - Columns:
    - `#`
    - `ITEM NAME`
    - `DESCRIPTION`
    - `LENGTH (MM)`: a − button / text input / + button. The input is `inputmode=numeric`, placeholder `Enter length`, aria `Panel length in millimeters`. The − and + buttons step to the adjacent valid length (`getAdjacentPanelLength`). Helper text below: `{min}-{max} mm; step {step} mm`, or `Length configuration unavailable`. Validation message = `getPanelLengthError` (skipped when `preserveSavedWeights`). When the length is valid (integer, 1–9999), `code` updates via `generateItemCode(itemCodeRef, length)`; otherwise it reverts to `itemCodeRef`.
    - `QUANTITY`: − (disabled at 1) / centered bold number input min 1 / +.
    - `WEIGHT (KG)`: `roundWeightKg(dryWeightPerM2 * widthMm/1000 * length/1000 * qty)`, live.
    - `ACTIONS`: red trash button, removes the row.
  - Footer left: `Total Panel Weight: {n} KG`.
  - Footer right (delivery only):
    - line 1: `Allowed range: {lower} KG - {upper} KG`
    - line 2: `Current load: {panels+accessories} KG`, followed by one of:
      - ` (over by X KG)`: red, with an alert icon
      - ` (under lower bound by X KG)`: amber, only when the load is > 0
      - ` (X KG remaining)`
    - Truck values: `{maxLoadTon, below, above, truckCount: getEffectiveTruckCount(...)}`.
  - List validator message: `Maximum 50 panel and accessory rows combined`.
- Buttons `BACK` / `NEXT`. In read-only mode every input is disabled, but both buttons stay enabled.

### Step 3 — Accessories (`3-accessories-step.tsx`)

- Same layout as the panel step. Card **List of Accessories**, search placeholder `Search accessory by name or code...`, closed text in the same pattern (`:91-120`).
- Selection table with **row checkboxes** (multi-select, preserved across searches) instead of ADD buttons. Columns: `ITEM NAME`, `DESCRIPTION`, `WEIGHT (KG)` = `unitWeightKg`.
  - Checking a row adds it with `quantity=1` and keeps the existing quantity on re-select. Unchecking removes it.
  - Selecting past 50 rows total: error toast `Item Limit Exceeded` / `Maximum 50 panel and accessory rows combined.` Unchecked checkboxes are disabled at the limit.
- Card **Choose Accessories**: the same repeat note. Empty text `Select List of Accessories First`.
  - Columns: `#`, `ITEM NAME`, `DESCRIPTION`, `QUANTITY` (− / input / +), `WEIGHT (KG)` = `roundWeightKg(unitWeightKg*qty)`, `ACTIONS` (trash).
  - Footer: `Total Accessories Weight` + the same tolerance lines, with current load = accessories + panels.

### Step 4 — Review (`4-review-step.tsx`)

1. **Shipping Address** card (delivery only).
   - Header button `Edit Address` (outlined primary, edit icon).
   - Read-only grid: `COMPANY`, `PROJECT`, `CONTACT` | `FULL ADDRESS`, `OTHER DETAILS` (`-`), `POSTAL CODE` (`-`).
   - Modal **Edit Shipping Address** (900px wide, buttons `Cancel` / `Save`, `:37-140`):

     | Label | Name | Type | Required / message | Notes |
     |---|---|---|---|---|
     | Company | shippingCompany | input, disabled | required (AntD default) | placeholder `-` |
     | Full Address | shippingAddress | textarea | required | `Enter shipping address` |
     | Project | shippingProjectName | input, disabled | `Project is required from selected order/project.` | placeholder `-` |
     | Other Details | shippingOtherDetails | textarea | — | `Enter shipping other details` |
     | Contact | shippingName | input | required | `Enter shipping contact` |
     | Postal Code | postalCode | input | ~~required~~ optional (2026-12-19, ORD-10) | `Enter postal code` |

     `shippingPhone` is carried hidden and normalized: `"" → null`. For AntD default required messages use `Please enter <Label>`, with the label in sentence case as AntD renders `'${label}' is required` (see open question 5).
2. **Delivery Detail** card. Item fields, shown only when their condition holds:
   - `SELECTED TRUCK` (delivery)
   - `ALLOWED WEIGHT RANGE`, or `ALLOWED WEIGHT RANGE PER ORDER` for SPLIT: `{lower} - {upper} tons`. For REPEAT add the line `{n} loads x {lo} - {up} tons per load`.
   - `DELIVERY DATE PERIOD` / `COLLECTION DATE PERIOD`: `DD MMM YYYY` for create-DAY, otherwise `start - end`.
   - `NUMBER OF LOADS` (edit: `Number of Trucks`)
   - `PERIOD` (create delivery)
   - `ORDER TYPE` (n ≥ 2): `Individual loads | Bulk Order | Duplicate Order` (renamed 2026-12-19)
   - `ORDERS TO CREATE`, from `:574`:
     - SPLIT: `{n} separate orders, 1 load each`
     - REPEAT: `1 order, {n} loads with identical items`
     - otherwise: `1 order, {n} load(s)`
   - `CUSTOMER PO BASE`, or `Customer PO Number` in edit (`getOrderPoPreview`)
   - Lorry crane warning alert: `Lorry Crane` / `Transfer via lorry/lorry crane may be required for restricted access sites.`
   - **Panel List** table: `#`, `ITEM NAME`, `DESCRIPTION`, `LENGTH (mm)`, `QUANTITY`, `DRY WEIGHT (KG/M²)` (`Unavailable` if null), `WEIGHT (KG)`.
   - **Accessories List** table: `#`, `ITEM NAME`, `DESCRIPTION`, `QUANTITY`, `WEIGHT (KG)`.
   - Both tables use the `getOrderReviewProjection` values. For REPEAT each cell adds the sub-line `{n} loads x {perLoad} {unit}` (unit = `unitOfMeasure`, defaulting to `pcs`). Totals: `Total Panels Weight: X KG` / `Total Accessories Weight: X KG` (+ `{n} loads x Y KG per load`).
3. Error alert when items are < 1 or > 50: `An order must contain between 1 and 50 panel and accessory rows combined.`
4. **Weight tile** (`:609-731`):
   - heading `Total Weight` (SPLIT: `Weight Per Order`) + `{total} KG`. The total turns red when over. REPEAT adds `{n} loads x {perLoad} KG per load`.
   - Delivery only, from here on.
   - `Total nominal truck capacity: X KG` (SPLIT: `Nominal capacity per order: `).
   - status, one of:
     - `Over by X KG` (red + icon)
     - `Under lower bound by X KG` (amber)
     - `{remaining} KG remaining to upper bound ({pct}% used)`, where pct = total/upperBoundKg*100
   - `Allowed {total weight|weight per order} (including tolerance): {lo} - {up} KG`
   - `Tolerance per truck: -{below} ton / +{above} ton`
   - Underload warning, when under the lower bound (or REPEAT per-load under) and the truck fields are editable:
     - message `Additional charges may apply.`
     - text `Total weight is below the lower bound of **X KG**.` / `Your current load is below the recommended range for the selected trucks.` (+ REPEAT: ` Each load is below X KG.`)
     - checkbox `I acknowledge that my current load is below the recommended range and additional charges may apply.`
   - Overload text:
     - REPEAT: `A load or the order total exceeds the upper bound. Reduce items per load or select a larger truck.`
     - SPLIT: `Each order exceeds the one-truck upper bound. Reduce items, select a larger truck, or combine into one order.`
     - else: `Order exceeds the truck upper bound. Reduce items, increase the number of trucks, or select a larger truck.`
5. Buttons `BACK` and `MAKE ORDER` (edit: `UPDATE ORDER`).
   - Disabled when the item count is invalid, the order is overloaded, or an underload is not acknowledged. Tooltip in the last case: `Tick the acknowledgement checkbox before placing the order`.
   - ~~On click: if delivery and there is no postal code, error toast `Postal Code is required` / `Please enter postal code`.~~ Removed 2026-12-19 (ORD-10).
   - On click, if underload: open the **UNDERLOAD CONFIRMATION** modal (480px):
     - image `truck-capacity-warning.png`, see open question 4
     - text `The total weight of your order is below the recommended minimum for the selected truck capacity. Additional charges may be applied.` / `Do you wish to proceed?`
     - buttons `Cancel` / `Proceed Anyway`, full width, with confirm loading
   - Otherwise submit.
   - The acknowledgement resets whenever the truck, count, mode, self collection or total weight changes (`:513-526`).

## Data (mock API)

Source calls: `queries.orders.config`, `queries.trucks.dropdown()`, `queries.orders.availableProducts({category, search, fulfillmentMethod, projectId})`, `queries.users.profile()`, `apiClient.order.v1OrdersPost`.

**Reuse `api.orders` from the orders group.** The extra functions needed (the orders group adds them, or WP-4 appends them if missing):

| Function | Returns |
|---|---|
| `orders.config()` | `{ timezone:"Asia/Singapore", currentDateBusiness, deliveryLeadTimeDays:3, collectionLeadTimeDays:1, earliestDeliveryDate:"YYYY-MM-DD", earliestCollectionDate, BlackoutDates:[{startDate,endDate,type:"HOLIDAY"|"OPERATIONAL",reason}] }`. Compute the dates from today. Include 1 holiday + 1 operational blackout inside the next 30 days |
| `orders.availableProducts({ category, search, fulfillmentMethod, projectId })` | `{ data: Product[], meta }`. Product = `{ id:string, code, name, category:"PANEL"|"ACCESSORY", displaySpecification, widthMm, dryWeightPerM2, minLengthMm, maxLengthMm, lengthStepMm, unitWeightKg, unitOfMeasure, ImageUpload:{url} }`. ≥ 6 panels (one with incomplete length config → "Length configuration unavailable"), ≥ 6 accessories. Panel codes must be valid `generateItemCode` templates: a known 2-char prefix (`PX/YX/ZX/XX/UX` → standard `?S` or custom `?C`, or fixed `PW/PL/PT/…`), then chars 3–12, then `XXXX` at index 12–15, e.g. `PX100WIRED01XXXX`. Length 3000 → `PS100WIRED013000`, length 3100 → `PC100WIRED013100` |
| `orders.create(payload)` | `{ orders: Order[] }`. SPLIT → `truckCount` orders with `truckCount=1` each; otherwise 1. New status `order_created`, `ProjectId = auth.activeProjectId`, `customerPoSuffix` generated, `customerPoNumber = base ? base-suffix : null`, `permissions {canEdit:true, canReview:false, canEditBcRelevantFields:true, canEditTruckFields:true}`. Rejects with `{ errors:[{message}] }` when `payload.items` is empty (to exercise the error path) |
| `trucks.dropdown()` (foundation `api.trucks`, append) | ACTIVE trucks: `{ id, size, maxLoadTon, belowToleranceTon, aboveToleranceTon, ImageUpload:{url} }` |

Active project/profile: the wizard needs `activeProject.{id, name, selfCollectionMode, shipToContact, siteAddress, postalCode}` and `customer.{company, phone}`. Today's `mock/projects.js` only has `{id,name,bsoStatus}`, so this is a foundation request. Suggested values: project 1 = `IN_PROGRESS`, `selfCollectionMode:"BOTH"`; project 2 = `COMPLETED`, `"NONE"`.

## Business logic to port → `js/pages/projects/order-logic.js`

Use plain functions, with dates as `"YYYY-MM-DD"` strings (no dayjs). Ports:

| Source | Functions |
|---|---|
| `lib/truck-tolerance.ts` | `roundWeightKg`, `getTruckToleranceBoundsTon/Kg`, `getTruckWeightValidation` (copy exactly; lower = max(max−below,0)×count, upper = (max+above)×count, kg = ton×1000) |
| `lib/order-creation.ts` | `ORDER_FORM_LIMITS {trucks:20,itemRows:50,poBaseLength:25}`, `getEffectiveTruckCount` (SPLIT/REPEAT → 1 on create), `normalizeCreateOrderInformation`, `resetOrderFulfillmentInformation`, `getOrderQuantityMultiplier`, `getOrderPoPreview` |
| `lib/order-delivery-period.ts` | `getOrderDeliveryEndDate(start, period)`: DAY = start, WEEK = +6 days, MONTH = +1 calendar month, **clamped to the month end** like dayjs (Jan 31 → Feb 28/29) |
| `lib/order-panel-length.ts` | `MAX_ORDER_PANEL_LENGTH_MM=9999`, `getPanelLengthRules`, `getPanelLengthError` (exact messages), `getAdjacentPanelLength` |
| `lib/order-review.ts` | `getOrderReviewProjection` (REPEAT recalculates weights from the multiplied qty) |
| `lib/order-create-payload.ts` | `buildCreateOrderPayload(values, projectId?)` |
| `lib/order-create-error.ts` | `getCreateOrderErrorMessage` (join unique `errors[].message` with `; `, else `message`, else `Failed to create order`) |
| `lib/utils.ts:39-135` | `generateItemCode` + its constants (`STANDARD_PANEL_LENGTHS`, prefix maps) |
| `project-bso-status.ts:30` | `isProjectBsoOrderable = s => s === "IN_PROGRESS"` |
| `1-information-step.tsx:56-68, 240-246` | blackout overlap check (`start <= b.endDate && end >= b.startDate`, string compare) |

`order-logic.test.js`: an assert-based self-check runnable with `node js/pages/projects/order-logic.test.js`. It covers tolerance bounds (count 1 and 3), panel length errors (each message), adjacent step, MONTH end-date clamp, REPEAT projection, SPLIT payload quantities, and `generateItemCode` standard vs custom length.

Number display: `formatNumber` = `Intl.NumberFormat("en-SG", {maximumFractionDigits:2})` + ` unit` (`utils.ts:137-163`). Use WP-0 `lib/format.js` if it matches, else a local helper.

## Basecoat mapping notes

- The truck radio cards are `<label>`s wrapping a visually hidden `input type=radio` in a `.card`, with the selected state styled by `has-[:checked]:ring-2 ring-primary`. The Order Type radio cards work the same way.
- Delivery Period `Radio.Group` (embedded) → plain vertical radios. Self Collection `Switch` → `input type=checkbox role=switch` (Basecoat `.switch`).
- `InputNumber` with −/+ → `.button-group`: `.btn[data-size=sm][data-variant=outline]` + `input type=number` + `.btn`.
- `DatePicker` with disabled blackout dates → `input type=date` with `min=earliest`. A native picker cannot disable arbitrary days or color them, so validate on `change` with the exact source messages. Under the field, list the upcoming blackouts (`Holiday: reason` red, `Operational: reason` blue) as the visual replacement.
- AntD `Alert` → Basecoat `.alert` (`data-variant=destructive` for error). Warning/info use the default alert plus an icon.
- Selection tables with `scroll.y=250` → `.table-container` with `max-h-64 overflow-auto`.
- `ZoomImage` → WP-0 `image-zoom.js`.

## Acceptance checklist

- [ ] Menu item and page are both blocked for a COMPLETED project (the page shows the "Create Order Unavailable" result).
- [ ] Stepper shows 4 steps. With self collection ON and mode ACCESSORY_ONLY it shows Information/Accessories/Review. With PANEL_ONLY it shows Information/Product/Review.
- [ ] Mode NONE: no Self Collection card.
- [ ] Information NEXT without a truck → `Please select truck capacity`.
- [ ] Start date before earliest → `Earliest delivery date is …`. A date over a blackout → the overlap message.
- [ ] WEEK sets End = start + 6, MONTH sets End = start + 1 month; End is hidden for DAY.
- [ ] Number of loads 21 → `Number of loads must be between 1 and 20`. At ≥ 2 the Order Type card appears; going back to 1 forces COMBINE.
- [ ] PO over 25 characters cannot be typed (maxlength).
- [ ] Panel length: empty → `Please enter length`, off-step → `Length must increase by …`. The +/- buttons snap to steps and the code updates.
- [ ] Weight per row and totals match `roundWeightKg`. Allowed range and current load colors (red over, amber under) update live.
- [ ] 51st row is blocked with the exact toast. Finishing selection with 0 items → `Selection Required`.
- [ ] Review: REPEAT shows the per-load sub-lines; SPLIT shows `Weight Per Order` and `{n} separate orders, 1 load each`.
- [ ] Overload disables MAKE ORDER. Underload needs the checkbox, then the UNDERLOAD CONFIRMATION modal → Proceed Anyway submits.
- [ ] Edit Address modal validates required fields; Save updates the card.
- [ ] ~~Missing postal code → `Postal Code is required` toast.~~ Struck 2026-12-19: postal code is optional (ORD-10). A blank code submits and shows `-`.
- [ ] Success (SPLIT n=3) → toast `Orders Created` / `3 orders have been created successfully`, lands on Order History, and the 3 new rows are visible.
- [ ] `node js/pages/projects/order-logic.test.js` passes.

## Out of scope / deviations / open questions

1. **Ownership**: PLAN WP-3 lists `app/lib/order-*.ts` + `truck-tolerance.ts` as orders-group helpers, but almost every consumer is this wizard. Proposal: WP-4 owns `projects/order-logic.js` + `projects/order-form/`; WP-3 (`/orders/create-order`, order detail total weight via `calculateOrderItemsTotalWeight` in `order-weight.ts`) imports from it. Build WP-4's form before WP-3's create-order page. Confirm with the orders group.
2. Blackout calendar coloring and per-day disabling are not possible with a native date input (deviation above).
3. `api.trucks` mock uses sizes `SMALL|TRAILER`, while the SDK enum is `STANDARD|MEDIUM|LARGE`. It does not matter here (display uses capitalize), but flag it to the foundation.
4. `truck-capacity-warning.png` is not in `fe-html/assets/`. Copy it from `fe-feat-166/public/`, or use `assets/truck.png`.
5. AntD's default required message (`'X' is required`) appears where the source gives no message (Company, Full Address, Contact, Postal Code, Delivery Period, `replacementType`). Use `Please enter {label}` unless the owner wants the AntD text.
6. The edit-mode legacy logic (`savedPanelLengths` bypassing product rules, `preserveSavedWeights`) only matters for `/order-history/:id/edit`. Implement it in the shared form anyway; the mock needs one locked order to exercise it.
7. The real backend recomputes weights and validates tolerance server-side. The mock trusts the payload.


## Requirement changes — 2026-12-05

From [workflow/requirement.md](../../../workflow/requirement.md). Tick `[x]` with the date when done; never delete a task, strike it (`~~…~~`) and say why. Log in [requirement-changes.md](../requirement-changes.md). Line numbers are from 2026-12-05.

### ORD-01 Self-service ordering by day or week — Verify

- [x] **ORD-01.1** (2026-12-06, mock) As a customer, create a Day order and a Week order end to end.
  Done when: both submit; a Week order spans the week.
- [x] **ORD-01.2** (2026-12-06, mock) Try a date before the Delivery lead time and a blackout date.
  Where: `order-form.js:81`, Settings → Delivery Calendar. Done when: both cannot be picked.

### ORD-02 Customer PO Number mandatory — Change

- [x] **ORD-02.1** (2026-12-05) Make the PO input required on create (customer and admin).
  Where: `order-form.js:78` (input), `order-logic.js` (step validation). Done when: "Next" is blocked on an empty PO
  and an inline error shows under the field.
- [x] **ORD-02.2** (2026-12-05) Change placeholder `e.g PO-2026-001` → `COMPANY-PROJECT-XXX`.
  Where: `order-form.js:78`. Done when: the placeholder reads `COMPANY-PROJECT-XXX`. Keep `maxlength="25"`.
- [x] **ORD-02.3** (2026-12-05) Reject an empty PO in the mock API too.
  Where: `js/api/orders.js` create. Done when: a create call without PO returns an error.
- [x] **ORD-02.4** (2026-12-05) Keep legacy orders without PO editable (read-only legacy field stays as is).
  Done when: opening an old order without PO for edit does not block on the PO.
- [x] **ORD-02.5** (2026-12-08) Reject an exact duplicate of the Customer PO input on create in the mock API. Show the
  duplicate PO error in the shared customer and admin wizard. Tested a second submission with the same PO input for
  one project, a similar input with a different value, and a new Bulk Order that creates several order rows from one
  PO input. Checked the entered value before suffix generation. See ORD-02 for the open scope across projects and
  customers.

### ORD-03 Number of loads capped per project — Change

- [x] **ORD-03.1** (2026-12-05) Add `maxLoadsPerOrder` to mock projects (e.g. 30 and 60 on the first two; leave one empty).
  Where: `js/mock/projects.js`. Done when: projects expose the field.
- [x] **ORD-03.2** (2026-12-05) Wizard `max` for number of loads = active project's cap, fallback 20.
  Where: `order-form.js` number-of-trucks input (`max="20"`); pass the cap in `opts` from
  `pages/projects/create-order.js` and `pages/orders/create-order.js`. Done when: the input accepts up to the cap.
- [x] **ORD-03.3** (2026-12-05) Error message names the cap, e.g. "Maximum 30 loads for this project".
  Done when: entering cap + 1 shows that text.
- [x] **ORD-03.4** (2026-12-05) Mock API checks the cap on create and on edit (replace the fixed `> 20`).
  Where: `js/api/orders.js:96`. Done when: cap + 1 is rejected on both create and edit.
- [x] **ORD-03.5** (2026-12-05) Lowering the cap does not change submitted orders. Done when: an existing order above the new cap
  still opens and displays.

### ORD-04 Highlight the number of loads — Change

- [x] ~~**ORD-04.1** (2026-12-05) Show the load / order count in destructive (red) style on the order-type cards when loads ≥ 2.~~ *(struck 2026-12-05: user clarified the goal is awareness, not red; replaced by ORD-04.3)*
  Where: order-type cards in `order-form.js`. Done when: "N orders" / "N loads" is red for N ≥ 2, normal for 1.
- [x] ~~**ORD-04.2** (2026-12-05) Same on the review step.~~ *(struck 2026-12-05, same reason)*
  Where: `order-form.js:157` ("ORDERS TO CREATE"). Done when: the row value is red for N ≥ 2.
- [x] **ORD-04.3** (2026-12-05) Loads ≥ 2: an info callout "You are ordering **N loads**" plus what it creates
  (shared across loads / same items every load / N separate orders) under the order-type cards and on top of the
  review step. Neutral alert with info icon, number larger; no red (DESIGN.md: red = errors).
  Where: `loadsNotice()` in `order-form.js`.

### ORD-05 Order types — Verify

- [x] **ORD-05.1** (2026-12-08, prototype) Test Individual (COMBINE), Duplicate (REPEAT) and Bulk (SPLIT) (names before 2026-12-19) with N = 1, 2 and the project cap;
  check under- and over-weight block "Next".
  Where: `order-logic.js` `getOrderQuantityMultiplier`. Done when: results match the table in ORD-05.
  Verified by `scripts/journey-1-acceptance-check.mjs` (N = 1, 2, cap and cap + 1; quantities per mode) and
  `scripts/orders-parity-check.mjs` (REPEAT/SPLIT review projection). Browser check covers N = 3 mode switching.

### ORD-06 Product length limited by master data — Verify

- [x] **ORD-06.1** (2026-12-08, prototype) Enter a length outside the product's min / max / step.
  Create and Edit reject all three cases with an inline message and accept a valid maximum.

### ORD-07 Self collection: separate dates for panels and accessories — Change

Decided 2026-12-05: panels use the Delivery Calendar block date (Delivery lead time + Blackout Dates); accessories
can be collected today.

- [x] **ORD-07.1** (2026-12-05) Mock config returns the earliest panel collection date = today + Delivery lead time, and earliest
  accessory collection date = today.
  Where: `js/api/orders.js:91` `config()`. Done when: both dates are in the config.
- [x] **ORD-07.2** (2026-12-05) Wizard shows a **Panel collection date** when the order has panels, using the panel earliest date
  and disabling blackout days.
  Where: `order-form.js:81-82`, `order-logic.js:83`. Done when: no panel date before the lead time or on a blackout.
- [x] **ORD-07.3** (2026-12-05) Wizard shows an **Accessory collection date** when the order has accessories; today is allowed.
  Proposed: blackout days do not block it (requirement marks this *proposed*).
  Done when: today can be picked.
- [x] **ORD-07.4** (2026-12-05) Review step and order detail show both dates.
  Where: review in `order-form.js`, `pages/orders/order-detail-view.js`. Done when: both dates show when both exist.
- [x] **ORD-07.5** (2026-12-05) Mock API saves and validates both dates.
  Where: `js/api/orders.js` create / update. Done when: a panel date before the lead time is rejected; an accessory
  date of today is accepted.
- Result 2026-12-05 (ORD-02/03/04/07), verified on :54316 as Customer Creator, project 1:
  - ORD-02: PO required on create (inline "Customer PO Number is required"), placeholder `COMPANY-PROJECT-XXX`, API
    rejects an empty PO. Edit keeps the PO optional, so legacy orders still open.
  - ORD-03: mock `projects[0].maxLoadsPerOrder = 30` (source: requirement milestone G2 "sets the project cap to 30");
    projects without a cap fall back to today's 20. Form `max` = cap, error "Maximum 30 loads for this project",
    API checks create and edit; edit allows max(cap, current loads) so lowering a cap never blocks an old order.
    Admin cannot set the cap yet: that is MD-03 (Project Management field).
  - ORD-04: first built in red, then changed the same day to an info callout (ORD-04.3) after the user clarified
    the goal is awareness.
  - ORD-07: done in the form and API instead of new config fields (07.1): panel collection uses
    `earliestDeliveryDate` (Delivery lead time) + blackouts; accessory date min = `currentDateBusiness`, no blackout.
    Project mode Both → "Panel Collection Period" + "Accessory Collection Date" (default today); Accessory only → the
    period starts today. Review and order detail show both dates. API rejects a panel date before the lead time or on
    a blackout, and an accessory date in the past. Field name `accessoryCollectionDate` is a backend assumption.
  - Open: the Settings value "Self Collection lead time" (`collection.leadTimeDays`) is no longer used by the form.
  - Checks: `orders-check.mjs` (PO, cap 30/31, panel lead time), `orders-parity-check.mjs` (renderer: cap, red badge,
    placeholder, panel / accessory dates).
- [x] **ORD-07.6** (2026-12-05, Q14 decided: one order, two dates; only self collection lets accessories be today) ~~Blocked (Q14)~~ one order with two dates, or two orders. Default for the mockup: **one order
  with two dates**. Done when: Q14 answered and the mockup matches.

### Decisions 2026-12-05 (open questions 3, 15)

- [x] **ORD-03.6** (2026-12-05) Q3 decided: one cap per project, per order. Already built (ORD-03.1–03.5).
- [x] **ORD-05.2** (2026-12-08, prototype) Q15 decided: keep the current behaviour. Check: under-load submits only after the summary
  checkbox is ticked; over-load blocks **Next** on Select Panel. Where: `order-form.js` (under-load checkbox and
  modal, over-load block). Verified in browser: overload stays on Select Panel with "Truck capacity exceeded";
  under-load keeps Make Order disabled until acknowledgement, then opens the underload confirmation modal.

### Client feedback 2026-12-06 (`workflow/feedback/client#1.md`)

- [x] **ORD-04.4** (2026-12-08, prototype) **Decided 2026-12-06 (client feedback):** the load count is **red, bold and highlighted** (supersedes the info callout of
  ORD-04.3): order-type cards, the "You are ordering N loads" notice, review "ORDERS TO CREATE", and the review TOTAL
  WEIGHT line "N loads × X KG per load". Where: `order-form.js` (order-type cards, review totals, ~`:157`). Done when:
  N ≥ 2 → red bold on a tinted background; N = 1 → normal. Review uses the exact per-load weight for Duplicate
  and Bulk orders and labels the average for orders whose items are entered as a combined total.
- [x] **ORD-07.7** (2026-12-07) **Decided 2026-12-06 (client feedback):** date titles **Collection Period for Panel** and **Collection Period for Accessories**
  (drop "Choose"). Where: `order-form.js` information step. Done when: both titles show with self collection on.
- [x] **ORD-08.1** (2026-12-08, prototype) Rename the section titles: "List of Panel" → **Select Panel Type**, "Chosen of Panel" → **Input
  Order**, "List of Accessories" → **Select Accessories**, "Choose Accessories" → **Input Order**. Where:
  `order-form.js:128` (`card(panel ? "List of Panel" : …)`), `order-logic.js:102` step descriptions. Done when: none of
  the old titles appear in customer or admin Create / Edit Order.
- [x] **ORD-08.2** (2026-12-08, prototype) Empty states (decided 2026-12-06): "Select Panel Type First", "Select Accessories First". Where:
  `order-form.js:132`.
- [x] **ORD-08.3** (2026-12-08) Review parity assertions for old titles. The existing parity check had no old-title
  assertions. [The browser check](../../../scripts/order-wizard-browser-check.mjs) verifies the current titles and
  empty states in all four customer and admin Create/Edit routes.

### Requirement changes — 2026-12-07

- [x] **ORD-07.8** (2026-12-07) On Create Order, each allowed category needs valid collection dates before its
  items can be selected. An undated step explains which date to enter and provides a button to return to that
  field in Information. Verify panels only, accessories only and both categories through Review and save.

### Requirement changes — 2026-12-19 (WA feedback #3)

- [x] **ORD-05.2** (2026-12-19, prototype) Swap the order type names: `REPEAT` = **Bulk Order** (1 order, N loads),
  `SPLIT` = **Duplicate Order** (N orders, 1 load each). Cards, Review and Journey 1.8 / 1.9 use them. Enum values,
  payload and calculations are unchanged. Verified by `scripts/orders-parity-check.mjs`.
- [x] **ORD-10.1** (2026-12-19, prototype) Postal Code is optional in Edit Shipping Address and on submit, create and
  edit, customer and admin. Blank is saved as `null` and shown as `-`. Verified by `scripts/orders-check.mjs` and
  `scripts/wa-feedback-3-check.mjs`. ~~The mock still fills a blank project code from the customer (MD-03, mock only).~~
  Struck 2026-12-19, see ORD-10.3.
- [x] **ORD-10.3** (2026-12-19, prototype) Create Order, customer and admin, starts with a blank Postal Code when the project
  has none. The customer's code is not used (owner decision). Verified by `scripts/orders-check.mjs` and
  `scripts/wa-feedback-3-check.mjs`.
- [ ] **ORD-05.3** FE: rename the order type labels in `fe`. No API change.
- [ ] **ORD-10.2** FE / BE: make the postal code nullable from the order form to the database, and check the BC sales
  order push and delivery documents with a blank ship-to postal code.
