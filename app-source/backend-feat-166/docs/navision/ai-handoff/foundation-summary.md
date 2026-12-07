# Foundation Summary

This guide describes shared BC integration infrastructure, company routing, queue ownership and scheduling. Domain-specific business rules and implementation details belong to their respective feature guides.

## Current Status

- Backend foundation F1-F4 is implemented.
- Worker foundation W1-W3 is implemented.
- Backend and Worker are separate repositories and separate deployment units.
- Do not rebuild the foundation. Audit the existing code and continue from it.
- New BC integration tables must use `tb_bc_...` naming.

## BC Company Routing

Current MVP uses explicit domain-based BC company routing:

- Sales company (`BC_SALES_COMPANY_ID`, JOE Green Marketing Pte Ltd): Customer, Item, Item UOM, BSO, BSO-as-Project, and SO staging.
- Production company (`BC_PRODUCTION_COMPANY_ID`, JOE Green Precast Sdn Bhd): Released Production Order, Resource, and Production Entry.

`BC_COMPANY_ID` is intentionally not used. Company IDs are not stored in local reference tables for MVP; each table is treated as sourced from its assigned company. Set `BC_API_CALL_LOG_ENABLED=true` to log every BC HTTP call as `[BC_API_CALL]` with `method`, `url`, `baseURL`, `bcCompanyRole`, and `bcCompanyId`.

## Backend Foundation

Repository:

```text
D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping
```

Implemented:

- BC env/config foundation:
  - `src/config/EnvConfig.ts`
  - `src/config/BcIntegrationConfig.ts`
- BC OAuth/API client foundation:
  - `src/helpers/bc/BcAuthClient.ts`
  - `src/helpers/bc/BcApiClient.ts`
  - `src/helpers/bc/BcTokenCache.ts`
  - `src/helpers/bc/BcIntegrationError.ts`
- Redis token cache key:
  - `bc:oauth:token:{appRole}:{tenantId}:{clientId}:{environment}`
- Queue foundation:
  - `BC_MASTER_PULL_SYNC`
  - `BC_BSO_PULL_SYNC`
  - `BC_RESOURCE_PULL_SYNC`
  - `BC_PROD_ORDER_PULL_SYNC` (retired execution; compatibility/history only)
  - `BC_PUSH_OUTBOX`
- Outbox foundation:
  - migration `migrations/20260709000001-create-tb_bc_integration_outbox.js`
  - model `src/models/BcIntegrationOutboxModel.ts`
  - constants `BC_INTEGRATION_OUTBOX` in `src/constants/AppConstants.ts`

Validation already confirmed by user:

- Backend type-check passes.
- Backend migration passes.

## Worker Foundation

Repository:

```text
D:\Work\Nusantech\JoeGreen\QR\integration
```

Implemented:

- Worker BC config:
  - `src/config/index.ts`
  - `BC_APP_ROLE=worker`
  - BC queue concurrency envs
- Worker BC OAuth/API client:
  - `src/services/bc/bcAuth.service.ts`
  - `src/services/bc/bcApi.service.ts`
  - `src/services/bc/bcTokenCache.service.ts`
  - `src/services/bc/bc.error.ts`
- Worker queue and handler foundation:
  - `BC_MASTER_PULL_SYNC`
  - `BC_BSO_PULL_SYNC`
  - `BC_RESOURCE_PULL_SYNC`
  - `BC_PROD_ORDER_PULL_SYNC` (retired execution; compatibility/history only)
  - `BC_PUSH_OUTBOX`
- Active queue dispatchers:
  - `src/handlers/bc/bcPullSync.handler.ts`
  - `src/handlers/bc/bcPushOutbox.handler.ts`

Validation already confirmed by user:

- Worker type-check passes.

## Current Queue Contract

| Queue | Responsibility |
| --- | --- |
| BC_MASTER_PULL_SYNC | Customer and Item/Item UOM reference synchronization |
| BC_BSO_PULL_SYNC | BSO header/line synchronization |
| BC_RESOURCE_PULL_SYNC | Standalone Resource synchronization; [Yard/Resource guide](../../production-planning/yard-configuration.md) owns payload, candidate grouping, atomic publication and deployment cutover |
| BC_PROD_ORDER_PULL_SYNC | Retired full pull; history and shared targeted-readback helpers retained |
| BC_PUSH_OUTBOX | Existing BC write outbox processing |

