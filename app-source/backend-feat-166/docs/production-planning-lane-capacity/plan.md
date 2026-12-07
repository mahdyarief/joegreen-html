# Production Planning Lane Capacity Lock — Backend Plan

Status: **Approved general plan → BE implementation plan** (2026-11-26)
Size: **L** (new index, lane option contract extension, writer capacity rule, edit-data validation)
General plan: `feedback/production-planning-lane-capacity/{request,spec,edgecases}.md` (workspace root)
FE counterpart: `fe-feat-166/docs/production-planning-lane-capacity/plan.md`

## 1. Goal

A physical Lane (`BcResourceId`) used by a **PROCESSED** Production Planning stays occupied by the
unscanned bundles of that plan. Other plans can only use the **remaining** capacity, and only with
the same thickness × diameter.

Release happens in two ways:
- per bundle, on its **first Stock In** (or a Report Validate gap);
- for the whole plan, on **Production Due Date + 1** (Asia/Singapore) as a fallback.

The "Reduce Plan Qty" button (general plan, Feature A) is **FE only**. The BE already validates
remaining SO qty, bundle division and capacity, and that is unchanged.

## 2. Current state (evidence)

| Area | Fact | Evidence |
| --- | --- | --- |
| Lane options | Lane dropdown (`/dropdown/yards/:id/lanes`, `src/routes/v1/ProductionPlanningRouter.ts:33`) returns configured `capacityMm` only; usage by other plans is ignored → lanes can be stacked | `src/usecases/productionPlanning/PlanningYardReads.ts:94` (`planningLaneOption`), `:125` |
| Writer lane lock | Step 4 locks `tb_bc_resources` and `tb_yard_lane_configuration` rows `FOR UPDATE` for the selected resources | `src/usecases/productionPlanning/PlanningWritePreparation.ts:300-362` |
| Writer capacity | Step 6: `regular + extra ≤ lane.capacityMm`, Extra tail ≤ 10 % of capacity, one thickness:diameter group per lane | `PlanningWritePreparation.ts:487-545` |
| Draft re-validation | `validateCurrentPlacement` checks saved groups against a `laneCapacity` map | `src/usecases/productionPlanning/PlanningDraftValidation.ts:134`, `GetProductionPlanningEditDataUseCase.ts:147-210` |
| Bundle lifecycle | Process → `QR_GENERATED`; first IN → `IN_STOCK`; OUT → `STOCK_OUT`; INVALID from adjustment | `PlanningOperationalInitialization.ts:40`, `src/usecases/inventoryMovement/SubmitPlanningInventoryMovementUseCase.ts:381` |
| Validate gap | Report Validate sets `tb_production_planning_bundle.stockInGapAt` | `src/usecases/productionPlanReport/ValidateProductionPlanReportLaneUseCase.ts` |
| Business date | `todaySgDateOnly()` | `src/helpers/TimeHelper.ts:71` |
| Index gap | `tb_production_planning_lane` only has unique `(ProductionPlanningId, BcResourceId)` | `migrations/20261120000003-create-tb_production_planning_lane.js:52` |

## 3. Decisions (locked with owner)

| # | Decision |
| --- | --- |
| D1 | Occupancy is **derived** from bundle status + due date with one bounded query. No counter column, no cron job. |
| D2 | Occupying bundle = planning `PROCESSED` ∧ `productionDueDate >= todaySg` ∧ `bundle.status = 'QR_GENERATED'` ∧ `bundle.stockInGapAt IS NULL`. Regular **and** Extra bundles count. |
| D3 | Occupied mm = Σ `bundle.piecesCount × source.lengthMm`. Available mm = `max(0, configured capacityMm − occupied mm)`. |
| D4 | Lock starts at Process. A Draft never occupies. |
| D5 | Release: first Stock In, Validate gap, or due date + 1 (whichever comes first). Stock Out / re-IN never occupies again. |
| D6 | H+1 is based on **today** (Asia/Singapore), not on the due date of the plan being created. A plan processed with a past due date occupies nothing. |
| D7 | The remaining capacity of a partial lane can only be used by the **same thickness × diameter** as the occupying bundles. |
| D8 | Configured capacity lowered below occupied → available 0 (FULL); processed plans are not touched. |
| D9 | `tb_production_planning_lane.capacityMm` keeps the configured capacity snapshot (report/history unchanged). |
| D10 | Stock In, Stock Out and Report Validate code are **not changed**. Release is a side effect of the status/gap they already write. |

## 4. Data model

Migration `2026112600000x-add-index-tb_production_planning_lane-resource.js`:
- `addIndex("tb_production_planning_lane", ["BcResourceId", "ProductionPlanningId"], { name: "idx_planning_lane_resource" })`.
- Down: `removeIndex`.
- Update `ddl.txt`.

The bundle and po_line joins use the existing FK indexes (`ProductionPlanningLaneId`, `ProductionPlanningPoLineId`).
The planning filter uses `(status, productionDueDate, id)` if it already exists from the report delivery; verify it, and add it in the same migration if it is missing.

## 5. Occupancy helper

