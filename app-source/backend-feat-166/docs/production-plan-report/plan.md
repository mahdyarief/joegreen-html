# Production Plan Report — Backend Plan

Status: **Approved general plan → BE implementation plan** (2026-11-23)
Size: **L** (new columns, new endpoints, new permission, stock-in/undo guards, SO counter writer)
FE counterpart: `fe-feat-166/docs/production-plan-report/plan.md`

## 1. Goal

A new **Production Plan Report** menu monitors, for every PROCESSED Production Planning,
how many planned bundles were produced and stocked in. Monitoring is per **Lane**:

- Lane stock-in = planned → lane is **Completed**.
- Lane stock-in < planned → lane stays **On Checking** until a user runs **Validate**
  with a note. Validate is irreversible: the missing bundles become a recorded gap,
  their PCS return to the Sales Order line, and the lane becomes **Not Completed**.

Impact: the returned gap PCS make the SO line selectable again in Create Production Plan
with exactly the remaining quantity to re-produce.

The report replaces the old **Stock Report** (QR-batch based). Legacy QR batches are not
shown in the new report.

## 2. Current state (evidence)

| Area | Fact | Evidence |
| --- | --- | --- |
| SO counter | `tb_order_item.qtyProductionPlanned` (server-owned), remaining = `quantity - qtyProductionPlanned` | `src/models/OrderItemModel.ts:167` |
| Planning write | Process increments `qtyProductionPlanned` with a guarded CASE update | `src/usecases/productionPlanning/PlanningWritePersistence.ts:294` |
| Planning graph | Planning → Source (SO / WITHOUT_SO / EXTRA) → Lane → PO → PO Line (`ProductionPlanningLaneId`, `ProductionPlanningSourceId`) → Bundle | `src/models/ProductionPlanning*Model.ts` |
| Bundle code | Assigned only on Process: `P-{itemCode}-{seq}`, unique index | `PlanningSequence.ts:164`, migration `20261120000006` |
| PROCESSED immutability | Update/Delete only allowed for DRAFT | `DeleteProductionPlanningUseCase.ts:45`, `UpdateProductionPlanningUseCase.ts:78` |
| Stock-in | Scans `tb_qr_bundle` (QR Batch); per-bundle FAILED reasons; locks bundles `FOR UPDATE` | `src/usecases/stockMovement/StockInUseCase.ts:24-31,177-182` |
| Stock-in milestone rule | Normal original BATCH IN movement, not undone; INVALID bundles excluded | `src/usecases/qrBatch/helpers/QrBatchProgressQueryHelper.ts` |
| Undo | Blockers via `STOCK_MOVEMENT.UNDO_BLOCKER`; locks bundles/batches | `UndoStockMovementUseCase.ts:87-131`, `AppConstants.ts:793` |
| Stock Report | `/v1/stock-reports/summary`, `/v1/stock-reports/batches`, permission `inventory.stock_report.read` | `docs/production-planning/README.md`, `src/routes/v1/StockReportRouter.ts` |
| Missing link | No FK between `tb_production_planning_bundle` and `tb_qr_bundle`; QR generation from planning is being built in another branch | grep: no usage in `usecases/stockMovement`, `usecases/qrBatch` |
| Index gap | `tb_production_planning` has no index on `status`/`productionDueDate` | migration `20261120000001` |

## 3. Decisions (locked with owner)

| # | Decision |
| --- | --- |
| D1 | QR generation from planning is delivered elsewhere. **Assumption:** `tb_qr_bundle.bundleCode = tb_production_planning_bundle.bundleCode` (both unique/indexed). **Must be verified when implementing**; if the other branch adds an FK (e.g. `tb_qr_bundle.ProductionPlanningBundleId`), join on the FK instead. Isolate the join in one helper. |
| D2 | List per Production Planning; detail per Lane; each lane lists its SO rows (planned vs stock-in bundles). |
| D3 | Validate is **per Lane**, allowed any time while lane stock-in < planned **and** stock-in > 0. |
| D4 | Note = free text, required. |
| D5 | Only the gap quantity returns to the SO (`qtyProductionPlanned -= gapPcs`). WITHOUT_SO/EXTRA sources only record the gap. |
| D6 | Gap granularity = whole bundle. |
| D7 | After Validate, stock-in of any bundle of that lane is **rejected**: "Production plan for this lane has been validated". |
| D8 | Lane status: `ON_CHECKING`, `COMPLETED`, `NOT_COMPLETED`. Planning status: `ON_CHECKING` (any lane on checking) → else `FULL_STOCK_IN` (all completed) → else `PARTIAL_STOCK_IN`. No "In Progress". |
| D9 | Validate cannot be undone; FE shows an irreversible warning. |
| D10 | Undo of a stock-in whose bundle belongs to a validated lane is **blocked**. Undo before validation is allowed; the bundle returns to `QR_GENERATED` and a Completed lane falls back to On Checking. |
| D11 | New permissions `inventory.production_plan_report.read` and `inventory.production_plan_report.validate` (validate implies read). |
| D12 | Report filter = Production Planning **due date** range. Percentage = 2 decimals, `null` when planned = 0. |
| D13 | Stock-out is not part of this report. Local only, no BC. |
| D14 | Old Stock Report is retired from the FE. BE `/v1/stock-reports/*` is marked `deprecated` in Swagger in this PR and removed in a follow-up after the FE PR is deployed (BE merges first; avoids breaking a live FE). |

