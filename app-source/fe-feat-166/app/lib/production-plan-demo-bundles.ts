import type { V1DropdownOrdersGet200ResponseDataInner, V1DropdownOrdersOrderIdItemsGet200ResponseDataInner } from "~/sdk";

export type PlanningOrder = { id: number; orderCode: string; deliveryStartDate?: string | null; deliveryEndDate?: string | null } & Pick<
  V1DropdownOrdersGet200ResponseDataInner, "customerPoNumber" | "Project"
>;
export type SalesOrderLine = Omit<V1DropdownOrdersOrderIdItemsGet200ResponseDataInner, "quantity"> & {
  quantity: number | null;
  orderId: number;
  orderCode: string;
};

type CalculationInputs = Omit<V1DropdownOrdersOrderIdItemsGet200ResponseDataInner,
  "ItemId" | "snapWidthMm" | "snapDryWeightPerM2"> & {
  widthMm?: number | null;
  dryWeightPerM2?: number | null;
};

/** Calculation rows use a source-scoped id and the validated planning quantity. */
export type PlanningLine = CalculationInputs & (
  | { kind: "SO"; orderId: number; orderCode: string }
  | { kind: "WITHOUT_SO"; orderId?: never; orderCode?: never }
  | { kind: "EXTRA"; laneCode: string; orderId?: never; orderCode?: never }
);

export function planningSourceLabel(line: PlanningLine): string {
  if (line.kind === "EXTRA") return `Extra / ${line.laneCode}`;
  return line.kind === "WITHOUT_SO" ? "Product Without SO"
    : line.displayOrder == null ? line.orderCode : `${line.orderCode} / Line ${line.displayOrder}`;
}

export type BundleGroup = {
  id: string;
  line: PlanningLine;
  pcsPerBundle: number;
  bundleCount: number;
};

export type BundleResult = {
  groups: BundleGroup[];
  totalPcs: number;
  totalBundles: number;
};

export function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

/** Validate saved quantities and current bundle metadata without parsing dimensions. */
export function planningLineError(line: PlanningLine): string | undefined {
  if (line.category !== "PANEL") return "Only panel lines can be planned.";
  if (!isPositiveInteger(line.quantity)) return "Quantity must be a positive whole number of PCS.";
  if (!isPositiveInteger(line.lengthMm)) return "Panel length is missing or invalid.";
  if (!isPositiveInteger(line.thicknessMm)) return "Panel thickness is missing or invalid.";
  if (!isPositiveInteger(line.minPcsPerBundle) || !isPositiveInteger(line.maxPcsPerBundle)
    || line.minPcsPerBundle > line.maxPcsPerBundle) {
    return "Bundle range is unavailable for this panel thickness.";
  }
  if (!Number.isSafeInteger(line.quantity * line.lengthMm)) {
    return "The planned panel length exceeds the supported calculation size.";
  }
}

/** Packing identity/dimensions/division only; counters and volume are validated separately. */
export function planningLineSignature(line: SalesOrderLine): string {
  return JSON.stringify([
    line.category, line.ProductMasterId, line.itemCode,
    line.lengthMm, line.thicknessMm, line.diameterMm, line.minPcsPerBundle, line.maxPcsPerBundle,
  ]);
}

/** Fewest bundles; reserve the target minimum when possible, otherwise keep a remainder. */
export function processAutoBundles(lines: PlanningLine[]): BundleResult {
  if (!lines.length) throw new Error("Select at least one planning source.");
  const groups: BundleGroup[] = [];
  let totalPcs = 0;
  let totalBundles = 0;

  for (const line of lines) {
    const error = planningLineError(line);
    if (error) throw new Error(`${planningSourceLabel(line)} / ${line.itemCode ?? line.snapProductCode}: ${error}`);
    // Validated above; minimum is a target, not a hard validation on remainders.
    const min = line.minPcsPerBundle!;
    const max = line.maxPcsPerBundle!;
    const count = Math.ceil(line.quantity / max);
    const add = (pcsPerBundle: number, bundleCount: number) => {
      if (bundleCount > 0) groups.push({ id: `${line.id}:${pcsPerBundle}`, line, pcsPerBundle, bundleCount });
    };

    if (min <= line.quantity / count) {
      const extra = line.quantity - count * min;
      const spread = max - min;
      const full = spread === 0 ? count : Math.floor(extra / spread);
      const remainder = spread === 0 ? 0 : extra % spread;
      add(max, full);
      if (remainder > 0) add(min + remainder, 1);
      add(min, count - full - (remainder > 0 ? 1 : 0));
    } else {
      add(max, count - 1);
      add(line.quantity - (count - 1) * max, 1);
    }
    totalPcs += line.quantity;
    totalBundles += count;
    if (!Number.isSafeInteger(totalPcs) || !Number.isSafeInteger(totalBundles)) {
      throw new Error("The selection exceeds the supported calculation size.");
    }
  }
  return { groups, totalPcs, totalBundles };
}