New `src/usecases/productionPlanning/PlanningLaneOccupancy.ts`:

```ts
export interface LaneOccupancy {
    occupiedMm: number;
    groupKey: string | null;   // "thickness:diameter", null when mixed (legacy stacked data)
    mixed: boolean;
    releaseOn: string | null;  // YYYY-MM-DD = MAX(productionDueDate) + 1 day
}
export async function readLaneOccupancy(
    resourceIds: string[],
    today: string,             // todaySgDateOnly()
    options?: { transaction?: Transaction; excludePlanningId?: string },
): Promise<Map<string, LaneOccupancy>>;
```

```sql
SELECT l.BcResourceId,
       SUM(b.piecesCount * s.lengthMm)              AS occupiedMm,
       MIN(s.thicknessMm) AS minT, MAX(s.thicknessMm) AS maxT,
       MIN(s.diameterMm)  AS minD, MAX(s.diameterMm)  AS maxD,
       MAX(p.productionDueDate)                      AS lastDueDate
FROM tb_production_planning p
JOIN tb_production_planning_lane    l  ON l.ProductionPlanningId = p.id
JOIN tb_production_planning_po_line pl ON pl.ProductionPlanningLaneId = l.id
JOIN tb_production_planning_source  s  ON s.id = pl.ProductionPlanningSourceId
JOIN tb_production_planning_bundle  b  ON b.ProductionPlanningPoLineId = pl.id
WHERE l.BcResourceId IN (:resourceIds)
  AND p.status = 'PROCESSED'
  AND p.productionDueDate >= :today
  AND b.status = 'QR_GENERATED'
  AND b.stockInGapAt IS NULL
  [AND p.id <> :excludePlanningId]
GROUP BY l.BcResourceId
[FOR SHARE]                -- only inside the writer transaction (§7)
```

- Bounded: ≤ 100 resource IDs (`YARD.MAX_LANES`), one query, no N+1.
- Map numbers via `checkedInteger`; a sum above `CAPACITY_MAX_MM` × plans is still a safe integer.
- `groupKey` = `minT:minD` when `minT = maxT ∧ minD = maxD`, otherwise `mixed = true`.
- `excludePlanningId` is a safeguard for the edit flow. A Draft never matches anyway, because only PROCESSED plans count.

## 6. Read contract changes

### 6.1 Lane options — `PlanningLaneOption` (additive, backward compatible)

| Field | Type | Meaning |
| --- | --- | --- |
| `capacityMm` | number \| null | unchanged, configured capacity |
| `occupiedMm` | number | 0 when not configured |
| `availableMm` | number \| null | `max(0, capacityMm − occupiedMm)`, null when not configured |
| `occupancyStatus` | `"AVAILABLE" \| "PARTIAL" \| "FULL"` | AVAILABLE when occupied = 0; FULL when available = 0 |
| `occupiedGroupKey` | string \| null | thickness:diameter of the occupying bundles |
| `occupiedMixed` | boolean | true → no group may use the remaining capacity (legacy data) |
| `releaseOn` | string \| null | date when the last occupying plan auto-releases |

FULL lanes are **still returned**; the FE hides them. This lets Edit explain a saved lane that became full.
`GetPlanningYardLanesUseCase` calls `readLaneOccupancy(rows.map(r => r.id), todaySgDateOnly())` once after the resource query.

### 6.2 Edit data — `current.lanes[]`

Add `availableMm`, `occupancyStatus`, `occupiedGroupKey`, `occupiedMixed`.
`validateCurrentPlacement` receives the **available** capacity (instead of configured) and the occupied group:
- usage > available → existing issue `PlanningLaneCapacityExceeded` on `draft.lanes.N`;
- group ≠ occupied group, or mixed → new issue `PlanningLaneGroupOccupied`.
- The Extra tail rule uses balance = `available − regular`, tail ≤ 10 % of configured capacity.

## 7. Writer (`preparePlanningWrite`) — Draft save and Process

After step 4 (lane config rows locked `FOR UPDATE`):

1. `occupancy = readLaneOccupancy(selectedResourceIds, todaySgDateOnly(), { transaction, excludePlanningId: planningId })` as a **locking read** (`FOR SHARE`). This makes sure it sees bundles that a competing Process committed while we waited on the lane config lock.
   *Verify on MySQL 8 that `FOR SHARE` with this GROUP BY is accepted; otherwise lock the matching bundle rows with a separate `SELECT b.id … FOR SHARE` and then aggregate.*
2. For each lane: `available = max(0, lane.capacityMm − occupiedMm)`.
3. In step 6, replace `lane.capacityMm` with `available` in the capacity check:
   - `regular + extra > available` → `conflict PlanningLaneCapacityOccupied` with params `{ laneCode, availableMm }` and stable code `PRODUCTION_PLANNING_LANE_OCCUPIED`. Use the existing `PlanningLaneCapacityExceeded` when occupied = 0 (pure configured-capacity overflow, unchanged).
   - Extra: `balance = available − regular`; keep `balance * 100 ≤ capacityMm * 10` and `extra ≤ balance`.
