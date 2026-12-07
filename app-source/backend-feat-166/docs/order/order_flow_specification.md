# Order Flow

Delivery create supports Individual (`COMBINE`, one order with N loads), `REPEAT`
(one order with identical items across N loads), or `SPLIT` (N independent
one-load orders with the full item quantities copied). Repeat requests already
contain final quantities: FE multiplies per-load input once; BE never multiplies.
Edit always updates one order. Self collection creates one order and rejects
SPLIT/REPEAT. These rules apply to both customer and internal creation.

Order code format is `ProjectCode/yyyy/mm/000001`, scoped per project/month;
the local numeric `id` is separate from that code.

## 1. Actors

- **Customer Creator**
  Membuat dan merevisi order
- **Internal Creator**
  Membuat order untuk project aktif mana pun dengan permission `order.order.create_any`
- **Customer Approver**
  Melakukan approval / rejection order customer
- **JoeGreen Admin**
  Final approval dan stock out
- **System**
  Item generation & status automation

---

## 2. Order Status Lifecycle

```
order_created
order_rejected_by_customer
order_sent
order_rejected_by_admin
order_confirmed
// Note: Client adjustment without ON_DELIVERY/DELIVERED flow (2026/02/04)

```

---

## 3. Order Flow (Summary Table)

### Step 1 – Create Order

| Actor            | Current Status | Action                | Next Status     |
| ---------------- | -------------- | --------------------- | --------------- |
| Customer Creator | —              | Create & submit order | `order_created` |
| Internal Creator | —              | Create & submit order for selected active project; customer approval is auto-approved | `order_sent` |

---

### Step 2 – Customer Approval

| Actor             | Current Status  | Action  | Next Status                  |
| ----------------- | --------------- | ------- | ---------------------------- |
| Customer Approver | `order_created` | Reject  | `order_rejected_by_customer` |
| Customer Approver | `order_created` | Approve | `order_sent`                 |

---

### Step 3 – Customer Revision (After Reject)

| Actor            | Current Status               | Action          | Next Status     |
| ---------------- | ---------------------------- | --------------- | --------------- |
| Customer Creator | `order_rejected_by_customer` | Edit & resubmit | `order_created` |

---

### Step 4 – Admin Approval

| Actor          | Current Status | Action  | Next Status               |
| -------------- | -------------- | ------- | ------------------------- |
| JoeGreen Admin | `order_sent`   | Reject  | `order_rejected_by_admin` |
| JoeGreen Admin | `order_sent`   | Approve: enqueue BC processing | `order_sent` |

Worker changes the order to `order_confirmed` after BC staging and processing
succeed. Admin approval email remains held. Processing prevents editing/cancellation;
see [SO staging](../navision/features/so-staging.md) for the BC lifecycle.

---

### Step 5 – Order Confirmation (System)

The table below retains the legacy fulfillment terminology. Current admin approval
ensures PANEL Item bindings before queueing BC staging, and the worker finalizes
confirmed status after BC success. Confirmed header edits do not run Item ensure.
Actual fulfillment is external; local fulfillment fields are compatibility values.

| Actor  | Current Status    | Action                                                    | Next Status       |
| ------ | ----------------- | --------------------------------------------------------- | ----------------- |
| System | `order_confirmed` | Generate item data if not exists + auto-fulfill ACCESSORY | `order_confirmed` |

---

### Step 6 – Stock Out (Admin)

This order-linked flow is legacy/deprecated. It is not the current fulfillment or
planning-progress source of truth and is not changed by the foundation stage.

| Actor          | Current Status    | Action                                             | Next Status       |
| -------------- | ----------------- | -------------------------------------------------- | ----------------- |
| JoeGreen Admin | `order_confirmed` | Stock out completed (by Order ID)                  | `order_confirmed` |
| System         | `order_confirmed` | Mark `isFulfilled = true` when all PANEL fulfilled | `order_confirmed` |

---

## 4. Edit Rules

| Status                       | Editable |
| ---------------------------- | -------- |
| `order_created`              | Yes      |
| `order_rejected_by_customer` | Yes      |
| `order_rejected_by_admin`    | Yes      |
| `order_sent`                 | Internal only, subject to processing/BC locks |
| `order_confirmed`            | Internal allowed headers only; external full edit always rejected |

