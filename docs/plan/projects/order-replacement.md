# Order Replacement

| | |
|---|---|
| Menu path | `/projects/order-replacement` (sidebar group: Projects) |
| Visible to | EXTERNAL (customer), scoped to the active project |
| Permission | list: route guard `order.order.read_active_project` (source `route.tsx:55-58`; the menu uses `order.replacement_claim.read_active_project`). Create: `order.replacement_claim.create` |
| Work package | WP-4 |
| Depends on | WP-0: `upload.js`, `lib/format.js`, `status-badge.js` replacement statuses. WP-3: `api.orders` (dropdown, dropdownItems), `api.replacementClaims` (see open question 1) |
| Size | 1183 LOC source (list 440, create 743); list Low, create Med (dynamic item list + uploads) |
| Status | Implemented; scoped/create/review API checks PASS; browser NOT RUN |

Implementation evidence (2026-11-30): scoped list, URL filters/sort, completed-project guard, preselected order, category reasons, dynamic unique item selection, ordered-quantity limit, proof validation and create submit are implemented. `api.replacementClaims` delegates to the same orders-owned claim store. Shared reasons are in `orders/replacement-claim-reasons.js`. Order/Type/Item use a single Basecoat popover combobox; server search is debounced and preserves the selected item, rich PO badge, duplicate exclusion, disabled prefill, clear and error/retry states. `node scripts/orders-check.mjs` verifies create and review; `node scripts/orders-combobox-check.mjs` executes actual combobox controller events and stale-response/cleanup transitions using an EventTarget adapter. Browser acceptance below remains NOT RUN; those checks do not establish visual parity.

## Routes

| Hash path | Page file to create (fe-html/js/pages/...) | Source (fe-feat-166/app/routes/...) | Permission |
|---|---|---|---|
| `/projects/order-replacement` | `projects/order-replacement-list.js` | `_dashboard.projects.order-replacement._index/` | `order.order.read_active_project` |
| `/projects/order-replacement/create` | `projects/order-replacement-create.js` | `_dashboard.projects.order-replacement.create._index/` | `order.replacement_claim.create` |

There is no detail route. Both "detail" links go to `/projects/order-history/:OrderId`, where the claim table lives inside the order detail.

## Screens

### 1. List (`/projects/order-replacement`)

- Document title `Order Replacement | JOE Green`.
- `pageTitle({ title: "Order Replacement", description: "Submit and manage replacement claims for damaged panels associated with confirmed orders." })`.
- Header action **Create Replacement Claim** (plus icon, solid dark): shown when `isProjectBsoOrderable(activeProject.bsoStatus)` AND `auth.has("order.replacement_claim.create")`. It navigates to `/projects/order-replacement/create` (`route.tsx:30-46`).
- Filters (`order-replacement-filter.tsx`), grid 1 / `lg:` 2 / `xl:` 5 cols. All text inputs have a search icon, are clearable and debounce 500 ms. Every change resets `page=1`.

  | Control | Placeholder | Query param | Options |
  |---|---|---|---|
  | text | `Search Order ID` | `search` | — |
  | text | `Search Customer PO` | `poNumber` | — |
  | text | `Search Project Name` | `projectName` | — |
  | select, clearable | `All Type` | `type` | `PHYSICAL_REPLACEMENT` → "Physical Replacement", `CREDIT` → "Credit" |
  | select, clearable | `All Status` | `status` | `SUBMITTED` Submitted, `UNDER_REVIEW` Under Review, `APPROVED` Approved, `REJECTED` Rejected, `CANCELLED` Cancelled |

