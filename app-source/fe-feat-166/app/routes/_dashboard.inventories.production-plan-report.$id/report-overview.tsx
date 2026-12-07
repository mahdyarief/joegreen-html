import BoxOutlineIcon from "~/assets/box-outline-icon";
import Card from "~/components/card";
import DisplayItemValue from "~/components/display-item-value";
import { HeaderHint } from "~/components/production-planning-preview";
import Tag from "~/components/tag";
import dayjs from "~/lib/dayjs";
import { formatPlanningCount as count, formatPlanningPercentage } from "~/lib/production-planning-format";
import { reportHints } from "~/lib/production-plan-report-hints";
import type { ProductionPlanReportDetailResponseData } from "~/sdk";

const statuses = {
  ON_CHECKING: { label: "On Checking", color: "orange" },
  FULL_STOCK_IN: { label: "Full Stock-In", color: "green" },
  PARTIAL_STOCK_IN: { label: "Partial Stock-In", color: "blue" },
} as const;

export default function ReportOverview({ record }: { record: ProductionPlanReportDetailResponseData }) {
  const status = statuses[record.reportStatus];
  return <Card separator icon={<BoxOutlineIcon />} title="Overview">
    <div className="grid gap-x-6 gap-y-5 md:grid-cols-2 xl:grid-cols-3 [&>div]:min-w-0 [&>div]:pb-0 [&>div]:[overflow-wrap:anywhere] [&>div>div+div]:mt-1">
      <DisplayItemValue label="PLANNING CODE" value={record.code} />
      <DisplayItemValue label="PRODUCTION DUE DATE" value={dayjs(record.productionDueDate).format("YYYY-MM-DD")} />
      <DisplayItemValue label="YARD" value={record.yardCode} />
      <DisplayItemValue label={<HeaderHint label="SALES ORDER COUNT" hint={reportHints.soCount} />} value={count(record.salesOrderCount)} />
      <DisplayItemValue label={<HeaderHint label="CLOSED LANES / TOTAL" hint={`${reportHints.closedLanes} Completed: ${count(record.completedLaneCount)}. Not Completed: ${count(record.notCompletedLaneCount)}. On Checking: ${count(record.laneCount - record.completedLaneCount - record.notCompletedLaneCount)}.`} />}
        value={`${count(record.completedLaneCount + record.notCompletedLaneCount)} / ${count(record.laneCount)}`} />
      <DisplayItemValue label={<HeaderHint label="REPORT STATUS" hint={reportHints.status} />} value={<Tag color={status.color} className="whitespace-nowrap text-body-1">{status.label}</Tag>} />
    </div>
    <div className="mt-5 grid gap-x-6 gap-y-5 rounded-xl bg-neutral-10 p-4 sm:grid-cols-2 xl:grid-cols-4 md:p-5 [&>div]:min-w-0 [&>div]:pb-0 [&>div]:[overflow-wrap:anywhere] [&>div>div+div]:mt-1 [&>div>div+div]:text-heading-5">
      <DisplayItemValue label={<HeaderHint label="PLANNED BUNDLES" hint={reportHints.planned} />} value={count(record.plannedBundles)} />
      <DisplayItemValue label={<HeaderHint label="STOCK-IN BUNDLES" hint={reportHints.stockIn} />} value={count(record.stockInBundles)} />
      <DisplayItemValue label={<HeaderHint label="GAP BUNDLES" hint={reportHints.gap} />} value={count(record.gapBundles)} />
      <DisplayItemValue label={<HeaderHint label="% STOCK-IN" hint={reportHints.percentage} />} value={formatPlanningPercentage(record.percentageStockIn)} />
    </div>
  </Card>;
}
