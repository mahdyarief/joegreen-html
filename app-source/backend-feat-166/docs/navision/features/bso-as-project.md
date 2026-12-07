# BSO as Project

Last updated: 2026-08-24

## Purpose

This document is the current source of truth for the JoeGreen E-Ordering BC Blanket Sales Order (BSO) as Project feature.

Use this file for:

- AI handoff when a thread needs current BSO/Project context.
- Human review of the implemented BSO-as-Project lifecycle.
- Backend, worker, and FE alignment before changing Project, allowed product, or SO staging behavior.

Historical implementation plans and old Project-BSO assignment docs are superseded by this file unless they are explicitly kept as implementation history.

## Current Business Rule

BC Blanket Sales Order Header is the E-Ordering Project source.

- BC BSO `no` is the stable Project import/idempotency key.
- BC BSO `projectcode` is the E-Ordering Project Code.
- BC BSO `no` is stored separately in `Project.bcBlanketOrderNo` and is used by SO staging as `blanketOrderNo`.
- Project allowed products are generated from mapped active BSO lines.
- Manual Project create/delete lifecycle is unavailable and returns `503`.
- Manual allowed-product add/remove is unavailable for BC-owned Projects.
- Full sync creates new Projects, updates existing BC-linked Projects, and sets stale BC-linked Projects to `INACTIVE`.
- Re-sync preserves local `notes` and existing self-collection settings; BC-sourced fields follow BC.
- `siteAddress`, `postalCode`, and `shipToContact` are editable for MVP, but the next BC import/sync overwrites them from BC.
- BSO business status controls transaction availability while Project lifecycle/visibility remains controlled by `Project.status`.
- New Project import/materialization is allowed only for BSO `IN_PROGRESS`.
- Existing BC-linked Projects can move to BSO `COMPLETED` through import/sync and remain visible for history/audit.
- Completed BSO-backed Projects cannot be used to create/edit orders, allow customer edit, or create replacement claims.
- Admin order confirm also performs a realtime BC BSO status check before SO staging outbox creation.

## BSO Status Rule

E-Ordering stores two status concepts because they answer different questions.

| Field | Stored Value | Owner | Usage |
| --- | --- | --- | --- |
| `Project.status` | `ACTIVE`, `INACTIVE` | E-Ordering lifecycle | Controls local visibility/lifecycle. Completed BSO does not automatically make the Project inactive. |
| `Project.bsoStatus` | `IN_PROGRESS`, `COMPLETED` | E-Ordering canonical BSO business status | Controls whether the Project is orderable. |
| `BcBlanketSalesOrder.bsoStatus` | Raw BC snapshot, e.g. `In Progress`, `Completed` | Business Central | Audit/reference cache and sync/import source. |

Rules:

- BC raw `In Progress` normalizes to local `Project.bsoStatus = IN_PROGRESS`.
- BC raw `Completed` normalizes to local `Project.bsoStatus = COMPLETED`.
- Unknown or blank BSO status is treated defensively as not orderable; new Project creation is skipped and a sync/import log is written.
- Local normal transaction guards use `Project.bsoStatus`.
- Order confirm uses local guard first, then checks current BC BSO status realtime before SO staging is queued.
- Frontend hides/disables actions for UX only; backend remains the source of truth.

## BC API

BSO data is read from the BC Sales/Master company.

```http
GET /api/appCentric/actJGP/v2.0/companies({BC_SALES_COMPANY_ID})/actJGPBSOs?$expand=actJGPBSOLines
```

Confirmed header fields:

