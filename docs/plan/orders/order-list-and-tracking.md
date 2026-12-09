# Order List & Tracking

| | |
|---|---|
| Menu path | `/orders/order-list-and-tracking` (sidebar group: Orders) |
| Visible to | INTERNAL |
| Permission | `order.order.read_any` (list + detail); edit `order.order.update_any` |
| Work package | WP-3 |
| Depends on | WP-0: `modal.js`, `filter-bar.js`, `image-zoom.js`, `lib/format.js`, `status-badge.js` order + replacement statuses. WP-4 `projects/order-history-edit.js` (edit page, reused as is). `confirm()` (foundation) |
| Size | 2,253 source LOC (list 501, detail 2,244 incl. 186 debug, edit 9). List Low, detail **High** (BC confirm polling, 3 error dialogs, replacement table with row spans) |
| Status | Implemented; API/logic checks PASS; browser NOT RUN (local Chrome launch blocked by environment) |

Implementation evidence (2026-11-30): routes, scoped API fixtures, list/detail, cancel/edit permissions, BC approval polling/error dialogs, grouped replacement proof/review and order logs are present. Run `node scripts/orders-check.mjs` and `node js/pages/projects/order-logic.test.js`. Browser acceptance below remains NOT RUN; implementation does not imply visual QA acceptance. Orders join current project/customer labels from the master-data mocks.

This menu **owns the orders mock + API** (`js/api/orders.js`, `js/mock/orders.js`). The projects group (WP-4) only reads it and appends functions. The full contract is in "Data (mock API)" below.

## Routes

| Hash path | Page file to create (fe-html/js/pages/...) | Source (fe-feat-166/app/routes/...) | Permission |
|---|---|---|---|
| `/orders/order-list-and-tracking` | `orders/order-list.js` | `_dashboard.orders.order-list-and-tracking._index/{route,order-filter,order-list}.tsx`, `hooks/useOrderListSearchParams.tsx` | `order.order.read_any` |
| `/orders/order-list-and-tracking/:id/edit` | **reuse** `projects/order-history-edit.js` (WP-4, see `docs/plan/projects/order-history.md` §3) | `_dashboard.orders.order-list-and-tracking.$id.edit._index/route.tsx` (imports `projects.order-history.$id.edit._index/edit-order-page`) | `order.order.update_any` |
| `/orders/order-list-and-tracking/:id` | `orders/order-detail.js` | `_dashboard.orders.order-list-and-tracking.$id._index/route.tsx` | `order.order.read_any` |

Register `/:id/edit` before `/:id`. The edit page already picks breadcrumb `ORDER MANAGEMENT` and backUrl `/orders/order-list-and-tracking` for INTERNAL users. Only the route line is new here.

Shared modules in this folder (other groups import them):

| File | Exports | Used by |
|---|---|---|
| `orders/order-detail-view.js` | `renderOrderDetail(el, order, { onChanged })`. It renders the body of `order-detail.tsx`. Internal vs customer comes from `auth.user.permissionType` | this detail page, `projects/order-history-detail.js` |
| `orders/order-actions.js` | `cancelOrderButton(orderId, { showLabel, size })`, `allowCustomerEditButton(orderId, { showLabel })`, `mountOrderApproval(el, order, { isBcProcessing, onChanged })` | list, detail, projects detail |
| `orders/replacement-actions.js` | `replacementActions(claim, { onChanged })`: under-review, approve and reject buttons + modals | this detail, `orders/order-replacement.js` |
| `orders/order-logic.js` | Ported pure functions (see "Business logic") | orders + projects |

Buttons are rendered as markup with `data-action` attributes. A delegated listener on the page `el` opens the modal or confirm. No global listeners.

## Screens

### 1. List `/orders/order-list-and-tracking`

- `document.title = "Order List & Tracking | JOE Green"`. `pageTitle({ title: "Order List & Tracking", description: "Track, manage, and process all orders in one place." })` (`_index/route.tsx:16-23`).
- Header action, only if `auth.has("order.order.create_any")`: dark solid button, plus icon, **"Create Order"**. It navigates to `/orders/create-order` (`route.tsx:24-36`).
- Filters (`order-filter.tsx:29-106`). Grid is 1 col, `lg:` 3 cols, `xl:` 5 cols. Every change sets `page=1` (`hooks/useOrderListSearchParams.tsx:21-30`). Text inputs are debounced 500 ms and clearable. A search icon is the prefix.

  | Control | Placeholder | Query param | Options | Default |
  |---|---|---|---|---|
  | text | `Search Order ID or PO Number` | `search` | free text, matches `orderCode` OR `customerPoNumber` | empty |
  | text | `Search Company Name` | `companyName` | free text | empty |
  | text | `Search Project Name` | `projectName` | free text | empty |
  | select, clearable | `All Order Type` | `orderType` (API param `fulfillmentMethod`) | `DELIVERY` "Delivery", `SELF_COLLECTION` "Self Collection" | all |
  | select, clearable | `Order Status` | `status` | all order statuses **except** `delivered` and `on_delivery`. `order_sent` is labelled **"Incoming Order"**, the others use `capitalize`: Order Created, Order Rejected By Customer, Incoming Order, Order Rejected By Admin, Order Confirmed, Order Cancelled (`:83-104`) | all |

  `capitalize` in the source splits on `_` (`app/lib/utils.ts:30-37`). fe-html `lib/dom.js#capitalize` does not, so use the WP-0 status label helper or `s.split("_").map(capitalize).join(" ")`.