## 4. Data model (migrations)

### 4.1 `tb_production_planning_lane` — add validation snapshot
| Column | Type | Note |
| --- | --- | --- |
| `stockInValidatedAt` | DATETIME NULL | non-null ⇒ lane is NOT_COMPLETED (immutable) |
| `StockInValidatedByAccountId` | CHAR(36) NULL | FK `tb_account` |
| `stockInValidationNote` | VARCHAR(1000) NULL | trimmed, 1..1000 chars |
| `gapBundles` | INT UNSIGNED NULL | snapshot at validation |
| `gapPcs` | INT UNSIGNED NULL | snapshot at validation |

### 4.2 `tb_production_planning_bundle` — add gap marker
| Column | Type | Note |
| --- | --- | --- |
| `stockInGapAt` | DATETIME NULL | set for each bundle without stock-in at validation time |

### 4.3 Index
- `tb_production_planning (status, productionDueDate, id)` — list/summary range filter.

Down migrations drop the columns/index. Existing rows stay NULL (= not validated). Update
`ProductionPlanningLaneModel.ts`, `ProductionPlanningBundleModel.ts`, `ddl.txt`.

## 5. Status & count rules

Per lane `L` (only bundles with non-null `bundleCode`, i.e. PROCESSED plannings):

- `plannedBundles` = count of planning bundles in lane; `plannedPcs` = Σ `piecesCount`.
- `stockInBundles` = planning bundles whose matching QR bundle is valid (not INVALID) **and** has
  a qualifying normal stock-in (reuse the `stockInReached` predicate from
  `QrBatchProgressQueryHelper`; export it instead of duplicating). A bundle with no QR yet counts as not stocked in.
- `gapBundles/gapPcs` = snapshot columns when validated, otherwise `planned - stockIn` (live).
- Lane status: `stockInValidatedAt != null` → `NOT_COMPLETED`; else `stockIn = planned` → `COMPLETED`; else `ON_CHECKING`.
- Planning status per D8. Planning totals = Σ lanes.

SO row inside a lane = group of PO lines by `ProductionPlanningSourceId` within that lane:
`sourceType`, `orderCode`, `OrderId`, `OrderItemId`, product code/name/length snapshots,
planned/stock-in/gap bundles & PCS, and `returnedPcs` (Σ `piecesCount` of gap-marked bundles, SO sources only).

## 6. API (contract first, Swagger in controller + `public/api-docs.json`)

Router `src/routes/v1/ProductionPlanReportRouter.ts`, controller
`src/controllers/api/ProductionPlanReportController.ts`, schema
`src/schemas/ProductionPlanReportSchema.ts`, use cases in
`src/usecases/productionPlanReport/`. All routes: `AuthMiddleware` + `requirePlanningInternal`.

### 6.1 `GET /v1/production-plan-reports/summary` — `read`
Query: `dueDateFrom`, `dueDateTo` (required, `YYYY-MM-DD`, from ≤ to, max 3 months — reuse Stock Report range validator), optional `YardConfigurationId`.
Response: `{ plannedBundles, stockInBundles, gapBundles, percentageStockIn: number|null, planningCount, onCheckingCount, fullStockInCount, partialStockInCount }`.

### 6.2 `GET /v1/production-plan-reports` — `read`
Query: summary filters + `status?` (`ON_CHECKING|FULL_STOCK_IN|PARTIAL_STOCK_IN`), `search?` (planning code), `page` (default 1), `pageSize` (default 10, ≤100). Order `productionDueDate DESC, id DESC`.
Row: `{ id, code, productionDueDate, yardCode, yardName, salesOrderCount, laneCount, plannedBundles, stockInBundles, gapBundles, percentageStockIn, status, onCheckingLanes, completedLanes, notCompletedLanes }`.