| Field | Type | Max Length | Nullable | Usage |
| --- | --- | ---: | --- | --- |
| `id` | `Edm.Guid` | - | no | BC technical key. |
| `no` | `Edm.String` | 20 | yes | BSO business key/import key. Stored as `Project.bcBlanketOrderNo`. |
| `projectcode` | `Edm.String` | 20 | yes | Source for local `Project.code`. Required for materialization. |
| `sellToCustomerNo` | `Edm.String` | 20 | yes | Customer lookup/import key. |
| `status` | enum/string | - | yes | Stored for audit only. |
| `bsoStatus` | `Edm.String` | - | yes | Raw BC BSO business status. Normalized into local `Project.bsoStatus` for transaction guards. |
| `projectName` | `Edm.String` | 50 | yes | Project name source. |
| `shipToAddress` | `Edm.String` | 100 | yes | Stored as BC reference/audit data only. |
| `shipToAddress2` | `Edm.String` | 50 | yes | Source for Project site address. |
| `shipToContact` | `Edm.String` | 100 | yes | Source for Project ship-to contact. |
| `shipToPostCode` | `Edm.String` | 20 | yes | Source for Project postal code. |

Confirmed line fields:

| Field | Type | Max Length | Nullable | Usage |
| --- | --- | ---: | --- | --- |
| `id` | `Edm.Guid` | - | no | BC technical key. |
| `documentNo` | `Edm.String` | 20 | yes | BSO header no. |
| `lineNo` | `Edm.Int32` | - | yes | SO staging `blanketOrderLineNo`. |
| `no` | `Edm.String` | 20 | yes | BC item no. |
| `description` | `Edm.String` | 100 | yes | Audit/display support. |
| `description2` | `Edm.String` | 50 | yes | Audit/display support. |
| `quantity` | `Edm.Decimal` | - | yes | Contract quantity, not validated in E-Ordering MVP. |
| `uom` | `Edm.String` | 10 | yes | UOM snapshot. |
| `length` | `Edm.Decimal` | - | yes | Mapping to Project allowed length. |
| `width` | `Edm.Decimal` | - | yes | Mapping/debug support. |
| `thickness` | `Edm.Decimal` | - | yes | Mapping/debug support. |
| `hollow` | `Edm.Decimal` | - | yes | Mapping/debug support. |
| `diameter` | `Edm.Decimal` | - | yes | Mapping/debug support. |
| `wiredNonWired` | `Edm.String` | - | yes | Mapping/debug support. |
| `panel` | `Edm.String` | 20 | yes | Mapping/debug support. |
| `uom2nd` | `Edm.String` | 10 | yes | Secondary UOM snapshot. |
| `outstandingQuantity` | `Edm.Decimal` | - | yes | Stored only; not displayed/validated in MVP. |

Example value that must remain string-safe:

```json
{
  "no": "BSO-JGMPL18-00084",
  "projectcode": "JOE/QF/2896/FR1.6/C",
  "sellToCustomerNo": "C-00217",
  "status": "Open",
  "projectName": "2 DRAYCOTT PARK \" HAMPTON COURT\"",
  "shipToAddress": "2 DRAYCOTT PARK",
  "shipToAddress2": "HAMPTON COURT",
  "shipToContact": "Site PIC",
  "shipToPostCode": "259385"
}
```

## E-Ordering API

Sync endpoints:

```http
POST /v1/bc/projects/sync
GET /v1/bc/projects/sync/status
```

Import endpoints:

```http
GET /v1/bc/projects/search
POST /v1/bc/projects/import
GET /v1/bc/projects/import/:jobId/status
```

Admin Project endpoints:

| Endpoint | Status | Behavior |
| --- | --- | --- |
| `GET /v1/projects` | Active | Project list. |
| `GET /v1/projects/:id` | Active | Project detail. |
| `POST /v1/projects` | Deprecated/currently unavailable | Returns `503`; manual create is disabled because Project is BC BSO-sourced. |
| `PUT /v1/projects/:id` | Active with restricted fields | Accepts editable Project fields only. |
| `DELETE /v1/projects/:id` | Deprecated/currently unavailable | Returns `503`; manual delete is disabled because Project is BC BSO-sourced. |
| `POST /v1/projects/bulk-delete` | Deprecated/currently unavailable | Returns `503`; manual bulk delete is disabled because Project is BC BSO-sourced. |
| `PATCH /v1/projects/:id/allowed-products` | Restricted | Rejects BC-owned Projects. |
| `PATCH /v1/projects/:id/allowed-products/self-collection` | Active | Updates local self-collection setting. |