- Sorting: query `orderBy` (default `createdAt`) and `order` (`ASC`|`DESC`, default `ASC`) (`hook:2-16, 43-60`). Sortable headers are **COMPANY NAME** (`companyName`) and **ORDER DATE** (`createdAt`). Clicking cycles asc → desc → off, and off writes the defaults back. `dataTable` has no sorter, so render a header `<button>` with an arrow icon in `columns[i].title`. Do not edit `data-table.js`.
- Table (`order-list.tsx:44-230`). Pagination is `page`/`pageSize` (default 10) in the query, and the footer text is `${from}-${to} of ${total}` (`:239-245`). The table scrolls horizontally inside `.table-container`, never the page.

  | Title | Field | Render |
  |---|---|---|
  | `ORDER ID` | `orderCode` | primary link to `/orders/order-list-and-tracking/:id` |
  | `TYPE` | `fulfillmentMethod` | `SELF_COLLECTION` → "Self Collection", else "Delivery" |
  | `CUSTOMER PO` | `customerPoNumber` | muted, `break-all`, `-` if empty |
  | `PROJECT` | `Project.code` / `Project.name` | 2 lines: code (muted, xs), then name |
  | `COMPANY NAME` | `Project.Customer.company` | sortable |
  | `ORDER DATE` | `createdAt` | `YYYY-MM-DD`, sortable |
  | `STATUS` | `status` | order status badge (see Basecoat notes) |
  | `TRUCKS` | `truckCount` | `-` for self collection |
  | `CAPACITY` | `truckSize`, `truckMaxLoadTon` | `-` for self collection, else 2 lines `capitalize(truckSize)` / `(${n} tons)` |
  | `DELIVERY PERIOD` | `deliveryStartDate`, `deliveryEndDate` | 2 lines `Start: YYYY-MM-DD` / `End: YYYY-MM-DD` (muted label, 40px label column), `-` if either is missing |
  | `ACTIONS` | — | icon-only small outlined buttons, in this order: |

  Row actions (`:171-227`):
  1. Eye, title "Order Detail". Needs `order.order.read_any`. Navigates to the detail.
  2. Edit, title "Edit Order". Needs `order.order.update_any` AND `permissions.canEdit`. Navigates to `/:id/edit`.
  3. Shield, title "Allow Customer Edit". Needs `order.order.allow_customer_edit` AND `permissions.canAllowCustomerEdit`. See Allow Customer Edit below.
  4. Close-circle (danger), title "Cancel Order". Needs `permissions.canCancel` only, with no `Can` wrapper. See Cancel Order below.
- Loading: skeleton rows. Empty: the `dataTable` empty state. API error: `toast("error", "Failed", message)`.

**Allow Customer Edit** (`components/allow-customer-edit-button.tsx`). A popconfirm becomes `confirm({ title: "Allow customer to edit this order?", confirmText: "Allow", cancelText: "Cancel" })`.
- Success: `toast("success", "Customer Edit Allowed", "The customer can now edit this confirmed order once.")`, then reload the list or detail.
- Error: `toast("error", "Failed to allow customer edit", message)`. **The backend always rejects this action** (`backend AllowCustomerEditUseCase.ts:38-42`): non-confirmed → "Order status does not allow this action", confirmed → "Order cannot be edited in the current status". The button is visible but always fails. The mock does the same (see Data).

**Cancel Order** (`components/cancel-order-button.tsx`). A modal (`openModal`) titled **"Cancel Order"**, with body "This action will cancel the order and cannot be undone. Are you sure you want to proceed?" and buttons `Back` and danger `Cancel Order` (loading while pending).
- Success: `toast("success", "Order Cancelled", "The order has been cancelled successfully.")`, close, reload.
- Error: `toast("error", "Failed to cancel order", message)`, and the modal stays open.
- With `showLabel` (detail header, size middle) the button text is "Cancel Order".

### 2. Detail `/orders/order-list-and-tracking/:id`

Page `route.tsx:106-176`, body `order-detail.tsx:363-466`.

- Title `ORDER ID ${orderCode}`, backUrl = history back. `document.title` is the same.
- Header actions (`route.tsx:113-147`):
  - **Print** (printer icon, outlined primary). Needs `order.order.print_detail`, disabled until loaded. The source fetches `GET /v1/orders/:id/print-pdf` and prints the blob. Port: `await api.orders.printPdf(id)`, then `window.print()`. Add `print:hidden` to the header, sidebar and actions. Error: `toast("error", "Failed", message || "Failed to print order PDF.")`.
  - **Cancel Order** with label, when `permissions.canCancel`.
- Breadcrumb under the title: `ORDER MANAGEMENT` (link to the list) › `ORDER ID {orderCode} (PO: {customerPoNumber ?? "-"})`, with the PO part muted and `break-all` (`:150-167`).
- Loading: a `.skeleton` block in place of the body. Unknown id: the API rejects with "Order not found". Show `toast("error", ...)` and an `.empty` "Order not found". The admin source has no 404 view, so this is a small deviation.
- BC status polling (`route.tsx:49-93`): only if `auth.has("order.order.approve_admin")` and `status === "order_sent"`. Call `api.orders.bcSoStagingStatus(id)`. While `isProcessing`, poll every 3 s with `setInterval` and clear it in the page cleanup. When `isSuccess` or `orderStatus === "order_confirmed"`, re-fetch the detail. Pass `isBcProcessing` to the approval block.

`renderOrderDetail` body, top to bottom (`order-detail.tsx:388-463`):
1. **Rejected banner**, only when `status` is `order_rejected_by_customer|order_rejected_by_admin`. Red tinted box with an alert icon and the text `rejectNote`.
2. Grid of 2 cols on `lg`:
   - Card **"Order Detail"** (folder icon). Rows use the format `ICON LABEL : value`, with `-` when empty (`:53-185`): `ORDER ID` orderCode · `SO NUMBER` bcSalesOrderNo ?? `-` · `ORDER TYPE` Delivery / Self Collection · `COLLECTION PERIOD` (self collection only) `DD MMM YYYY - DD MMM YYYY` · `PROJECT NAME` · `PROJECT CODE` · `CUSTOMER PO` (break-all) · `ORDER DATE` `DD-MM-YYYY` · delivery only: `TRUCK CAPACITY` `${capitalize(truckSize)} (${truckMaxLoadTon} tons)`, `TRUCK TOLERANCE` `-${below} / +${above} tons` (formatNumber), `NUMBER OF TRUCKS` truckCount · `ORDER STATUS` badge. The DELIVERY ORDER, ACTUAL DELIVERY DATE and PROOF OF DELIVERY rows are commented out in the source. Skip them.
   - Card **"Shipping Address"** (box icon), delivery only (`:189-233`). Label/value rows with dividers: `COMPANY` shippingCompany · `REGISTRATION NUMBER` Project.Customer.businessRegistrationNumber · `PROJECT` Project.name · `CONTACT` shippingName · `FULL ADDRESS` shippingAddress · `OTHER DETAILS` shippingOtherDetails · `POSTAL CODE` · `DELIVERY PERIOD` `DD MMM YYYY - DD MMM YYYY`.
