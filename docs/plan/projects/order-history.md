# Order History

| | |
|---|---|
| Menu path | `/projects/order-history` (sidebar group: Projects) |
| Visible to | EXTERNAL (customer), scoped to the active project in the header |
| Permission | `order.order.read_active_project` (list + detail); edit: any of `order.order.update_any`, `order.order.update_own`, `order.order.update_project` |
| Work package | WP-4 |
| Depends on | WP-0: `lib/format.js`, `status-badge.js` order statuses, `modal.js`, `image-zoom.js`. WP-3 (orders group): `api.orders`, the order-detail renderer + approval actions. WP-4 `create-order.md`: the shared order wizard (`order-form/`) used by `/:id/edit` |
| Size | 986 LOC source (list 437, detail 186, edit 363); list Low, detail Low (body is reused), edit Med (wizard reused, with edit flags) |
| Status | Implemented; scoped API checks PASS; browser NOT RUN |

Implementation evidence (2026-11-30): history list, shared detail, edit wizard, accessible-project deep links, permission actions and replacement prefills are implemented. Deep-link project changes rebuild the existing layout using `resetLayout()` before stripping `pid`. `node scripts/orders-check.mjs` verifies active-project scoping, unknown/out-of-scope records, customer approval and updates; visual and interactive acceptance below remains NOT RUN.

## Routes

| Hash path | Page file to create (fe-html/js/pages/...) | Source (fe-feat-166/app/routes/...) | Permission |
|---|---|---|---|
| `/projects/order-history` | `projects/order-history-list.js` | `_dashboard.projects.order-history._index/` | `order.order.read_active_project` |
| `/projects/order-history/:id/edit` | `projects/order-history-edit.js` | `_dashboard.projects.order-history.$id.edit._index/` | `order.order.update_own` (router accepts one code, see open question 2) |
| `/projects/order-history/:id` | `projects/order-history-detail.js` | `_dashboard.projects.order-history.$id._index/route.tsx` | `order.order.read_active_project` |

Register `/:id/edit` before `/:id` in `js/routes.js` (append-only).

## Screens

### 1. List (`/projects/order-history`)

- `document.title = "Order History | JOE Green"`.
- `pageTitle({ title: "Order History", description: "View past purchases, track delivery progress, and manage your order records easily." })` (`route.tsx:27-29`).
- Header action **Create Order** (plus icon, dark/solid button): shown only when `isProjectBsoOrderable(activeProject.bsoStatus)` AND `auth.has("order.order.create")`. It navigates to `/projects/create-order` (`route.tsx:31-43`).
- Filters (`order-history-filter.tsx`). Grid is 1 col, `lg:` 2 cols, `xl:` 3 cols. Every change resets `page=1` (`hooks/useOrderHistorySearchParams.tsx:19-28`).

  | Control | Placeholder | Query param | Options | Default |
  |---|---|---|---|---|
  | text input with search icon, clearable, 500 ms debounce | `Search Order ID or PO Number` | `search` | free text | empty |
  | select, clearable | `All Order Type` | `orderType` (sent to the API as `fulfillmentMethod`) | `DELIVERY` → "Delivery", `SELF_COLLECTION` → "Self Collection" | empty = all |
  | select, clearable | `All Order Status` | `status` | every order status except `delivered` and `on_delivery`: Order Created, Order Rejected By Customer, Order Sent, Order Rejected By Admin, Order Confirmed, Order Cancelled | empty = all |

  Labels come from `capitalize` in `app/lib/utils.ts:30`, which splits on `_`. **fe-html `capitalize` in `lib/dom.js` does not split on `_`.** Use the WP-0 status label helper, or a local `label = s => s.split("_").map(capitalize).join(" ")`.
- Sorting: `orderBy` (default `createdAt`) and `order` (`ASC`|`DESC`, default `ASC`) go in the query. Only ORDER DATE is sortable. Clicking its header cycles asc → desc → off. "Off" writes the defaults back (`useOrderHistorySearchParams.tsx:43-60`).
- Table (`order-history-list.tsx:29-186`), `dataTable()`. Pagination text is `${from}-${to} of ${total}`, with `page` and `pageSize` (default 10) in the query.

  | Title | Field | Render |
  |---|---|---|
  | ORDER ID | `orderCode` | link (primary text, hover underline) to `/projects/order-history/:id` |
  | TYPE | `fulfillmentMethod` | `SELF_COLLECTION` → "Self Collection", otherwise "Delivery" |
  | CUSTOMER PO | `customerPoNumber` | muted, wraps / break-all, `-` if empty |
  | ORDER DATE | `createdAt` | `YYYY-MM-DD`, `-` if null; sortable |
  | ORDER STATUS | `status` | order status badge (colors in Basecoat notes) |
  | TRUCKS | `truckCount` | `-` when self collection |
  | CAPACITY | `truckMaxLoadTon` | `-` when self collection; else 2 lines: `Capitalize(truckSize)` / `(N tons)` |
  | DELIVERY PERIOD | start/end | 2 lines `Start: YYYY-MM-DD` / `End: YYYY-MM-DD`, with the label muted in a 40px column; `-` if either date is missing |
  | ACTIONS | — | see row actions |