Project lifecycle endpoints are kept in the API for legacy contract visibility, but are currently unavailable. Swagger keeps the legacy success response shape and documents the actual `503` response.

## Local Storage

### `tb_bc_blanket_sales_orders`

Local BC reference cache and audit source.

Keep:

- `id`
- `bcId`
- `no`
- `projectCode`
- `sellToCustomerNo`
- `status`
- `bsoStatus`
- `projectName`
- `shipToAddress`
- `shipToAddress2`
- `shipToContact`
- `shipToPostCode`
- `isActiveFromBc`
- `rawPayload`
- `lastSyncedAt`
- timestamps

Pruned:

- `billToCustomerNo`
- `currencyCode`

### `tb_bc_blanket_sales_order_lines`

Local BC line reference cache and mapping source.

Keep:

- `id`
- `bcId`
- `documentNo`
- `lineNo`
- `itemNo`
- `description`
- `description2`
- `quantity`
- `uom`
- `thickness`
- `hollow`
- `diameter`
- `width`
- `length`
- `wiredNonWired`
- `panel`
- `uom2nd`
- `outstandingQuantity`
- `ItemId`
- `ProductMasterId`
- `localMatchStatus`
- `localMatchReason`
- `isActiveFromBc`
- `rawPayload`
- `lastSyncedAt`
- timestamps

Pruned:

- `locationCode`
- `unitPrice`
- `discountAmount`
- `lineAmount`

### `tb_project`

BC-owned Project identity plus editable/local fields.

Important columns:

- `code`: BSO `projectcode`
- `bcBlanketOrderNo`: BSO `no`
- `name`: BSO `projectName || projectcode || no`
- `CustomerId`: resolved from `sellToCustomerNo`
- `externalKey`: `BC:BSO:{no}`
- `BcBlanketSalesOrderId`: local FK/reference to BSO header
- `bsoStatus`: canonical BSO business status, `IN_PROGRESS` or `COMPLETED`
- `siteAddress`: BSO `shipToAddress2`; editable but overwritten by import/sync for MVP; falls back to `'-'` when empty
- `postalCode`: BSO `shipToPostCode`; editable but overwritten by import/sync for MVP
- `shipToContact`: BSO `shipToContact`; editable but overwritten by import/sync for MVP
- `notes`: local-owned field, preserved by import/sync
- `status`: set active by import/sync, set inactive when source BSO disappears from full sync

### `tb_project_allowed_product`

Project-level allowed ProductMaster list.

Rules:

- One row per `ProjectId + ProductMasterId`.
- Generated from mapped BSO lines for BC-owned Projects.
- Manual add/remove is blocked for BC-owned Projects.
- Self-collection remains editable.

Removed:

- `source`

### `tb_project_bso_line_product`

Bridge and snapshot table between Project allowed products and BSO lines.

Keep:

- `ProjectId`
- `ProjectAllowedProductId`
- `BcBlanketSalesOrderId`
- `BcBlanketSalesOrderLineId`
- `ProductMasterId`
- `ItemId`
- `bcBlanketOrderNo`
- `bcBlanketOrderLineNo`
- `bcBlanketOrderLineItemNo`
- `lengthMm`
- `isActiveFromBc`
- `lastSyncedAt`

This table supports duplicate BSO lines for the same ProductMaster and length. SO resolution can use deterministic top-first by BC line no when multiple active rows match.

### `tb_bc_sync_logs`

Generic sync/import anomaly log.

Important columns:

- `entityType`: `PROJECT`.
- `externalKey`: example `BC:BSO:BSO-JGMPL18-00084`.
- `externalNo`: BC BSO `no`.
- `status`: `SYNCED`, `MERGED`, `CONFLICT`, `FAILED`, or `SKIPPED`.
- `reasonCode`: machine-readable reason.
- `message`: sanitized human-readable detail.
- `localEntityId`: linked local Project id when available.