## Table Naming

Use `tb_bc_...` for all new BC integration tables.

Examples:

```text
tb_bc_customers
tb_bc_items
tb_bc_item_uoms
tb_bc_blanket_sales_orders
tb_bc_blanket_sales_order_lines
tb_bc_released_prod_orders
tb_bc_released_prod_order_lines
tb_bc_integration_outbox
```

### Pull Master Data

Queue:

```text
BC_MASTER_PULL_SYNC
```

Job data:

```json
{ "syncDomain": "CUSTOMER", "triggerType": "MANUAL", "triggeredByAccountId": "..." }
{ "syncDomain": "ITEM", "triggerType": "MANUAL", "triggeredByAccountId": "..." }
```

Allowed MVP domains:

- `CUSTOMER`
- `ITEM`

Notes:

- `ITEM` includes Item UOM.
- `RESOURCE` is not an MVP master sync domain.
- `LOCATION` is deferred.

### Pull BSO

Queue:

```text
BC_BSO_PULL_SYNC
```

Job data:

```json
{ "triggerType": "MANUAL", "triggeredByAccountId": "..." }
```

### Retired Pull Released Production Order

Historical queue contract only: full pull producer/scheduler/retry and consumer execution are disabled. Do not enqueue it; retain source for shared readback dependencies. Current Resource payload/target/run linkage is owned by the Yard guide.

```text
BC_PROD_ORDER_PULL_SYNC
```

Job data:

```json
{ "triggerType": "MANUAL", "triggeredByAccountId": "..." }
```

The retained historical handler synchronized both Released Production Order references and Resources. It is no longer registered for consumption. Current Resources use BC_RESOURCE_PULL_SYNC, not BC_MASTER_PULL_SYNC; current payload and publication behavior belong to the Yard guide.

### Push Outbox

Queue:

```text
BC_PUSH_OUTBOX
```

Job data:

```json
{ "outboxId": 123, "triggerType": "OUTBOX_RETRY" }
```

Do not put full request/response payloads in Redis jobs. Store payloads in DB.

## Scheduler Status

Implemented pull schedulers are registered from backend startup.

Current daily order:

- Customer: `BC_MASTER_PULL_SYNC` / `CUSTOMER`, `01:00` Asia/Singapore.
- Item + Item UOM: `BC_MASTER_PULL_SYNC` / `ITEM`, `01:30` Asia/Singapore.
- BSO as Project: `BC_BSO_PULL_SYNC`, `02:30` Asia/Singapore.
- Resource: BC_RESOURCE_PULL_SYNC, default 03:00 Asia/Singapore; full PO Pull daily scheduler is retired and its persisted definition must be removed at cutover.

`BC_PUSH_OUTBOX` has no scheduler; it is event/manual retry driven.

## Historical Smoke Notes

- Customer endpoint is confirmed:
  - `GET /actJGPCustomers`
  - key: `no`
  - pagination works with `@odata.nextLink`
- For VS Code REST Client, manually paste `@odata.nextLink` when testing next page because JSON properties starting with `@` can be unreliable as request variables.
- Item endpoint is confirmed:
  - `GET /actJGPItems`
  - key: `no`
- Item UOM endpoint is confirmed:
  - `GET /actJGPItemUOMs`
  - key: `itemNo + code`
- Item UOM smoke found at least one invalid-looking row with empty `itemNo` and `code`. Entity implementation should skip or mark invalid rows where required key fields are empty.

## Deferred Decisions

- Inventory Balance endpoint is not confirmed.
- Sales Order update/cancel is not confirmed.
- SO staging current behavior lives in `../features/so-staging.md`.
- SO process can return an SO No. string, but production-grade success still needs staging row and Sales Order readback verification.
- BSO is Project for the current MVP; see `../features/bso-as-project.md`.
- Production Output behavior is implemented and documented in `../features/production-output.md`: Stock In creates a Production Entry outbox only for BC-complete QR mapping when `BC_PRODUCTION_OUTPUT_PUSH_ENABLED=true`.
- Valid `locationCode + actualResourceCode` combinations and safe recovery after ambiguous Production Entry writes remain pending.
