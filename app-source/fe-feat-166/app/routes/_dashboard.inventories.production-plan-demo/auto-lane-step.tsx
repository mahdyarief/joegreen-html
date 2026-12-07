import { formatPlanningMeters } from "~/lib/production-planning-format";
import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Empty, Select, Table, Tag, Tooltip } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useDebouncedCallback } from "use-debounce";
import type { RealPlanningYardOption, RealPlanningLaneOption } from "~/sdk";
import { demoYards, laneCodes } from "~/lib/production-plan-demo";
import { planningSourceLabel, type BundleResult } from "~/lib/production-plan-demo-bundles";
import {
  describeLaneGroups, MAX_DEMO_LANE_BUNDLES,
  type DemoLane, type LaneProductGroup, type LaneResult, type LaneSelections,
} from "~/lib/production-plan-demo-lanes";
import { formatPlanningCount as formatNumber } from "~/lib/production-planning-format";
import SectionHeading from "./section-heading";
import InfoHint from "./info-hint";
import { HeaderHint } from "~/components/production-planning-preview";
import ExtraItemsSection from "./extra-items-section";
import AddExtraModal from "./add-extra-modal";
import SelectLanesModal from "./select-lanes-modal";
import type { PreviewLaneOccupancy } from "./debug/lane-occupancy-preview";
import LaneSelectorDebug from "./debug/lane-selector-debug";
import { canAddLaneExtra, lanesWithExtras, type ExtraItem } from "~/lib/production-plan-demo-extras";
import type { ReduceResult, ReduceSuccess } from "~/lib/production-planning-reduce";
import ReducePlanModal from "./reduce-plan-modal";
import { planningLaneAvailability } from "~/lib/production-planning-real";
import { previewLaneOptions } from "./debug/lane-occupancy-preview";

const meters = formatPlanningMeters;
const dimensions = (group: LaneProductGroup) => `${formatNumber(group.thicknessMm)} x ${formatNumber(group.diameterMm)} mm`;
const sourceColors = ["#278561", "#3186aa", "#b17c19", "#b34d77", "#287d84", "#8061a6"];

/** Keep a source's color independent of additions, removals and display order. */
function sourceColor(id: string): string {
  let hash = 0;
  for (let index = 0; index < id.length; index++) {
    hash = (Math.imul(hash, 31) + id.charCodeAt(index)) >>> 0;
  }
  return sourceColors[hash % sourceColors.length];
}