Row-level success logs are suppressed by default for large resyncs. Warning/anomaly logs such as missing Customer, missing Project Code, unmapped lines, or ProductMaster ambiguity are still persisted.

## Field Mapping

### Header To Project

| BC Field | Local Field | Rule |
| --- | --- | --- |
| `no` | `tb_project.externalKey` | `BC:BSO:{no}`. Required idempotency key. |
| `no` | `tb_project.bcBlanketOrderNo` | Replace from BC. Used by SO staging as `blanketOrderNo`. |
| `no` | `tb_bc_blanket_sales_orders.no` | Upsert key for local BSO reference cache. |
| `id` | `tb_bc_blanket_sales_orders.bcId` | Audit/reference only. |
| `projectcode` | `tb_project.code` | Replace from BC. Required local Project Code. |
| `projectName` | `tb_project.name` | Replace from BC; fallback to `projectcode`, then `no` when empty. |
| `sellToCustomerNo` | `tb_project.CustomerId` | Resolve through local Customer; auto-import Customer during import/sync when possible. |
| `sellToCustomerNo` | `tb_bc_blanket_sales_orders.sellToCustomerNo` | Stored for reference and search/filter support. |
| `status` | `tb_bc_blanket_sales_orders.status` | Audit only; not used for availability in MVP. |
| `shipToAddress` | `tb_bc_blanket_sales_orders.shipToAddress` | Audit/reference only. |
| `shipToAddress2` | `tb_project.siteAddress` | Replace from BC; fallback to `'-'` when empty. |
| `shipToContact` | `tb_project.shipToContact` | Replace from BC; nullable. |
| `shipToPostCode` | `tb_project.postalCode` | Replace from BC; nullable. |
| - | `tb_project.BcBlanketSalesOrderId` | Local FK/reference to cached BSO header. |
| - | `tb_project.status` | New/updated rows become `ACTIVE`; stale rows can become `INACTIVE`. |
| - | `tb_project.notes` | Preserved on sync/import. |

BC-owned nullable fields follow BC as the source of truth. If BC sends null/blank on a later sync/import, E-Ordering also becomes null/blank for that mapped field, except `siteAddress` which falls back to `'-'` because it is required locally.

### Line To Allowed Product

| BC Field | Local Field | Rule |
| --- | --- | --- |
| `documentNo` | `tb_bc_blanket_sales_order_lines.documentNo` | BSO header no. |
| `lineNo` | `tb_bc_blanket_sales_order_lines.lineNo` | Required BSO line identity with `documentNo`. |
| `documentNo + lineNo` | `tb_bc_blanket_sales_order_lines` unique key | Idempotent BSO line upsert key. |
| `no` | `tb_bc_blanket_sales_order_lines.itemNo` | BC item no. Used to resolve local Item/ProductMaster. |
| `description`, `description2` | `tb_bc_blanket_sales_order_lines` | Audit/display support. |
| `quantity` | `tb_bc_blanket_sales_order_lines.quantity` | Stored only; not validated in E-Ordering MVP. |
| `length` | `tb_project_bso_line_product.lengthMm` | Stored as allowed length snapshot for SO resolver. |
| `width`, `thickness`, `hollow`, `diameter`, `wiredNonWired`, `panel` | `tb_bc_blanket_sales_order_lines` | Mapping/debug support. |
| `uom`, `uom2nd` | `tb_bc_blanket_sales_order_lines` | UOM snapshot. |
| `outstandingQuantity` | `tb_bc_blanket_sales_order_lines.outstandingQuantity` | Stored only; not displayed/validated in MVP. |
| resolved Item/ProductMaster | `tb_project_allowed_product` | One row per `ProjectId + ProductMasterId`. |
| resolved BSO line | `tb_project_bso_line_product` | Bridge row per active mapped BSO line. |

Duplicate BSO lines for the same ProductMaster and length are allowed. The bridge table preserves line-level identity so SO staging can resolve the actual BSO line deterministically.

## Sync Flow

Manual/scheduled full Project sync pulls BSO headers and lines from BC.

