# Production Planning — Reduce Plan Qty & Lane Capacity Lock — Frontend Plan

Status: **Approved general plan → FE implementation plan** (2026-11-26)
Size: **L** (new wizard action, lane selector rules, SDK regeneration)
General plan: `feedback/production-planning-lane-capacity/{request,spec,edgecases}.md` (workspace root)
BE counterpart: `backend-feat-166/docs/production-planning-lane-capacity/plan.md` (**BE PR merges first**)

## 1. Goal

1. **Reduce Plan Qty to Fit.** When Auto Lane leaves bundles unallocated, a button lowers the planned PCS until everything fits. Without SO is reduced first, then the rest is split balanced across SO. Auto Bundle and Auto Lane are then re-run.
2. **Lane capacity lock.** Lanes fully occupied by processed plans are hidden. Partial lanes show the remaining meters and can only be used by the same thickness × diameter. Auto Lane packs against the **available** capacity.

## 2. Current state (evidence)

| Area | Fact | Evidence |
| --- | --- | --- |
| Auto Bundle | `processAutoBundles`; real wrapper `realAutoBundles` | `app/lib/production-plan-demo-bundles.ts:72`, `app/lib/production-planning-real.ts` |
| Auto Lane | `realAutoLanes` best-fit against `option.capacityMm` | `app/lib/production-planning-real.ts:25` |
| Payload guard | `planningCreateInput` rejects unallocated bundles and checks `option.capacityMm === lane.capacityMm` | `app/lib/production-planning-real.ts` |
| State | `planningReducer`; `invalidateSources` / `clearAllocation` clear bundles, allocation, **extras**, lane selections | `app/routes/_dashboard.inventories.production-plan-demo/planning-state.ts:123` |
| Lane refresh | `lane-data` clears the allocation only when `BcResourceId`, status or `capacityMm` changed | `planning-state.ts:158` |
| Lane modal | Disables lanes assigned to another group or not configured; no usage info | `.../production-plan-demo/select-lanes-modal.tsx:21` |
| Unallocated alert | "N bundles unallocated", per group, `OVERSIZED` / `NO_LANE` | `.../production-plan-demo/auto-lane-step.tsx:177` |
| Extra | Available = `lane.capacityMm − lane.usedMm − used` | `.../production-plan-demo/add-extra-modal.tsx:30`, `app/lib/production-plan-demo-extras.ts` |
| Lane query | Fetched from step 2, no refetch on focus | `app/routes/_dashboard.inventories.production-planning.add/route.tsx:176,188` |
| Errors | `planningApiError` exposes the stable `code` | `app/lib/production-planning-api.ts` |

The wizard components live in the shared `production-plan-demo/` folder (real + debug). Debug fixtures must get the new lane fields too.

## 3. Decisions (locked with owner)

| # | Decision |
| --- | --- |
| D1 | Reduce is FE-only and always previewed; nothing changes until the user confirms. |
| D2 | Reduce is computed **per thickness × diameter group** that has unallocated bundles. |
| D3 | Order: **Without SO first** (balanced among Without SO rows, in the order they were added), then the rest is split balanced across SO (order: `orderId`, `displayOrder`, id). Extra is never reduced. |
| D4 | Balanced split in whole PCS: `base = floor(R / n)`, and the leftover `R mod n` goes entirely to **index 0**. |
| D5 | A source whose share ≥ its qty goes to **0 and is removed** from the plan. The excess is carried to the next source in order, wrapping back to index 0. SO line → unchecked (remaining qty stays on the SO). Without SO → row removed. |
| D6 | If the group cannot fit even after removing all its sources' qty → no change, "Selected lanes are too small for this group. Add lanes." |
| D7 | Loop Auto Bundle + Auto Lane up to **10** times, with R = the new unallocated PCS each time. The preview shows the final result. |
| D8 | Lane modal: `FULL` hidden; `PARTIAL` shows "Remaining X m of Y m" plus "Auto release on {releaseOn}". |
| D9 | Partial lane with `occupiedGroupKey` ≠ group being edited, or `occupiedMixed` → disabled: "Used by another panel size". |
| D10 | Auto Lane and Extra use `availableMm` instead of `capacityMm`. The Extra tail rule stays ≤ 10 % of the configured `capacityMm`. |

## 4. Changes

