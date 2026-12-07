import { useState } from "react";
import { Button, Select, Switch } from "antd";
import type { RealPlanningLaneOption } from "~/sdk";
import type { LaneProductGroup } from "~/lib/production-plan-demo-lanes";
import SelectLanesModal from "../select-lanes-modal";
import { debugLaneOccupancy } from "./lane-occupancy-preview";

const DEBUG_ENABLED = import.meta.env.VITE_PRODUCTION_PLANNING_DEBUG_ENABLED === "true";
const scenarios = {
  normal: "Mixed availability",
  full: "All lanes full",
  invalid: "Saved selection becomes invalid",
  long: "Long text",
  unready: "All lanes unconfigured",
  capacity: "Capacity boundaries",
  many: "Many lanes",
  empty: "Empty",
} as const;
type Scenario = keyof typeof scenarios;
const group: LaneProductGroup = { key: "100:0", thicknessMm: 100, diameterMm: 0, bundleCount: 0, requiredMm: 0 };

/** Synthetic display values only; never supplied to the planning reducer or API. */
function previewLanes(scenario: Scenario): RealPlanningLaneOption[] {
  if (scenario === "empty") return [];
  const count = scenario === "many" ? 120 : scenario === "capacity" ? 5 : 12;
  return Array.from({ length: count }, (_, index): RealPlanningLaneOption => {
    const unready = scenario === "unready" || (scenario === "normal" || scenario === "long" || scenario === "invalid" ? index === 3 || index === 4
      : scenario === "capacity" && index === 4);
    const capacityMm = unready ? null : scenario === "capacity" ? [1, 100000, 9999999, 1234567][index] : 100000;
    const mixed = scenario === "normal" || scenario === "long" || scenario === "invalid";
    const occupiedMm = scenario === "full" || mixed && index === 0 ? capacityMm ?? 0
      : mixed && (index === 5 || index === 6) ? 60000 : 0;
    const usage = capacityMm === null ? undefined : {
      occupiedMm, availableMm: capacityMm - occupiedMm,
      occupiedGroupKey: occupiedMm === 0 ? null : index === 6 ? "150:0" : group.key,
    };
    return {
      BcResourceId: `debug-resource-${index + 1}`,
      no: scenario === "long" ? `YARD-MANUAL-LANE-LONG-CODE-${String(index + 1).padStart(3, "0")}` : `M-${String(index + 1).padStart(3, "0")}`,
      name: `Preview lane ${index + 1}`,
      laneStatus: unready ? index % 2 ? "NEW" : "NEEDS_CONFIGURATION" : "CONFIGURED",
      capacityMm, ...debugLaneOccupancy(capacityMm, usage),
      disabledReason: unready ? scenario === "long"
        ? "This returning Lane must be configured before it can be selected for production planning."
        : "Configure this lane first." : null,
    };
  });
}

function Preview({ scenario }: { scenario: Scenario }) {
  const [open, setOpen] = useState(false);
  const [lanes] = useState(() => previewLanes(scenario));
  const [selected, setSelected] = useState<string[]>(() => scenario === "invalid"
    ? ["M-001", "M-007", "M-004", "M-MISSING"]
    : scenario === "normal" || scenario === "long" || scenario === "full" ? []
    : lanes[0]?.laneStatus === "CONFIGURED" ? [lanes[0].no] : []);
  const assigned = scenario === "normal" || scenario === "long" ? lanes.slice(1, 3).map(lane => lane.no) : [];
  return <>
    <Button onClick={() => setOpen(true)}>Preview Select Lanes</Button>
    <span className="text-body-2 text-orange-700">{selected.length} preview lanes selected. Changes apply to this preview only.</span>
    {open && <SelectLanesModal group={group} codes={lanes.map(lane => lane.no)} realLanes={lanes}
      lanesByGroup={{ [group.key]: selected, "150:0": assigned }}
      onCancel={() => setOpen(false)} onApply={codes => { setSelected(codes); setOpen(false); }} />}
  </>;
}

export default function LaneSelectorDebug() {
  const [active, setActive] = useState(false);
  const [scenario, setScenario] = useState<Scenario>("normal");
  if (!DEBUG_ENABLED) return null;
  return <div className="mb-4 flex flex-wrap items-center gap-3 rounded border border-orange-200 bg-orange-50 p-3">
    <label className="flex items-center gap-2"><Switch checked={active} onChange={setActive} />Debug: Lane selector</label>
    {active && <>
      <Select<Scenario> aria-label="Lane selector debug scenario" className="w-64 max-w-full" value={scenario}
        options={Object.entries(scenarios).map(([value, label]) => ({ value, label }))} onChange={setScenario} />
      <Preview key={scenario} scenario={scenario} />
    </>}
  </div>;
}