Worker flow:

1. Fetch all BSO pages with `$expand=actJGPBSOLines` by following `@odata.nextLink`.
2. Bulk upsert `tb_bc_blanket_sales_orders` by `no`.
3. Bulk upsert `tb_bc_blanket_sales_order_lines` by `documentNo + lineNo`.
4. Auto-import missing Customers when possible.
5. Bulk load existing Projects, BSO headers/lines, allowed products, and bridge rows.
6. Materialize Projects from valid BSO headers.
7. Materialize allowed products and Project-BSO line mappings from mapped active BSO lines.
8. Preserve local `notes` and existing self-collection settings; overwrite BC-sourced Project fields from BC.
9. Bulk insert anomaly logs into `tb_bc_sync_logs`.
10. After a successful non-empty full pull, mark stale BC headers/lines inactive using `lastSyncedAt < runStartedAt`.
11. Set linked Projects inactive when their BSO header disappears from full sync.
12. Set missing Project-BSO line mappings inactive.

Add/update/missing rules:

- New valid BSO header: create `tb_project` with `externalKey = BC:BSO:{no}` and `status = ACTIVE`.
- New Project creation requires normalized BSO status `IN_PROGRESS`.
- New Project creation is skipped for normalized BSO status `COMPLETED` or unknown status.
- Existing BC-linked Project: update by `externalKey`.
- Existing BC-linked Project `bsoStatus` is updated by import/sync and can become `COMPLETED` while remaining visible.
- Existing Project with same `code` and matching `bcBlanketOrderNo` can be refreshed by the same BSO identity.
- Missing BSO header after full sync: set cached BSO header `isActiveFromBc = false` and linked Project `status = INACTIVE`.
- Missing BSO line after full sync: set cached BSO line and linked Project-BSO line mapping inactive.
- New valid BSO line: create/update allowed product and bridge mapping when Item/ProductMaster mapping is available.
- Selected Project import does not run stale inactive cleanup.

Replace/preserved rules:

- Replace from BC: Project `code`, `bcBlanketOrderNo`, `name`, `CustomerId`, `BcBlanketSalesOrderId`, `siteAddress`, `postalCode`, and `shipToContact`.
- Preserve local-owned: Project `notes` and existing allowed-product self-collection settings.
- Local editable but overwritten by BC on next import/sync: `siteAddress`, `postalCode`, and `shipToContact`.
- Set inactive instead of hard delete for BC-missing Project and BSO line mappings.

Conflict rules:

- Missing/invalid BSO `no`: skip/fail row and write sync log.
- Missing/invalid BSO `projectcode`: skip/fail Project materialization and write sync log.
- Missing Customer: auto-import Customer when possible; otherwise skip/fail Project materialization and write sync log.
- Missing Item/ProductMaster mapping: follow `PROJECT_BSO_SKIP_UNMAPPED_LINES`.
- Duplicate/ambiguous ProductMaster or length mapping: skip/fail affected line according to mapping planner and write sync log.
- BSO `projectcode` conflict with another Project identity: do not merge unrelated Project rows; write conflict log.
- Unknown/unsupported BSO `bsoStatus`: skip new Project materialization and write sync/import log.

BC BSO identity limitation:

- BC `no` is the confirmed BSO business key used for idempotency.
- If BC changes `no`, E-Ordering treats the new `no` as a new external identity.
- Auto-detecting/merging BSO renames is intentionally not supported without a stable confirmed identifier.

## Import Flow

Endpoint:

```http
GET /v1/bc/projects/search
POST /v1/bc/projects/import
GET /v1/bc/projects/import/:jobId/status
```

Search rules:

- `codePrefix`: BC filter `startswith(projectcode, ...)`.
- `bsoNoPrefix`: BC filter `startswith(no, ...)`.
- `projectName`: BC case-insensitive partial filter `projectName eq '@*...*'`.
- `customerNoPrefix`: BC filter `startswith(sellToCustomerNo, ...)`.

Import rules:

- Max 5 selected BSO nos per import request.
- Request handler only enqueues the job; job data stores selected BSO nos, not BC rows.
- Worker fetches selected BSO rows with expanded lines and runs the same Project materialization rules as sync.
- Import is idempotent by `externalKey = BC:BSO:{no}` and can refresh the selected Project.
- Import can create new Projects only for BSO status `IN_PROGRESS`.
- Import skips completed or unknown BSO status when the Project is not already linked locally.
- Import can refresh an existing linked Project and update its local `bsoStatus` to `COMPLETED`.
- Missing Customer can be auto-imported from BC during Project import.
- Missing Item/Product mapping follows `PROJECT_BSO_SKIP_UNMAPPED_LINES`.
- Import status is read from BullMQ/Redis; DB logs are used for anomaly/audit review.

## Admin UI Behavior

Backend:

- `POST /v1/projects`: deprecated, returns 503.
- `DELETE /v1/projects/:id`: deprecated, returns 503.
- `POST /v1/projects/bulk-delete`: deprecated, returns 503.
- `PUT /v1/projects/:id`: active for editable Project fields only.
- `PATCH /v1/projects/:id/allowed-products`: rejects BC-owned Projects.
- `PATCH /v1/projects/:id/allowed-products/self-collection`: active.
- Legacy BSO dropdown endpoint is removed.

Frontend:

- Project Management uses `Import From BC` and `Sync Projects From BC`.
- Project list defaults to BSO Status `IN_PROGRESS` and can filter `IN_PROGRESS` / `COMPLETED`.
- Manual Add Project and delete actions are hidden/unavailable.
- Import From BC shows BSO Status and disables completed/unknown BSO rows for new Project import.
- Edit Project shows BC-owned identity read-only and submits editable Project fields.
- Completed Projects remain visible/selectable as active project context for history.
- Completed active Projects hide/block customer create order and replacement claim entry points.
- `siteAddress`, `postalCode`, and `shipToContact` should show a warning that the next BC import/sync may overwrite them.
- Project detail does not show a standalone BSO section.
- Allowed Products hides source and weight columns.
- Allowed Products expandable line summary shows BSO No, BSO Line No, BC Item No, Length, and Status.

Editable fields:

- Project edit may submit `status`, `siteAddress`, `postalCode`, `shipToContact`, and `notes`.
- `siteAddress`, `postalCode`, and `shipToContact` are BC-sourced for MVP and are overwritten by the next import/sync.
- `notes` is local-owned and preserved by import/sync.
- Allowed-product self-collection remains editable when permission allows it.

Disabled lifecycle:

- FE hides/disables Project create/delete actions for this BC SOT revision.
- BE returns `503` for manual Project create/delete lifecycle endpoints.
- Manual allowed-product add/remove is blocked for BC-owned Projects.

Full sync button:

- Guarded by permission `settings.system_setting.manage`.
- Full `Sync Projects From BC` only enqueues sync; FE does not need to poll completion unless the screen explicitly supports status.

## Idempotency And Keys

External key:

- Local Project idempotency key is `tb_project.externalKey = BC:BSO:{no}`.
- Local BSO reference upsert key is `tb_bc_blanket_sales_orders.no`.
- Local BSO line upsert key is `tb_bc_blanket_sales_order_lines.documentNo + lineNo`.
- Project-BSO bridge uniqueness is scoped by `ProjectId + BcBlanketSalesOrderLineId`.

Resolver order:

1. Match Project by `externalKey = BC:BSO:{no}`.
2. Refresh linked Project fields from the same BSO identity.
3. Create a new Project when no linked Project exists and required Customer/line mapping is valid.
4. Never merge unrelated Projects by name.

Indexes/constraints:

- Keep unique `tb_bc_blanket_sales_orders.no`.
- Keep unique `tb_bc_blanket_sales_order_lines.documentNo + lineNo`.
- Keep unique nullable `tb_project.externalKey`.
- Keep unique `tb_project.code`.
- Keep unique `tb_project_bso_line_product.ProjectId + BcBlanketSalesOrderLineId`.
- Keep resolver index `tb_project_bso_line_product.ProjectId + ProductMasterId + lengthMm + bcBlanketOrderLineNo`.