### 6.3 `GET /v1/production-plan-reports/:id` — `read`
404 if missing or not PROCESSED.
Response: header fields + totals + status + `lanes[]`:
`{ id, laneCode, plannedBundles, plannedPcs, stockInBundles, stockInPcs, gapBundles, gapPcs, status, canValidate, validation: { note, validatedAt, validatedBy: { id, fullName } } | null, rows: SoRow[] }`.
`canValidate` = status ON_CHECKING ∧ stockInBundles > 0 ∧ actor has `validate`.

### 6.4 `POST /v1/production-plan-reports/:id/lanes/:laneId/validate` — `validate`
Body: `{ note: string (1..1000, trimmed) }`.
Errors (conflict with stable `code`):
- `PLAN_REPORT_NOT_FOUND` (404) — planning not PROCESSED or lane not in planning.
- `PLAN_REPORT_LANE_ALREADY_VALIDATED` (409).
- `PLAN_REPORT_LANE_COMPLETED` (409) — no gap.
- `PLAN_REPORT_LANE_NO_STOCK_IN` (409) — stock-in = 0.
- `PLAN_REPORT_SO_COUNTER_MISMATCH` (500/fail closed) — decrement would go below 0.
Response: the refreshed lane object (same shape as 6.3).

## 7. Use case details

### 7.1 Reads (`ListProductionPlanReportsUseCase`, `GetProductionPlanReportSummaryUseCase`, `GetProductionPlanReportUseCase`)
- One lane-aggregate derived table: `tb_production_planning p` (PROCESSED, due-date range) → lane → po_line → bundle `LEFT JOIN tb_qr_bundle q ON q.bundleCode = b.bundleCode` with EXISTS stock-in predicate, `GROUP BY laneId`. Planning row/status computed from it with `GROUP BY planningId` so status filter, page and count run in SQL (no N+1, no per-row reads).
- List: page/count query + display enrichment bounded to page IDs (≤ 3 SELECTs).
- Detail: header, lane aggregate, SO-row aggregate grouped by (lane, source) — bounded by planning size; no pagination.
- Reads are side-effect free; use replica unless read-after-write is required (detail after validate reads primary).

### 7.2 `ValidateProductionPlanReportLaneUseCase` (one primary transaction)
Lock order (must match writers to avoid deadlocks):
1. `tb_production_planning` header `FOR UPDATE` (status PROCESSED).
2. `tb_production_planning_lane` row `FOR UPDATE`; reject if already validated.
3. Lane planning bundles + matching `tb_qr_bundle` rows `FOR UPDATE` (sorted by id) — freezes concurrent stock-in/undo of those bundles.
4. Recompute stock-in per bundle inside the transaction; reject completed / zero stock-in.
5. Mark gap bundles `stockInGapAt = now`; write lane snapshot (`gapBundles`, `gapPcs`, note, actor, time).
6. Aggregate gap PCS per SO `OrderItemId`; lock `tb_order` then `tb_order_item` rows by id ASC (same order as `preparePlanningWrite`, `PlanningWritePreparation.ts:109-125`); `UPDATE ... SET qtyProductionPlanned = qtyProductionPlanned - CASE id ... WHERE id IN (...) AND qtyProductionPlanned >= CASE id ...`; affected rows must equal the set size, else fail closed.
7. Invalidate SO dropdown / SO planning monitor / planning list caches if they use `CacheResponseMiddleware` (check routers).

### 7.3 Stock-in guard (`StockInUseCase.ts`)
- Pre-validation (step 3, line ~489): resolve bundle codes → validated lanes in one query; mark those bundles `FAILED` with new reason **`PLANNING_LANE_VALIDATED`**.
- Inside the transaction after locking bundles (`lockAndValidateBundles`, line ~177): re-check with a locking read on the lane rows (`FOR SHARE`) so a concurrent Validate that committed first is honored. Validate locks bundles (step 3) before finishing, so either stock-in finishes first (counted) or it sees the validated lane (rejected).
- Add reason to the `StockInResultItem.reason` union, Swagger enum and locales message: "Production plan for this lane has been validated".

### 7.4 Undo guard (`UndoStockMovementUseCase.ts`, `PreviewStockMovementUndoUseCase.ts`)
- New blocker `STOCK_MOVEMENT.UNDO_BLOCKER.PLANNING_LANE_VALIDATED` when any bundle of the movement maps to a validated lane. Check in preview (so FE shows it) and in the locked undo path (line ~124, alongside `getUndoLocalBlocker`).

