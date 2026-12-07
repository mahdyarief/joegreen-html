import type { RealPlanningEditData, RealPlanningIssue } from "~/sdk";
import type { PlanningState } from "~/routes/_dashboard.inventories.production-plan-demo/planning-state";
import { planningLaneOptions, salesSourceError } from "~/routes/_dashboard.inventories.production-plan-demo/planning-state";
import { planningLaneAvailability } from "./production-planning-real";
import { extraUsageMm } from "./production-plan-demo-extras";
import { formatPlanningMeters } from "./production-planning-format";

/** One primary reason per selected Lane, in form order. No packing or data mutation. */
export function planningLaneIssues(state: PlanningState): string[] {
  const options = new Map(planningLaneOptions(state).map(lane => [lane.no, lane]));
  const allocations = new Map(state.allocation?.lanes.map(lane => [lane.code, lane]));
  const extraByLane = new Map<string, number>();
  for (const extra of state.extras) extraByLane.set(extra.laneCode, (extraByLane.get(extra.laneCode) ?? 0) + extraUsageMm(extra));
  const issues: string[] = [];
  for (const [group, codes] of Object.entries(state.lanesByGroup)) for (const code of codes ?? []) {
    const option = options.get(code), saved = allocations.get(code);
    let message: string | undefined;
    if (!option || saved?.BcResourceId && saved.BcResourceId !== option.BcResourceId) message = "This lane is no longer available in the selected Yard.";
    else if (option.laneStatus !== "CONFIGURED") message = "Configuration is required before this lane can be used.";
    else {
      const usage = planningLaneAvailability(option);
      const extraMm = extraByLane.get(code) ?? 0;
      const requiredMm = (saved?.usedMm ?? 0) + extraMm;
      if (!usage) message = "Lane availability could not be loaded. Review the Lane options.";
      else if (usage.availableMm === 0) message = "No capacity is currently available. Choose another lane.";
      else if (usage.occupiedGroupKey !== null && usage.occupiedGroupKey !== group) message = `Used by ${usage.occupiedGroupKey.replace(":", " x ")} mm panels. This group requires ${group.replace(":", " x ")} mm.`;
      else if (requiredMm > usage.availableMm) message = `${formatPlanningMeters(usage.availableMm)} m available; ${formatPlanningMeters(requiredMm)} m required${extraMm ? ", including Extra" : ""}.`;
    }
    if (message) issues.push(`${code}: ${message}`);
  }
  return issues;
}

export function planningIssueMessage(issue: RealPlanningIssue, sourceLabels: string[], laneLabels: string[]) {
  const source = /(?:^|\.)sources\.(\d+)(?:\.|$)/.exec(issue.path);
  const lane = /(?:^|\.)lanes\.(\d+)(?:\.|$)/.exec(issue.path);
  const context = source ? sourceLabels[Number(source[1])] ?? "Source"
    : lane ? laneLabels[Number(lane[1])] ?? "Lane" : "Production Planning";
  const field = issue.path.endsWith(".plannedQty") ? " / Qty to Plan"
    : issue.path.endsWith(".piecesCount") ? " / Bundle PCS" : "";
  return `${context}${field}: ${issue.message}`;
}

export function editPlanningIssues(data: RealPlanningEditData, state: PlanningState, afterReset: boolean) {
  return data.validation.issues.filter(issue => {
    if (!afterReset) return true;
    const match = /^draft\.sources\.(\d+)(?:\.|$)/.exec(issue.path);
    if (match) {
      const saved = data.draft.sources[Number(match[1])];
      if (!saved || saved.sourceType === "EXTRA") return false;
      const sale = saved.sourceType === "SO" ? state.salesSources.find(row => row.checked && row.line.id === saved.OrderItemId) : undefined;
      if (saved.sourceType === "SO" && !sale) return false;
      // A refresh verifies eligibility but cannot resolve an excessive requested quantity.
      if (sale && issue.path.endsWith(".plannedQty")) return !!salesSourceError(sale);
      if (sale?.eligibilityChecked && !sale.unavailable) return false;
      if (saved.sourceType === "WITHOUT_SO") {
        const custom = state.withoutSo.find(row => row.id === `without-so:${saved.ProductMasterId}:${saved.lengthMm}`);
        if (!custom || custom.eligibilityChecked) return false;
      }
      // Eligibility is not inferred from a non-null FK.
      return true;
    }
    // Reset removed the graph; current Yard/Lane eligibility is presented in Auto Lane.
    if (/^draft\.lanes(?:\.|$)/.test(issue.path)) return false;
    if (/YardConfigurationId$/.test(issue.path)) return false;
    return true;
  }).map(issue => planningIssueMessage(issue,
    data.draft.sources.map(source => `${source.orderCode ?? (source.sourceType === "EXTRA" ? "Extra" : "Without SO")}${source.displayOrder != null ? ` / Line ${source.displayOrder}` : ""} / ${source.itemCodeSnapshot}`),
    data.draft.lanes.map(lane => lane.laneCode)));
}