## Impact To SO Staging

SO thread should treat Project as the BSO source.

Current direction:

- Order header still references `ProjectId`.
- SO staging resolves BSO no from `Project.bcBlanketOrderNo`.
- SO staging resolves BSO line from active `tb_project_bso_line_product`.
- SO staging confirm requires the Project BSO to remain orderable. Backend validates local `Project.bsoStatus` and checks current BC BSO status realtime before creating the outbox.
- `tb_order_item` BSO snapshot fields remain useful for audit/reconcile.
- Customer-facing order UI must not expose BSO or BC technical details.

Detailed SO staging behavior and runtime findings live in:

- `../features/so-staging.md`
- `../metadata/bc-so-staging-runtime-findings.md`

## Feature Flag

```env
PROJECT_BSO_SKIP_UNMAPPED_LINES=true
```

Rules:

- `true`: skip BSO lines that cannot map to local Item/ProductMaster.
- `false`: fail Project import/sync when selected BSO lines cannot be mapped.

MVP recommendation is `true` for resilient Project materialization while Item sync/import is still being stabilized.

## Performance Notes

- Job payload must stay small; do not put BC rows in Redis job data.
- Worker must use set-based/chunked DB reads/writes.
- Do not query or mutate one Project, allowed product, or BSO line at a time.
- Keep indexes scoped to confirmed query paths.
- Do not add status, dimension, price, quantity, or broad raw-payload indexes until a real query path needs them.

## Assumptions

- BSO `no` is stable as the Project import/idempotency key.
- BSO `projectcode` is required and stable enough to use as local Project Code for MVP.
- BSO line `documentNo + lineNo` is stable.
- BSO status controls transaction availability; completed BSO-backed Projects remain visible but are not orderable.
- Missing BSO from full sync means inactive locally.
- Missing BSO line from full sync means inactive mapping locally.
- Customer auto-import during Project import/sync is acceptable for MVP.
- Missing Item/Product lines may be skipped when `PROJECT_BSO_SKIP_UNMAPPED_LINES=true`.
- Default auto-created Project falls back to `siteAddress = '-'` when BC `shipToAddress2` is empty; `postalCode`, `shipToContact`, and `notes` can be null.
- Duplicate BSO lines for the same ProductMaster and length are allowed.

## Todo

- No active BSO-as-Project implementation todo in this thread.
- SO-specific cleanup and staging behavior are tracked in the SO documents/thread.
- Production hardening waits for client confirmation on deletion semantics, allocation refinements, and incremental sync capability.

## Open Questions

- Are there future BC BSO statuses beyond `In Progress` and `Completed` that should map to orderable/non-orderable states?
- Does BC expose a reliable modified timestamp for future incremental BSO sync?
- Does a BSO line change update the header modified timestamp?
- Does deleted/cancelled BSO data disappear from API response or appear with a status?
- Should selected Project import eventually support re-import/refresh?
- Should Project `status` remain manually editable for BC-owned Projects long term?
- Should BSO line inactive immediately affect draft order edits?

## Testing

Manual E2E smoke:

- `../testing/project/bso-as-project-e2e-smoke-test.md`

BC direct smoke:

- `../http/bc-bso.http`

BSO status smoke:

- Search/import an `In Progress` BSO and confirm a new Project can be created with `Project.bsoStatus = IN_PROGRESS`.
- Search/import a `Completed` BSO that is not linked locally and confirm FE disables selection and worker skips creation if called directly.
- Run sync after a linked BSO changes from `In Progress` to `Completed` and confirm the Project remains visible with `Project.bsoStatus = COMPLETED`.
- Confirm completed Project hides/blocks customer create order and replacement claim entry points.
- Confirm backend rejects direct order create/update, allow-customer-edit, replacement claim create, and order confirm for completed/unknown BSO status.
