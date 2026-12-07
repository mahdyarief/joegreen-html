# Customer BC Sync

Last updated: 2026-08-19

## Purpose

This document is the current source of truth for the JoeGreen E-Ordering Customer Business Central (BC) sync/import feature.

Use this file for:

- AI handoff when a thread needs current Customer BC context.
- Human review of Customer sync/import behavior.
- Backend, worker, and FE alignment before changing Customer master data behavior.

Historical Customer handoff, contract, mapping, and implementation-plan docs are superseded by this file unless they are explicitly kept as implementation history.

## Current Business Rule

Business Central is the source of truth for Customer master data.

- BC `no` is the E-Ordering Customer No. It is stored in `tb_customer.registrationNumber`.
- BC `gstUEN` is the E-Ordering Business Registration No. It is stored in `tb_customer.businessRegistrationNumber`.
- BC `businessRegistrationNumber` is raw/audit only and is no longer mapped to local Business Registration No.
- Customer create/delete/restore lifecycle from Admin is unavailable and returns `503`.
- BC-owned customer fields are read-only in Admin.
- Admin can only edit local-owned fields: `status` and `otherDetails`.
- Full sync creates new BC customers, updates existing BC-linked customers, and sets stale BC-linked customers to `INACTIVE`.
- Manual import lets Admin search BC and import up to 5 selected customers without waiting for the full sync.
- Re-sync preserves local `status` and `otherDetails`; all BC-owned fields follow BC, including blank/null values.
- Print Order keeps the visible label `Registration Number`, but the value comes from `tb_customer.businessRegistrationNumber`, not Customer No.

## BC API

Customer data is read from the BC Sales/Master company.

```http
GET /api/appCentric/actJGP/v2.0/companies({BC_SALES_COMPANY_ID})/actJGPCustomers
```

Confirmed fields:

| Field | Type | Max Length | Nullable | Usage |
| --- | --- | ---: | --- | --- |
| `id` | `Edm.Guid` | - | yes | Nullable BC GUID; audit only, not idempotency key. |
| `no` | `Edm.String` | 20 | no | BC Customer No.; primary BC business key. |
| `name` | `Edm.String` | 100 | yes | Customer/company name. |
| `salespersonCode` | `Edm.String` | 20 | yes | Raw payload only. |
| `address` | `Edm.String` | 100 | yes | Address line 1. |
| `address2` | `Edm.String` | 50 | yes | Address line 2. |
| `countryRegionCode` | `Edm.String` | 10 | yes | Raw payload only. |
| `city` | `Edm.String` | 30 | yes | Raw payload only. |
| `county` | `Edm.String` | 30 | yes | Raw payload only. |
| `postCode` | `Edm.String` | 20 | yes | Postal code. |
| `phoneNo` | `Edm.String` | 30 | yes | Phone number. |
| `email` | `Edm.String` | 80 | yes | Customer email. |
| `businessRegistrationNumber` | `Edm.String` | 50 | yes | Old BC BRN field; raw/audit only. |
| `gstUEN` | `Edm.String` | 20 | yes | Source for local Business Registration No. |
| `taxIdentificationNumber` | `Edm.String` | 30 | yes | Raw payload only. |
| `currencyCode` | `Edm.String` | 10 | yes | Raw payload only. |
| `paymentTermsCode` | `Edm.String` | 10 | yes | Raw payload only. |

Search rules used by E-Ordering:

- Customer No.: `startswith(no, '<value>')`.
- Customer Name: `name eq '@*<value>*'` for BC case-insensitive partial search.
- Business Registration No.: `gstUEN eq '@*<value>*'` for BC case-insensitive partial search.

## E-Ordering API

Sync endpoints:

```http
POST /v1/bc/master-sync/customers
GET /v1/bc/master-sync/customers/status
```

Import endpoints:

```http
GET /v1/bc/customers/search
POST /v1/bc/customers/import
GET /v1/bc/customers/import/:jobId/status
```

Admin Customer endpoints:

