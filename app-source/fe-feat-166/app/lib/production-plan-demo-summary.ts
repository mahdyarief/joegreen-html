import { isPositiveInteger, type PlanningLine } from "~/lib/production-plan-demo-bundles";

export type ConcreteVolumeRow = {
  line: PlanningLine;
  volumeM3: number | null;
  error: string | null;
  isDensityEstimated?: boolean;
};

export type ConcreteVolumeSummary = {
  rows: ConcreteVolumeRow[];
  totalM3: number | null;
  availableM3: number | null;
  unavailableLines: number;
};

function isPositiveNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

/** Use the source's projected width/weight and BE density; missing values never become zero. */
function calculateLineVolume(line: PlanningLine, estimateDensity = false): ConcreteVolumeRow {
  const unavailable = (error: string): ConcreteVolumeRow => ({ line, volumeM3: null, error });
  if (!isPositiveInteger(line.quantity)) return unavailable("Qty to Plan is missing or invalid.");
  if (!isPositiveInteger(line.lengthMm)) return unavailable("Panel length is missing or invalid.");
  if (!isPositiveInteger(line.widthMm)) return unavailable("Panel width is missing or invalid.");
  if (!isPositiveNumber(line.dryWeightPerM2)) return unavailable("Dry weight is missing or invalid.");
  const estimated = !isPositiveNumber(line.concreteDensityKgPerM3);
  if (estimated && !estimateDensity) return unavailable("Concrete density is unavailable.");

  const weightKg = line.dryWeightPerM2 * (line.widthMm / 1000) * (line.lengthMm / 1000) * line.quantity;
  const volumeM3 = weightKg / (estimated ? 1000 : line.concreteDensityKgPerM3!);
  if (!isPositiveNumber(weightKg) || !isPositiveNumber(volumeM3)) {
    return unavailable("Concrete volume exceeds the supported calculation range.");
  }
  return { line, volumeM3: estimateDensity ? Math.round(volumeM3 * 1e6) / 1e6 : volumeM3, isDensityEstimated: estimated,
    error: estimated ? "Volume estimated using a density of 1,000 kg/m³ because the product density is not confirmed. Confirm the product density before processing this plan." : null };
}

/** Sum unrounded per-line volumes; never label a partial subtotal as a complete total. */
export function summarizeConcreteVolume(lines: PlanningLine[], estimateDensity = false): ConcreteVolumeSummary {
  const rows = lines.map(line => calculateLineVolume(line, estimateDensity));
  const unavailableLines = rows.filter((row) => row.volumeM3 == null || !!row.error).length;
  const total = rows.reduce<number | null>((sum, row) =>
    sum == null || row.volumeM3 == null ? null : sum + row.volumeM3, 0);
  const available = rows.reduce((sum, row) => row.volumeM3 == null ? sum : sum + row.volumeM3, 0);
  return {
    rows,
    totalM3: estimateDensity ? lines.length > 0 && unavailableLines === 0 && total != null && Number.isFinite(total) ? total : null : isPositiveNumber(total) ? total : null,
    availableM3: estimateDensity ? rows.some(row => row.volumeM3 != null) && Number.isFinite(available) ? available : null : isPositiveNumber(available) ? available : null,
    unavailableLines,
  };
}

/** Integer mm arithmetic for Qty to Plan, independent of display rounding. */
export function plannedLengthMm(lines: PlanningLine[]): number | null {
  if (!lines.length) return null;
  let total = 0;
  for (const line of lines) {
    if (!isPositiveInteger(line.quantity) || !isPositiveInteger(line.lengthMm)) return null;
    const lineMm = line.quantity * line.lengthMm;
    total += lineMm;
    if (!Number.isSafeInteger(lineMm) || !Number.isSafeInteger(total)) return null;
  }
  return total;
}