- Sort: `orderBy` (default `createdAt`) and `order` (default `ASC`) in the query, same hook pattern as order-history (`hooks/useOrderReplacementSearchParams.tsx`). Sortable columns: PROJECT NAME (`projectName`) and ORDER DATE (`createdAt`).
- Table (`order-replacement-list.tsx:198-324`), wide (source scroll x 2200), so keep it in `.table-container` with horizontal scroll. Pagination text is `${from}-${to} of ${total}`, page/pageSize in the query.

  | Title | Field | Render |
  |---|---|---|
  | ORDER ID | `OrderId` / `Order.orderCode` | link to `/projects/order-history/:OrderId`, showing `Order.orderCode` |
  | CUSTOMER PO | `Order.customerPoNumber` | muted |
  | REPLACEMENT ORDER ID | `code` | plain |
  | REPLACEMENT TYPE | `type` | "Physical Replacement" / "Credit" |
  | REPLACEMENT STATUS | `status` | badge (colors below), nowrap |
  | ORDER TYPE | `Order.fulfillmentMethod` | "Self Collection" / "Delivery" |
  | PROJECT NAME | `Order.Project.name` | sortable |
  | PROJECT CODE | `Order.Project.code` | muted |
  | ORDER DATE | `Order.createdAt` | `YYYY-MM-DD`, `-`; sortable |
  | NUMBER OF TRUCKS | `Order.truckCount` | `-` for self collection |
  | TRUCK CAPACITY | `Order.truckMaxLoadTon` | `-` for self collection, else `Capitalize(truckSize) (N tons)` |
  | DELIVERY PERIOD | `Order.deliveryStartDate/EndDate` | `DD MMM YYYY - DD MMM YYYY`, `-` |
  | ACTIONS | — | small outlined **Detail** button (eye icon), centered → `/projects/order-history/:OrderId` |

  Note: the ORDER DATE sort key is `createdAt` and sorts by the displayed `Order.createdAt`, verified with claims whose request-date order differs from their order-date order in `scripts/orders-parity-check.mjs`.
- Loading: table skeleton. Empty: dataTable default.

### 2. Create (`/projects/order-replacement/create`)

Sources: `route.tsx`, `replacement-order-form.tsx`.

- Not orderable project: document title `Submit Replacement Claim Unavailable`, result title `Submit Replacement Claim Unavailable`, text `This project is completed and can no longer be used to submit a replacement claim.`, button `Back to Order Replacement` → `/projects/order-replacement` (`route.tsx:38-59`).
- `pageTitle({ title: "Submit Replacement Claim", backUrl: <history back> })`. Document title `Submit Replacement Claim | JOE Green`.
- Prefill: `?order=<id>__<orderCode>` (from Order History detail). Split on `__`, preselect `{ value:id, label:orderCode }` and **disable** the order select.
- Layout:
  - Row 1, 2 cols: card **Choose Order** (box icon) + card **Replacement Type** (box icon).
  - Row 2: card **List Items** (hashtag icon).
  - Footer, right-aligned: `CANCEL` (history back) and `SUBMIT` (solid dark, loading while uploading/saving).
- **Choose Order** (`SelectOrderField :206-271`):
  - searchable select, clearable, placeholder `Search Order ID or PO Number`, server search with 500 ms debounce.
  - options from `api.orders.dropdown({ pageSize:100, search, projectId: activeProjectId, status:"order_confirmed" })`.
  - option label: `orderCode` + an orange badge with `customerPoNumber` when present.
  - required.
  - loading: spinner; no results: empty.
  - On select, replace the item list with one blank item `{OrderItemId:null, category:null, orderedQty:null, claimQty:0, reasonCode:undefined, files:[]}`.
- **Replacement Type**: select, placeholder `Select Replacement Type`, options `Physical Replacement` / `Credit`, required (no message in source, see open questions), local filter.
- **List Items** (`ChooseReplacementItems :273-586`):
  - No order selected: red banner with an alert icon and the text `Please select order to continue.`
  - Item options come from `api.orders.dropdownItems({ orderId, search, pageSize:100 })`, 400 ms debounce search. Search is reset when the order changes or the dropdown closes. Keep only `category` PANEL/ACCESSORY.
  - Option label: `${snapProductName} - ${itemCode ?? snapProductCode} (${category})`. An option already chosen in another row is disabled.
  - Empty list: `No replacement items added yet`.
  - Each item block (blocks are separated by dividers) has the header `Order Replacement Item #{n}` and a red trash button that removes the row. Fields in 2 columns:

    | Label | Name | Input | Rule / message |
    |---|---|---|---|
    | Item | `OrderItemId` | searchable select, placeholder `Select Item` | required: `Please select item` |
    | Claim Quantity | `claimQty` | number, min 1, placeholder `Enter claim quantity`, disabled until an item is chosen | required: `Please enter claim quantity`; `> orderedQty` → `Claim quantity cannot exceed ordered quantity ({orderedQty})`; `< 1` → `Claim quantity must be at least 1` |
    | Reason | `reasonCode` | select, placeholder `Select Reason`, disabled until the category is known; options by category (below) | required: `Please select a reason` |
    | Ordered Quantity | `orderedQty` | disabled input | — |
    | Upload DO / Photos as Proof | `files` | file input, `accept="image/png, image/jpeg, application/pdf"`, multiple, max 5, placeholder `Select Files` | required: `Please DO / Photos as Proof` (sic) |

  - Choosing an item sets `itemLabel`, `category` and `orderedQty`, clears `reasonCode`, and sets `claimQty=1` (`:323-341`).
  - Button `+ ADD NEW ITEM` (primary, full width) adds `{…blank, claimQty:1}`.
  - List rule: `At least one replacement item is required`.