| Endpoint | Status | Behavior |
| --- | --- | --- |
| `GET /v1/customer` | Active | Customer list. |
| `GET /v1/customer/:id` | Active | Customer detail. |
| `POST /v1/customer` | Deprecated/currently unavailable | Returns `503`; manual create is disabled because Customer is BC SOT. |
| `PATCH /v1/customer/:id` | Active with restricted fields | Only accepts `status` and `otherDetails`; other fields return `400`. |
| `DELETE /v1/customer/:id` | Deprecated/currently unavailable | Returns `503`; manual delete is disabled because Customer is BC SOT. |
| `POST /v1/customer/bulk-delete` | Deprecated/currently unavailable | Returns `503`; manual bulk delete is disabled because Customer is BC SOT. |
| `POST /v1/customer/:id/restore` | Deprecated/currently unavailable | Returns `503`; manual restore is disabled because Customer is BC SOT. |
| `POST /v1/customer/bulk-restore` | Deprecated/currently unavailable | Returns `503`; manual bulk restore is disabled because Customer is BC SOT. |

Customer lifecycle endpoints are kept in the API for legacy contract visibility, but are currently unavailable. Swagger keeps the legacy success response shape and documents the actual `503` response.

## Local Storage

### `tb_customer`

Local Customer master.

Important columns:

- `registrationNumber`: BC `no`; UI wording is `Customer No.`; unique.
- `businessRegistrationNumber`: BC `gstUEN`; nullable, non-unique, read-only; local length 50.
- `company`: BC `name`; local length 150; unique in current schema.
- `name`: BC `name`; local length 120.
- `email`: BC `email`; nullable; local length 254.
- `phone`: BC `phoneNo`; nullable; local length 30.
- `postalCode`: BC `postCode`; nullable; local length 20.
- `fullAddress`: combined BC `address + address2`; nullable; local length 500.
- `status`: local lifecycle; preserved on update; new BC-created rows default to `ACTIVE`.
- `otherDetails`: local-owned notes; preserved by sync/import.
- `externalKey`: nullable unique idempotency key; format `BC:CUSTOMER:{no}`.

### `tb_bc_customers`

Local BC reference cache and raw audit source.

Keep:

- `id`
- `no`
- `bcId`
- `name`
- `address`
- `address2`
- `postCode`
- `phoneNo`
- `email`
- `rawPayload`
- `lastSyncedAt`
- timestamps

Raw payload keeps BC fields that are not normalized for Customer MVP, including `gstUEN`, old `businessRegistrationNumber`, `currencyCode`, and `paymentTermsCode`.

### `tb_bc_sync_logs`

Generic sync/import anomaly log.

Important columns:

- `entityType`: `CUSTOMER`.
- `externalKey`: example `BC:CUSTOMER:C-001`.
- `externalNo`: BC customer `no`.
- `status`: `SYNCED`, `MERGED`, `CONFLICT`, `FAILED`, or `SKIPPED`.
- `reasonCode`: machine-readable reason.
- `message`: sanitized human-readable detail.
- `localEntityId`: linked local customer id when available.

Row-level success logs are suppressed by default for large resyncs. Warning/anomaly logs such as company duplicate suffix are still persisted.

## Field Mapping

| BC Field | Local Field | Rule |
| --- | --- | --- |
| `no` | `tb_customer.registrationNumber` | Replace from BC. Required BC key. |
| `no` | `tb_customer.externalKey` | `BC:CUSTOMER:{no}`. |
| `id` | `tb_bc_customers.bcId` | Audit only; nullable. |
| `name` | `tb_customer.company`, `tb_customer.name` | Replace from BC; fallback to `Customer {no}` when empty. |
| `address + address2` | `tb_customer.fullAddress` | Replace from BC; join non-empty lines. |
| `postCode` | `tb_customer.postalCode` | Replace from BC. |
| `phoneNo` | `tb_customer.phone` | Replace from BC. |
| `email` | `tb_customer.email` | Replace from BC; nullable. |
| `gstUEN` | `tb_customer.businessRegistrationNumber` | Replace from BC; nullable and non-unique. |
| `businessRegistrationNumber` | `tb_bc_customers.rawPayload` | Raw/audit only. |
| `currencyCode` | `tb_bc_customers.rawPayload` | Raw/audit only. |
| `paymentTermsCode` | `tb_bc_customers.rawPayload` | Raw/audit only. |
| - | `tb_customer.status` | Preserved on update; new BC-created rows default to `ACTIVE`. |
| - | `tb_customer.otherDetails` | Preserved. |

