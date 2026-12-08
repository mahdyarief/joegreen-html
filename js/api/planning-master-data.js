import { concreteDensity } from "../mock/concrete-density.js";
import { products } from "../mock/products.js";
import { yards } from "../mock/yards.js";
import { bundleRange } from "../lib/bundle-rules.js";
import { planningYardOption } from "../lib/planning-yard-options.js";

export const inactiveProduct = id => products.some(p => p.id === id && (p.status === "INACTIVE" || p.deletedAt));

export function currentPlanDensity(source) {
  const master = products.find(p => p.id === (source.ProductMasterId ?? source.id));
  const panelType = master?.panelType ?? source.panelType;
  if (!panelType) return source;
  return { ...source, ...bundleRange(master?.thicknessMm ?? source.thicknessMm), panelType, densityUsedKgPerM3: undefined, isDensityEstimated: false,
    concreteDensityKgPerM3: concreteDensity.byPanelType[panelType] ?? null, fallbackDensityKgPerM3: concreteDensity.fallback };
}

export function planningProducts() {
  return products.filter(p => p.category === "PANEL" && p.status === "PUBLISHED" && !p.deletedAt).map(currentPlanDensity);
}

export function planningYards({ historical = false } = {}) {
  return yards.filter(yard => historical || yard.status === "ACTIVE").map(yard => planningYardOption(yard, { historical }));
}