### 4.1 SDK
Regenerate after the BE PR. New `RealPlanningLaneOption` fields: `occupiedMm`, `availableMm`, `occupancyStatus`, `occupiedGroupKey`, `occupiedMixed`, `releaseOn`. Edit `current.lanes` gains `availableMm`, `occupancyStatus`, `occupiedGroupKey`, `occupiedMixed`. New error codes `PRODUCTION_PLANNING_LANE_OCCUPIED`, `PRODUCTION_PLANNING_LANE_GROUP_OCCUPIED`. Never hand-edit SDK files.

### 4.2 Lane capacity lock

| # | Change | File |
| --- | --- | --- |
| F1 | Modal: filter out FULL (unless it is already selected in this Draft → show it as "Full — reselect", disabled). PARTIAL label `Remaining {meters(availableMm)} / {meters(capacityMm)} m`, plus a tooltip with `releaseOn`. Disable a lane when its group differs or it is mixed (D9). The `valid` check rejects FULL / other-group lanes | `select-lanes-modal.tsx` |
| F2 | `realAutoLanes`: lane capacity for packing = `option.availableMm`; selection guard requires `occupancyStatus !== "FULL"` and a compatible group. `DemoLane` gets `capacityMm` (configured) + `availableMm` | `app/lib/production-planning-real.ts`, `app/lib/production-plan-demo-lanes.ts` (type) |
| F3 | Lane table/bar: Capacity, Used by other plans (`occupiedMm`), This plan, Balance = `availableMm − usedMm`. The bar shows the occupied part in grey | `auto-lane-step.tsx` |
| F4 | `lane-data`: also compare `availableMm`, `occupancyStatus`, `occupiedGroupKey`, `occupiedMixed`; any change clears the allocation with the existing "Selected Lane configuration changed…" message | `planning-state.ts:158` |
| F5 | `planningCreateInput`: compare `option.availableMm` with the allocation snapshot as well as `capacityMm` | `production-planning-real.ts` |
| F6 | Refetch lanes when entering the Auto Lane step and right before Save/Process (availability can change at any time: other plans, Stock In, H+1) | `production-planning.add/route.tsx` |
| F7 | Save/Process error `LANE_OCCUPIED` / `LANE_GROUP_OCCUPIED`: show the BE message, refetch lanes, clear the allocation (`reset-lanes`), stay on the Auto Lane step so the user can re-run Auto Lane or **Reduce** | `production-planning.add/route.tsx` |
| F8 | Edit: map the new edit-data lane fields and issues (`PlanningLaneCapacityExceeded`, `PlanningLaneGroupOccupied`) to the existing issue display | `app/lib/production-planning-edit.ts`, `production-planning-issues.ts` |
| F9 | Extra modal: available = `lane.availableMm − lane.usedMm − used`; `canAddLaneExtra` / `laneExtraError`: balance = `availableMm − regularUsed`, tail ≤ 10 % of `capacityMm` | `add-extra-modal.tsx:30`, `production-plan-demo-extras.ts` |
| F10 | Debug fixtures: add FULL / PARTIAL / other-group / mixed lanes and a `LANE_OCCUPIED` Process scenario | `production-plan-demo/debug/*` |

### 4.3 Reduce Plan Qty to Fit

**Pure helper** in `app/lib/production-planning-reduce.ts` (new, no React):

```ts
export type ReduceChange = { sourceId: string; label: string; from: number; to: number; removed: boolean };
export type ReduceResult =
  | { ok: true; changes: ReduceChange[]; bundles: BundleResult; allocation: LaneResult; iterations: number }
  | { ok: false; error: string };

/** Split R whole PCS over list: base each, leftover to index 0, overflow carried in order (wrap). */
export function balancedSplit(qtys: number[], R: number): { next: number[]; taken: number };

/** Without SO first, then SO; per group; loop Auto Bundle + Auto Lane up to 10 times. */
export function reducePlanToFit(input: {
  lines: PlanningLine[];          // current calculation sources (SO + WITHOUT_SO, no Extra)
  lanes: RealPlanningLaneOption[];
  lanesByGroup: LaneSelections;
}): ReduceResult;
```