BC-owned nullable fields follow BC as the source of truth. If BC sends null/blank on a later sync, E-Ordering also becomes null/blank for that mapped field.

## Sync Flow

Manual/scheduled full Customer sync pulls Customers from BC.

Worker flow:

1. Fetch all BC Customer pages by following `@odata.nextLink`.
2. Bulk upsert `tb_bc_customers` by `no`.
3. Bulk load candidate `tb_customer` rows by `externalKey`, `registrationNumber`, and `company`.
4. Create or update `tb_customer` in chunks.
5. Preserve `status` and `otherDetails`; overwrite BC-owned fields from BC.
6. Bulk insert anomaly logs into `tb_bc_sync_logs`.
7. After a successful non-empty full pull, set stale BC-linked local customers to `INACTIVE`.

Add/update/missing rules:

- New BC customer: create `tb_customer` with `externalKey = BC:CUSTOMER:{no}` and `status = ACTIVE`.
- Existing BC-linked customer: update by `externalKey`.
- Existing manual customer with same `registrationNumber` and `externalKey IS NULL`: merge/adopt and attach `externalKey`.
- Missing from BC after full sync: set BC-linked local customer `status = INACTIVE`.
- Manual import does not run stale inactive cleanup.
- Existing inactive customers stay inactive if BC returns them again because status is preserved.

Conflict rules:

- Missing/invalid BC `no`: skip or fail row and write sync log.
- `registrationNumber` conflict with another row: do not suffix, do not overwrite, write `CONFLICT`.
- Duplicate `company`: suffix the BC-created/updated company value so sync can continue and write an anomaly log.
- Do not merge by company name.

BC `no` rename limitation:

- BC `id` is nullable, while `no` is the confirmed non-null key.
- If BC changes `no`, E-Ordering treats the new `no` as a new external identity unless it can safely adopt a manual row by `registrationNumber`.
- Auto-detecting/merging renames is intentionally not supported without a stable non-null identifier.

## Import Flow

Frontend uses `Import From BC` in the Customer list.

Search behavior:

- UI uses a modal with optional `Customer No.`, `Customer Name`, and `Business Registration No.` fields.
- Search runs only when the user clicks `Search`.
- FE calls BE; FE never calls BC directly and never receives BC credentials.
- BE searches BC synchronously and returns BC rows plus local import status.
- Search result status:
  - `New`: BC customer does not exist in E-Ordering yet and can be selected.
  - `Imported`: BC customer is already linked in E-Ordering and cannot be selected again.

Import rules:

- Max 5 selected customers per action.
- One request creates one batch job in queue `BC_CUSTOMER_IMPORT`.
- Worker fetches selected BC customers and runs the same Customer materialization rules as sync.
- Import is idempotent by `externalKey`.
- FE wording should say `Importing`, `Imported`, and `Import failed`; avoid user-facing `queued` wording.

Status polling:

- FE polls `GET /v1/bc/customers/import/:jobId/status` every 5 seconds for up to 60 seconds.
- Status endpoint reads BullMQ/Redis job state.
- DB is only a fallback after job retention and for local imported status during search.
- If polling times out, show `Still processing`; the worker job continues.

Debug mode:

- FE debug sandbox is enabled by `VITE_BC_CUSTOMER_IMPORT_DEBUG_ENABLED=true`.
- When enabled, the modal shows a `Debug` toggle and scenario selector.
- Debug search/import/status uses local dummy data only; it does not call BE, BC, Redis, or DB.

## Admin UI Behavior

Customer list:

- Shows `Sync From BC`.
- Shows `Import From BC`.
- Does not show Customer source badges/columns.

Customer detail/edit:

- Show `registrationNumber` as `Customer No.`.
- Show `businessRegistrationNumber` as `Business Registration No.`.
- Keep BC-owned fields read-only.
- Editable fields are `status` and `otherDetails`.