3. **Replacement Order** table (`order-replacement-claim.tsx`), `print:hidden`. It loads `api.orders.listOrderReplacementClaims(id, { page:1, pageSize:100 })`, and the whole section is hidden when `total === 0` (`:113`). There is one row per claim item. Claim-level cells use `rowspan = items.length` on the first item. Row groups alternate muted/white background by claim index (`:47-81, 125-127`). Columns: `#` (rowspan) · `REPLACEMENT ID` code (rowspan) · `REPLACEMENT TYPE` capitalize(type) (rowspan) · `REPLACEMENT REQUEST DATE` createdAt `DD-MM-YYYY` (rowspan) · `ITEM NAME` OrderItem.snapProductName + primary OrderItem.itemCode · `CLAIM QUANTITY` · `APPROVED QUANTITY` · `STATUS` replacement badge (rowspan) · `PROOF` link button with eye icon "Detail Proof" · `CLAIM REASON` `formatReplacementClaimReason(reasonCode)` · `REPLACEMENT APPROVED DATE` reviewedAt `DD-MM-YYYY` (rowspan) · `REJECT REASON` (rowspan) · `ACTIONS` (rowspan, only if `auth.has("order.replacement_claim.approve")`) = `replacementActions(claim)` (see order-replacement.md). `dataTable` cannot rowspan, so build this `<table class="table">` by hand inside `.table-container`.
   - "Detail Proof" modal **"PROOF OF REPLACEMENT"** (`:270-337`): a bordered box with the product name and primary code, then "Proof of Replacement (N)" and muted "Click for preview". A 4-column grid of square tiles: an image goes to `image-zoom`, and a `.pdf` (judged by `originalName` or url, ignoring `?#`) is an `<a target=_blank rel=noopener>` with a folder icon and the file name. Footer: one block dark button `Close`.
4. **Order Log** (`order-log.tsx`): heading "Order Log". It loads `api.orders.listLogs(id, { page:1, pageSize:100 })`, without pagination. Columns: `#` · `DATE TIME` `DD-MM-YYYY HH:mm` · `STATUS` badge of `toStatus` or `-` · `NOTE` or `-`. Empty: "No log yet" (left aligned).
5. **Panel List** (`:235-297`), only when there are PANEL items: heading "Panel List". Columns: `#` · `ITEM NAME` (48px thumbnail `image-zoom` of `ProductMaster.ImageUpload.url`, name, primary `itemCode ?? snapProductCode`) · `DESCRIPTION` snapDisplaySpecification · `LENGTH (mm)` lengthMm · `QUANTITY` right aligned, formatNumber · `WEIGHT (KG)` right aligned, bold, formatNumber(totalWeightKg).
6. **Accessories List**: the same columns for ACCESSORY items, heading "Accessories List".
7. **Total Weight** tile: round green icon, uppercase "Total Weight", value `formatNumber(calculateOrderItemsTotalWeight(Items), { unit: "KG" })`, e.g. `12,345.5 KG`.
8. **Approval block**, when `permissions.canReview || isBcProcessing`, `print:hidden`. It is `mountOrderApproval`, below.

Approval block (`actions-order-approval.tsx:470-697`). `isInternal = auth.user.permissionType === "INTERNAL"`. The projects group relies on the customer branch, so keep both.
- Right-aligned buttons, large, min-width 164px:
  - **REVISE** (default). Disabled while BC is processing.
  - **CONFIRM** (internal) / **APPROVE** (customer): dark solid, shield icon. Loading and disabled while BC is processing. Tooltip (`title`) "Order is being sent to Business Central." when the processing state came from the page poll.
- Confirm modal. Title by state: `CONFIRM ORDER` / `APPROVE ORDER` · `QUANTITY NOT AVAILABLE` · `BSO MAPPING REQUIRED` · `UNABLE TO VERIFY QUANTITY`. Not closable (no X, no Esc, no backdrop) while busy.
  - Default body: "Are you sure you want to confirm this order?" (or "approve"). Footer: one block dark button `Confirm` / `Approve`, which calls `api.orders.approval(id, { action: "approve" })`.
  - Success with `isBcProcessing` (internal): `toast("info", "Confirming Order", "Order is being sent to Business Central.")`. The body switches to "Sending order to Business Central..." / muted "This may take a moment. Please keep this dialog open.". Poll `bcSoStagingStatus` every 3 s with a 120 s timeout (`:288-364`).
    - Done and success: close, `toast("success", "Order Confirmed", "Order has been confirmed successfully.")`, `onChanged()`.
    - Done and failed: close, `toast("error", "Failed to Confirm Order", "Failed to send order to Business Central.")`.
    - Poll throws: `toast("error", "Unable to Check Confirmation Status", message || "Failed to check confirmation status.")`.
    - Timeout: close, `toast("warning", "Order Still Processing", "Order is still being processed. Please refresh this page for the latest status.")`.
    - Clear the interval and timeout on close and in the page cleanup.
  - Success without BC (customer): `toast("success", "Order Approved", "Order has been approved successfully.")`, close, `onChanged()`.
  - Error `code === "ORDER_BSO_QUANTITY_INSUFFICIENT"` or `"ORDER_BSO_LINE_MAPPING_REQUIRED"` (with `details`): the modal grows to about 1020px and shows the item validation content (`:86-217`):
    - Mapping: "BSO mapping is required for this order.", muted `message ?? "Update the BSO if needed, synchronize the relevant Item/BSO data, and confirm again."`, muted "Quantity availability has not been checked.", and "`{totalItems}` item(s) checked, `{n}` require BSO mapping. Showing `{displayed}` item(s)."
    - Shortage: "Quantity is not available for this order." and "`{totalItems}` item(s) checked, `{fulfilled}` fulfilled, `{n}` need adjustment."
    - Table (vertical scroll 360px): `#` · `ITEM NAME` (productName + primary itemCode ?? productCode) · `DESCRIPTION` displaySpecification ?? `${lengthMm} mm` · `LENGTH` `n mm`. Shortage only adds `REQUESTED`, `AVAILABLE`, `SHORTAGE` (danger), all right aligned with the unit `uom2ndCode ?? "PC"`.
    - When `summary.truncated`: "Showing {displayed} of {n} items requiring BSO mapping" (or "unavailable items").
    - Footer: block `Close`.
  - Error `code === "ORDER_BSO_AVAILABILITY_CHECK_FAILED"`: "Unable to verify quantity availability." / muted `message ?? "Unable to verify BSO availability from Business Central. Please try again."`. Footer `Close` + dark `Try Again` (only if `details.retryable`), which re-submits.
  - Other errors: `toast("error", "Failed to approve order", message)`.
