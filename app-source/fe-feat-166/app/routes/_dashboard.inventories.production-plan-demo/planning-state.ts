import type { RealPlanningLaneOption } from "~/sdk";
import { planningLaneCapacity, realAutoBundles, realAutoLanes, realSourceError } from "~/lib/production-planning-real";
import {
  isPositiveInteger, planningLineError, planningLineSignature, processAutoBundles,
  type BundleResult, type PlanningLine, type SalesOrderLine,
} from "~/lib/production-plan-demo-bundles";
import { processAutoLanes, type LaneResult, type LaneSelections } from "~/lib/production-plan-demo-lanes";
import { demoPlannedQtyByLineId } from "~/lib/production-plan-demo-fixtures";
import { laneExtraError, type ExtraItem } from "~/lib/production-plan-demo-extras";
import { reducePlanToFit, type ReduceResult, type ReduceSuccess } from "~/lib/production-planning-reduce";
import { previewLaneOptions, type PreviewLaneOccupancy } from "./debug/lane-occupancy-preview";

export type SalesOrderSource = {
  real?: boolean;
  line: SalesOrderLine;
  checked: boolean;
  qtyToPlan: number | null;
  unavailable?: boolean;
  eligibilityChecked?: boolean;
};

export type WithoutSoSource = Omit<Extract<PlanningLine, { kind: "WITHOUT_SO" }>, "quantity"> & {
  qtyToPlan: number | null;
  sourceIssue?: string;
  eligibilityChecked?: boolean;
};

export type OrderLoad =
  | { status: "loading" | "error" }
  | { status: "ready"; lines: SalesOrderLine[]; real?: boolean };

export type PlanningState = {
  real?: boolean;
  realLanes?: RealPlanningLaneOption[];
  /** Supplied only by local debug fixtures; real API data never populates this. */
  previewOccupancy?: Record<string, PreviewLaneOccupancy>;
  version?: number;
  productionDueDate?: string;
  orderIds: Set<number>;
  orderLoads: Partial<Record<number, OrderLoad["status"]>>;
  salesSources: SalesOrderSource[];
  withoutSo: WithoutSoSource[];
  bundles: BundleResult | null;
  error: string | null;
  sourceRevision: number;
  yardCode: string | undefined;
  lanesByGroup: LaneSelections;
  allocation: LaneResult | null;
  laneError: string | null;
  extras: ExtraItem[];
};

type PlanningAction =
  | { type: "reduce-to-fit"; expectedState: PlanningState; result: ReduceSuccess }
  | { type: "hydrate-edit"; state: PlanningState }
  | { type: "reset-calculation"; corrections?: Pick<PlanningState, "salesSources" | "withoutSo"> }
  | { type: "lane-data"; lanes: RealPlanningLaneOption[] }
  | { type: "orders"; ids: Set<number> }
  | { type: "order-load"; orderId: number; load: OrderLoad }
  | { type: "check"; id: string; checked: boolean }
  | { type: "check-order"; orderId: number; checked: boolean }
  | { type: "sales-qty"; id: string; qty: number | null }
  | { type: "add-product"; source: WithoutSoSource }
  | { type: "remove-product"; id: string }
  | { type: "product-qty"; id: string; qty: number | null }
  | { type: "process" }
  | { type: "yard"; code: string | undefined }
  | { type: "lanes"; groupKey: string; codes: string[] }
  | { type: "reset-lanes" }
  | { type: "add-extra"; extra: ExtraItem; allocation: LaneResult }
  | { type: "remove-extra"; id: string }
  | { type: "process-lanes" };

export const initialPlanningState: PlanningState = {
  orderIds: new Set(), orderLoads: {},
  salesSources: [], withoutSo: [], bundles: null, error: null, sourceRevision: 0,
  yardCode: undefined, lanesByGroup: {}, allocation: null, laneError: null, extras: [],
};

export function remainingQty({ line, real }: SalesOrderSource): number | null {
  if (real) {
    const planned = line.qtyProductionPlanned, remaining = line.qtyRemainingToPlan;
    return typeof line.quantity === "number" && Number.isSafeInteger(line.quantity) && Number.isSafeInteger(planned) && planned != null && planned >= 0
      && Number.isSafeInteger(remaining) && remaining != null && remaining >= 0 && line.quantity - planned === remaining ? remaining : null;
  }
  const planned = demoPlannedQtyByLineId[line.id] ?? 0;
  return isPositiveInteger(line.quantity) && Number.isSafeInteger(planned) && planned >= 0 && planned <= line.quantity
    ? line.quantity - planned : null;
}

function projectSalesLine(source: SalesOrderSource, quantity: number): PlanningLine {
  const { line } = source;
  return { ...line, kind: "SO", id: `so:${line.id}`, quantity, widthMm: line.snapWidthMm, dryWeightPerM2: line.snapDryWeightPerM2 };
}