All edits require the applicable permission and ownership/project scope. Processing
and historical BC field locks still apply. See [Edit Order Flow](cancel-edit/edit-order-flow.md).
Confirmed internal changes preserve item/truck/weight/binding snapshots and planning
commitments. Only shipping, delivery start/end dates and lorry crane may change.
Saved customer allowances do not reopen full edit or reset confirmed approval.
Shipping PATCH retains its separate permission/project/status contract.

---

## 5. Key Business Rules

- Customer-created orders are created as `order_created`.
- Internal-created orders with `order.order.create_any` are auto customer-approved and created with final status `order_sent`.
- Internal-created orders still write audit logs for `null -> order_created` and `order_created -> order_sent`.
- Order ID dibuat otomatis dengan format `ProjectCode/yyyy/mm/000001`
- Setiap reject **wajib direvisi dan dikirim ulang**
- Setiap revisi **mengulang flow dari awal**
- Item ≠ Product Master
- PANEL Item binding follows the existing approval ensure flow; confirmed header edits preserve bindings without repair.
- `isFulfilled`, item `qtyOut` and `fulfillmentStatus` are compatibility fields maintained by creation/non-confirmed reconciliation, not actual production or Stock Out progress. Confirmed header edits preserve them.

### Delivery Truck Load Validation

- `TruckId` and `truckCount` are required for `DELIVERY` orders.
- `truckCount` must be an integer from `1` to `20` at the backend API boundary.
- Item rows are limited to 50 total across panels and accessories in each order.
- Creation and permitted non-confirmed reconciliation calculate total weight from current product data and requested quantities. Confirmed header edits preserve saved weight/truck snapshots without current-master capacity validation.
- The backend rejects an order only when total weight exceeds the aggregate upper bound:

  ```text
  upperBoundKg = (maxLoadTon + aboveToleranceTon) * effectiveTruckCount * 1,000
  ```

- A total weight exactly equal to `upperBoundKg` is valid.
- `effectiveTruckCount` is 1 for SPLIT and the submitted count for COMBINE/REPEAT/edit.
- `belowToleranceTon` is stored in the order snapshot but is not a backend rejection rule.
- For `SELF_COLLECTION`, truck fields are stored as `null`.

### Batch Creation and Effects

- SPLIT copies the full item quantities into each independent order; it does not
  divide them. Five trucks with 100 units create five orders of 100 units each.
- COMBINE/REPEAT/edit use aggregate capacity without multiplying item quantities.
- For Repeat, Product/Accessories input represents one load. Review shows final
  totals with per-load breakdown. FE retains a one-load overload guard and the
  existing underload confirmation; increasing load count does not fix that load.
  BE validates trusted aggregate weight from submitted final quantities, not an
  independently supplied per-load allocation.
- With 40-ton trucks and zero upper tolerance, five trucks allow 200 tons combined
  or 40 tons in each split order. Zero tolerance values are preserved.
- Maximum batch: 20 orders, each with 50 total panel/accessory rows (1,000 rows).
  Row count is not quantity. Creation does not reserve stock; confirmation uses
  existing BC availability checks.
- Headers, generated PO values, items, and status logs commit or roll back together.
  Codes use the existing project/month sequence; actual IDs are read by unique codes,
  not inferred from contiguous IDs or bulk-return order. PO values use one bulk update.
- Create reuses its validated Project BSO header without selecting item line mappings.
  Initial/internal auto-approval logs use one bulk insert; equal timestamps sort by ID.
- After commit, notifications resolve/deduplicate recipients once and insert one row
  per order/recipient in bulk. Emails run per order with concurrency 2 per BE process.
  These effects are nonblocking and best-effort: failures are logged, process exits
  can lose work, and this feature adds no request idempotency or durable queue.

### Delivery Period and Creation Metadata

- Create DELIVERY may supply `deliveryPeriod`: `DAY`, `WEEK`, `MONTH`, or null.
  Omission/null supports legacy arbitrary valid ranges; no maximum-one-month
  restriction is introduced. All dates are inclusive `YYYY-MM-DD` in SG context.
- DAY ends on start; WEEK ends start + 6 calendar days; MONTH ends start + 1
  calendar month, clamped to month end, without subtracting a day. Examples:
  15 Oct -> 15 Nov; 31 Jan 2027 -> 28 Feb 2027; 31 Jan 2028 -> 29 Feb 2028.