4. Group: if `occupied.mixed` or (`occupied.groupKey` ∧ ≠ lane group) → `conflict PlanningLaneGroupOccupied`, code `PRODUCTION_PLANNING_LANE_GROUP_OCCUPIED`.
5. Apply the check for **both** Draft save and Process. A Draft that was valid when saved can become invalid later; Edit data reports it (§6.2).

Concurrency:
- Process vs Process on the same lane: serialized by `tb_yard_lane_configuration FOR UPDATE` (existing lock order unchanged). The second one sees the first one's bundles → rejected if they do not fit.
- Process vs Stock In / Validate: those only **reduce** occupancy. A read taken just before such a commit is conservative (rejects at most), never overbooks.
- Process vs midnight (H+1): `todaySgDateOnly()` is evaluated once per transaction.

Add the new codes to `PLANNING_ERROR_CODE` (`src/constants/ProductionPlanningErrorConstants.ts`) and the locale keys in `locales/`:
- `PlanningLaneCapacityOccupied`: "Lane {laneCode} only has {available} m left. Process Auto Lane again or reduce the plan quantity."
- `PlanningLaneGroupOccupied`: "Lane {laneCode} is in use by another panel size."

## 8. Swagger / SDK

- Extend the `RealPlanningLaneOption` schema and the edit-data `current.lanes` schema with the fields in §6 (explicit `@schemas`).
- Document 409 responses `PRODUCTION_PLANNING_LANE_OCCUPIED`, `PRODUCTION_PLANNING_LANE_GROUP_OCCUPIED` on create/update/process.
- Run `consoles/ApiDocsGen.js`; FE regenerates the SDK.

## 9. Edge cases (BE)

| # | Case | Expected |
| --- | --- | --- |
| E1 | P1 PROCESSED 60 m on a 100 m lane, due ≥ today | Lane PARTIAL, available 40 m |
| E2 | P1 only Draft | Occupied 0 |
| E3 | First IN of a 6 m × 10 PCS bundle | Occupied −60 m right after commit |
| E4 | Bundle STOCK_OUT / re-IN / INVALID | Not counted |
| E5 | Validate gap bundles | Not counted |
| E6 | Due date = today | Counted |
| E7 | Due date = yesterday (H+1 reached) | Not counted, even if never scanned |
| E8 | Server UTC 15:30 = 23:30 SGT | `todaySg` still the same day → counted |
| E9 | Two Processes on the same 100 m lane, 60 m each | First succeeds, second 409 `LANE_OCCUPIED` |
| E10 | Partial lane occupied by 50:8, new group 75:10 | 409 `LANE_GROUP_OCCUPIED` |
| E11 | Legacy stacked data with mixed groups | `occupiedMixed = true` → no group can use the rest |
| E12 | Configured capacity 50 m, occupied 60 m | available 0, FULL |
| E13 | Draft saved on a lane, another plan fills the lane | Edit data issue `PlanningLaneCapacityExceeded`; Process 409 |
| E14 | Plan processed with due date in the past | Occupies nothing |

## 10. Tests (Vitest)

- **Unit:** lane option projection (AVAILABLE/PARTIAL/FULL, null when not configured, mixed); group key mapping; capacity + Extra rule with `available`; `validateCurrentPlacement` with available and occupied group.
- **Integration** (`tests/integration/usecases/productionPlanning/`, extend `tests/fixtures/productionPlanning.ts`):
  - occupancy counts only QR_GENERATED + due ≥ today + not gap; IN_STOCK / STOCK_OUT / INVALID / gap / past due / Draft excluded;
  - lane options returns occupancy fields; query budget +1 SELECT;
  - Process rejected when the plan exceeds available; accepted when it fits the remaining capacity;
  - group occupied rejection;
  - Stock In then lane options shows the released meters;
  - H+1 boundary with a fixed `todaySgDateOnly` (mock time);
  - concurrent Process on the same lane: exactly one succeeds.

## 11. Acceptance criteria

- AC1 Lane options show configured, occupied and available capacity and FULL/PARTIAL status per lane.
- AC2 Process/Draft save are rejected when the selected lanes do not have enough available capacity or the size differs.
- AC3 First Stock In of a bundle releases `pcs × length` immediately.
- AC4 From Production Due Date + 1 (SGT), the plan's unscanned bundles no longer occupy the lane.
- AC5 Drafts never reduce availability. Existing Stock In / Stock Out / Validate behavior is unchanged.

## 12. Out of scope

Reduce Plan Qty (FE only), Yard Configuration guards for occupied lanes, counter column/backfill, BC posting, mobile.

## 13. Rollout

Before deploy, run the occupancy query on the target DB. Every existing PROCESSED plan with QR_GENERATED bundles and due ≥ today (including test data) will immediately occupy its lanes.

## 14. Implementation order

1. Migration (index) + `ddl.txt`.
2. `PlanningLaneOccupancy.ts` + unit tests.
3. Lane options + edit data projection + Swagger.
4. Writer rule + error codes + locales.
5. Integration tests; update `docs/production-planning/README.md` (link to this plan) and `yard-configuration.md` (occupancy note).
6. BE PR merges first; FE regenerates SDK.