Create/delete/restore:

- FE hides/disables Customer create/delete for this BC SOT revision.
- BE returns `503` for manual create/delete/restore lifecycle endpoints.
- No Customer Admin lifecycle env flag is used.

Full sync button:

- Guarded by permission `settings.system_setting.manage`.
- Disabled while enqueue is pending, while Redis/BullMQ status says CUSTOMER job is `waiting` or `active`, and during a 30-second local success cooldown after enqueue success.
- `delayed` scheduler jobs are counted in status response but do not disable the manual sync button.
- Full `Sync From BC` does not poll completion.

Backend update guard:

- `PATCH /v1/customer/:id` accepts only `status` and `otherDetails`.
- Sending BC-owned fields such as `registrationNumber`, `businessRegistrationNumber`, `company`, `name`, `email`, `phone`, `postalCode`, or `fullAddress` returns `400`.

## Idempotency And Keys

External key:

- Local Customer idempotency key is `tb_customer.externalKey = BC:CUSTOMER:{no}`.
- Manual customers keep `externalKey = NULL`.
- MySQL 8 allows multiple `NULL` values in a unique index, so nullable unique `externalKey` is safe for manual customers.

Merge rule:

1. Match by `externalKey`.
2. If not found, adopt manual row by `registrationNumber = no AND externalKey IS NULL`.
3. If not found, create new local customer.
4. Never merge by company name.

Indexes/constraints:

- Keep unique `tb_customer.registrationNumber`.
- Keep unique `tb_customer.company`.
- Keep unique nullable `tb_customer.externalKey`.
- Do not add a unique index to `tb_customer.businessRegistrationNumber`.
- Keep unique `tb_bc_customers.no`.
- Suggested sync log indexes: `entityType + externalKey`, `entityType + status`, `createdAt`.

## Performance Notes

- Job payload must stay small; do not put BC rows in Redis job data.
- Worker must use set-based/chunked DB reads/writes.
- Do not query or mutate one customer at a time.
- Full pull follows BC `@odata.nextLink`; do not rebuild skip tokens manually.
- Customer pull page size and DB write chunk size are worker-env configurable with default `500`:
  - `BC_CUSTOMER_PULL_SYNC_PAGE_SIZE`
  - `BC_CUSTOMER_PULL_SYNC_CHUNK_SIZE`
- Keep defaults at 500 unless UAT/prod volume shows MySQL packet/buffer pressure; lower to 300/200 through env if needed.
- Manual import is capped at 5 customers per action.
- Stale inactive lifecycle runs once after a successful non-empty full pull, not per page.

## Assumptions

- BC `no` is stable enough to be the Customer import/idempotency key.
- Customer source of truth stays BC/Navision.
- Missing BC-linked customer after a successful non-empty full pull means inactive locally.
- Admin create/delete/restore lifecycle stays unavailable for this BC SOT revision.
- Local `status` remains manually editable and must not be overwritten by sync/import.
- Local `otherDetails` remains E-Ordering-owned and must not be overwritten by sync/import.
- BC `gstUEN` remains the source for local Business Registration No.

## Todo

- Alerting/observability for failed jobs and retry exhaustion.
- Final production scheduler frequency/ops policy.
- Optional large-volume tuning after UAT/prod evidence; page/chunk env defaults are already available.

## Open Questions

- Future local-only cleanup policy for old E-Ordering customers that are not BC-linked.

## Implementation Pointers

Use this as a quick map before auditing code. Keep detailed Customer BC business rules in this document.