function LaneUsage({ lane, regularLane, colors, allowExtras, extras, onAdd, real, localProducts, availability }: {
  availability: ReturnType<typeof planningLaneAvailability>;
  localProducts?: import("./debug/production-planning-debug-fixtures").DebugProduct[];
  real?: boolean;
  lane: DemoLane; regularLane: DemoLane; colors: Map<string, string>; allowExtras: boolean;
  extras: ExtraItem[]; onAdd: (extra: ExtraItem) => void;
}) {
  const [extraOpen, setExtraOpen] = useState(false);
  // A recalculated regular allocation must not retain an old lane's modal context.
  useEffect(() => { setExtraOpen(false); }, [regularLane]);
  const remainingMm = real ? availability ? availability.availableMm - lane.usedMm : null : lane.capacityMm - lane.usedMm;
  const displayCapacity = availability?.capacityMm ?? lane.configuredCapacityMm ?? lane.capacityMm;
  const invalid = real && (!availability || availability.availableMm === 0 || remainingMm != null && remainingMm < 0
    || availability.occupiedGroupKey !== null && availability.occupiedGroupKey !== lane.group.key);
  const extraEligible = allowExtras && !invalid && canAddLaneExtra(regularLane) && remainingMm != null && remainingMm > 0;
  const [hovered, setHovered] = useState<number | "other" | null>(null);
  const hoveredBundle = typeof hovered === "number" ? lane.bundles[hovered] : undefined;
  const tooltip = hovered === "other" && availability ? `Used by other plans: ${meters(availability.occupiedMm)} m` : hoveredBundle ? <>
    <div>{planningSourceLabel(hoveredBundle.line)}</div>
    <div>{hoveredBundle.line.itemCode ?? hoveredBundle.line.snapProductCode}</div>
    <div>{formatNumber(hoveredBundle.line.lengthMm)} mm / {formatNumber(hoveredBundle.pcs)} PCS / {meters(hoveredBundle.usageMm)} m</div>
  </> : null;

  return <div className="ppd-lane">
    <div className="ppd-heading">
      <strong className={real ? "ppd-lane-usage-title" : undefined}>{lane.code} <Tag>{dimensions(lane.group)}</Tag>{invalid && <Tag color="error">{availability ? "Review required" : "Unavailable"}</Tag>}</strong>
      <span>{real && !availability ? `${meters(lane.usedMm)} m this plan` : <>{availability ? `${meters(availability.occupiedMm)} m other plans + ` : ""}{meters(lane.usedMm)} / {meters(displayCapacity)} m</>}</span>
    </div>
    <Tooltip title={tooltip} open={!!tooltip}>
      <div className={`ppd-track${invalid ? " ppd-track-invalid" : ""}`} role="img" aria-label={`${lane.code}: ${availability ? `${meters(availability.occupiedMm)} meters used by other plans, ` : real ? "availability unavailable, " : ""}${meters(lane.usedMm)} meters used by this plan${remainingMm == null ? "" : `, ${meters(remainingMm)} meters remaining`}${invalid ? ", review required" : ""}`}
        onMouseOver={(event) => {
          const { bundleIndex, otherPlans } = (event.target as HTMLElement).dataset;
          setHovered(otherPlans ? "other" : bundleIndex === undefined ? null : Number(bundleIndex));
        }}
        onMouseLeave={() => setHovered(null)}>
        {!!availability?.occupiedMm && <div className="ppd-segment" data-other-plans="true" style={{ width: `${availability.occupiedMm / displayCapacity * 100}%`, backgroundColor: "#8c8c8c" }} />}
        {(!real || availability) && lane.bundles.map((bundle, index) => <div key={bundle.id} className={`ppd-segment${bundle.line.kind === "EXTRA" ? " ppd-segment-extra" : ""}`} data-bundle-index={index}
          style={{ width: `${bundle.usageMm / displayCapacity * 100}%`, backgroundColor: colors.get(bundle.line.id) }} />)}
      </div>
    </Tooltip>
    <div className="ppd-lane-caption">
      <span>Balance: {remainingMm == null ? "—" : `${meters(remainingMm)} m`}</span>
      <span>{formatNumber(lane.bundles.length)} bundles / {formatNumber(lane.pcs)} PCS</span>
    </div>
    {lane.usedMm > regularLane.usedMm && <div className="ppd-lane-caption">
      <span>Regular: {meters(regularLane.usedMm)} m</span><span>Extra: {meters(lane.usedMm - regularLane.usedMm)} m</span>
    </div>}
    {extraEligible && <div className="ppd-lane-extra-action"><Button className="ppd-add-extra-button" size="middle"
      color="green" variant="solid" icon={<PlusOutlined />} aria-label={`Add extra to ${lane.code}`}
      onClick={() => setExtraOpen(true)}>Add Extra</Button></div>}
    {extraEligible && extraOpen && <AddExtraModal real={real} localProducts={localProducts} lane={regularLane} extras={extras} onAdd={onAdd} onClose={() => setExtraOpen(false)} />}
  </div>;
}