- Row actions (`order-history-list.tsx:119-185`), small outlined primary buttons:
  - **Review** (edit icon) when `record.permissions.canReview`, else **Detail** (eye icon). Visible if the user has any of `order.order.read_active_project` or `order.order.approve_customer`. Navigates to `/projects/order-history/:id`.
  - **Edit** (edit icon), only when `record.permissions.canEdit` AND the user has any of `order.order.update_own` or `order.order.update_project`. Navigates to `/projects/order-history/:id/edit`.
- Loading: table skeleton while the request is pending. Empty: `dataTable` default empty state (AntD default "No data").

### 2. Detail (`/projects/order-history/:id`)

Source: `_dashboard.projects.order-history.$id._index/route.tsx`.

- Title: `ORDER ID ${orderCode}`, or `Order Detail` before the data loads (`:42-44`). `backUrl` = history back (`-1`). Set `document.title` to the same text.
- Breadcrumb: `ORDER HISTORY` (link `/projects/order-history`) › `ORDER ID {orderCode} (PO: {customerPoNumber ?? "-"})`, with the PO part muted (`:154-171`).
- Header actions, only when `status === "order_confirmed"`:
  - **Print** (printer icon, outlined primary), needs `order.order.print_detail`. Reuse the orders group's print behavior (source fetches `GET /v1/orders/:id/print-pdf` and prints the blob). Error toast: `Failed` / `<message>` or `Failed to print order PDF.` (`:103-131`).
  - **Submit Replacement Claim** (send icon, outlined primary), needs `order.replacement_claim.create` AND `isProjectBsoOrderable(activeProject.bsoStatus)`. Navigates to `/projects/order-replacement/create?order=${id}__${orderCode}` (`:133-150`).
- Body: **reuse the orders group's order-detail renderer** (`_dashboard.orders.order-list-and-tracking.$id._index/order-detail.tsx`). It contains the rejected-note banner, order data, shipping address, replacement-claim table, order log, panel and accessory lists, the Total Weight tile, and `ActionsOrderApproval` when `permissions.canReview`. The orders group must keep its customer branch (`isInternalUser === false`): button `APPROVE` (not CONFIRM), the confirm text "approve this order?", toast `Order Approved` / `Order has been approved successfully.`, and the reject flow = `REVISE ORDER` modal with required `Reasons for rejection` (`actions-order-approval.tsx:470-702`).
- Deep link `?pid=<projectId>` (`hooks/use-project-deep-link-param.ts`):
  - pid not in `user.projectIds`: render the 403 result instead of the page. Title `403`, text `Sorry, you are not authorized to access this project.`, button `Back to Order History` → `/projects/order-history`.
  - pid accessible and different from the active project: `auth.setProject(pid)`, then `navigate(path without pid, { replace: true })`.
  - pid equal to the active project: strip pid only.
- Not found (API rejects with "Order not found"): document title `Order Not Found`, result `404`, text `Sorry, the requested order could not be found.`, button `Back to Order History` (`:72-93`).
- Loading: skeleton block (`min-h-40`) under the breadcrumb.

### 3. Edit (`/projects/order-history/:id/edit`)

Source: `edit-order-page.tsx`. It mounts the shared wizard from `create-order.md` in edit mode.