- Revise modal **"REVISE ORDER"** (max 480px, centered) (`:627-697`). Form field `reason`, label "Reasons for rejection", textarea 4 rows, placeholder "Enter reasons for rejection", maxlength 1000 with a `n / 1000` counter. Required message: **"Please provide reasons for rejection"**. Footer: block dark `Save` calls `approval(id, { action: "reject", note })`.
  - Success: `toast("success", "Order Revised", "Order has been revised successfully.")`, reset, close, `onChanged()`.
  - Error: `toast("error", "Failed to revise order", message)`.

## Data (mock API)

### Source calls (whole orders domain)

| Source | Endpoint | Used by |
|---|---|---|
| `queries.orders.list(filters)` (`app/queries/orders.ts:42-51`) | `GET /v1/orders` → `{ records, count }` | this list, projects order-history |
| `queries.orders.detail(id)` | `GET /v1/orders/:id` | detail, edit |
| `…detail(id)._ctx.logs({page,pageSize})` | `GET /v1/orders/:id/status-logs` | Order Log |
| `…detail(id)._ctx.replacementClaims({page,pageSize})` | `GET /v1/orders/:id/replacement-claims` | Replacement Order table |
| `queries.orders.bcSoStagingStatus({orderId})` | `GET /v1/orders/:id/bc-so-staging/status` | detail poll, approval |
| `apiClient.order.v1OrdersOrderIdApprovalPost` | `POST /v1/orders/:id/approval` `{action, note?}` | approval |
| `apiClient.order.v1OrdersIdCancelPost` | `POST /v1/orders/:id/cancel` | cancel |
| `apiClient.order.v1OrdersIdAllowCustomerEditPost` | `POST /v1/orders/:id/allow-customer-edit` | allow edit |
| `apiClient.order.v1OrdersIdPrintPdfGet` | `GET /v1/orders/:id/print-pdf` (blob) | print |
| `apiClient.order.v1OrdersPost` | `POST /v1/orders` → `{ orders: [{id, orderCode}] }` | create-order (both) |
| `apiClient.order.v1OrdersIdPut` | `PUT /v1/orders/:id` | edit (WP-4) |
| `queries.orders.availableProducts({projectId, category, search, page, pageSize})` | `GET /v1/orders/available-products` | wizard steps 2/3 (WP-4) |
| `queries.orders.config` | `GET /v1/orders/config` | wizard step 1 (WP-4) |
| `queries.orderReplacement.list / detail` (`app/queries/order-replacement.ts`) | `GET /v1/replacement-claims`, `GET /v1/replacement-claims/:id` | order-replacement, approve modal |
| `apiClient.replacementClaim.v1ReplacementClaimsReplacementClaimIdApprovalPost` | `POST /v1/replacement-claims/:id/approval` `{action, note?, items?}` | replacement actions |
| `apiClient.replacementClaim.v1ReplacementClaimsPost` | `POST /v1/replacement-claims` | projects order-replacement create (WP-4) |

### `js/api/orders.js` (owned here, WP-4 appends)

All functions are async. Lists return the PLAN contract `{ data, meta: { page, pageSize, total } }` via `paginate`. Every record returned gets a freshly computed `permissions` object (see the rules below) for the **current** `auth.user`. Errors are `Object.assign(new Error(message), { code, details })`, built by a local `apiError()` in this file (do not edit `_util.js`). Pages read `err.message`, `err.code` and `err.details`.

