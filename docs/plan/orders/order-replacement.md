# Order Replacement (admin)

| | |
|---|---|
| Menu path | `/orders/order-replacement` (sidebar group: Orders) |
| Visible to | INTERNAL |
| Permission | `order.replacement_claim.read_any` (route guard). Review actions follow the per-claim `permissions` flags, which require `order.replacement_claim.approve` |
| Work package | WP-3 |
| Depends on | WP-0 `modal.js`, `filter-bar.js`, `lib/format.js`, `status-badge.js` replacement statuses. `api.orders` replacement-claim functions (contract in `order-list-and-tracking.md`) |
| Size | 851 source LOC (list 226, filter 114, approval actions 399, hook 83, route 29). Complexity Medium (3 modals, editable quantity table) |
| Status | Customer submission, admin review and report verified on the shared Journey 1 order |

Use [Journey 1.28–1.31](../guided-journey/journey-1-order-to-delivery.md#acceptance-coverage) to verify linked claims
in the browser. `node scripts/replacement-acceptance-check.mjs` checks the dispatch quantities, claim limits, admin
actions, and report records.

There is no detail page. The eye button opens the **order** detail (`/orders/order-list-and-tracking/:id`), whose "Replacement Order" table shows the claim and reuses the same review actions.

## Routes

| Hash path | Page file to create (fe-html/js/pages/...) | Source (fe-feat-166/app/routes/...) | Permission |
|---|---|---|---|
| `/orders/order-replacement` | `orders/order-replacement.js` (+ shared `orders/replacement-actions.js`) | `_dashboard.orders.order-replacement._index/{route,order-replacement-filter,order-replacement-list,actions-order-replacement-approval}.tsx`, `hooks/useOrderReplacementSearchParams.tsx` | `order.replacement_claim.read_any` |

`orders/replacement-actions.js` exports `replacementActions(claim, { onChanged })`, which returns the buttons markup and wires the modals through a delegated listener on the page `el`. It is also used by the order detail's Replacement Order table (`order-list-and-tracking.md` §2.3).

## Screens

### `/orders/order-replacement`

- `document.title = "Order Replacement | JOE Green"`. `pageTitle({ title: "Order Replacement", description: "Manage replacement claims for damaged panels associated with confirmed orders." })` (`route.tsx:10-18`). No header action.
- Filters (`order-replacement-filter.tsx:33-110`). Grid is 1 col, `lg:` 2 cols, `xl:` 3 cols. Every change sets `page=1` (hook `updateParams`). Text inputs are debounced 500 ms, clearable, with a search icon prefix.

  | Control | Placeholder | Query param | Options | Default |
  |---|---|---|---|---|
  | text | `Search Order ID` | `search` | matches `Order.orderCode` | empty |
  | text | `Search Customer PO` | `poNumber` | matches `Order.customerPoNumber` | empty |
  | text | `Search Company Name` | `companyName` | | empty |
  | text | `Search Project Name` | `projectName` | | empty |
  | select, clearable | `All Type` | `type` | `PHYSICAL_REPLACEMENT` "Physical Replacement", `CREDIT` "Credit" | all |
  | select, clearable | `All Status` | `status` | `SUBMITTED` "Submitted", `UNDER_REVIEW` "Under Review", `APPROVED` "Approved", `REJECTED` "Rejected", `CANCELLED` "Cancelled" | all |

  Labels use the `_`-splitting `capitalize` (see the order-list note).
- Sorting: query `orderBy` (default `createdAt`) and `order` (default `ASC`). Sortable headers: **PROJECT NAME** (`projectName`), **COMPANY NAME** (`companyName`), **ORDER DATE** (`createdAt`). Each cycles asc → desc → off, and off writes the defaults. Use a header button (no `data-table.js` edit).
- Table (`order-replacement-list.tsx:42-191`). The source is wide (`scroll x 2800`), so keep it in `.table-container`. Pagination via `page`/`pageSize` (default 10), footer `${from}-${to} of ${total}`.

  | Title | Field | Render |
  |---|---|---|
  | `ORDER ID` | `Order.orderCode` | primary link to `/orders/order-list-and-tracking/${OrderId}` |
  | `CUSTOMER PO` | `Order.customerPoNumber` | muted |
  | `REPLACEMENT ORDER ID` | `code` | |
  | `REPLACEMENT TYPE` | `type` | capitalize → "Physical Replacement" / "Credit" |
  | `REPLACEMENT STATUS` | `status` | replacement badge, width 200 |
  | `ORDER TYPE` | `Order.fulfillmentMethod` | "Self Collection" / "Delivery" |
  | `PROJECT NAME` | `Order.Project.name` | sortable |
  | `PROJECT CODE` | `Order.Project.code` | muted |
  | `COMPANY NAME` | `Order.Project.Customer.company` | sortable |
  | `ORDER DATE` | `Order.createdAt` | `YYYY-MM-DD`, sortable |
  | `NUMBER OF TRUCKS` | `Order.truckCount` | `-` for self collection |
  | `TRUCK CAPACITY` | `Order.truckSize`, `truckMaxLoadTon` | `-` for self collection or missing, else `${capitalize(size)} (${n} tons)` |
  | `DELIVERY PERIOD` | `Order.deliveryStartDate/EndDate` | `DD MMM YYYY - DD MMM YYYY`, or `-` |
  | `ACTIONS` | — | centered: `replacementActions(claim)`, then the eye button |

- Row actions (`actions-order-replacement-approval.tsx:119-170` + list `:164-189`). Small outlined icon buttons, each with a `title` tooltip and an `aria-label`:

  | Icon | Shown when | Tooltip / aria-label | Opens |
  |---|---|---|---|
  | clock (primary) | `permissions.canMarkUnderReview` | "Set as Under Review" / "Set replacement claim status to under review" | Under Review modal |
  | shield-tick (primary) | `permissions.canApprove` | "Approve replacement claim" | Approve modal |
  | close-circle (danger) | `permissions.canReject` | "Reject replacement claim" | Reject modal |
  | eye | always | "View replacement claim details" | navigate `/orders/order-list-and-tracking/${OrderId}` |

  The button of the running mutation shows loading.
- Loading: skeleton rows. Empty: the `dataTable` empty state. Load error: `toast("error", "Failed", message)`.

**Shared modal footer** (`:79-92`): two block round buttons side by side, gap 12. `CANCEL` (outline) and the dark `SUBMIT` (loading while pending). Modal content is destroyed on close.

**Approve modal "APPROVE REPLACEMENT CLAIM"** (max 860px, full width) (`:171-289`):
- On open, `api.orders.getReplacementClaim(id)`, with a loading state in the table. Then initialise every row's `approvedQty` to **0** (`:105-117`).
- Bold heading "Item List". Table (small, vertical scroll 500px): `#` (centered) · `ITEM NAME` (`OrderItem.snapProductName` + primary `OrderItem.itemCode`) · `CLAIM QUANTITY` (formatNumber) · `TOTAL APPROVED QUANTITY` = `input type=number min=0` per row, with a hidden `id`.
- Validation per row: empty → **"Please enter approved quantity"**. `value > claimQty` → **"Approved quantity cannot exceed claimed quantity (${claimQty})"**. Show it inline under the input (`.field` + `role=alert`).
- SUBMIT → `api.orders.reviewReplacementClaim(id, { action: "approve", items: [{ id, approvedQty }] })`.
  - Success: `toast("success", "Order Replacement Approved", "Order replacement has been approved successfully.")`, close, `onChanged()` (reload the list).
  - Error: `toast("error", "Failed to approve order replacement", message)`.

**Reject modal "REJECT REPLACEMENT CLAIM"** (max 480px, centered, OK text **`SAVE`**) (`:290-348`):
- Field `reason`, label "Reasons for rejection", textarea 4 rows, placeholder "Enter reasons for rejection", maxlength 1000 with a counter. Required → **"Please provide reasons for rejection"**.
- SAVE → `reviewReplacementClaim(id, { action: "reject", note: reason })`.
  - Success: `toast("success", "Order Replacement Rejected", "Order replacement has been rejected successfully.")`, reset, close, `onChanged()`.
  - Error: `toast("error", "Failed to reject order replacement", message)`.

**Under Review modal "UNDER REVIEW REPLACEMENT CLAIM"** (max 480px, centered) (`:349-394`):
- Centered 120×120 image `/replacement-claim-under-review.png` (copy it from `fe-feat-166/public` to `fe-html/assets/`), then the text "Are you sure you want to change the replacement claim status to **Under Review?**".
- SUBMIT → `reviewReplacementClaim(id, { action: "under_review" })`.
  - Success: `toast("success", "Replacement Claim Under Review", "The replacement claim is now under review for further verification.")`, close, `onChanged()`.
  - Error: `toast("error", "Failed to Mark Claim for Review", message || "Unable to mark the replacement claim as under review. Please try again.")`.

## Data (mock API)

- Source calls:
  - `queries.orderReplacement.list({ page, pageSize, search, poNumber, status, type, companyName, projectName, sortBy, sortOrder })` → `GET /v1/replacement-claims`.
  - `queries.orderReplacement.detail(id)` → `GET /v1/replacement-claims/:id`, only fetched while the Approve modal is open.
  - `apiClient.replacementClaim.v1ReplacementClaimsReplacementClaimIdApprovalPost({ action, note?, items? })`.
- **Reuse `api.orders` from `order-list-and-tracking.md`**: `listReplacementClaims`, `getReplacementClaim`, `reviewReplacementClaim`. The shapes, status rules, permission flags and the 14-claim seed are defined there. No extra functions are needed.
- The mock seed must cover: all 5 statuses × both types; ≥ 11 claims, so there are 2 pages; at least 3 companies or projects for the filters and sorts; one claim on a self-collection order (`-` truck cells); one claim with 3 items (approve table).
- Seeded 2026-12-10 (seed 23, `js/mock/staging-replacement-claims.js`): staging has 0 replacement-claim rows, so the 14 claims sit on staging confirmed orders plus the BC Production orders (71–75) and the self-collection order built from the `BSO-JGMPL23-00053` pickup lines. Claim 9 (`SHORT_DELIVERY`, order 35) carries a mock `sampleDelivery` / DeliveryNote. Counted PANEL report rows = 7, so Journey 1.28–1.31 claims stay on report page 1.

## Business logic to port

- No `app/lib` logic on this page. The status/type labels come from `capitalize`. The permission flags are computed by the mock API (port of backend `OrderReplacementClaimPermissionHelper.ts`, see the contract).
- `formatReplacementClaimReason` (`app/lib/replacement-claim-reasons.ts`) is used by the order detail's claim table, not here. It is ported in `orders/order-logic.js`.

## Basecoat mapping notes

- Replacement badge (`components/display-replacement-order-status.tsx`), in the WP-0 `status-badge.js` MAP: `UNDER_REVIEW` purple, `APPROVED` green, `REJECTED`/`CANCELLED` red (destructive), `SUBMITTED` lime. Show variant + icon + label.
- AntD `Form.List` + `InputNumber` inside the table → plain `<input type=number min=0 class="input" name="approvedQty-${i}">` rows inside one `<form>`. Validate with a custom check (lib/form.js `validate` handles required. Add the max check by hand and set `data-invalid` + the alert text).
- AntD `Tooltip` on icon buttons → `title` + `aria-label`.
- `ModalProps` shared footer → `openModal({ footer })` with two `.btn w-full rounded-full` buttons.

## Acceptance checklist

- [ ] Sidebar Orders → Order Replacement opens the list. Without `order.replacement_claim.read_any` the user gets `/403`.
- [ ] The 4 text filters (debounced) and 2 selects write `search`/`poNumber`/`companyName`/`projectName`/`type`/`status`, reset `page=1`, and survive reload.
- [ ] Sort PROJECT NAME, COMPANY NAME and ORDER DATE toggles `orderBy`/`order`. The third click resets.
- [ ] Footer `1-10 of 14`, and Next shows the rest.
- [ ] SUBMITTED rows show clock + shield + X + eye. UNDER_REVIEW rows show shield + X + eye. APPROVED/REJECTED/CANCELLED rows show only eye.
- [ ] Under Review → SUBMIT gives the toast "Replacement Claim Under Review", and the row's status becomes Under Review with the clock gone.
- [ ] Approve: all quantities start at 0. Entering more than the claim shows "Approved quantity cannot exceed claimed quantity (N)". Clearing a field shows "Please enter approved quantity". A valid SUBMIT gives the toast "Order Replacement Approved" and status Approved. The order detail table then shows APPROVED QUANTITY and the approved date.
- [ ] Reject with an empty reason shows "Please provide reasons for rejection". SAVE gives the toast "Order Replacement Rejected", and the order detail shows the REJECT REASON.
- [ ] The ORDER ID link and the eye both open `/orders/order-list-and-tracking/:OrderId`.
- [ ] 390px wide: the table scrolls inside its container. The modals fit the screen (the approve table scrolls).

## Out of scope / deviations / open questions

- There is no replacement-claim detail route in the admin source. The eye goes to the order detail. Keep that behaviour.
- The approval actions on the order detail need `has("order.replacement_claim.approve")` for the column, while this list renders them from the flags only. The mock flags already include that permission check, so both views agree.
- The customer create flow (`/projects/order-replacement/create`) is WP-4. It appends `createReplacementClaim` to `api/orders.js` and uses `replacementClaimReasonOptions` from `orders/order-logic.js`.

## Requirement changes — 2026-12-06 (ORD-09, open question 1)

From [workflow/requirement.md ORD-09 and §4 floor terms](../../../workflow/requirement.md). "Replacement" and
"Repacking" come up often in the meeting, so each is covered under its own name.

- [x] **ORD-09.1** (2026-12-08) Menu, page title and claim status say **Replacement** (customer and admin). Where:
  `js/menu.js`, `js/pages/orders/order-replacement*.js`, `js/pages/projects/order-replacement*.js`. Done when: no
  screen calls it something else.
- [x] **ORD-09.2** (2026-12-08) A delivered order with a short-shipped piece (INV-04 S8) can get a replacement claim for it.
  Where: `js/api/replacementClaims.js`. Done when: the claim is created and shows in the Customer Complaint / Panel
  Replacement report.
- [x] **ORD-09.3** (2026-12-08) Verify customer creation, admin approval or rejection, and the report's claim count.