- `pageTitle({ title: "Edit Order", description: "Follow the steps below to update your order. You can navigate between completed steps at any time." })`. Document title `Edit Order | JOE Green`.
- Breadcrumb: `ORDER HISTORY` (or `ORDER MANAGEMENT` for INTERNAL users) → backUrl › `EDIT ORDER`. backUrl = `/projects/order-history` for EXTERNAL, `/orders/order-list-and-tracking` for INTERNAL (`:77-79`).
- Guard: after load, if `!order.permissions.canEdit`, `navigate("/403", { replace: true })` (`:188-190`).
- Flags passed to the wizard (`:26-57`):
  - `canEditBcRelevantFields = canEdit && permissions.canEditBcRelevantFields`
  - `canEditTruckFields = canEdit && permissions.canEditTruckFields`
  - `preserveSavedWeights = !canEditBcRelevantFields && !canEditTruckFields`
  - `selfCollectionMode`: from the project config (`activeProject.selfCollectionMode` for EXTERNAL) when it matches `order.ProjectId`. Otherwise `"BOTH"` if the order is self collection, else `"NONE"`.
- Fulfillment-config alert (`:215-232`), shown when config is needed (canEditBcRelevantFields) but not ready:
  - while loading: info, `Loading project fulfillment settings`.
  - on failure: warning, `Project fulfillment settings are unavailable`, with a **Retry** button.
  - description: `Fulfillment changes and continuing from Information are disabled until settings for this order's project are available. Your draft is retained.`
  - While it shows, the wizard is `fulfillmentReadOnly` and Information NEXT is disabled.
- Initial values: map `order` → wizard state exactly as `edit-order-page.tsx:80-186`. PANEL items: `length=lengthMm`, `code=itemCode ?? snapProductCode`, the min/max/step from `ProductMaster`, `widthMm`/`dryWeightPerM2` from snapshot when `preserveSavedWeights`, else from `ProductMaster`. ACCESSORY items: `unitWeightKg=snapUnitWeightKg`. Shipping fields come from the order, `shippingProjectName` from `Project.name`.
- Submit → `api.orders.update(id, payload)` (`:249-347`):
  - payload rules: fulfillment fixed unless BC-editable; Truck/truckCount kept from the saved order unless truck-editable; `customerPoBase` only sent when there is a suffix and it changed; items are rebuilt from the saved order when not BC-editable; shipping fields are `null` for self collection; `isRevisionSubmit = status is order_rejected_by_admin|customer`.
  - pre-checks: if the fulfillment config is unavailable, error toast `Project fulfillment settings are unavailable` / `Load settings for this order's project before saving. Your draft is retained.`. If dates are invalid, `Delivery dates are unavailable` / `Return to Information and enter valid start and end dates.`
  - success: toast `Order Updated` / `Your order has been updated successfully.`, then `navigate(backUrl, { replace: true })`.
  - error: toast `Failed to create update` / `<message>` (sic, copy kept).
- Review button label is `UPDATE ORDER` in edit mode (see create-order.md).

## Data (mock API)

Source calls:
- `queries.orders.list({ page, pageSize, search, status, fulfillmentMethod, sortBy, sortOrder })` → `GET /v1/orders`. The server scopes it to the user's active project (`backend OrderController.ts`, `userActive.activeProjectId`).
- `queries.orders.detail(id)` → `GET /v1/orders/:id`.
- `apiClient.order.v1OrdersIdPrintPdfGet`, `apiClient.order.v1OrdersIdPut`.
- Edit: `queries.users.profile()` (the `activeProject.selfCollectionMode` / shipping defaults) and, for INTERNAL, `queries.projects.detail(ProjectId)`.

**Reuse `api.orders` from the orders group** (`docs/plan/orders/order-list-and-tracking.md`). The extra needs from this menu:

| Function / field | Need |
|---|---|
| `list({ projectId, search, status, fulfillmentMethod, sortBy, sortOrder, page, pageSize })` | must accept `projectId` (pass `auth.activeProjectId`). `search` matches `orderCode` OR `customerPoNumber`. `sortBy=createdAt` with ASC/DESC |
| record fields | `id, orderCode, fulfillmentMethod, customerPoNumber, createdAt, status, truckCount, truckSize, truckMaxLoadTon, deliveryStartDate, deliveryEndDate, ProjectId, permissions{canEdit,canReview}` |
| `get(id)` | rejects `"Order not found"` for an unknown id **or an order whose `ProjectId` is not the active project** (for the customer) |
| detail fields | `TruckId, truckBelowToleranceTon, truckAboveToleranceTon, lorryCrane, customerPoBase, customerPoSuffix, totalWeightKg, rejectNote, shipping*, postalCode, Project{name, Customer{businessRegistrationNumber}}, permissions{canEdit, canReview, canEditBcRelevantFields, canEditTruckFields}, Items[{id, category, ProductMasterId, itemCode, snapProductCode, snapProductName, snapDisplaySpecification, snapWidthMm, snapDryWeightPerM2, snapUnitWeightKg, lengthMm, quantity, totalWeightKg, displayOrder, ProductMaster{minLengthMm,maxLengthMm,lengthStepMm,widthMm,dryWeightPerM2,displaySpecification,ImageUpload}}]` |
| `update(id, payload)` | merge the payload, recompute `customerPoNumber = base ? base-suffix : null`, set `status` back to `order_created` when `isRevisionSubmit` |

