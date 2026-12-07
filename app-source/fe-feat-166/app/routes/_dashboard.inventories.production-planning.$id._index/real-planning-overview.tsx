import BoxOutlineIcon from "~/assets/box-outline-icon";
import type { ReactNode } from "react";
import Card from "~/components/card";
import DisplayItemValue from "~/components/display-item-value";
import BundleMilestone from "~/components/bundle-milestone";
import { planningOperationalProgress } from "~/lib/production-planning-progress";
import { HeaderHint, PlanningStatusTag, SourceCategoryTag } from "~/components/production-planning-preview";
import { reportHints } from "~/lib/production-plan-report-hints";
import PlanningVolumeValue from "~/components/planning-volume-value";
import Tag from "~/components/tag";
import dayjs from "~/lib/dayjs";
import { formatPlanningCount as count, formatPlanningMeters as meters } from "~/lib/production-planning-format";
import type { RealPlanningDetail } from "~/sdk";
const grid = "grid gap-x-6 gap-y-5 [&>div]:min-w-0 [&>div]:pb-0 [&>div]:[overflow-wrap:anywhere] [&>div>div+div]:mt-1";
export default function RealPlanningOverview({ record, qrStatus }: { record: RealPlanningDetail; qrStatus: ReactNode }) {
  const progress = planningOperationalProgress(record);
  return <Card separator icon={<BoxOutlineIcon />} title={<span className="flex min-w-0 flex-wrap items-center justify-between gap-3"><span>Overview</span><PlanningStatusTag status={record.status} /></span>}>
    <div className="space-y-5">
      <div className={`${grid} md:grid-cols-2 xl:grid-cols-3`}>
        <DisplayItemValue label="PLANNING CODE" value={record.code} />
        <DisplayItemValue label="PRODUCTION DUE DATE" value={record.productionDueDate} />
        <DisplayItemValue label="YARD" value={record.yardName ? `${record.yardCode} - ${record.yardName}` : record.yardCode} />
        <DisplayItemValue label="SOURCES" value={<SourceCategoryTag category={record.sourceCategory} />} />
        <DisplayItemValue label="SALES ORDER COUNT" value={count(record.salesOrderCount)} />
        <DisplayItemValue label="LANES" value={count(record.laneCount)} />
      </div>
      <div className={`${grid} border-y border-neutral-30 py-5 md:grid-cols-3`}>
        <DisplayItemValue label="QR STATUS" value={qrStatus} />
        <DisplayItemValue label={<HeaderHint label="STOCK IN" hint={reportHints.stockIn} />} value={progress ? <BundleMilestone progress={progress.stockIn} validBundles={progress.totalBundles} /> : "-"} />
        <DisplayItemValue label={<HeaderHint label="STOCK OUT" hint="Bundles stocked out at least once, compared with the original planned total. Repeated Stock Out of the same bundle is counted once. This is progress, not current stock." />} value={progress ? <BundleMilestone progress={progress.stockOut} validBundles={progress.totalBundles} /> : "-"} />
      </div>
      <div className={`${grid} md:grid-cols-2`}>
        <DisplayItemValue label="CREATED BY" value={record.CreatedByAccount?.fullName ?? "-"} />
        <DisplayItemValue label="CREATED AT" value={<span className="inline-flex flex-wrap gap-x-1"><span className="whitespace-nowrap">{dayjs(record.createdAt).format("DD/MM/YYYY")}</span><span className="whitespace-nowrap">{dayjs(record.createdAt).format("hh:mm:ss A")}</span></span>} />
      </div>
      <div className={`${grid} rounded-xl bg-neutral-10 p-4 sm:grid-cols-2 xl:grid-cols-4 md:p-5 [&>div>div+div]:text-heading-5`}>
        <DisplayItemValue label="TOTAL PCS" value={count(record.totalPcs)} /><DisplayItemValue label="TOTAL BUNDLES" value={count(record.totalBundles)} />
        <DisplayItemValue label="CONCRETE VOLUME" value={<div>{record.concreteVolumeM3 == null ? "Not calculated" : <><PlanningVolumeValue value={record.concreteVolumeM3} /> m³</>}{record.volumeState === "PARTIAL" && <div><Tag color="orange">Partial</Tag></div>}</div>} />
        <DisplayItemValue label="TOTAL PANEL LENGTH" value={`${meters(record.totalLengthMm)} m`} />
      </div>
    </div>
  </Card>;
}