export function salesSourceError(source: SalesOrderSource): string | undefined {
  const remaining = remainingQty(source);
  if (source.unavailable) return "This line is no longer available. Uncheck it or refresh the order.";
  if (remaining == null) return source.real ? "Sales Order quantities are unavailable or inconsistent. Refresh the lines." : "Source quantity or simulated progress is invalid.";
  if (!source.checked) return;
  if (!isPositiveInteger(source.qtyToPlan) || source.qtyToPlan > remaining) {
    return remaining === 0 ? "No remaining quantity. Uncheck this line."
      : `Enter a whole quantity from 1 to ${remaining}.`;
  }
  const line = projectSalesLine(source, source.qtyToPlan);
  return (source.real ? realSourceError(line) : undefined) ?? planningLineError(line);
}

export function productSourceError(source: WithoutSoSource): string | undefined {
  return source.sourceIssue ?? planningLineError({ ...source, quantity: source.qtyToPlan ?? 0 });
}

/** Block the entire calculation when any included source is invalid. */
export function calculationSources({ salesSources, withoutSo }: Pick<PlanningState, "salesSources" | "withoutSo">) {
  const selected = salesSources.filter((source) => source.checked);
  const lines = [
    ...selected.flatMap((source) => salesSourceError(source) ? [] : [projectSalesLine(source, source.qtyToPlan!)]),
    ...withoutSo.flatMap((source): PlanningLine[] => productSourceError(source) ? [] : [{ ...source, quantity: source.qtyToPlan! }]),
  ];
  const count = selected.length + withoutSo.length;
  return { lines, count, valid: lines.length === count };
}

function invalidateSources(state: PlanningState): PlanningState {
  return { ...clearAllocation(state), bundles: null, error: null, lanesByGroup: {} };
}

export function previewPlanningReduction(state: PlanningState): ReduceResult {
  const { lines, valid } = calculationSources(state);
  if (!state.real || !valid || hasUnreadyOrders(state) || !state.allocation?.unallocated.length) {
    return { ok: false, error: "Review planning sources and process Auto Lane before reducing quantities." };
  }
  return reducePlanToFit({ lines, selections: state.lanesByGroup,
    bundle: state.real ? realAutoBundles : processAutoBundles,
    allocate: (bundles, selections) => state.real
      ? realAutoLanes(bundles, planningLaneOptions(state), selections)
      : processAutoLanes(bundles, state.yardCode, selections),
  });
}

export function planningLaneOptions(state: PlanningState) {
  return previewLaneOptions(state.realLanes ?? [], state.previewOccupancy);
}

function clearAllocation(state: PlanningState): PlanningState {
  return { ...state, allocation: null, laneError: null, extras: [] };
}

/** Refresh display/volume projections without changing physical division or placement. */
function refreshSalesProjections(state: PlanningState, sources: SalesOrderSource[]): PlanningState {
  const byId = new Map(sources.map(source => [`so:${source.line.id}`, source]));
  const update = (line: PlanningLine): PlanningLine => {
    const source = line.kind === "SO" ? byId.get(line.id) : undefined;
    return source ? projectSalesLine(source, line.quantity) : line;
  };
  return {
    ...state,
    bundles: state.bundles && { ...state.bundles, groups: state.bundles.groups.map(group => ({ ...group, line: update(group.line) })) },
    allocation: state.allocation && {
      ...state.allocation,
      lanes: state.allocation.lanes.map(lane => ({ ...lane, bundles: lane.bundles.map(bundle => ({ ...bundle, line: update(bundle.line) })) })),
      unallocated: state.allocation.unallocated.map(bundle => ({ ...bundle, line: update(bundle.line) })),
    },
  };
}

export function hasUnreadyOrders(state: PlanningState): boolean {
  const participatingOrders = new Set(state.salesSources.flatMap(({ checked, line }) => checked ? [line.orderId] : []));
  return [...state.orderIds].some((id) => {
    const status = state.orderLoads[id];
    return status == null || status === "loading" || (status === "error" && participatingOrders.has(id));
  });
}