Sample data needed for the customer (projectIds 1, 2): at least 12 orders on project 1, so pagination shows 2 pages, plus 3 on project 2. Cover every status, both fulfillment methods, one rejected order with `rejectNote` and `canEdit:true`, one `order_sent` with `canReview:true`, two `order_confirmed` (Print/Replacement), and one edit-locked order (`canEditBcRelevantFields:false, canEditTruckFields:false`).

Project mock (`mock/projects.js`, foundation file, request only): the customer flow also reads `selfCollectionMode`, `shipToContact`, `siteAddress`, `postalCode` on the active project, and `company` and `phone` on the customer. See create-order.md.

## Business logic to port

- `isProjectBsoOrderable(bsoStatus)` → `bsoStatus === "IN_PROGRESS"` (`_dashboard.master-data.project-management._index/project-bso-status.ts:30`). Put it in `js/pages/projects/order-logic.js` (owned by create-order.md) and import it here.
- Order status label + color: WP-0 `status-badge.js` extension.
- Detail and approval logic: owned by the orders group.

## Basecoat mapping notes

- Order status badge colors (`components/display-order-status.tsx`): order_created green · rejected_by_admin / rejected_by_customer / cancelled red · order_sent orange · order_confirmed blue · on_delivery lime · delivered green. Internal users see `order_sent` as "Incoming Order". Customers see "Order Sent".
- AntD `Result` 403/404 → a centered `.empty` block with the title, text and a primary `.btn`.
- Sortable column: a header `<button>` with an up/down icon. `dataTable` has no sorter, so render the header cell via `columns[i].title` markup or a local wrapper. Do not edit `data-table.js`.

## Acceptance checklist

- [ ] Customer with active project 1 sees only project-1 orders; switching to project 2 in the header shows only project-2 orders.
- [ ] Create Order button: visible for IN_PROGRESS project + `order.order.create`; hidden for COMPLETED.
- [ ] Search (debounced), Order Type and Status filters write `search` / `orderType` / `status` to the URL, reset page to 1, and survive reload.
- [ ] Status options do not include Delivered or On Delivery.
- [ ] ORDER DATE sort toggles `order=ASC|DESC` in the URL.
- [ ] Self-collection rows show `-` for TRUCKS, CAPACITY.
- [ ] Review vs Detail label follows `permissions.canReview`; Edit only when `canEdit`.
- [ ] Detail: Print + Submit Replacement Claim only on `order_confirmed`; Replacement goes to `/projects/order-replacement/create?order=<id>__<code>` with the order preselected.
- [ ] Detail of unknown id → 404 result; `?pid=999` → 403 result.
- [ ] Edit of an order with `canEdit:false` → `/403`. Successful save toasts `Order Updated` and returns to the list.

## Out of scope / deviations / open questions

1. **Ownership of the detail body**: `order-detail.tsx` + `actions-order-approval.tsx` belong to the orders group. They need to export something like `renderOrderDetail(el, order, { isInternal })`. Coordinate on the export name.
2. Router `permission` takes one code. Edit accepts any of 3. Use `order.order.update_own` in the route and re-check `auth.has(a)||has(b)||has(c)` in the page, or ask foundation to accept arrays.
3. Mock customer (`mock/users.js`) lacks `order.order.update_own`, `order.order.approve_customer`, `order.order.print_detail`, `order.replacement_claim.create`. Add them under "Requests to foundation".
4. `menu.js` hides Create Order on `bsoStatus !== "OPEN"` and mock projects use `OPEN|CLOSED`. The source uses `IN_PROGRESS|COMPLETED`. Align the mock + menu to `IN_PROGRESS|COMPLETED` (foundation request), or map OPEN→orderable in `isProjectBsoOrderable`.
5. The deep-link project switch may not rebuild the header or sidebar without a layout refresh. If not, it is a foundation request.
6. Print: the PDF cannot be mocked. Follow the orders group (likely `window.print()` of the detail).
7. Commented-out "mark on delivery / delivered" actions in `order-detail.tsx:455-460`: skip.