type Props = {
  laneIssues?: string[];
  yardUnavailable?: boolean;
  previewOccupancy?: Record<string, PreviewLaneOccupancy>;
  reductionState?: object;
  onPreviewReduce?: () => { result: ReduceResult; apply: () => void };
  localProducts?: import("./debug/production-planning-debug-fixtures").DebugProduct[];
  extrasEnabled?: boolean;
  realYards?: RealPlanningYardOption[];
  realLanes?: RealPlanningLaneOption[];
  lookupLoading?: boolean;
  lookupError?: string;
  onRetry?: () => void;
  onSearchYards?: (search: string) => void;
  bundles: BundleResult | null;
  yardCode: string | undefined;
  lanesByGroup: LaneSelections;
  result: LaneResult | null;
  error: string | null;
  blocked: boolean;
  extras: ExtraItem[];
  onAddExtra: (extra: ExtraItem) => void;
  onRemoveExtra: (id: string) => void;
  onYard: (code: string | undefined) => void;
  onLanes: (groupKey: string, codes: string[]) => void;
  onProcess: () => void;
  onReset: () => void;
};

export default function AutoLaneStep({
  bundles, yardCode, lanesByGroup, result, error, blocked, onYard, onLanes, onProcess, onReset, extras, onAddExtra, onRemoveExtra,
  realYards, realLanes, lookupLoading, lookupError, onRetry, onSearchYards, extrasEnabled = true, localProducts,
  reductionState, onPreviewReduce, previewOccupancy, laneIssues = [], yardUnavailable = false,
}: Props) {
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [reduction, setReduction] = useState<{ result: ReduceSuccess; apply: () => void; state: object | undefined; beforeBundles: number; beforePcs: number } | null>(null);
  const [reduceError, setReduceError] = useState<string>();
  useEffect(() => { setReduceError(undefined); }, [result]);
  const previewReduction = () => {
    if (!onPreviewReduce || !result) return;
    const preview = onPreviewReduce();
    if (!preview.result.ok) { setReduceError(preview.result.error); return; }
    setReduceError(undefined);
    setReduction({ ...preview, result: preview.result, state: reductionState, beforeBundles: result.totalBundles, beforePcs: result.totalPcs });
  };
  const searchYards = useDebouncedCallback((value: string) => onSearchYards?.(value.trim()), 500);
  useEffect(() => () => searchYards.cancel(), [searchYards]);
  const real = realYards !== undefined;
  const options = useMemo(() => previewLaneOptions(realLanes ?? [], previewOccupancy), [realLanes, previewOccupancy]);
  const byCode = new Map(options.map(lane => [lane.no, lane]));
  const byResource = new Map(options.map(lane => [lane.BcResourceId, lane]));
  const optionFor = (lane: DemoLane) => lane.BcResourceId ? byResource.get(lane.BcResourceId) : byCode.get(lane.code);
  const availabilityFor = (lane: DemoLane) => planningLaneAvailability(optionFor(lane));
  const invalidLane = (lane: DemoLane) => {
    if (!real) return false;
    const usage = availabilityFor(lane);
    return !usage || usage.availableMm === 0 || lane.usedMm > usage.availableMm || usage.occupiedGroupKey !== null && usage.occupiedGroupKey !== lane.group.key;
  };
  const yard = real ? realYards.find(candidate => candidate.id === yardCode) : demoYards.find((candidate) => candidate.code === yardCode);
  const { groups, unavailableSources } = useMemo(() => describeLaneGroups(bundles), [bundles]);
  const editingGroup = groups.find((group) => group.key === editingKey);
  const overLimit = !!bundles && bundles.totalBundles > (real ? 1000 : MAX_DEMO_LANE_BUNDLES);
  const canProcess = !blocked && !yardUnavailable && !lookupLoading && !lookupError && !!yard && groups.length > 0 && !unavailableSources.length && !overLimit
    && groups.every(({ key }) => !!lanesByGroup[key]?.length && (!real || lanesByGroup[key]!.every(code => {
      const usage = planningLaneAvailability(byCode.get(code));
      return !!usage && usage.availableMm > 0 && (usage.occupiedGroupKey === null || usage.occupiedGroupKey === key);
    })));
  const sources = useMemo(() => [...new Map([...(bundles?.groups.map(({ line }) => [line.id, line] as const) ?? []),
    ...extras.map((line) => [line.id, line] as const)]).values()]
    .sort((a, b) => Number(a.kind === "EXTRA") - Number(b.kind === "EXTRA") || a.id.localeCompare(b.id)), [bundles, extras]);
  const colors = useMemo(() => new Map(sources.map((line, index) => [
    line.id, real ? sourceColor(line.id) : sourceColors[index % sourceColors.length],
  ])), [sources, real]);
  const effectiveLanes = useMemo(() => lanesWithExtras(result, extras), [result, extras]);
  const hasInvalidLanes = yardUnavailable || effectiveLanes.some(invalidLane);
  const previousResults = !!lookupLoading || !!lookupError || laneIssues.length > 0;
  const regularByCode = new Map(result?.lanes.map((lane) => [lane.code, lane]));
  const lanes: DemoLane[] = result ? effectiveLanes : (yard ? groups.flatMap((group) => (lanesByGroup[group.key] ?? []).map((code) => ({
    code, group, capacityMm: real ? byCode.get(code)?.capacityMm ?? 0 : demoYards.find(candidate => candidate.code === yardCode)!.capacityMm, bundles: [], usedMm: 0, pcs: 0,
  }))) : []);

  const failures = new Map<string, { bundles: number; pcs: number }>();
  for (const bundle of result?.unallocated ?? []) {
    const key = `${bundle.laneGroupKey}:${bundle.reason}`;
    const count = failures.get(key) ?? { bundles: 0, pcs: 0 };
    count.bundles += 1;
    count.pcs += bundle.pcs;
    failures.set(key, count);
  }

  const feedback = lookupError
    ? <Alert className="ppd-alert" type="error" showIcon message={lookupError} action={<Button onClick={onRetry}>Retry</Button>} />
    : laneIssues.length > 0
      ? !lookupLoading && <Alert className="ppd-alert" type="error" showIcon message="Review the selected Yard and lanes"
        description={<><ul className="ppd-lane-issue-list">{laneIssues.map((issue, index) => <li key={index}>{issue}</li>)}</ul><p>Review your selections and process Auto Lane again. Previous results are retained below for review.</p></>} />
      : error ? <Alert className="ppd-alert" type="error" showIcon message={error} />
      : result?.unallocated.length ? <Alert className="ppd-alert" type="error" showIcon
        message={`${formatNumber(result.unallocated.length)} ${result.unallocated.length === 1 ? "bundle" : "bundles"} unallocated`}
        action={onPreviewReduce && <Button onClick={previewReduction} disabled={!canProcess}>Reduce Plan Qty to Fit</Button>}
        description={<><ul>{groups.flatMap((group) => (["OVERSIZED", "NO_LANE"] as const).flatMap((reason) => {
          const count = failures.get(`${group.key}:${reason}`);
          return count ? [<li key={`${group.key}:${reason}`}>{dimensions(group)}: {formatNumber(count.bundles)} {count.bundles === 1 ? "bundle" : "bundles"} / {formatNumber(count.pcs)} PCS - {reason === "OVERSIZED" ? "Bundle exceeds lane capacity" : "Insufficient assigned lane capacity"}</li>] : [];
        }))}</ul>{reduceError && <p>{reduceError}</p>}</>} />
      : reduceError ? <Alert className="ppd-alert" type="warning" showIcon message={reduceError} /> : null;

  return <>
    {real && !localProducts && <LaneSelectorDebug />}
    <section className={`ppd-section ppd-lane-products${feedback ? " ppd-lane-products-with-feedback" : ""}`}>
      <SectionHeading title={real ? "Products" : "List of Product"} badge={!real && <InfoHint label="Sample Yards / Lanes" title="Each sample lane has a capacity of 100 m."><Tag color="gold">Sample Yards / Lanes</Tag></InfoHint>}
        action={<div className="ppd-actions"><Tooltip title={real ? "Clear lane allocation results and Extra items. Selected lanes are kept." : undefined} trigger={["hover", "focus"]}><span className={real ? "ppd-reset-action inline-flex" : "inline-flex"}><Button onClick={onReset} disabled={!result && !error}>Reset</Button></span></Tooltip>
          <Button variant="solid" color="default" disabled={!canProcess} onClick={onProcess}>Process Auto Lane</Button></div>} />
      <div className="ppd-fields">
        <div className="ppd-field">
          <label className="ppd-field-label" htmlFor="planning-yard">Yard <span>*</span></label>
          <Select<string> id="planning-yard" aria-required="true" allowClear placeholder="Select yard" value={yardCode}
            showSearch={real} filterOption={real ? false : undefined} onSearch={searchYards} loading={lookupLoading}
            onChange={(code) => { setEditingKey(null); onYard(code); }}
            options={real ? realYards.map(candidate => ({ value: candidate.id, label: `${candidate.code} - ${candidate.name}` })) : demoYards.map((candidate) => ({ value: candidate.code, label: `${candidate.code} - ${candidate.name}` }))} />
        </div>
      </div>
      <Table<LaneProductGroup> rowKey="key" pagination={false} size="middle" scroll={{ x: 700 }} dataSource={groups}
        columns={[
          { title: "Thickness x Diameter (mm)", width: 210, render: (_, group) => dimensions(group) },
          { title: "Bundles", width: 100, align: "right", render: (_, group) => formatNumber(group.bundleCount) },
          { title: real ? <HeaderHint label="Required (m)" hint="Total panel length to allocate for this thickness and diameter group, in meters." /> : "Required (m)", width: 120, align: "right", render: (_, group) => meters(group.requiredMm) },
          { title: "Lanes", render: (_, { key }) => {
            const codes = lanesByGroup[key];
            return codes?.length ? <div className="ppd-lane-tags">{codes.map((code) => <Tag key={code}>{code}</Tag>)}</div> : "-";
          } },
          { title: "Action", width: 135, render: (_, { key }) => <Button disabled={!yard || yardUnavailable || lookupLoading || !!lookupError} onClick={() => setEditingKey(key)}>Select Lanes</Button> },
        ]} />
      {!bundles && <Alert className="ppd-alert" type="warning" showIcon message="Bundle results are no longer available" description="Return to Auto Bundle and process the selected sources again." />}
      {!!unavailableSources.length && <Alert className="ppd-alert" type="error" showIcon message="Thickness or diameter is unavailable"
        description={<ul>{unavailableSources.map((line) => <li key={line.id}>{planningSourceLabel(line)} / {line.itemCode ?? line.snapProductCode}</li>)}</ul>} />}
      {blocked && bundles && <Alert className="ppd-alert" type="warning" showIcon message="Planning sources are not ready" />}
      {overLimit && <Alert className="ppd-alert" type="error" showIcon message={real ? "Planning limit: 1,000 bundles" : "Simulation limit: 5,000 bundles"} />}
      {reduction && <ReducePlanModal result={reduction.result} beforeBundles={reduction.beforeBundles} beforePcs={reduction.beforePcs}
        stale={reduction.state !== reductionState || blocked || !!lookupLoading || !!lookupError}
        onCancel={() => setReduction(null)} onApply={() => {
          if (reduction.state !== reductionState || blocked || lookupLoading || lookupError) return;
          reduction.apply(); setReduction(null);
        }} />}
      {yard && editingGroup && <SelectLanesModal key={`${yard.code}:${editingGroup.key}`} group={editingGroup}
        previewOccupancy={previewOccupancy}
        realLanes={real ? realLanes ?? [] : undefined} codes={real ? (realLanes ?? []).map(lane => lane.no) : laneCodes(demoYards.find(candidate => candidate.code === yardCode)!)} lanesByGroup={lanesByGroup}
        onCancel={() => setEditingKey(null)} onApply={(codes) => { onLanes(editingGroup.key, codes); setEditingKey(null); }} />}
    </section>

    {feedback && <div className="ppd-lane-feedback">{feedback}</div>}
    <section className="ppd-section ppd-lane-layout">
      <SectionHeading title="Lane Visualization" badge={result && <Tag color={hasInvalidLanes || previousResults || result.unallocated.length ? "orange" : "green"}>{hasInvalidLanes ? "Review Lanes" : previousResults ? "Previous results" : result.unallocated.length ? "Incomplete" : "All Bundles Allocated"}</Tag>} />
      <div className="ppd-lane-visualization">
        <div>
          <h4 className="ppd-lane-subheading">Lane Configuration</h4>
          <Table<DemoLane> className="ppd-lane-configuration-table" rowKey="code" pagination={false} size="small" scroll={{ x: real ? 850 : 550, y: 380 }} dataSource={lanes}
            locale={{ emptyText: "No lanes selected" }} columns={[
              { title: "Lane", dataIndex: "code", render: code => <span className="ppd-lane-code">{code}</span> },
              { title: "Group (mm)", render: (_, lane) => dimensions(lane.group) },
              { title: "Capacity (m)", align: "right", render: (_, lane) => {
                const capacityMm = real ? optionFor(lane)?.capacityMm : lane.capacityMm;
                return capacityMm == null ? "—" : meters(capacityMm);
              } },
              ...(real ? [{ title: "Other plans (m)", align: "right" as const, render: (_: unknown, lane: DemoLane) => {
                const usage = availabilityFor(lane);
                return usage ? meters(usage.occupiedMm) : "—";
              } }] : []),
              { title: "Bundles", align: "right", render: (_, lane) => result ? formatNumber(lane.bundles.length) : "-" },
              { title: "PCS", align: "right", render: (_, lane) => result ? formatNumber(lane.pcs) : "-" },
              { title: real ? "This plan (m)" : "Planned (m)", align: "right", render: (_, lane) => result ? meters(lane.usedMm) : "-" },
              { title: "Balance (m)", align: "right", render: (_, lane) => {
                const usage = availabilityFor(lane);
                const balance = real ? usage ? usage.availableMm - lane.usedMm : null : lane.capacityMm - lane.usedMm;
                return !result ? "-" : balance == null ? "—" : <span className={invalidLane(lane) ? "ppd-capacity-invalid" : undefined}>{meters(balance)}</span>;
              } },
            ]} />
        </div>
        <div>
          <h4 className="ppd-lane-subheading">Lane Usage</h4>
          {!result ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No lane allocation results" />
            : <div className="ppd-lane-scroll">{effectiveLanes.map((lane) => <LaneUsage key={lane.code} lane={lane} regularLane={regularByCode.get(lane.code)!} colors={colors}
              real={real} localProducts={localProducts} availability={availabilityFor(lane)} extras={extras} onAdd={onAddExtra} allowExtras={extrasEnabled && !blocked && !yardUnavailable && !lookupLoading && !lookupError && result.unallocated.length === 0} />)}</div>}
        </div>
      </div>
      {result && <details className="ppd-source-legend"><summary>Source Lines</summary>
        {sources.map((line) => <div key={line.id}>
          <span className={`ppd-swatch${line.kind === "EXTRA" ? " ppd-segment-extra" : ""}`} style={{ backgroundColor: colors.get(line.id) }} />
          <span>{planningSourceLabel(line)} / {line.itemCode ?? line.snapProductCode} / {formatNumber(line.lengthMm)} mm</span>
        </div>)}
      </details>}
    </section>
    <ExtraItemsSection rows={extras} onRemove={onRemoveExtra} />
  </>;
}
