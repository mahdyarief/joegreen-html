import PlanningVolumeValue from "~/components/planning-volume-value";
import { formatPlanningMeters } from "~/lib/production-planning-format";
import { useMemo } from "react";
import { Alert, Table, Tag, Tooltip } from "antd";
import type { Dayjs } from "dayjs";
import { demoYards } from "~/lib/production-plan-demo";
import { isPositiveInteger, planningSourceLabel, type BundleResult, type PlanningLine } from "~/lib/production-plan-demo-bundles";
import type { LaneResult } from "~/lib/production-plan-demo-lanes";
import {
  plannedLengthMm, summarizeConcreteVolume, type ConcreteVolumeRow, type ConcreteVolumeSummary,
} from "~/lib/production-plan-demo-summary";
import { formatPlanningCount as formatNumber } from "~/lib/production-planning-format";
import SectionHeading from "./section-heading";
import LineDimension from "./line-dimension";
import InfoHint from "./info-hint";
import ExtraItemsSection from "./extra-items-section";
import ConcreteVolumeCell from "./concrete-volume-cell";
import { type ExtraItem } from "~/lib/production-plan-demo-extras";

const meters = formatPlanningMeters;

const volumeSummary = (summary: ConcreteVolumeSummary, withUnit = false, real = false) => summary.availableM3 == null
  ? "Not calculated"
  : <><PlanningVolumeValue value={summary.availableM3} />{withUnit ? " m³" : ""}{summary.unavailableLines > 0
    ? real ? <> <Tooltip title="Some source volumes are estimated or cannot yet be calculated. Review Selected Sources and Extra Items for details." trigger={["hover", "focus", "click"]}><span tabIndex={0} className="cursor-help">(Partial)</span></Tooltip></> : " (Partial)"
    : ""}</>;

type Props = {
  realYard?: { code: string; name: string };
  real?: boolean;
  date: Dayjs | null;
  yardCode: string | undefined;
  selectedLanes: string[];
  lines: PlanningLine[];
  extras: ExtraItem[];
  bundles: BundleResult | null;
  allocation: LaneResult | null;
  ready: boolean;
};

