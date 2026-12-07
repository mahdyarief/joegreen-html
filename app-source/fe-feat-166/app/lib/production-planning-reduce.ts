import { planningSourceLabel, type BundleResult, type PlanningLine } from "./production-plan-demo-bundles";
import { describeLaneGroups, type LaneResult, type LaneSelections } from "./production-plan-demo-lanes";

export type ReduceChange = { id: string; label: string; itemCode: string; from: number; to: number };
export type ReduceSuccess = {
  ok: true; changes: ReduceChange[]; lines: PlanningLine[];
  bundles: BundleResult; allocation: LaneResult; selections: LaneSelections;
};
export type ReduceResult = ReduceSuccess | { ok: false; error: string };

/** Balanced whole-PCS reduction; capped shares carry forward in stable row order. */
export function balancedSplit(qtys: number[], reduction: number): number[] {
  if (!Number.isSafeInteger(reduction) || reduction < 0 || qtys.some(q => !Number.isSafeInteger(q) || q < 0)) {
    throw new Error("Planning quantities are invalid.");
  }
  if (!qtys.length) return [];
  const base = Math.floor(reduction / qtys.length), remainder = reduction % qtys.length;
  const next = qtys.map((qty, i) => Math.max(0, qty - base - (i === 0 ? remainder : 0)));
  let carry = reduction - qtys.reduce((sum, qty, i) => sum + qty - next[i], 0);
  for (let i = 0; i < next.length && carry > 0; i++) {
    const take = Math.min(carry, next[i]); next[i] -= take; carry -= take;
  }
  return next;
}

/** Reuse the existing packers; never change an input row or persist a preview. */
export function reducePlanToFit(input: {
  lines: PlanningLine[]; selections: LaneSelections;
  bundle: (lines: PlanningLine[]) => BundleResult;
  allocate: (bundles: BundleResult, selections: LaneSelections) => LaneResult;
}): ReduceResult {
  try {
    const original = input.lines;
    let lines = original.map(line => ({ ...line })), changed = false;
    for (let iteration = 0; iteration <= 10; iteration++) {
      if (!lines.length) return { ok: false, error: "Selected lanes are too small. Add lanes or adjust quantities." };
      const bundles = input.bundle(lines);
      const groupKeys = new Set(describeLaneGroups(bundles).groups.map(group => group.key));
      const selections = Object.fromEntries(Object.entries(input.selections).filter(([key]) => groupKeys.has(key)));
      const allocation = input.allocate(bundles, selections);
      if (!allocation.unallocated.length) {
        if (!changed) return { ok: false, error: "All bundles already fit. Process Auto Lane again." };
        const after = new Map(lines.map(line => [line.id, line.quantity]));
        return { ok: true, lines, bundles, allocation, selections, changes: original.flatMap(line => {
          const to = after.get(line.id) ?? 0;
          return to === line.quantity ? [] : [{ id: line.id, label: planningSourceLabel(line),
            itemCode: line.itemCode ?? line.snapProductCode ?? "-", from: line.quantity, to }];
        }) };
      }
      if (iteration === 10) break;
      const shortages = new Map<string, number>();
      for (const b of allocation.unallocated) shortages.set(b.laneGroupKey, (shortages.get(b.laneGroupKey) ?? 0) + b.pcs);
      const quantities = new Map(lines.map(line => [line.id, line.quantity]));
      for (const [group, shortage] of shortages) {
        let left = shortage;
        for (const kind of ["WITHOUT_SO", "SO"] as const) {
          const rows = lines.filter(line => line.kind === kind && `${line.thicknessMm}:${line.diameterMm}` === group);
          if (kind === "SO") rows.sort((a, b) => (a.orderId ?? 0) - (b.orderId ?? 0)
            || (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
          const next = balancedSplit(rows.map(line => line.quantity), left);
          rows.forEach((line, i) => { quantities.set(line.id, next[i]); left -= line.quantity - next[i]; });
        }
        if (left > 0) return { ok: false, error: "Selected lanes are too small. Add lanes or adjust quantities." };
        // An entirely unplaceable group needs different lanes, not silent removal.
        if (!lines.some(line => `${line.thicknessMm}:${line.diameterMm}` === group && quantities.get(line.id)! > 0)) {
          return { ok: false, error: `Selected lanes are too small for ${group.replace(":", " x ")} mm. Add lanes or adjust quantities.` };
        }
      }
      lines = lines.flatMap(line => { const quantity = quantities.get(line.id)!; return quantity > 0 ? [{ ...line, quantity }] : []; });
      changed = true;
    }
    return { ok: false, error: "Could not fit automatically. Adjust quantities or add lanes." };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Unable to calculate reduced quantities." };
  }
}