- A supplied DELIVERY period must match the end exactly; mismatch is HTTP 422
  on `deliveryEndDate`. Existing lead-time and any-overlap blackout validation
  remains authoritative; no skipping blackout days or extending the range.
- Loads are the total for the selected window, not loads per day or a recurrence.
- Nullable `tb_order.orderCreationMode` and `deliveryPeriod` store the selection.
  DELIVERY defaults omitted mode to COMBINE; period omission persists NULL.
  Every SPLIT output stores SPLIT and the same period, with no sibling-group key.
- Legacy rows remain NULL without backfill. SELF_COLLECTION stores both NULL,
  including a valid stale period from create input. Create accepts omitted/COMBINE
  mode for SELF_COLLECTION but rejects REPEAT/SPLIT. Invalid enums still fail.
- Metadata is descriptive, not a replay command or guarantee of identical loads
  after manual edits. PUT rejects both input fields, even null. Editing to Self
  Collection clears both; returning to Delivery keeps them NULL. Delivery edits
  preserve mode and retain period only if dates match. See [edit rules](cancel-edit/edit-order-flow.md).
- Migration `20261020000001-add-order-creation-mode-and-delivery-period.js`
  adds the two nullable enum columns without a backfill or new indexes. This is a
  delivery-metadata dependency from main, not a flexible-length migration.
  These fields add no worker jobs or per-load delivery schedules.

### Panel Length And Confirm Mapping