export default function SummaryStep({ date, yardCode, selectedLanes, lines, extras, bundles, allocation, ready, realYard, real = false }: Props) {
  const concrete = useMemo(() => summarizeConcreteVolume(ready ? lines : [], real), [lines, ready, real]);
  const allLines = useMemo(() => [...lines, ...extras], [lines, extras]);
  const allConcrete = useMemo(() => summarizeConcreteVolume(ready ? allLines : [], real), [allLines, ready, real]);
  const lengthMm = useMemo(() => ready ? plannedLengthMm(allLines) : null, [allLines, ready]);
  const regularPcs = lines.reduce((sum, line) => sum + line.quantity, 0);
  const totalPcs = allLines.reduce((sum, line) => sum + line.quantity, 0);
  const regularLength = plannedLengthMm(lines);
  const extraLength = extras.length ? plannedLengthMm(extras) : 0;
  const extraConcrete = summarizeConcreteVolume(extras, real);
  const validPcs = ready && Number.isSafeInteger(totalPcs);
  const yard = real ? realYard : demoYards.find((candidate) => candidate.code === yardCode);

  return <>
    {!ready && <Alert className="ppd-alert" type="warning" showIcon message="Planning results are not ready" description="Review the planning sources and process the bundles and lanes again." />}
    <section className="ppd-section">
      <SectionHeading title="Planning Information" />
      <dl className="ppd-planning-summary">
        <div><dt>Production Due Date</dt><dd>{date?.isValid() ? date.format("YYYY-MM-DD") : "Unavailable"}</dd></div>
        <div><dt>Yard {!real && <InfoHint label="Sample yard" title="Sample yard and lane data. Each lane has a capacity of 100 m."><Tag color="gold">Sample</Tag></InfoHint>}</dt><dd>{yard ? `${yard.code} - ${yard.name}` : "Unavailable"}</dd></div>
        <div className="ppd-summary-lanes"><dt>Selected Lanes</dt><dd>{selectedLanes.length ? [...selectedLanes].sort().map((code) => <Tag key={code}>{code}</Tag>) : "Unavailable"}</dd></div>
      </dl>
    </section>

    <section className="ppd-section ppd-plan-totals">
      <SectionHeading title="Plan Totals" badge={<Tag color={ready ? "green" : "orange"}>
        Regular Bundles Allocated: {ready && allocation ? `${formatNumber(allocation.allocatedBundles)} / ${formatNumber(allocation.totalBundles)}` : "Unavailable"}
      </Tag>} />
      <div className="ppd-totals">
        <span>Total PCS<strong>{validPcs ? formatNumber(totalPcs) : "Unavailable"}</strong></span>
        <span>Total Bundles<strong>{ready && bundles ? formatNumber(bundles.totalBundles + extras.length) : "Unavailable"}</strong></span>
        <span>Total Panel Length (m)<strong>{lengthMm == null ? "Unavailable" : meters(lengthMm)}</strong></span>
        <span>Concrete Volume (m³)<strong>{!ready ? "Unavailable" : volumeSummary(allConcrete, false, real)}</strong></span>
      </div>
      {ready && extras.length > 0 && <div className="ppd-extra-preview">
        <span>PCS: {formatNumber(regularPcs)} regular (+ {formatNumber(totalPcs - regularPcs)} extra)</span>
        <span>Bundles: {formatNumber(bundles?.totalBundles ?? 0)} regular (+ {formatNumber(extras.length)} extra)</span>
        <span>Panel Length: {regularLength == null ? "Unavailable" : `${meters(regularLength)} m`} regular (+ {extraLength == null ? "Unavailable" : `${meters(extraLength)} m`} extra)</span>
        <span>Concrete Volume: {volumeSummary(concrete, true, real)} regular (+ {volumeSummary(extraConcrete, true, real)} extra)</span>
      </div>}
      {ready && allConcrete.unavailableLines > 0 && <Alert className="ppd-alert" type="warning" showIcon message={real ? "Concrete volume needs confirmation" : "Concrete volume is not fully calculated"}
        description={real
          ? `${formatNumber(allConcrete.unavailableLines)} sources need confirmed density or complete volume data. Missing density is estimated at 1,000 kg/m³. You can save a Draft. Complete and confirm the required product data before processing.`
          : `${formatNumber(allConcrete.unavailableLines)} sources are excluded because density or other required volume inputs are unavailable. Any displayed volume subtotal includes calculated sources only. Save Draft is available; processing requires complete volume for every source.`} />}
    </section>

    {ready && <section className="ppd-section">
      <SectionHeading title="Selected Sources" />
      <Table<ConcreteVolumeRow> rowKey={(row) => row.line.id} size="middle" pagination={false} scroll={{ x: 1090, y: 420 }} dataSource={concrete.rows}
        columns={[
          {
            title: "Source / Product", width: 300,
            render: (_, { line }) => <div>
              <strong>{planningSourceLabel(line)}</strong>
              <div>{line.snapProductName}</div><div className="ppd-secondary">{line.itemCode ?? line.snapProductCode}</div>
            </div>,
          },
          { title: "Product Dimension", width: 260, render: (_, { line }) => <LineDimension line={line} /> },
          { title: "Length (mm)", width: 140, align: "right", render: (_, { line }) => isPositiveInteger(line.lengthMm) ? formatNumber(line.lengthMm) : "Unavailable" },
          { title: "Qty to Plan (PCS)", width: 150, align: "right", render: (_, { line }) => formatNumber(line.quantity) },
          { title: "Concrete Volume (m³)", width: 240, align: "right", render: (_, row) => <ConcreteVolumeCell volumeM3={row.volumeM3} error={row.error} isDensityEstimated={row.isDensityEstimated} /> },
        ]}
        summary={() => <Table.Summary>
          <Table.Summary.Row>
            <Table.Summary.Cell index={0} colSpan={3}><strong>Total</strong></Table.Summary.Cell>
            <Table.Summary.Cell index={3} align="right"><strong>{validPcs ? formatNumber(regularPcs) : "Unavailable"}</strong></Table.Summary.Cell>
            <Table.Summary.Cell index={4} align="right"><strong>{volumeSummary(concrete, false, real)}</strong></Table.Summary.Cell>
          </Table.Summary.Row>
        </Table.Summary>}
      />
    </section>}

    {ready && <ExtraItemsSection rows={extras} showVolume real={real} />}
  </>;
}