- Reasons (`app/lib/replacement-claim-reasons.ts`):
  - PANEL: `CRACK_BROKEN_PANEL` Crack / Broken Panel, `SURFACE_FLATNESS` Surface Flatness, `CHIPPED_EDGES` Chipped Edges, `POROUS_SURFACE` Porous Surface, `STAINED_SURFACE` Stained Surface
  - ACCESSORY: `TOO_COARSE` Too Coarse, `NOT_STICKY` Not Sticky, `SLOW_SETTING` Slow Setting, `OTHERS` Others
- Submit (`:659-671`, `route.tsx:65-88`):
  - Validate first. Then "upload" the files (mock: one id per file, keyed `replacement-${OrderItemId}-file-${i}`).
  - Payload `{ OrderId:Number(order.value), type, items:[{ OrderItemId, claimQty, reasonCode, displayOrder:i+1, photoUploadIds? }] }`.
  - Success: toast `Order Replacement Created` / `Your order replacement has been created successfully`, then `navigate("/projects/order-replacement", { replace:true })`.
  - Error: toast `Failed to create order replacement` / `<message>`.

## Data (mock API)

Source calls:
- `queries.orderReplacement.list({ page, pageSize, search, poNumber, status, type, projectName, sortBy, sortOrder })` → `GET /v1/replacement-claims`. The server scopes it to the active project.
- `queries.orders.dropdown({ pageSize, search, projectId, status })` → `GET /v1/dropdown/orders`.
- `queries.orders.dropdownItems({ orderId, search, pageSize })` → `GET /v1/dropdown/orders/:orderId/items`.
- `apiClient.upload.v1UploadPresignedUrlsPost` + a PUT to S3 (mocked away).
- `apiClient.replacementClaim.v1ReplacementClaimsPost`.

From the orders group, **reuse `api.orders`**. Extra functions:

| Function | Returns |
|---|---|
| `orders.dropdown({ search, projectId, status, pageSize })` | `[{ id:number, orderCode, customerPoNumber, ProjectId, status, createdAt }]` (plain array). `search` matches orderCode or PO |
| `orders.dropdownItems({ orderId, search, pageSize })` | `[{ id:string, itemCode, snapProductCode, snapProductName, snapDisplaySpecification, category, lengthMm, quantity, ProductMasterId, displayOrder }]` from that order's `Items` |

`api.replacementClaims` (`js/api/replacementClaims.js` + `js/mock/replacementClaims.js`), **ownership TBD** (open question 1):

| Function | Returns |
|---|---|
| `list({ projectId, search, poNumber, projectName, type, status, sortBy, sortOrder, page, pageSize })` | `{ data, meta }`. `search` → `Order.orderCode` contains; `poNumber` → `Order.customerPoNumber`; `projectName` → `Order.Project.name` |
| `create({ OrderId, type, items })` | new claim, `code` like `RC/2026/11/000013`, `status:"SUBMITTED"`. The `Order` snapshot comes from `api.orders`. Rejects `"Order not found"` for an unknown OrderId |

Record shape (SDK `v1-replacement-claims-get200-response-data-records-inner*.ts`):

```
{ id:string, OrderId:number, code:string|null, type:"PHYSICAL_REPLACEMENT"|"CREDIT",
  status:"SUBMITTED"|"UNDER_REVIEW"|"APPROVED"|"REJECTED"|"CANCELLED", createdAt:ISO,
  permissions:{...}, items:[{ OrderItemId, claimQty, approvedQty, reasonCode, displayOrder, photoUploadIds }],
  Order:{ id, orderCode, fulfillmentMethod, customerPoNumber, ProjectId, truckCount, truckSize, truckMaxLoadTon,
          deliveryStartDate, deliveryEndDate, createdAt, status, Project:{ name, code } } }
```

