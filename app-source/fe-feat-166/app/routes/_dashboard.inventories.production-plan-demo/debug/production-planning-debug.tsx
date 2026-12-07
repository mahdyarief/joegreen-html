import { useState } from "react";
import { Alert, Select, Switch } from "antd";

export const PRODUCTION_PLANNING_DEBUG_ENABLED =
  import.meta.env.VITE_PRODUCTION_PLANNING_DEBUG_ENABLED === "true";

export const productionPlanningDebugScenarioDefinitions = [
  { value: "laneMixed", label: "Lane - Mixed Availability", purpose: "Use the normal wizard. After Auto Bundle, select the Debug Yard in Auto Lane. M-001 has 100 m available; M-002 has 40 m for the same panel size; M-003 is occupied by a different size; Full lanes remain visible but disabled. Select M-002 only to preview Reduce against 81 m of demand, or M-001 to try Extra and Summary." },
  { value: "laneFull", label: "Lane - All Full", purpose: "Use the normal wizard through Auto Bundle, then choose the Debug Yard and open Select Lanes. The Yard stays visible, all configured lanes are Full and cannot be newly selected. Not ready lanes keep their configuration reason. Allocation and Next remain blocked." },
  { value: "reduceLong", label: "Reduce - Long Text", purpose: "Local display sample with 35-character Sales Order codes and 33-character item codes. Select only M-001, then run Process Auto Lane and open Reduce. The proposal reduces both Sales Order sources from 12 to 6 PCS and excludes Product Without SO: 36 to 12 PCS, 6 to 2 bundles. Review wrapping, numeric alignment and the Excluded on Apply tag. Cancel leaves the form unchanged. No data is saved." },
  { value: "reduce", label: "Reduce Plan Qty", purpose: "Select M-001 and M-002 for the panel group, then run Process Auto Lane. Three sources request 12 PCS each (81 m in total). The two 30 m lanes accommodate four of the six bundles. Reduce proposes 0 PCS for Product Without SO and retains 12 PCS for each Sales Order source: 36 to 24 PCS and 6 to 4 bundles. Cancel keeps the form unchanged. Apply updates the local form only." },
  { value: "extraSpace", label: "Extra with more than 10% space", purpose: "Select M-001, then run Process Auto Lane. All three regular bundles of 4 PCS fit in the 40 m lane, using 27 m and leaving 13 m (32.5%) available. No quantity reduction is required. Use Add Extra to test the remaining capacity. Dimension, panel length and capacity validations still apply. Submission is simulated locally." },
  { value: "normal", label: "Normal / mixed sources", purpose: "Test mixed Sales Order and Without SO sources: 12 PCS / 3 bundles. Select all three 10 m lanes; each uses 9 m. Add Extra manually to test the remaining capacity, then review Summary and simulate Draft or Process." },
  { value: "long", label: "Long text", purpose: "Test wrapping, truncation and tooltips for long product, customer, project, Yard and Lane labels. Quantities and allocation follow the Normal scenario." },
  { value: "estimated", label: "Estimated density", purpose: "Test the 1,000 kg/m³ density estimate and Partial volume. Complete allocation to reach Summary: Draft simulation is allowed, while Process must remain disabled." },
  { value: "notCalculated", label: "Not calculated", purpose: "Test unavailable volume using synthetic missing dry weight. Complete allocation to reach Summary: Draft simulation is allowed, while Process must remain disabled. This is an edge-case fixture." },
  { value: "capacity", label: "Insufficient capacity", purpose: "Test allocation failure: each bundle requires 9 m, but each Lane has only 8 m. Process Auto Lane with all configured lanes selected. Bundles must remain unallocated and Next to Summary must be blocked." },
  { value: "boundary", label: "Boundary limits", purpose: "Test the valid maximum: 100 selected sources, 100 lanes and 1,000 bundles. Select all 100 configured lanes and process allocation; Summary and local submit simulation should be available." },
] as const;

export type ProductionPlanningDebugScenario = typeof productionPlanningDebugScenarioDefinitions[number]["value"];
export type ProductionPlanningDebugBoundary = "sources" | "lanes" | "bundles";
const boundaryPurposes: Record<ProductionPlanningDebugBoundary, string> = {
  sources: "Test the 100-source limit with 101 selected sources. Validation must block Next from Sources until the selection is reduced.",
  lanes: "Test the 100-selected-Lane limit with 101 Lane options. Selecting 101 must block Apply; choosing 100 can still produce a valid allocation. The number of available options is not limited to 100.",
  bundles: "Test the 1,000-bundle limit with quantities that produce 1,001 bundles. Auto Bundle must report the limit and block Next until quantities are reduced.",
};

export function ProductionPlanningDebugNotice({ scenario, boundary }: { scenario: ProductionPlanningDebugScenario; boundary?: ProductionPlanningDebugBoundary }) {
  const definition = productionPlanningDebugScenarioDefinitions.find(option => option.value === scenario);
  const purpose = scenario === "boundary" && boundary ? boundaryPurposes[boundary] : definition?.purpose;
  return <Alert className="mb-4" type="info" showIcon message={`Debug preview: ${definition?.label ?? "local sample data"}`}
    description={<><p>{purpose}</p><p className="mt-2">This preview uses local sample data. Submission checks form validation only. No data is saved, and Sales Order quantities remain unchanged.</p></>} />;
}
export const productionPlanningDebugScenarios = Object.fromEntries(
  productionPlanningDebugScenarioDefinitions.map((scenario) => [scenario.value, scenario.label]),
) as Record<ProductionPlanningDebugScenario, string>;

export default function ProductionPlanningDebug({
  value,
  onChange,
  disabled = false,
  boundary,
  onBoundaryChange,
}: {
  value?: ProductionPlanningDebugScenario;
  disabled?: boolean;
  boundary?: ProductionPlanningDebugBoundary;
  onBoundaryChange?: (value: ProductionPlanningDebugBoundary | undefined) => void;
  onChange: (scenario: ProductionPlanningDebugScenario | undefined) => void;
}) {
  const [active, setActive] = useState(false);
  if (!PRODUCTION_PLANNING_DEBUG_ENABLED) return null;

  return <div className="mb-4 flex flex-wrap items-center gap-3 rounded border border-orange-200 bg-orange-50 p-3">
    <label className="flex items-center gap-2">
      <Switch disabled={disabled} checked={active} onChange={(checked) => { setActive(checked); if (!checked) onChange(undefined); }} />
      Debug: Production Planning
    </label>
    {active && <Select<ProductionPlanningDebugScenario>
      disabled={disabled}
      aria-label="Production Planning debug scenario"
      className="w-64 max-w-full"
      placeholder="Select debug scenario"
      value={value}
      options={productionPlanningDebugScenarioDefinitions.map(({ value, label }) => ({ value, label }))}
      onChange={onChange}
    />}
    {active && value === "boundary" && onBoundaryChange && <Select<"valid" | ProductionPlanningDebugBoundary>
      aria-label="Boundary debug variation"
      disabled={disabled}
      className="w-64 max-w-full"
      value={boundary ?? "valid"}
      options={[
        { value: "valid", label: "At limit: 100 sources / 100 lanes / 1,000 bundles" },
        { value: "sources", label: "101 sources: Sources validation" },
        { value: "lanes", label: "101 Lane options: select at most 100" },
        { value: "bundles", label: "1,001 bundles: Auto Bundle validation" },
      ]}
      onChange={(value) => onBoundaryChange(value === "valid" ? undefined : value)}
    />}
  </div>;
}
