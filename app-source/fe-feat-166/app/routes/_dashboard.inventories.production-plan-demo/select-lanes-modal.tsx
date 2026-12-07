import { formatPlanningMeters } from "~/lib/production-planning-format";
import { useState } from "react";
import { Alert, Checkbox, Empty, Modal, Tooltip } from "antd";
import type { RealPlanningLaneOption } from "~/sdk";
import type { LaneProductGroup, LaneSelections } from "~/lib/production-plan-demo-lanes";
import { formatPlanningCount as formatNumber } from "~/lib/production-planning-format";
import { previewLaneOptions, type PreviewLaneOccupancy } from "./debug/lane-occupancy-preview";
import { planningLaneAvailability } from "~/lib/production-planning-real";

const meters = formatPlanningMeters;
const dimensions = (group: LaneProductGroup) => `${formatNumber(group.thicknessMm)} x ${formatNumber(group.diameterMm)} mm`;

/** Keep modal edits local until Apply, and exclude lanes reserved for other groups. */
export default function SelectLanesModal({ group, codes, lanesByGroup, onApply, onCancel, realLanes, previewOccupancy }: {
  previewOccupancy?: Record<string, PreviewLaneOccupancy>;
  realLanes?: RealPlanningLaneOption[];
  group: LaneProductGroup;
  codes: string[];
  lanesByGroup: LaneSelections;
  onApply: (codes: string[]) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(() => [...(lanesByGroup[group.key] ?? [])]);
  const reserved = new Set(Object.entries(lanesByGroup).flatMap(([key, lanes]) => key === group.key ? [] : (lanes ?? [])));
  const options = previewLaneOptions(realLanes ?? [], previewOccupancy);
  const byCode = new Map(options.map(lane => [lane.no, lane]));
  const availability = new Map(options.map(lane => [lane.no, planningLaneAvailability(lane)]));
  const configured = options.filter(lane => lane.laneStatus === "CONFIGURED");
  const allFull = configured.length > 0 && configured.every(lane => availability.get(lane.no)?.availableMm === 0);
  const selectedFull = draft.some(code => availability.get(code)?.availableMm === 0);
  const occupancyBlocks = (code: string) => {
    const usage = availability.get(code);
    return !!realLanes && (!usage || usage.availableMm === 0 || usage.occupiedGroupKey !== null && usage.occupiedGroupKey !== group.key);
  };
  const valid = draft.every((code) => codes.includes(code) && !reserved.has(code)
    && !occupancyBlocks(code))
    && new Set(draft).size === draft.length && (!realLanes || draft.length + reserved.size <= 100);
  return <Modal open width={720} className={`ppd-modal ppd-lane-selector${realLanes ? "" : " ppd-lane-selector-capacity-only"}`} title={`Select Lanes: ${dimensions(group)}`} okText="Apply"
    okButtonProps={{ disabled: !valid }} onCancel={onCancel} onOk={() => { if (valid) onApply(draft); }}>
    <div className="ppd-lane-selection-summary"><span>Select lanes for this panel size.</span><strong role="status">{formatNumber(draft.length)} selected</strong></div>
    {realLanes && draft.length + reserved.size > 100 && <Alert type="error" message="Select up to 100 lanes across all groups." />}
    {codes.length === 0 && draft.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No lanes available" />}
    {allFull && <Alert className="ppd-lane-capacity-alert" type="warning" showIcon
      message={<><strong>All lanes are full.</strong> Select another Yard or try again later.
        {selectedFull && <div>Remove selected Full lanes before applying.</div>}
      </>} />}
    <Checkbox.Group aria-label="Lanes" className="ppd-lane-checkboxes" value={draft} onChange={setDraft}>
      {[...new Set([...codes, ...draft])].map((code) => {
        const usage = availability.get(code);
        const full = usage?.availableMm === 0;
        const mismatch = !!usage?.occupiedGroupKey && usage.occupiedGroupKey !== group.key;
        const assigned = reserved.has(code);
        const lane = byCode.get(code);
        const unready = !!lane && (lane.laneStatus !== "CONFIGURED" || lane.capacityMm == null);
        const unavailable = !!realLanes && (!lane || !usage && !unready);
        const showReason = (unready || unavailable || full || mismatch) && !assigned;
        const reason = unready ? lane?.disabledReason ?? "Configure this lane first."
          : unavailable ? !lane ? "This saved lane is no longer available in this Yard. Remove this selection." : "Lane availability could not be loaded. Review the Lane options before selecting it."
          : full ? draft.includes(code) ? "This lane is full. Remove this selection and choose another lane." : "This lane is fully occupied. Choose another lane or check again after capacity is released."
          : "Used by another panel size.";
        const label = <span className="ppd-lane-option-label">
          <span className="ppd-lane-option-header">
            <strong className="ppd-lane-option-code">{code}</strong>
            {assigned && <span className="ppd-lane-option-status">Assigned</span>}
            {showReason && <span className="ppd-lane-option-unready-status">{unready ? "Not ready" : unavailable ? "Unavailable" : full ? "Full" : "Different size"}</span>}
            {!showReason && !assigned && usage && usage.occupiedMm > 0 && <span className="ppd-lane-option-status">Partial</span>}
          </span>
          <span className="ppd-lane-option-metrics">
            {realLanes && <span className="ppd-lane-option-capacity"><span>Available</span><b>{usage ? `${meters(usage.availableMm)} m` : "—"}</b></span>}
            {realLanes && <span className="ppd-lane-option-capacity"><span>Capacity</span><b>{lane?.capacityMm == null ? "—" : `${meters(lane.capacityMm)} m`}</b></span>}
          </span>
        </span>;
        const checkbox = <Checkbox key={code} value={code} disabled={(assigned || unready || unavailable || mismatch || full) && !draft.includes(code)}
          className={assigned ? "ppd-lane-option-assigned" : showReason ? "ppd-lane-option-unready" : undefined}>{label}</Checkbox>;
        return <Tooltip key={code} title={<><strong>{code}</strong>{assigned && <div>Already selected for another panel group in this plan.</div>}{showReason && <div>{reason}</div>}{usage && <><div>Used by other plans: {meters(usage.occupiedMm)} m</div><div>Panel size: {usage.occupiedGroupKey?.replace(":", " x ") ?? "None"}</div></>}</>} trigger={["hover", "focus", "click"]}>
          <span className="ppd-lane-option-help" tabIndex={0} role="button" aria-label={`${code}${assigned ? ": Already selected for another panel group in this plan." : showReason ? `: ${reason}` : usage ? `: ${meters(usage.availableMm)} m available` : ""}`}
            onKeyDown={event => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); event.currentTarget.click(); } }}>{checkbox}</span>
        </Tooltip>;
      })}
    </Checkbox.Group>
  </Modal>;
}