Sample rows: 13 claims on project 1 (2 pages), 2 on project 2. Cover every status and both types. Only reference `order_confirmed` orders that exist in `mock/orders.js`, including one self-collection order.

## Business logic to port

- `replacementClaimReasonOptions`, `formatReplacementClaimReason` (`app/lib/replacement-claim-reasons.ts`). PLAN WP-3 lists it as an orders-group helper, so import theirs if it exists; otherwise create `js/pages/projects/replacement-reasons.js`.
- `isProjectBsoOrderable`: import from `js/pages/projects/order-logic.js` (create-order.md).
- Payload builders `buildPresignedPayload` / `buildReplacementItemsPayload` (`replacement-order-form.tsx:160-205`): port inline. In the mock, the "upload" step returns `[{ fileId, clientKey }]` per file.

## Basecoat mapping notes

- Replacement status badge (`components/display-replacement-order-status.tsx`): UNDER_REVIEW purple · APPROVED green · REJECTED / CANCELLED red · SUBMITTED lime · default neutral. Add these to the WP-0 `status-badge.js` MAP.
- `capitalize` with `_` splitting: the fe-html `lib/dom.js` `capitalize` does not split. Use the WP-0 helper.
- Searchable server-side select (Choose Order, Item) → Basecoat `.select` combobox, or `input` + `datalist`-style popover listing results. Fetch on debounced input. Keep `{value,label}` in a hidden input.
- `Form.List` → render the item blocks from a JS array in page state, then re-render the list section on add/remove. Read the DOM values into state before re-rendering.
- `UploadFormItem` → WP-0 `components/upload.js` (multiple, max 5, accept list). Show the file names; PDFs have no preview.

## Acceptance checklist

- [ ] The list shows only the active project's claims; switching project in the header refreshes it.
- [ ] Create Replacement Claim button hidden for a COMPLETED project or without `order.replacement_claim.create`.
- [ ] All 5 filters write to the URL (`search`, `poNumber`, `projectName`, `type`, `status`), reset page, and survive reload.
- [ ] PROJECT NAME and ORDER DATE headers toggle the sort.
- [ ] ORDER ID link and the Detail button both open `/projects/order-history/:OrderId`.
- [ ] Create from Order History detail: the order is preselected and the select is disabled.
- [ ] No order selected → red `Please select order to continue.`
- [ ] Item options exclude items already picked in other rows. Picking an item fills Ordered Quantity and sets Claim Quantity to 1.
- [ ] Claim quantity above ordered → `Claim quantity cannot exceed ordered quantity (N)`.
- [ ] Reason options switch between PANEL and ACCESSORY lists.
- [ ] Submit without files → `Please DO / Photos as Proof`. A 6th file is rejected.
- [ ] Successful submit → toast `Order Replacement Created`, list shows the new row with status Submitted.
- [ ] CANCEL goes back **without** submitting (see deviation 3).

## Out of scope / deviations / open questions

1. **`api/replacementClaims.js` owner**: the admin `/orders/order-replacement` and the order-detail claim section (orders group) use the same endpoint. Default: the orders group owns it and WP-4 only appends `create` if it is missing. If the orders group does not create it, WP-4 owns it. Coordinate with whoever writes `docs/plan/orders/order-list-and-tracking.md`.
2. Route guard mismatch: the page uses `order.order.read_active_project` but the menu uses `order.replacement_claim.read_active_project`. Keep the page guard as in the source. The mock customer has both read codes.
3. Source bug: the `CANCEL` button has `htmlType="submit"` (`replacement-order-form.tsx:715-724`), so it triggers validation/submit while navigating back. Port it as `type="button"` (deviation).
4. Replacement Type `required` has no custom message (AntD default `'replacementType' is required`). Use `Please select replacement type` unless the owner objects.
5. Presigned S3 upload is not mockable. Files stay in memory and only ids are stored.
6. Mock customer lacks `order.replacement_claim.create`. This is a foundation request (see order-history.md open question 3).