| Area | Purpose | Files |
| --- | --- | --- |
| Backend API | Exposes Customer list/detail/update, unavailable lifecycle endpoints, BC Customer search, selected import, full sync enqueue, and status endpoints. | `src/controllers/api/CustomerController.ts`, `src/controllers/api/BcIntegrationController.ts`, `src/routes/v1/CustomerRouter.ts`, `src/routes/v1/BcIntegrationRouter.ts` |
| Backend Customer domain | Customer model/schema, list/search response shape, restricted update fields, and delete guards for legacy/manual lifecycle paths. | `src/models/CustomerModel.ts`, `src/schemas/CustomerSchema.ts`, `src/usecases/customer/*`, `src/usecases/customer/helpers/CustomerDeleteGuardHelper.ts` |
| Backend BC Customer use cases | Enqueue full Customer sync and selected Customer import; read BullMQ/run status; search BC Customers defensively. | `src/usecases/bcIntegration/customer/*` |
| Backend BC reference/log models | Local BC Customer raw cache and row-level sync/import anomaly logs. | `src/models/BcCustomerModel.ts`, `src/models/BcSyncLogModel.ts`, `src/models/BcIntegrationRunModel.ts` |
| Backend queue/config | Queue payload contract, deduplication, and env-driven BC config/client setup. | `src/jobs/BcPullSyncJob.ts`, `src/queues/QueueDeduplication.ts`, `src/config/BcIntegrationConfig.ts`, `src/helpers/bc/*` |
| Backend migrations | Customer BC idempotency key, BC Customer cache, Business Registration No., sync logs, and run-level Log Center tables. | `migrations/20260709000002-alter-tb_customer-for-bc-sync.js`, `migrations/20260709000003-create-tb_bc_customers.js`, `migrations/20260709000004-create-tb_bc_sync_logs.js`, `migrations/20260713000001-add-business-registration-number-to-tb_customer.js`, `migrations/20260717000001-create-tb_bc_integration_runs.js`, `migrations/20260717000002-add-run-id-to-tb_bc_sync_logs.js` |
| Backend tests | Search, enqueue, status, Customer update/lifecycle, and delete-guard regression coverage. | `tests/unit/usecases/bcIntegration/*Customer*.test.ts`, `tests/unit/helpers/customer/customerDeleteGuardHelper.test.ts`, `tests/integration/usecases/customer/customer.test.ts` |
| Worker entry points | BullMQ selected import and full Customer sync dispatch. | `src/handlers/bc/bcPullSync.handler.ts`, `src/handlers/bc/bcCustomerImport.handler.ts`, `src/handlers/bc/customerPullSync/index.ts` |
| Worker sync internals | BC payload normalization, merge planner, set-based DB apply, stale inactive lifecycle, and shared types. | `src/handlers/bc/customerPullSync/helpers.ts`, `src/handlers/bc/customerPullSync/planner.ts`, `src/handlers/bc/customerPullSync/db.ts`, `src/handlers/bc/customerPullSync/handler.ts`, `src/handlers/bc/customerPullSync/types.ts` |
| Worker constants/config | Sync domain, reason/status vocabulary, queue concurrency, page/chunk settings, logging settings, and BC client setup. | `src/constants/BcIntegrationConstants.ts`, `src/config/index.ts`, `src/services/bc/*` |
| Worker tests | Customer payload normalization, planner, DB apply, full sync/import handler, and master pull dispatch coverage. | `tests/unit/handler/bc/customerPullSync/*.test.ts`, `tests/unit/handler/bc/bcCustomerImport.handler.test.ts`, `tests/unit/handler/bc/bcPullSync.handler.test.ts` |
| FE Customer UI | Customer list, Sync From BC action, Import From BC modal, detail/edit behavior, and disabled create/delete/restore UX. | `app/routes/_dashboard.master-data.customer-management._index/*`, `app/routes/_dashboard.master-data.customer-management.$id._index/*`, `app/routes/_dashboard.master-data.customer-management.$id.edit._index/*`, `app/routes/_dashboard.master-data.customer-management.add/*` |
| FE query/API layer | Customer list queries, BC Customer search/import/status calls, and generated SDK types. | `app/queries/customers.ts`, `app/queries/bc-integration.ts`, `app/sdk/api/customer-api.ts`, `app/sdk/api/bc-integration-api.ts`, `app/sdk/model/*customer*`, `app/sdk/model/*bc-customers*` |

## Testing

Manual FE smoke:

- `../testing/customer/customer-bc-sync-fe-smoke-test.md`

BC direct smoke:

- `../http/bc-customer.http`

Manual SQL helper:

- `../testing/customer/delete-import-test-customers.sql.txt`
