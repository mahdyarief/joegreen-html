import type { RealPlanningCurrentSource, RealPlanningEditData, RealPlanningLaneOption, RealPlanningSavedSource } from "~/sdk";
import type { BundleResult, PlanningLine, PlanningOrder, SalesOrderLine } from "./production-plan-demo-bundles";
import type { ExtraItem } from "./production-plan-demo-extras";
import type { DemoLane, LaneResult } from "./production-plan-demo-lanes";
import { getPanelLengthError } from "./order-panel-length";
import { planningLaneCapacity } from "./production-planning-real";
import { initialPlanningState, type PlanningState, type WithoutSoSource } from "~/routes/_dashboard.inventories.production-plan-demo/planning-state";

const numberOrNull = (value: string | null | undefined) => value == null ? null : Number(value);

function fields(saved: RealPlanningSavedSource, current?: RealPlanningCurrentSource) {
  return {
    category: "PANEL" as const, ProductMasterId: current ? current.ProductMasterId ?? undefined : saved.ProductMasterId,
    itemCode: current ? current.itemCode : saved.itemCodeSnapshot,
    snapProductCode: saved.productCodeSnapshot, snapProductName: saved.productNameSnapshot, snapDisplaySpecification: null,
    displayOrder: saved.displayOrder ?? undefined,
    lengthMm: current ? current.lengthMm : saved.lengthMm,
    thicknessMm: current ? current.thicknessMm : saved.thicknessMm, diameterMm: current ? current.diameterMm : saved.diameterMm,
    panelType: current?.panelType,
    minPcsPerBundle: current ? current.minPcsPerBundle : saved.minPcsPerBundle,
    maxPcsPerBundle: current ? current.maxPcsPerBundle : saved.maxPcsPerBundle,
    widthMm: current ? current.widthMm : saved.widthMm,
    dryWeightPerM2: numberOrNull(current ? current.dryWeightPerM2 : saved.dryWeightPerM2),
    concreteDensityKgPerM3: current ? current.concreteDensityKgPerM3 : saved.isDensityEstimated ? null : saved.densityUsedKgPerM3,
  };
}

function salesLine(saved: RealPlanningSavedSource, current?: RealPlanningCurrentSource, useCurrent = false): SalesOrderLine {
  const row = fields(saved, useCurrent ? current : undefined);
  return { ...row, id: saved.OrderItemId!, ItemId: null, orderId: saved.OrderId!, orderCode: saved.orderCode ?? "Sales Order",
    quantity: current?.quantity ?? null, qtyProductionPlanned: current?.qtyProductionPlanned ?? undefined,
    qtyRemainingToPlan: current?.qtyRemainingToPlan ?? undefined, snapWidthMm: row.widthMm, snapDryWeightPerM2: row.dryWeightPerM2 };
}

function customLine(saved: RealPlanningSavedSource, current?: RealPlanningCurrentSource, useCurrent = false): WithoutSoSource {
  return { ...fields(saved, useCurrent ? current : undefined), kind: "WITHOUT_SO",
    id: `without-so:${saved.ProductMasterId}:${saved.lengthMm}`, qtyToPlan: saved.plannedQty,
    sourceIssue: useCurrent ? !current?.ProductMasterId ? "Product is unavailable. Remove this source and select an eligible product."
      : getPanelLengthError(current.lengthMm, current) : undefined };
}

