import { Alert, Button, Spin } from "antd";
import type { StockReportState } from "./hooks/use-stock-report";

export default function StockReportSummary({ report }: { report: StockReportState }) {
  const query = report.summaryQuery;
  if (query.isError) return (
    <section className="section py-6" aria-label="Stock summary">
      <Alert type="error" showIcon message="Unable to load stock summary."
        action={<Button size="small" loading={query.isFetching}
          onClick={() => void query.refetch()}>Retry</Button>} />
    </section>
  );
  if (query.isPending || !query.data) return (
    <div className="section flex min-h-40 items-center justify-center py-6"
      role="status" aria-label="Loading stock summary"><Spin /></div>
  );
  const data = query.data;
  const cards = [
    { label: "Planned", value: data.plannedBundles.toLocaleString(), unit: "bundles", color: "border-t-neutral-70" },
    { label: "Scanned In", value: data.scannedInBundles.toLocaleString(), unit: "bundles", color: "border-t-green-600" },
    { label: "Not Scanned", value: data.notScannedBundles.toLocaleString(), unit: "bundles", color: "border-t-amber-500" },
    { label: "Percentage Scanned", value: data.percentageScanned === null ? "-" :
      data.percentageScanned.toLocaleString(undefined, { maximumFractionDigits: 2 }),
      unit: data.percentageScanned === null ? "" : "%", color: "border-t-sky-500" },
  ];
  return (
    <section className="section py-6" aria-label="Stock summary" aria-busy={query.isFetching}>
      <Spin spinning={query.isFetching}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => (
            <div key={card.label} className={`min-w-0 rounded-lg border border-neutral-30 border-t-2 bg-white p-4 ${card.color}`}>
              <h3 className="text-body-1 text-neutral-60">{card.label}</h3>
              <div className="mt-3 break-all text-heading-5 font-bold tabular-nums text-neutral-90">
                {card.value}<span className="ml-2 text-body-1 font-normal text-neutral-70">{card.unit}</span>
              </div>
            </div>
          ))}
        </div>
      </Spin>
    </section>
  );
}