| Function | Returns / behavior |
|---|---|
| `list({ page, pageSize, search, status, fulfillmentMethod, companyName, projectName, projectId, sortBy="createdAt", sortOrder="ASC" })` | List rows (shape below). `search` matches `orderCode` OR `customerPoNumber`. `companyName`/`projectName` match `Project.Customer.company` / `Project.name`. All matches are case-insensitive substrings. `projectId` filters `ProjectId`. EXTERNAL users are always scoped to `auth.activeProjectId`. Sort keys: `createdAt`, `companyName`, `projectName` |
| `get(id)` | Detail (shape below). `fail("Order not found")` when the id is unknown, or when an EXTERNAL user asks for an order outside `auth.activeProjectId` |
| `listLogs(orderId, { page, pageSize })` | log rows, oldest first |
| `listOrderReplacementClaims(orderId, { page, pageSize })` | claims of the order with `items[].OrderItem` + `Photos`, oldest first |
| `bcSoStagingStatus(orderId)` | `{ orderId, orderStatus, bcSoStagingStatus, isProcessing, isSuccess, isFailed, bcDocumentNo, processedAt, updatedAt }`. Mock: the first 2 calls after an admin approve return `PROCESSING` and `isProcessing:true`. The 3rd call flips the order to `order_confirmed`, sets `bcSalesOrderNo = "SO-" + orderCode`, adds a log, and returns `SUCCESS`. With `bcScenario: "fail"` it returns `FAILED` instead and stays `order_sent`. With no staging it returns `bcSoStagingStatus: null` and `isProcessing:false` |
| `approval(orderId, { action: "approve" \| "reject", note })` | Admin (`approve_admin`, status `order_sent`): approve → apply `bcScenario` (below), else return `{ id, orderCode, status: "order_sent", bcSoStagingStatus: "PENDING", isBcProcessing: true, statusUrl }`. Reject → `order_rejected_by_admin` with `rejectNote = note`. Customer (`approve_customer`, status `order_created`): approve → `order_sent`, `isBcProcessing:false`. Reject → `order_rejected_by_customer`. Any other status → `apiError("Order status does not allow this action")`. Each transition pushes a log `{ fromStatus, toStatus, note }` |
| `cancel(orderId)` | `order_cancelled` + log. `apiError("A confirmed order cannot be cancelled.")` when confirmed (backend `CancelOrderUseCase.ts:71-73`, `locales/en.json:386`). Already cancelled → "Order already cancelled" |
| `allowCustomerEdit(orderId)` | **Always rejects**: `order_confirmed` → "Order cannot be edited in the current status", else → "Order status does not allow this action" (backend `AllowCustomerEditUseCase.ts:38-42`) |
| `printPdf(orderId)` | resolves `{ ok: true }`. The page then calls `window.print()` |
| `create(payload)` | Payload = `V1OrdersPostRequest` (`app/lib/order-create-payload.ts`). `ProjectId` = payload.ProjectId ?? `auth.activeProjectId`. `SPLIT` creates `truckCount` orders with `truckCount: 1` each, otherwise 1 order. Status is `order_sent` when the caller is INTERNAL (backend `OrderController.ts:442` `autoApproveCustomerApproval: !isCustomer`), else `order_created`. `orderCode = "ORD" + id padded to 6`. `customerPoSuffix = "PID" + id.toString(36).toUpperCase().padStart(6,"0")`. `customerPoNumber = base ? base + "-" + suffix : null`. Items are snapshotted from `availableProducts` (`totalWeightKg` from `order-logic` weight rules). Logs: `order_created` (+ `order_sent`). Returns `{ orders: [{ id, orderCode }] }` |
| `update(orderId, payload)` | (WP-4 defines the details, see `projects/order-history.md` Data) merges the payload, recomputes the PO, and returns a rejected order to `order_created` on revision |
| `availableProducts({ projectId, category, search, page, pageSize })` | rows from `availableProducts` mock, filtered by `category` (`PANEL`/`ACCESSORY`), `search` on code/name. Shape = `app/sdk/model/v1-orders-available-products-get200-response-data-records-inner.ts` |
| `config()` | `{ timezone: "Asia/Singapore", currentDateBusiness: today, leadTimeDays: 2, deliveryLeadTimeDays: 2, collectionLeadTimeDays: 1, earliestDeliveryDate, earliestCollectionDate, BlackoutDates: [{ startDate, endDate, type: "HOLIDAY"\|"OPERATIONAL", reason }] }`. Dates are computed from today |
| `listReplacementClaims({ page, pageSize, search, poNumber, status, type, companyName, projectName, projectId, sortBy, sortOrder })` | rows shaped like `v1-replacement-claims-get200-response-data-records-inner.ts`, with `Order` embedded (orderCode, customerPoNumber, fulfillmentMethod, createdAt, truckCount, truckSize, truckMaxLoadTon, deliveryStartDate, deliveryEndDate, Project{code,name,Customer{company}}). `search` → `Order.orderCode`. `poNumber` → `Order.customerPoNumber`. Sort keys `createdAt` (Order.createdAt), `companyName`, `projectName` |
| `getReplacementClaim(id)` | claim with `items[{ id, claimQty, approvedQty, reasonCode, Photos, OrderItem{snapProductName, itemCode} }]` and `Order`. `fail("Replacement claim not found")` |
| `reviewReplacementClaim(id, { action: "under_review" \| "approve" \| "reject", note, items })` | `under_review` only from `SUBMITTED`. approve/reject from `SUBMITTED`/`UNDER_REVIEW`, else `apiError("Replacement claim status does not allow this action")`. Approve writes `items[].approvedQty` (must be ≤ claimQty) and sets `reviewedAt`. Reject sets `rejectReason = note` and `reviewedAt`. Pushes an order log `eventType` REPLACEMENT_CLAIM_* |
| `createReplacementClaim(payload)` | WP-4 appends. Payload `V1ReplacementClaimsPostRequest` `{ OrderId, type, items[{OrderItemId, claimQty, displayOrder, reasonCode, photoUploadIds}] }`. Status `SUBMITTED`, `code = "RPLC" + n padded to 6` |

**Permission rules** (port of backend `usecases/order/helpers/OrderPermissionHelper.ts:54-171` and `orderReplacementClaim/helpers/OrderReplacementClaimPermissionHelper.ts`). Use `has = auth.has` and `isInternal = auth.user.permissionType === "INTERNAL"`. `bcBusy` is true while staging is `PENDING`/`PROCESSING`. `orderable` means the project's `bsoStatus === "IN_PROGRESS"` (an unknown project counts as orderable).
- `canEdit`: false if cancelled, `bcBusy` or `!orderable`. Internal → `has("order.order.update_any")`. External → (`update_own` && creator) OR `update_project`, AND status in `order_created|order_rejected_by_customer|order_rejected_by_admin`.
- `canAllowCustomerEdit`: not cancelled, orderable, `has("order.order.allow_customer_edit")`, status `order_confirmed`, and `!isCustomerEditAllowed`.
- `canCancel`: not cancelled, not `bcBusy`, internal, `has("order.order.cancel")`. It stays true for confirmed orders. The action then fails, as in the backend.
- `canReview`: not cancelled, not `bcBusy`, and either (`approve_customer` && `order_created`) or (`approve_admin` && `order_sent`).
- `canEditBcRelevantFields` / `canEditTruckFields`: `canEdit && !bcSalesOrderNo`. Exception: seeded row `lockedEdit: true` gives both false.
- `canMarkOnDelivery` and `canMarkDelivered` are always false (legacy).
- Claim: `canMarkUnderReview = has(approve) && SUBMITTED`. `canApprove = canReject = has(approve) && (SUBMITTED || UNDER_REVIEW)`, with approve = `order.replacement_claim.approve`.

The admin has `*`, so every flag is true where the status allows.

### `js/mock/orders.js` (owned here)

Export 4 arrays. The api joins and clones them (`delay` already clones).