/** Apply async source updates against current selections, never captured request-time state. */
export function planningReducer(state: PlanningState, action: PlanningAction): PlanningState {
  switch (action.type) {
    case "reduce-to-fit": {
      // Refetch, selection or quantity changes invalidate a modal's captured result.
      if (!state.real) return state;
      if (state !== action.expectedState) return { ...state, laneError: "Planning data changed. Review quantities and calculate again." };
      const current = calculationSources(state);
      if (!current.valid || hasUnreadyOrders(state)) return state;
      const quantities = new Map(action.result.lines.map(line => [line.id, line.quantity]));
      return { ...state,
        salesSources: state.salesSources.map(source => {
          if (!source.checked) return source;
          const qty = quantities.get(`so:${source.line.id}`) ?? 0;
          return { ...source, checked: qty > 0, qtyToPlan: qty };
        }),
        withoutSo: state.withoutSo.flatMap(source => {
          const qty = quantities.get(source.id) ?? 0;
          return qty > 0 ? [{ ...source, qtyToPlan: qty }] : [];
        }),
        bundles: action.result.bundles, allocation: action.result.allocation,
        lanesByGroup: action.result.selections, extras: [], error: null, laneError: null,
      };
    }
    case "hydrate-edit":
      return action.state;
    case "lane-data": {
      if (JSON.stringify(state.realLanes) === JSON.stringify(action.lanes)) return state;
      // Refresh effective capacity without changing Bundle placement, quantities or Extra.
      const options = new Map(planningLaneOptions({ ...state, realLanes: action.lanes }).map(lane => [lane.no, lane]));
      const lanes = state.allocation?.lanes.map(lane => {
        const option = options.get(lane.code);
        if (!option || option.BcResourceId !== lane.BcResourceId) return lane;
        try {
          const capacityMm = planningLaneCapacity(option, lane.group.key);
          return capacityMm === lane.capacityMm && option.capacityMm === lane.configuredCapacityMm
            ? lane : { ...lane, configuredCapacityMm: option.capacityMm!, capacityMm };
        }
        catch { return lane; } // Keep the previous result for review; payload preparation still rejects invalid facts.
      });
      const allocation = state.allocation && lanes && lanes.some((lane, index) => lane !== state.allocation!.lanes[index])
        ? { ...state.allocation, lanes } : state.allocation;
      return { ...state, realLanes: action.lanes, allocation };
    }
    case "reset-calculation":
      return { ...state, ...action.corrections, bundles: null, allocation: null, error: null, laneError: null, extras: [], lanesByGroup: {} };
    case "add-extra": {
      const additional = state.extras.some(e => e.id === action.extra.id) ? 0 : 1;
      if (state.real && (state.salesSources.filter(s => s.checked).length + state.withoutSo.length + state.extras.length + additional > 100
        || (state.bundles?.totalBundles ?? 0) + state.extras.length + additional > 1000)) return { ...state, laneError: "Planning supports up to 100 sources and 1,000 bundles, including Extra." };
      // Recheck against current state, not a modal's captured capacity or allocation.
      if (!state.allocation || action.allocation !== state.allocation || state.allocation.unallocated.length || hasUnreadyOrders(state)) return state;
      let lane = state.allocation.lanes.find((row) => row.code === action.extra.laneCode);
      if (state.real && lane) {
        const code = lane.code;
        const option = planningLaneOptions(state).find(option => option.no === code);
        if (!option || option.BcResourceId !== lane.BcResourceId) return { ...state, laneError: "Lane allocation is unavailable." };
        try { lane = { ...lane, capacityMm: planningLaneCapacity(option, lane.group.key) }; }
        catch (error) { return { ...state, laneError: error instanceof Error ? error.message : "Lane availability is unavailable." }; }
      }
      const error = lane ? laneExtraError(action.extra, lane, state.extras) : "Lane allocation is unavailable.";
      if (error) return { ...state, laneError: error };
      const prior = state.extras.find((row) => row.id === action.extra.id);
      const quantity = (prior?.quantity ?? 0) + action.extra.quantity;
      if (!Number.isSafeInteger(quantity) || (state.real && quantity > 65535)) return { ...state, laneError: "An Extra bundle supports up to 65,535 PCS." };
      return { ...state, laneError: null, extras: prior
        ? state.extras.map((row) => row.id === prior.id ? { ...row, quantity } : row)
        : [...state.extras, action.extra] };
    }
    case "remove-extra":
      return { ...state, extras: state.extras.filter((row) => row.id !== action.id), laneError: null };
    case "orders": {
      if (state.orderIds.size === action.ids.size && [...action.ids].every((id) => state.orderIds.has(id))) return state;
      const orderLoads = Object.fromEntries(Object.entries(state.orderLoads).filter(([id]) => action.ids.has(Number(id))));
      return invalidateSources({ ...state, orderIds: action.ids, orderLoads, salesSources: state.salesSources.filter(({ line }) => action.ids.has(line.orderId)) });
    }
    case "order-load": {
      if (!state.orderIds.has(action.orderId)) return state;
      const { load } = action;
      const current = state.salesSources.filter(({ line }) => line.orderId === action.orderId);
      const next = state.orderLoads[action.orderId] === load.status ? state : {
        ...state, orderLoads: { ...state.orderLoads, [action.orderId]: load.status },
      };
      if (load.status !== "ready") {
        // A failed read cannot certify previously selected lines for processing.
        return load.status === "error" && next !== state && current.some((source) => source.checked)
          ? invalidateSources(next) : next;
      }
      // No line search: this bounded response represents all PANEL lines under the 50-line SO contract.
      const incoming = load.lines.filter((line) => line.orderId === action.orderId && line.category === "PANEL");
      const previous = new Map(current.map((source) => [source.line.id, source]));
      const ids = new Set(incoming.map((line) => line.id));
      const refreshed: SalesOrderSource[] = incoming.map((line) => {
        const prior = previous.get(line.id);
        return { line, real: load.real ?? state.real, checked: prior?.checked ?? false, qtyToPlan: prior ? prior.qtyToPlan : 0, eligibilityChecked: true };
      });
      for (const source of current) {
        if (source.checked && !ids.has(source.line.id)) refreshed.push({ ...source, unavailable: true });
      }
      const refreshedById = new Map(refreshed.map(source => [source.line.id, source]));
      const changed = current.some(prior => {
        if (!prior.checked) return false;
        const source = refreshedById.get(prior.line.id);
        return !source || !!prior.unavailable !== !!source.unavailable
          || planningLineSignature(prior.line) !== planningLineSignature(source.line);
      });
      const updated = { ...next,
        salesSources: [...state.salesSources.filter(({ line }) => line.orderId !== action.orderId), ...refreshed],
        sourceRevision: state.sourceRevision + (changed ? 1 : 0) };
      // Current counters still gate Next/Save through salesSourceError; never clamp requested PCS.
      return changed ? invalidateSources(updated) : refreshSalesProjections(updated, refreshed);
    }
    case "check":
    case "check-order": {
      let changed = false;
      const salesSources = state.salesSources.flatMap((source) => {
        const matches = action.type === "check"
          ? source.line.id === action.id
          : source.line.orderId === action.orderId;
        if (!matches) return [source];
        if (!action.checked && source.unavailable) {
          changed = true;
          return [];
        }
        if (source.checked === action.checked) return [source];
        const remaining = remainingQty(source);
        if (action.checked && (state.orderLoads[source.line.orderId] !== "ready"
          || !isPositiveInteger(remaining) || source.unavailable)) return [source];
        changed = true;
        return [{ ...source, checked: action.checked, qtyToPlan: action.checked ? remaining : 0 }];
      });
      return changed ? invalidateSources({ ...state, salesSources }) : state;
    }
    case "sales-qty":
      return invalidateSources({ ...state, salesSources: state.salesSources.map((source) =>
        source.line.id === action.id && source.checked ? { ...source, qtyToPlan: action.qty } : source) });
    case "add-product":
      if (state.withoutSo.some((row) => row.ProductMasterId === action.source.ProductMasterId && row.lengthMm === action.source.lengthMm)) return state;
      return invalidateSources({ ...state, withoutSo: [...state.withoutSo, { ...action.source, eligibilityChecked: true }] });
    case "remove-product":
      return invalidateSources({ ...state, withoutSo: state.withoutSo.filter((row) => row.id !== action.id) });
    case "product-qty":
      return invalidateSources({ ...state, withoutSo: state.withoutSo.map((row) => row.id === action.id ? { ...row, qtyToPlan: action.qty } : row) });
    case "process": {
      const { lines, valid } = calculationSources(state);
      if (!valid || hasUnreadyOrders(state)) return { ...invalidateSources(state), error: "Review the selected planning sources." };
      try {
        return { ...invalidateSources(state), bundles: state.real ? realAutoBundles(lines) : processAutoBundles(lines) };
      } catch (error) {
        return { ...invalidateSources(state), error: error instanceof Error ? error.message : "Unable to process auto bundle." };
      }
    }
    case "yard":
      return action.code === state.yardCode ? state : { ...clearAllocation(state), yardCode: action.code, lanesByGroup: {} };
    case "lanes": {
      if (!state.bundles) return state;
      const prior = state.lanesByGroup[action.groupKey] ?? [];
      const codes = [...action.codes].sort();
      if (prior.length === codes.length && prior.every((code, index) => code === codes[index])) return state;
      return { ...clearAllocation(state), lanesByGroup: { ...state.lanesByGroup, [action.groupKey]: codes } };
    }
    case "reset-lanes":
      return clearAllocation(state);
    case "process-lanes":
      if (hasUnreadyOrders(state)) return { ...clearAllocation(state), laneError: "Review the selected planning sources." };
      if (!state.bundles) return { ...clearAllocation(state), laneError: "Process auto bundle before allocating lanes." };
      try {
        return { ...clearAllocation(state), allocation: state.real ? realAutoLanes(state.bundles, planningLaneOptions(state), state.lanesByGroup) : processAutoLanes(state.bundles, state.yardCode, state.lanesByGroup) };
      } catch (error) {
        return { ...clearAllocation(state), laneError: error instanceof Error ? error.message : "Unable to process auto lane." };
      }
  }
}