### 7.5 Permissions
- `src/constants/permissions/inventory.ts`: `PRODUCTION_PLAN_REPORT: { READ, VALIDATE }`, INTERNAL audience, VALIDATE depends on READ. Register in catalog/sync (`PermissionRegistry.ts`); existing codes untouched.
- Mark `inventory.stock_report.read` description as deprecated (removal in follow-up with the endpoints).

### 7.6 Swagger / SDK
- Document all 4 endpoints with explicit `@schemas` (`ProductionPlanReportRow`, `ProductionPlanReportDetail`, `ProductionPlanReportLane`, `ProductionPlanReportSoRow`, `ProductionPlanReportSummary`); add `PLANNING_LANE_VALIDATED` to stock-in result and undo blocker enums; mark `/v1/stock-reports/*` deprecated. Run `consoles/ApiDocsGen.js`; FE regenerates SDK.

## 8. Edge cases

| # | Case | Behavior |
| --- | --- | --- |
| E1 | QR not yet generated for planning bundles | stock-in 0 → ON_CHECKING; Validate rejected (`NO_STOCK_IN`) |
| E2 | Bundle stocked in then stocked out | still counts as stock-in (milestone rule) |
| E3 | Stock-in undone before validation | bundle not stocked in; COMPLETED lane → ON_CHECKING |
| E4 | Undo after validation | blocked (`PLANNING_LANE_VALIDATED`) |
| E5 | Late scan after validation | rejected per bundle; other bundles in same request continue |
| E6 | Concurrent Validate + stock-in | serialized by bundle row locks (§7.2 step 3, §7.3) |
| E7 | Concurrent Validate twice | second waits on lane lock then gets `ALREADY_VALIDATED` |
| E8 | QR bundle INVALID (adjustment consumed) | counts as not stocked in → part of gap |
| E9 | WITHOUT_SO / EXTRA source | gap recorded, no SO counter change |
| E10 | SO line later edited/cancelled | existing SO edit/cancel guards apply; decrement fails closed if counter < gap |
| E11 | Same SO line in several lanes | each lane returns only its own gap PCS |
| E12 | Planning with all lanes COMPLETED | FULL_STOCK_IN, no action |
| E13 | Bundle code collision (no match in `tb_qr_bundle`) | treated as not generated; verify D1 at implementation |

## 9. Tests (Vitest)

- **Unit:** lane/planning status mapping; percentage (0 planned → null, 2 decimals); schema validation (note, date range, status enum); permission dependency; controller wiring.
- **Integration** (`tests/integration/usecases/productionPlanReport/`, extend `tests/fixtures/productionPlanning.ts` with QR bundles + movements):
  - list/summary/detail counts incl. undone IN, stock-out after IN, INVALID bundle, no QR;
  - status filter + pagination + query budget;
  - validate happy path: gap marked, lane snapshot, `qtyProductionPlanned` decremented, SO dropdown remaining increases;
  - validate rejects: completed, zero stock-in, already validated, wrong lane/planning, no permission;
  - stock-in rejected after validation (`PLANNING_LANE_VALIDATED`) while other bundles succeed;
  - undo preview/undo blocked after validation; undo allowed before.

## 10. Acceptance criteria

- AC1 List shows only PROCESSED plannings in the due-date range with correct planned/stock-in/gap/status.
- AC2 Detail shows each lane with its SO rows and correct lane status.
- AC3 Validate only available for ON_CHECKING lanes with stock-in > 0 and the validate permission; requires note.
- AC4 After Validate: lane NOT_COMPLETED with note/actor/time; SO line remaining increases by exactly the gap PCS; planning status recomputed.
- AC5 Scanning or undoing a bundle of a validated lane is rejected with the agreed message.
- AC6 Permissions enforced in BE regardless of FE.

## 11. Out of scope

- QR generation for planning bundles (other branch) — dependency D1.
- Removing `/v1/stock-reports/*` endpoints and `inventory.stock_report.read` (follow-up after FE deploy).
- Stock-out tracking, BC posting, mobile app UI changes (mobile only receives the new failure reason).
- Undo of validation.

## 12. Implementation order

1. Migrations + models + `ddl.txt`.
2. Permissions.
3. Shared aggregate helper (export `stockInReached`; isolate the QR join per D1).
4. Read use cases + controller + router + Swagger.
5. Validate use case.
6. Stock-in and undo guards + locales.
7. Tests; update `docs/production-planning/README.md` (link here, Stock Report deprecation note).