- Create/update validate new or changed panel lengths against Product Master `minLengthMm`, `maxLengthMm`, and `lengthStepMm`: `(lengthMm - minLengthMm) % lengthStepMm = 0`. Positive integer input and the existing 9999 mm technical ceiling remain mandatory.
- Use actual product configuration, not a hardcoded multiple of 50. Invalid/missing bounds or step block new lengths with `PanelLengthConfigurationInvalid`.
- Update determines unchanged identities from locked persisted product/length reconciliation, not a client bypass flag. Only new identities require current range/step validation. Retained legacy lengths survive changed or missing product length configuration; quantity/display-order changes do not create a new identity, but existing permission, eligibility, claim, staging, and basic schema guards still apply.
- Both save paths build one item snapshot set without a BSO line lookup or live BC call. Create requires the loaded Project BSO header; update refreshes that header only for staging-relevant changes after the history guard. New item line references are null; retained historical references remain untouched.
- Admin confirm retains access/lifecycle checks and local/live BC BSO status checks before mapping validation. PANEL candidates must match Project, saved order BSO number, product, and exact length; ACCESSORY candidates match product within the same Project/BSO, ignoring length. Only active synchronized mappings qualify.
- All items must have mapping before any BC line-availability call. Mapping failure blocks the whole order with HTTP 400 `ORDER_BSO_LINE_MAPPING_REQUIRED`; at most 20 `unmappedItems` are returned in saved display order with full counts and truncation. No Item, outbox, staging log, or enqueue is created for that failed confirmation.
- Mapping failure and quantity shortage are separate responses, never a mixed result. Unmapped rows include identity/display fields, not zero availability or a fulfilled count. Update BC data if needed and synchronize relevant Item/BSO data before confirming again.
- Complete mapping proceeds to existing quantity/FIFO processing. See [SO staging](../navision/features/so-staging.md#backend-api) for mapping/shortage response contracts and sync instructions.
- Existing GET product/detail metadata shapes remain unchanged. `availableLengths` is not a create/update numeric-input whitelist.

### Customer PO

| Field | Meaning |
| --- | --- |
| `customerPoBase` | Optional user input, trimmed/case-preserved, max 25 characters |
| `customerPoSuffix` | Immutable environment code + uppercase base36 order ID, exactly 9 characters |
| `customerPoNumber` | Stored `<base>-<suffix>`, max 35 characters; null without a base |

For order ID 123 in PID, `POXYZ` becomes `POXYZ-PID00003F`. The full existing
`tb_order.id` is encoded, padded to six characters; no new counter/hash/truncation.
Supported IDs are 1..2,176,782,335. Overflow rolls back create. A suffix is stored
after header insertion and before commit even when the base is blank. It has a
nullable unique index; legacy null suffixes are allowed. Base/final need no extra
unique index or request-time duplicate lookup.

Set `ORDER_PO_ENV_CODE` explicitly for each database:

| Country | Development | Staging | Production |
| --- | --- | --- | --- |
| ID | DID | SID | PID |
| MY | DMY | SMY | PMY |
| SG | DSG | SSG | PSG |

Codes are trimmed/uppercased. Invalid nonblank codes fail configuration loading;
missing codes reject create before writes, with no shared fallback. Distinct prefixes
and non-reused IDs distinguish app-generated references across databases, not manual
BC references or restored/reset IDs. Editing and outbox/retry never regenerate suffixes.
Reads, emails, and PDFs use the saved final PO. Generation failures expose a generic
administrator-contact message; technical logs exclude the customer's PO reference.

### API and FE

| Endpoint | Contract |
| --- | --- |
| POST `/v1/orders` | Optional COMBINE/REPEAT/SPLIT mode (default COMBINE), optional nullable DAY/WEEK/MONTH deliveryPeriod, base input, delivery truckCount 1..20 and 1..50 item rows; unchanged 201 `data.orders[{id,orderCode}]` |
| PUT `/v1/orders/:id` | One order only, base input, same limits; mode/period are server-maintained and rejected as input; unchanged 200 `data{id,orderCode}` |
| GET `/v1/orders/:id` | Required nullable orderCreationMode/deliveryPeriod, nullable base/suffix, stored final PO, and `permissions.canEditBcRelevantFields` |
| GET `/v1/orders` | Existing final-PO field and response shape retained |

GET `/v1/orders/config` is unchanged; its timezone, earliest dates and blackout
intervals suffice for FE full-window validation. No new endpoints or permissions.
Period/mode selectors and Review adjustments target create DELIVERY only; existing
Self Collection and edit date UI are preserved, with no new detail/list UI.

POST omitted/null/blank base means no final PO. PUT omission preserves PO; null/blank
clears it only for suffix-backed orders. Supplied final PO/suffix are stripped, never
persisted from client input. The base-input rename is a coordinated API change.
Create Review shows base only; list/detail show stored final PO; success uses the
returned order count. Edit previews changed base plus saved suffix and omits unchanged
or locked base. See [edit rules](cancel-edit/edit-order-flow.md) for legacy/BC locks.

Fulfillment changes reset truck/count/mode and conditional fields. Internal project
changes reset wizard/fulfillment/items without remounting the whole form; visible
general inputs may remain. Underload acknowledgement resets on relevant changes.
Edit reads panel min/max/step from `Items[].ProductMaster` in order detail, without
extra dropdown metadata pagination. Configuration retries preserve the draft and saved
lengths. Internal edit uses the order's project; customer edit uses matching active
project configuration. Loading/error guards relevant controls and submit; locked
staging edits preserve stored inputs. Existing order-detail
refetch draft reinitialization is outside this feature. Retain
`fe/docs/order-truck-split-browser-test.md` for QA, not implementation history.

---

## 6. Status Flow Diagram (Textual)

```
order_created
 → order_sent
   → order_confirmed

// Note: Client adjustment without ON_DELIVERY/DELIVERED flow (2026/02/04)
// Order completion is tracked by isFulfilled flag

order_created
 → order_rejected_by_customer → order_created

order_sent
 → order_rejected_by_admin → order_created

```

---

# Logging Rules

## Order Status Log

- Log **WAJIB dibuat setiap perubahan status**
- Tidak perlu note saat approval
- Note **wajib diisi saat reject**

---

## Legacy Flow (Deprecated, pre-2026/02/04)

Use this section if the client wants to restore ON_DELIVERY/DELIVERED flow.

### Legacy Status Lifecycle

```
order_created
order_rejected_by_customer
order_sent
order_rejected_by_admin
order_confirmed
on_delivery
delivered
```

### Legacy Step 6 – Delivery Process

| Actor          | Current Status    | Action                       | Next Status   |
| -------------- | ----------------- | ---------------------------- | ------------- |
| JoeGreen Admin | `order_confirmed` | Mark On Delivery + upload DO | `on_delivery` |

### Legacy Step 7 – Complete Order

| Actor          | Current Status | Action                            | Next Status |
| -------------- | -------------- | --------------------------------- | ----------- |
| JoeGreen Admin | `on_delivery`  | Stock out completed (by Order ID) | `delivered` |

### Legacy Rules

- Order status `delivered` hanya bisa dilakukan jika stock out 100% terpenuhi.