Algorithm (per iteration):
1. `allocation = realAutoLanes(realAutoBundles(lines), lanes, lanesByGroup)`. Stop with success when `unallocated` is empty.
2. For each group with unallocated: `R = Σ unallocated pcs`.
3. `W` = Without SO in the group → `balancedSplit(W, R)`; `R −= taken`.
4. `S` = SO in the group → `balancedSplit(S, R)`; `R −= taken`.
5. `R > 0` → `{ ok: false, error: "Selected lanes are too small for {group}. Add lanes." }`.
6. Drop sources with qty 0. If no source is left in the plan → error "Add lanes".
7. Repeat (max 10). After 10 → error "Could not fit automatically. Adjust quantities or lanes."

`balancedSplit` with overflow: compute shares, cap each at its qty, then hand the uncovered rest again from index 0 in order until R = 0 or every qty is 0.

**State** (`planning-state.ts`): new action `{ type: "reduce-to-fit"; result: ReduceResult & { ok: true } }`:
- apply `to` to `salesSources[].qtyToPlan` / `withoutSo[].qtyToPlan`; `removed` → SO `checked: false`, Without SO row deleted;
- set `bundles = result.bundles`, `allocation = result.allocation`, `extras = []`;
- keep `lanesByGroup`, except groups that no longer exist;
- bump `sourceRevision`.

The reducer must recompute against **current** state, so it rejects a stale result: `allocation` identity changed → ignore (same pattern as `add-extra`).

**UI** (`auto-lane-step.tsx` + new `reduce-plan-modal.tsx`):
- "Reduce Plan Qty to Fit" button inside the unallocated alert (real and debug), disabled while lanes are loading or sources are not ready.
- The click runs `reducePlanToFit` and opens a modal. Table columns: Source (SO / Line or "Product Without SO"), Item, Current Qty, New Qty, Change; removed rows are tagged "Removed". Summary: bundles before → after, all bundles allocated.
- Notes in the modal: "Extra items will be cleared." and "Removed SO quantities stay available for a later plan."
- Confirm → dispatch `reduce-to-fit`. Cancel → nothing.
- On `ok: false` → show the error in the alert, no modal.

### 4.4 Effect on later steps (for QA)
- Auto Bundle division can change completely (e.g. 100 → 90 PCS: 30+30+20+20 → 30+30+30); the remainder bundle may be below min (allowed).
- Extra cleared; re-add after reduce.
- Summary / volume reflect the new qty; BE recalculates.
- SO Planning Monitor: reduced or removed SO lines show PARTIAL / NOT_PLANNED; the remaining qty can be selected in the next plan.

## 5. Tests

- **Unit** (`production-planning-reduce.test.ts`):
  - `balancedSplit`: even, leftover to index 0 (25/2 → 13/12; 11/3 → 5/3/3), overflow carry (30,10 − 25 → 15/0), impossible.
  - Without SO first: (WSO 50, A 100, B 80, −25) → WSO 25; (WSO 20, A 100, B 80, −25) → WSO removed, A 97, B 78.
  - Group only SO / only Without SO; several groups; all removed → error; loop converges; 10-iteration cap.
- **Unit** lanes: `realAutoLanes` uses `availableMm`; FULL / other-group rejected; `lane-data` change detection with availability.
- **Unit** extras with partial lane.
- **Manual checklist**: add to `docs/testing/stock_movement/production-planning-stock-report-browser-test.md` — FULL hidden, PARTIAL label, other size disabled, Reduce preview / confirm / cancel, removed SO line, Extra cleared, Process 409 `LANE_OCCUPIED` recovery, lanes released after Stock In and after H+1 (BE fixture).

## 6. Acceptance criteria

- AC1 Unallocated bundles → "Reduce Plan Qty to Fit" previews Without SO first, then the balanced SO split (leftover to the first SO), with removed sources marked. After confirm, all bundles are allocated or a clear "Add lanes" message is shown.
- AC2 After reduce, Save/Process pass BE validation; Extra is cleared.
- AC3 FULL lanes are not listed; PARTIAL lanes show remaining meters and the auto-release date; other sizes are disabled.
- AC4 Auto Lane never allocates beyond `availableMm`.
- AC5 A Process rejected for occupied capacity keeps the user on Auto Lane with refreshed lanes and the Reduce option.

## 7. Out of scope

BE rules (see BE plan), Yard Configuration screens, mobile, BC.

## 8. Implementation order

1. Regenerate SDK (after BE merge) + update debug fixtures.
2. Lane lock: F2 → F1 → F4/F5/F6 → F3 → F9 → F7/F8.
3. Reduce helper + unit tests → reducer action → modal/button.
4. Manual checklist; update `docs/features/stock_movement/production-planning.md`.