```js
export const orders = [{
  id: 1, orderCode: "ORD000001", ProjectId: 1,          // number, ids from mock/projects.js
  Project: { id: 1, code: "PRJ-0001", name: "Green Residence Tower A",
             Customer: { id: 1, name: "Budi", company: "PT Bangun Hijau", registrationNumber: "C-00001", businessRegistrationNumber: "201912345K" } },
  fulfillmentMethod: "DELIVERY",                       // DELIVERY | SELF_COLLECTION
  orderCreationMode: "COMBINE", deliveryPeriod: "DAY", // COMBINE|REPEAT|SPLIT ; DAY|WEEK|MONTH (null for self collection)
  status: "order_sent",                                // order_created|order_rejected_by_customer|order_sent|order_rejected_by_admin|order_confirmed|order_cancelled|on_delivery|delivered
  TruckId: 2, truckCount: 2, truckSize: "MEDIUM",      // STANDARD|MEDIUM|LARGE ; null for self collection
  truckMaxLoadTon: 8, truckBelowToleranceTon: 1, truckAboveToleranceTon: 0.5, lorryCrane: false,
  deliveryStartDate: "2026-12-03", deliveryEndDate: "2026-12-03",
  customerPoBase: "PO-7781", customerPoSuffix: "PID000001", customerPoNumber: "PO-7781-PID000001",
  shippingName, shippingCompany, shippingPhone, shippingAddress, postalCode, shippingOtherDetails, // null for self collection
  rejectNote: null, bcSalesOrderNo: null, isCustomerEditAllowed: false, isFulfilled: false,
  CreatedByAccountId: 2,                               // mock/users.js id (2 = customer)
  createdAt: "2026-11-02T03:15:00Z", updatedAt: null,
  bcScenario: null,  // mock-only knob: null | "fail" | "quantity_shortage" | "line_mapping_required" | "availability_check_failed"
  lockedEdit: false, // mock-only: forces canEditBcRelevantFields/canEditTruckFields false
  Items: [{ id: "oi-1-1", OrderId: 1, ProductMasterId: "p-xs-600", category: "PANEL",
            snapProductCode: "XS600", snapProductName: "XS Panel 600", snapDisplaySpecification: "600 x 75 mm",
            snapWidthMm: 600, snapDryWeightPerM2: 62, snapUnitWeightKg: null, lengthMm: 3000, quantity: 40,
            totalWeightKg: 4464, itemCode: "XS600-3000", displayOrder: 1, fulfillmentStatus: "PENDING",
            ProductMaster: { id, name, widthMm, dryWeightPerM2, minLengthMm: 1000, maxLengthMm: 6000, lengthStepMm: 50,
                             displaySpecification, unitWeightKg, ImageUpload: { url: "assets/empty.svg" } } }],
}];
export const orderLogs = [{ id: 1, OrderId: 1, fromStatus: null, toStatus: "order_created", eventType: "ORDER_STATUS_CHANGED", note: null, createdAt }];
export const replacementClaims = [{ id: "rc-1", OrderId: 3, code: "RPLC000001", type: "PHYSICAL_REPLACEMENT" /* | CREDIT */,
  status: "SUBMITTED" /* SUBMITTED|UNDER_REVIEW|APPROVED|REJECTED|CANCELLED */, reviewedAt: null, rejectReason: null, createdAt,
  items: [{ id: "rci-1", OrderItemId: "oi-3-1", claimQty: 5, approvedQty: 0, displayOrder: 1, reasonCode: "CRACK_BROKEN_PANEL",
            Photos: [{ id, url: "assets/truck.png", originalName: "crack.jpg" }, { id, url: "assets/sample.pdf", originalName: "report.pdf" }] }] }];
export const availableProducts = [/* 6 PANEL (XS/UL widths 600/1200, min/max/step set) + 4 ACCESSORY (unitWeightKg) — PUBLISHED */];
```

Panel weight is `dryWeightPerM2 × widthMm/1000 × lengthMm/1000 × qty`, accessory weight is `unitWeightKg × qty`, both rounded to 2 decimals.

