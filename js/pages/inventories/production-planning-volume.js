// Port of production-plan-demo-summary.ts. Geometry is not concrete volume:
// projected dry mass / confirmed concrete density supplies the volume.
import { concreteDensity } from "../../mock/concrete-density.js";
import { formatNumber } from "../../lib/format.js";

const positiveNumber = value => typeof value === "number" && Number.isFinite(value) && value > 0;
const positiveInteger = value => Number.isSafeInteger(value) && value > 0;
export function estimatedDensityMessage(density) {
  const estimate = positiveNumber(density) ? ` using ${formatNumber(density)} kg/m³` : "";
  return `Volume estimated${estimate}. Confirm the product density before processing this plan.`;
}
export function planningVolumeLine(source) {
  return { ...source, quantity: source.plannedQty ?? source.quantity,
    widthMm: source.widthMm ?? source.snapWidthMm,
    dryWeightPerM2: source.dryWeightPerM2 ?? source.snapDryWeightPerM2,
    concreteDensityKgPerM3: source.densityUsedKgPerM3 ?? source.concreteDensityKgPerM3 };
}
export function calculateLineVolume(line, estimateDensity = false) {
  const unavailable = error => ({ line, volumeM3: null, error });
  if (!positiveInteger(line.quantity)) return unavailable("Qty to Plan is missing or invalid.");
  if (!positiveInteger(line.lengthMm)) return unavailable("Panel length is missing or invalid.");
  if (!positiveInteger(line.widthMm)) return unavailable("Panel width is missing or invalid.");
  if (!positiveNumber(line.dryWeightPerM2)) return unavailable("Dry weight is missing or invalid.");
  const estimated = line.isDensityEstimated === true || !positiveNumber(line.concreteDensityKgPerM3);
  const density = positiveNumber(line.concreteDensityKgPerM3) ? line.concreteDensityKgPerM3 : line.fallbackDensityKgPerM3 ?? concreteDensity.fallback;
  if (estimated && !estimateDensity) return unavailable("Concrete density is unavailable.");
  const weightKg = line.dryWeightPerM2 * line.widthMm / 1000 * line.lengthMm / 1000 * line.quantity;
  const volumeM3 = weightKg / density;
  if (!positiveNumber(weightKg) || !positiveNumber(volumeM3)) return unavailable("Concrete volume exceeds the supported calculation range.");
  return { line, volumeM3: estimateDensity ? Math.round(volumeM3 * 1e6) / 1e6 : volumeM3,
    isDensityEstimated: estimated, error: estimated ? estimatedDensityMessage(density) : null };
}
export function summarizeConcreteVolume(lines, estimateDensity = false) {
  const rows = lines.map(line => calculateLineVolume(line, estimateDensity));
  const unavailableLines = rows.filter(row => row.volumeM3 == null || Boolean(row.error)).length;
  const total = rows.reduce((sum, row) => sum == null || row.volumeM3 == null ? null : sum + row.volumeM3, 0);
  const available = rows.reduce((sum, row) => row.volumeM3 == null ? sum : sum + row.volumeM3, 0);
  return { rows, totalM3: estimateDensity ? lines.length > 0 && unavailableLines === 0 && total != null && Number.isFinite(total) ? total : null : positiveNumber(total) ? total : null,
    availableM3: estimateDensity ? rows.some(row => row.volumeM3 != null) && Number.isFinite(available) ? available : null : positiveNumber(available) ? available : null, unavailableLines };
}
