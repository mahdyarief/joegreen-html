import type { ProductionPlanReportSummaryResponseData } from "~/sdk";
import { formatPlanningCount, formatPlanningPercentage } from "~/lib/production-planning-format";
import { reportHints } from "~/lib/production-plan-report-hints";
import { HeaderHint } from "./production-planning-preview";

/** Use the existing Stock Report card styling for both new report views. */
export default function ProductionPlanReportSummaryCards({ data }: { data?: ProductionPlanReportSummaryResponseData }) {
  const cards = [
    { label: "Planned Bundles", hint: reportHints.planned, value: data ? formatPlanningCount(data.plannedBundles) : "—", color: "border-t-neutral-70" },
    { label: "Stock-In Bundles", hint: reportHints.stockIn, value: data ? formatPlanningCount(data.stockInBundles) : "—", color: "border-t-green-600" },
    { label: "Gap Bundles", hint: reportHints.gap, value: data ? formatPlanningCount(data.gapBundles) : "—", color: "border-t-amber-500" },
    { label: "% Stock-In", hint: reportHints.percentage, value: formatPlanningPercentage(data?.percentageStockIn), color: "border-t-sky-500" },
  ];
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
    {cards.map((card) => <div key={card.label} className={`min-w-0 rounded-lg border border-neutral-30 border-t-2 bg-white p-4 ${card.color}`}>
      <h3 className="text-body-1 text-neutral-60"><HeaderHint label={card.label} hint={card.hint} /></h3>
      <div className="mt-3 break-all text-heading-5 font-bold tabular-nums text-neutral-90">{card.value}</div>
    </div>)}
  </div>;
}