/** One bounded edit-data response restores the graph; never rerun packing to recreate history. */
export function planningEditSeed(data: RealPlanningEditData) {
  const { draft, current } = data;
  if (!draft.sources.length || draft.sources.length > 100 || !draft.lanes.length || draft.lanes.length > 100) throw new Error("Unable to load the Draft sources or lanes. Reload the Draft. If the issue persists, contact an administrator.");
  const facts = new Map(current.sources.map(source => [source.ProductionPlanningSourceId, source]));
  const useCurrent = !data.validation.requiresReset;
  const salesSources = draft.sources.filter(source => source.sourceType === "SO").map(source => {
    if (!source.OrderId || !source.OrderItemId) throw new Error("Unable to load the saved Sales Order lines. Reload the Draft. If the issue persists, contact an administrator.");
    return { line: salesLine(source, facts.get(source.id), useCurrent), checked: true, real: true, qtyToPlan: source.plannedQty, unavailable: !facts.get(source.id)?.ProductMasterId };
  });
  const withoutSo = draft.sources.filter(source => source.sourceType === "WITHOUT_SO").map(source => customLine(source, facts.get(source.id), useCurrent));
  const soHeaders = new Map(current.salesOrders.map(order => [order.id, order]));
  const orders = [...new Map(draft.sources.filter(source => source.sourceType === "SO").map(source => [source.OrderId!, {
    id: source.OrderId!, orderCode: source.orderCode ?? "Sales Order", customerPoNumber: source.customerPoNumber,
    deliveryStartDate: soHeaders.get(source.OrderId!)?.deliveryStartDate ?? null,
    deliveryEndDate: soHeaders.get(source.OrderId!)?.deliveryEndDate ?? null,
    Project: source.Project ? { code: source.Project.code, name: source.Project.name, Customer: source.Customer ? { company: source.Customer.company, registrationNumber: soHeaders.get(source.OrderId!)?.customerRegistrationNumber ?? "" } : null } : null,
  } satisfies PlanningOrder])).values()];
  const currentLanes = new Map(current.lanes.map(lane => [lane.ProductionPlanningLaneId, lane]));
  const realLanes: RealPlanningLaneOption[] = draft.lanes.flatMap(lane => {
    const fact = currentLanes.get(lane.id);
    return !fact || fact.laneStatus === "MISSING_FROM_BC" ? [] : [{
      BcResourceId: lane.BcResourceId, no: lane.laneCode, name: lane.laneCode,
      laneStatus: fact.laneStatus, capacityMm: fact.capacityMm, disabledReason: fact.laneStatus === "CONFIGURED" ? null : "Lane needs configuration.",
      occupiedMm: fact.occupiedMm, availableMm: fact.availableMm,
      occupancyStatus: fact.occupancyStatus, occupiedGroupKey: fact.occupiedGroupKey,
    }];
  });
  const regular = new Map<string, PlanningLine>();
  for (const source of draft.sources) {
    if (source.sourceType === "EXTRA") continue;
    const row = fields(source, useCurrent ? facts.get(source.id) : undefined);
    const line: PlanningLine = source.sourceType === "SO"
      ? { ...row, kind: "SO", id: `so:${source.OrderItemId}`, orderId: source.OrderId!, orderCode: source.orderCode ?? "Sales Order", quantity: source.plannedQty }
      : { ...row, kind: "WITHOUT_SO", id: `without-so:${source.ProductMasterId}:${source.lengthMm}`, quantity: source.plannedQty };
    regular.set(source.id, line);
  }
  const savedSources = new Map(draft.sources.map(source => [source.id, source]));
  const savedLanes = new Map(draft.lanes.map(lane => [lane.id, lane]));
  const lanes = new Map<string, DemoLane>(), extras: ExtraItem[] = [];
  const groups: BundleResult["groups"] = [];
  let physicalCount = 0;
  for (const [index, group] of draft.bundleGroups.entries()) {
    physicalCount += group.bundleCount;
    if (!Number.isSafeInteger(group.bundleCount) || group.bundleCount < 1 || physicalCount > 1000
      || !Number.isInteger(group.piecesCount) || group.piecesCount < 1 || group.piecesCount > 65535) throw new Error("Unable to load the saved bundle quantities. Reload the Draft. If the issue persists, contact an administrator.");
    const source = savedSources.get(group.ProductionPlanningSourceId), lane = savedLanes.get(group.ProductionPlanningLaneId);
    if (!source || !lane) throw new Error("Unable to load the saved bundle allocation. Reload the Draft. If the issue persists, contact an administrator.");
    if (source.sourceType === "EXTRA") {
      if (group.bundleCount !== 1 || group.piecesCount !== source.plannedQty || extras.some(extra => extra.ProductMasterId === source.ProductMasterId && extra.lengthMm === source.lengthMm && extra.laneCode === lane.laneCode)) throw new Error("Unable to load the saved Extra bundle. Reload the Draft. If the issue persists, contact an administrator.");
      const fact = facts.get(source.id);
      extras.push({ ...fields(source, useCurrent ? fact : undefined), kind: "EXTRA", id: `extra:${lane.laneCode}:${source.ProductMasterId}:${source.lengthMm}`,
        laneCode: lane.laneCode, quantity: source.plannedQty, minLengthMm: fact?.minLengthMm, maxLengthMm: fact?.maxLengthMm, lengthStepMm: fact?.lengthStepMm });
      continue;
    }
    const line = regular.get(source.id)!;
    const key = `${line.thicknessMm}:${line.diameterMm}`;
    let target = lanes.get(lane.laneCode);
    if (!target) {
      const currentLane = currentLanes.get(lane.id);
      // A valid Draft keeps its placements, but uses the capacity BE just checked.
      const capacityMm = useCurrent ? currentLane?.capacityMm : lane.capacityMm;
      if (typeof capacityMm !== "number" || !Number.isSafeInteger(capacityMm) || capacityMm < 1
        || (useCurrent && currentLane?.laneStatus !== "CONFIGURED")) throw new Error("The current Lane capacity is unavailable. Reload the Draft. If the issue persists, contact an administrator.");
      const option = realLanes.find(option => option.BcResourceId === lane.BcResourceId);
      target = { code: lane.laneCode, BcResourceId: lane.BcResourceId, configuredCapacityMm: capacityMm,
        capacityMm: useCurrent && option ? planningLaneCapacity(option, key) : capacityMm,
        group: { key, thicknessMm: line.thicknessMm!, diameterMm: line.diameterMm!, bundleCount: 0, requiredMm: 0 }, bundles: [], usedMm: 0, pcs: 0 };
      lanes.set(lane.laneCode, target);
    }
    const id = `saved:${index}`;
    groups.push({ id, line, pcsPerBundle: group.piecesCount, bundleCount: group.bundleCount });
    for (let ordinal = 0; ordinal < group.bundleCount; ordinal++) {
      const usageMm = group.piecesCount * line.lengthMm!;
      target.bundles.push({ id: `${id}:${ordinal}`, laneGroupKey: key, line, pcs: group.piecesCount, usageMm });
      target.usedMm += usageMm; target.pcs += group.piecesCount;
      target.group.bundleCount++; target.group.requiredMm += usageMm;
    }
  }
  if ([...regular.values()].some(line => groups.filter(group => group.line.id === line.id).reduce((sum, group) => sum + group.pcsPerBundle * group.bundleCount, 0) !== line.quantity)) throw new Error("Saved bundle quantities do not match the requested source quantities. Reload the Draft. If the issue persists, contact an administrator.");
  if (draft.sources.filter(source => source.sourceType === "EXTRA").length !== extras.length) throw new Error("Unable to load the saved Lane allocation for Extra items. Reload the Draft. If the issue persists, contact an administrator.");
  const bundles: BundleResult = { groups, totalPcs: groups.reduce((sum, group) => sum + group.pcsPerBundle * group.bundleCount, 0), totalBundles: groups.reduce((sum, group) => sum + group.bundleCount, 0) };
  const allocation: LaneResult = { lanes: [...lanes.values()], unallocated: [], allocatedBundles: bundles.totalBundles, allocatedPcs: bundles.totalPcs, totalBundles: bundles.totalBundles, totalPcs: bundles.totalPcs, usedMm: [...lanes.values()].reduce((sum, lane) => sum + lane.usedMm, 0) };
  const lanesByGroup: Record<string, string[]> = {};
  for (const lane of lanes.values()) (lanesByGroup[lane.group.key] ??= []).push(lane.code);
  const state: PlanningState = { ...initialPlanningState, real: true, realLanes, salesSources, withoutSo, extras, bundles, allocation, lanesByGroup,
    orderIds: new Set(orders.map(order => order.id)), orderLoads: Object.fromEntries(orders.map(order => [order.id, "ready"])),
    yardCode: draft.YardConfigurationId, version: draft.version, productionDueDate: draft.productionDueDate };
  return { state, orders };
}

/** Explicit Reset adopts checked current metadata, retaining user selection and requested quantities. */
export function planningEditCorrections(state: PlanningState, data: RealPlanningEditData) {
  const facts = new Map(data.current.sources.map(source => [source.ProductionPlanningSourceId, source]));
  const savedSales = new Map(data.draft.sources.filter(source => source.sourceType === "SO").map(source => [source.OrderItemId, source]));
  const savedCustom = new Map(data.draft.sources.filter(source => source.sourceType === "WITHOUT_SO").map(source => [`without-so:${source.ProductMasterId}:${source.lengthMm}`, source]));
  return {
    salesSources: state.salesSources.map(source => { const saved = savedSales.get(source.line.id); if (!saved) return source;
      return { ...source, line: salesLine(saved, facts.get(saved.id), true), unavailable: !facts.get(saved.id)?.ProductMasterId }; }),
    withoutSo: state.withoutSo.map(source => { const saved = savedCustom.get(source.id); return saved ? { ...customLine(saved, facts.get(saved.id), true), qtyToPlan: source.qtyToPlan } : source; }),
  };
}
