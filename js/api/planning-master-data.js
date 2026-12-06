import { concreteDensity } from "../mock/concrete-density.js";
import { products } from "../mock/products.js";
import { yards } from "../mock/yards.js";
import { yards as seededPlanningYards, products as seededPlanningProducts } from "../mock/production-plannings.js";

export const inactiveProduct = id => products.some(p => p.id === id && (p.status === "INACTIVE" || p.deletedAt));

export function currentPlanDensity(source) {
  const master = products.find(p => p.id === (source.ProductMasterId ?? source.id));
  const panelType = master?.panelType ?? source.panelType;
  if (!panelType) return source;
  return { ...source, panelType, densityUsedKgPerM3: undefined, isDensityEstimated: false,
    concreteDensityKgPerM3: concreteDensity.byPanelType[panelType] ?? null, fallbackDensityKgPerM3: concreteDensity.fallback };
}

export function planningProducts() {
  return products.filter(p => p.category === "PANEL" && p.status === "PUBLISHED" && !p.deletedAt).map(currentPlanDensity);
}

export function planningYards({ historical = false } = {}) {
  // Existing plan and reporting fixtures keep their legacy IDs. New configurations use the saved Master Data record.
  return [...seededPlanningYards, ...yards.filter(yard => historical || yard.status === "ACTIVE").map(yard => ({
    id: yard.id, code: yard.code, name: yard.name, lanes: yard.lanes.map((lane, index) => {
      // Mock only: resource records have no geometry fields. Reuse the existing planning fixture profiles.
      const profile = seededPlanningYards[0].lanes[index % seededPlanningYards[0].lanes.length];
      const panel = products.find(p => p.id === seededPlanningProducts[index % seededPlanningProducts.length].id);
      return { id: lane.BcResourceId, BcResourceId: lane.BcResourceId, laneCode: lane.no,
        capacityMm: Math.round((lane.capacityMeters ?? 0) * 1000), otherUsedMm: 0,
        thicknessMm: lane.thicknessMm ?? panel?.thicknessMm ?? profile.thicknessMm,
        diameterMm: lane.diameterMm ?? panel?.diameterMm ?? profile.diameterMm,
        ready: lane.laneStatus === "CONFIGURED" && lane.capacityMeters > 0, status: lane.laneStatus };
    }),
  }))];
}