Sample rows: **26 orders**.
- 13 on project 1, 3 on project 2 (the customer's projects), 10 on projects 3–6 with 3 other companies, so filters and sorts have variety and the admin list has 3 pages.
- Every status at least twice. 6 self collection. Mixed truck sizes and counts 1–3.
- 2 with empty `customerPoBase` (PO shows `-`).
- 1 `order_rejected_by_admin` with a `rejectNote`, 1 `order_rejected_by_customer`.
- `order_sent` rows: one with `bcScenario: null` (happy confirm), one `"fail"`, one `"quantity_shortage"`, one `"line_mapping_required"` (25 unmapped items with `summary.truncated: true, displayedUnmappedItems: 20`), one `"availability_check_failed"` (`details.retryable: true`).
- 3 `order_confirmed` with a `bcSalesOrderNo` (one with 2 claims). 1 `lockedEdit`.
- Orders have 1–4 panel + 0–2 accessory items.

The `bcScenario` codes: `ORDER_BSO_QUANTITY_INSUFFICIENT` (400), `ORDER_BSO_LINE_MAPPING_REQUIRED` (400), `ORDER_BSO_AVAILABILITY_CHECK_FAILED` (503). `details` follow `v1-orders-order-id-approval-post400-response-details*.ts` / `…post503-response-details.ts`. Copy realistic messages from `bc-so-confirm-debug.ts:41-186`.

Logs: generate them consistently from each order's status path. **14 replacement claims** on 5 confirmed or delivered orders cover all 5 statuses × both types, 1–3 items each, and some PDF proofs. Add `assets/sample.pdf` or point the PDF url at any existing asset. The approved ones get `approvedQty` and `reviewedAt`, the rejected ones a `rejectReason`.

Shortcut: `Project` is denormalized into each order so this mock does not import `mock/projects.js`/`mock/customers.js` (which may not exist yet). Keep ids and names equal to `docs/plan/master-data/project-management.md` (ids 1, 2 → "PT Bangun Hijau", code `PRJ-0001`). Switch to a join once those mocks land.

## Business logic to port

Put these in `js/pages/orders/order-logic.js` as pure functions. Projects create-order imports them too.

| Source | What | Port |
|---|---|---|
| `app/lib/order-weight.ts` | `calculateOrderItemsTotalWeight(items)`: sum of `totalWeightKg` for PANEL/ACCESSORY | port |
| `app/lib/replacement-claim-reasons.ts` | `replacementClaimReasonOptions` {PANEL, ACCESSORY} + `formatReplacementClaimReason(code)` (`-` when empty, raw code when unknown) | port |
| `app/lib/truck-tolerance.ts` | `roundWeightKg`, `getTruckToleranceBoundsTon/Kg`, `getTruckWeightValidation` | port (used by create-order step 2/4) |
| `app/lib/order-creation.ts`, `order-delivery-period.ts`, `order-create-payload.ts`, `order-review.ts`, `order-panel-length.ts`, `order-create-error.ts` | wizard math: limits, mode normalization, end date by DAY/WEEK/MONTH (+0d/+6d/+1 month), quantity multiplier, PO preview, panel length rules/messages, error message join | port. dayjs becomes date-only `YYYY-MM-DD` strings plus a small `addDays/addMonths` helper. These are used by the create-order wizard. WP-4 owns the wizard, but the functions live here so one copy exists |
| `actions-order-approval.tsx:50-83` | error classification by `code` | inline in `order-actions.js` |
| backend permission helpers | `permissions` flags | inside `api/orders.js` (it is the mock backend) |

No third-party libraries are needed. The PDF print becomes `window.print()`.

## Basecoat mapping notes

- Order status badge (`components/display-order-status.tsx`), extended in WP-0 `status-badge.js` MAP: `order_created` green, `order_rejected_by_admin|order_rejected_by_customer|order_cancelled` red/destructive, `order_sent` orange, `order_confirmed` blue, `on_delivery` lime, `delivered` green. The label is `capitalize`, except `order_sent` shows "Incoming Order" for INTERNAL users. `whitespace-nowrap`.
- Replacement badge (`display-replacement-order-status.tsx`): `UNDER_REVIEW` purple, `APPROVED` green, `REJECTED|CANCELLED` red, `SUBMITTED` lime.
- AntD `Popconfirm` → `confirm()`. Modals with a block footer button → `openModal({ footer })` with `.btn w-full rounded-full`.
- Non-closable busy modal: `dialog` `cancel` event → `preventDefault()` while busy, and hide the close button.
- `Tooltip` on icon buttons → `title` + `aria-label` (Basecoat `data-tooltip` if available).
- Row spans in the replacement table: a hand-built `<table class="table">`.
- `BundleMilestone` (`components/bundle-milestone.tsx`) is **not used** in this menu (QR/production planning only). Skip it.

## Acceptance checklist

- [ ] The sidebar "Order List & Tracking" opens the list. A user without `order.order.read_any` gets `/403`.
- [ ] Create Order button visible only with `order.order.create_any`, navigates to `/orders/create-order`.
- [ ] Each of the 3 text filters (debounced) and 2 selects writes its param, resets `page=1`, and survives reload. The status select lists 6 options, with "Incoming Order" and without Delivered/On Delivery.
- [ ] Sorting COMPANY NAME / ORDER DATE writes `orderBy`/`order`, and the third click restores the defaults.
- [ ] Footer shows `1-10 of 26`. Next and Prev work and the page is kept in the URL.
- [ ] Self-collection rows show `-` in TRUCKS and CAPACITY, and the detail hides truck rows and Shipping Address but shows COLLECTION PERIOD.
- [ ] Edit icon only on rows with `canEdit`. It opens `/orders/order-list-and-tracking/:id/edit` (WP-4 page, breadcrumb ORDER MANAGEMENT).
- [ ] Allow Customer Edit: confirm "Allow customer to edit this order?", then the error toast "Failed to allow customer edit".
- [ ] Cancel on an `order_sent` row shows the modal, and confirming gives the toast "Order Cancelled" and status Order Cancelled. Cancel on a confirmed row shows the error toast "A confirmed order cannot be cancelled.".
- [ ] Detail: title `ORDER ID ORD0000xx`, breadcrumb with PO, the rejected banner on a rejected order, Order Log rows, Panel/Accessories lists, Total Weight in KG.
- [ ] Confirm on the happy `order_sent` order: info toast, then the "Sending order to Business Central..." dialog (cannot be closed), then after about 6 s "Order Confirmed". SO NUMBER is filled and the log has a new row.
- [ ] The `quantity_shortage`, `line_mapping_required` (truncated note) and `availability_check_failed` orders (Try Again) show the right modal titles and tables.
- [ ] REVISE with empty reason shows "Please provide reasons for rejection". Saving changes the status to Order Rejected By Admin and shows the banner.
- [ ] Replacement Order table: hidden on an order without claims. Rowspans group the items. Detail Proof opens the modal with the image zoom and the PDF link. Actions follow the claim status.
- [ ] Print opens the browser print dialog and the action buttons are hidden in print.
- [ ] 390px wide: no page-level horizontal scroll (tables scroll in their container). Dark mode is readable.

## Out of scope / deviations / open questions

- Skip `bc-so-confirm-debug.ts` and the "BC SO confirm debug" select (`actions-order-approval.tsx:589-606`, `route.tsx:36-47`, env-gated). The mock `bcScenario` field replaces it.
- Skip `actions-order-mark-as-on-delivery.tsx` and `actions-order-mark-as-delivered.tsx`. They are commented out in `order-detail.tsx:458-463` and the backend flags are hard false.
- The print-only header (logo-white + truck image, `order-detail.tsx:377-387`) is optional. If wanted, copy `logo-white.png`/`truck-header.png` from `fe-feat-166/public`.
- The admin detail has no 404 view in the source. The empty state + toast is a deviation.
- Requests to foundation (append to PLAN.md, do not edit the files directly):
  - The `/orders/.../:id/edit` route uses one permission code (`update_any`). This is fine for admin.
  - `menu.js` uses the BSO status value `"OPEN"`. It is tracked by `master-data/project-management.md`. This API treats `IN_PROGRESS` as orderable.
- Coordinate with WP-4:
  - The export names in the shared-modules table above.
  - WP-4 appends `update` and `createReplacementClaim` to `api/orders.js` (append-only).
  - Customer mock user needs `order.order.update_own`, `order.order.approve_customer`, `order.order.print_detail`, `order.replacement_claim.create` for its flows (see `projects/order-history.md` open question 3).
- Truck size enum mismatch: the order snapshot uses SDK `STANDARD|MEDIUM|LARGE`, while foundation `mock/trucks.js` uses `SMALL|MEDIUM|LARGE|TRAILER`. The create flow copies whatever the selected truck has. The master-data truck owner should decide whether to align it.


## Requirement changes — 2026-12-05

- [x] **ORD-07.4** (2026-12-09) Order detail (`js/pages/orders/order-detail-view.js`) shows the panel collection date and the accessory collection date when both exist. Rule tasks: [projects/create-order.md](../projects/create-order.md#requirement-changes--2026-12-05).
  - Result 2026-12-09: verified in browser by `scripts/order-detail-closed-check.mjs` (exit 0, 1440×900 viewport screenshot `/tmp/ord074-detail.png`): a mock-only self-collection order with both categories shows PANEL COLLECTION PERIOD and ACCESSORY COLLECTION DATE on the admin detail, with no Shipping Address. No shipped mock order carries `accessoryCollectionDate`, so the fixture enables `selfCollectionEnabled` in-page for project H038/04 products and creates the order through the mock API.

## Requirement changes — 2026-12-07

- [x] **ORD-05 sample orders from staging references** (2026-12-07). Staging holds one order. Order List now shows 62
  more sample orders that use staging as reference only (user decision 2026-12-07: "data actual itu dijadikan
  referensi untuk membuat sample data"). Rules: one admin-created delivery order per customer, two a day from 1 to
  31 December 2026, delivered 0–4 days later in December. That breaks the 30-day `delivery.leadTimeDays` on purpose
  (user decision). Items are real BSO lines the project already received from BC (`bsoDeliveredLines`). Pieces =
  delivered M² ÷ panel area, capped to the order's trucks and never more than BC delivered. State examples include
  sent, confirmed, rejected by admin and cancelled. ~~Confirmed sample orders have no BC Sales Order number yet.~~
  (2026-12-07: confirmed samples have simulated releases and two have linked processed plans.) Code:
  `js/mock/staging-order-volume.js`; staging-data-check asserts the rules.
- [x] **View Planning** appears on released panel orders for staff with Sales Order Planning Monitor access. The
  Order API and Monitor read the same current planned quantity, including after replanning or a return.
- [x] (2026-12-07) Generate the mock delivery order using the staging project's BSO item, truck and delivery
  reference. Sample POs pair a BSO reference with the order's SSG suffix. Every Confirmed order carries a mock SO
  number, including accessory-only orders. Restore missing SO numbers in earlier browser saves.
- [x] **Compact Order Detail and Shipping Address** (2026-12-07, user request). The two cards stack vertically, full
  width (user follow-up the same day: one column, not two).
  Each shows label-over-value pairs in a 5-column grid (4 below xl) with no row icons or dividers, and the order status sits in
  the Order Detail header (DESIGN.md "Metadata block", rule 1 `gap-4`). Two repeated rows are dropped: ORDER ID,
  already in the page title, and Shipping PROJECT, the same value as PROJECT NAME. That departs from the source
  layout described above.
- [x] **Order List column ORDER TYPE** (2026-12-07, user request). The FULFILMENT column is renamed ORDER TYPE, the
  label the detail page and the "All Order Type" filter use. It shows Delivery / Self Collection, with the trucks
  muted underneath.

## Order Edit Rules (source: `app-source/backend-feat-166` & `fe-feat-166`)

Verified 2026-12-07 against `OrderPermissionHelper.ts`, `GetOrderUseCase.ts`, `UpdateOrderUseCase.ts`,
`OrderBcSyncGuardHelper.ts`, `AppConstants.ts`, and `edit-order-page.tsx`.

### 1. When an order is editable (`canEdit`)

Global blocks (any of these sets `canEdit = false`):
- `status === "order_cancelled"`
- `isBcSoStagingProcessing === true` (BC SO staging push in progress)
- `isProjectBsoOrderable === false` (project BSO is not `IN_PROGRESS`)

Role and status rules:
- **Internal / Admin** (`order.order.update_any`): can edit all non-cancelled statuses (`order_created`, `order_sent`,
  `order_rejected_by_customer`, `order_rejected_by_admin`, `order_confirmed`). Admin edits preserve the current status.
- **External / Customer** (`order.order.update_own` as creator, or `order.order.update_project` on active project):
  can edit **only** in `ORDER.EDITABLE_STATUSES`: `order_created`, `order_rejected_by_customer`,
  `order_rejected_by_admin`. Cannot edit once `order_sent` or `order_confirmed` (`isCustomerEditAllowed` does not
  reopen confirmed orders). Submitting a customer revision from `order_rejected_*` resets status to `order_created`.

### 2. What can be edited (field & item locks)

| Order state | `canEditTruckFields` | `canEditBcRelevantFields` | Editable fields | Locked fields |
|---|---|---|---|---|
| **Not `order_confirmed` and no BC SO staging outbox history** (`order_created`, `order_sent`, `order_rejected_*` before any BC push attempt) | `true` | `true` | Full order: Fulfillment Method, Truck & Number of Trucks, Lorry Crane, Delivery / Collection Dates, Customer PO Base (with `customerPoSuffix`; legacy PO without suffix is read-only), Shipping Address, and **Panel List & Accessories List** (add/remove/length/qty) | `ProjectId`; items with `qtyProductionPlanned > 0` cannot be deleted or reduced below `qtyProductionPlanned`; items with active replacement claims cannot be changed/removed |
| **Not `order_confirmed`, with prior BC SO staging outbox history** (including failed/cancelled attempts, `OrderBcSyncGuardHelper.ts`) | `true` | `false` | Truck (`TruckId`, `truckCount`), Lorry Crane, Delivery / Collection Dates, Shipping Address | **BC-relevant fields locked** (`OrderBcStagingUpdateBlocked`): **Panel List & Accessories List**, **Customer PO**, **Fulfillment Method** |
| **`order_confirmed`** (Internal / Admin only, `UpdateOrderUseCase.updateConfirmedOrder`) | `false` | `false` | Local headers only: `deliveryStartDate`, `deliveryEndDate`, plus Delivery-only `lorryCrane`, `shippingName`, `shippingCompany`, `shippingPhone`, `shippingAddress`, `postalCode`, `shippingOtherDetails` | **Locked** (`OrderConfirmedFieldsLocked`): **Panel List & Accessories List** (identities, lengths, quantities, row count), **Truck & Number of Trucks**, **Customer PO**, **Fulfillment Method** |
| **`order_cancelled` / BSO `COMPLETED` / BC staging processing** | `false` | `false` | None | All fields |

Additional edit invariants (`UpdateOrderUseCase.ts`):
- Editing affects one persisted order only (never creates sibling orders from `truckCount`).
- Item identity is `ProductMasterId + lengthMm` (`itemHash`); current panel length rules apply only to newly inserted
  identities, keeping unchanged legacy lengths editable.
- Delivery/collection lead time and blackout dates are revalidated only when `deliveryStartDate` or `deliveryEndDate`
  changes.
