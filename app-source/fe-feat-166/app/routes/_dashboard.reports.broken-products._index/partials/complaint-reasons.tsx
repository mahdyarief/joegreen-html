import { Doughnut } from "react-chartjs-2";
import "~/lib/chartRegister";
import type { V1ReportsCustomerComplaintSummaryGet200ResponseDataReasonDistributionInner } from "~/sdk";

export const REASON_COLORS = ["#419be6", "#2fb567", "#f2a737", "#8c61ed", "#ec4899"];

export default function ComplaintReasons({ reasons, total }: {
  reasons: V1ReportsCustomerComplaintSummaryGet200ResponseDataReasonDistributionInner[];
  total: number;
}) {
  return (
    <div className="@container min-w-0">
      <div className="flex flex-col items-center gap-6 @min-[460px]:flex-row">
      <div className="relative w-[220px] max-w-full shrink-0 aspect-square">
        <Doughnut
          role="img"
          aria-label={`Complaint reasons: ${total.toLocaleString()} cases`}
          data={{
            labels: total === 0 ? ["No complaints"] : reasons.map((row) => row.label),
            datasets: [{
              data: total === 0 ? [1] : reasons.map((row) => row.count),
              backgroundColor: total === 0 ? ["#e5e7eb"] : REASON_COLORS,
              borderWidth: 0,
            }],
          }}
          options={{
            responsive: true, maintainAspectRatio: false, cutout: "70%",
            plugins: { legend: { display: false }, datalabels: { display: false }, tooltip: { enabled: total > 0 } },
          }}
        />
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="max-w-[110px] break-all text-center text-xl font-semibold">{total.toLocaleString()}</span>
          <span className="text-xs text-gray-500">cases</span>
        </div>
      </div>
      <ul className="w-full min-w-0 space-y-4">
        {reasons.map((row, index) => (
          <li key={row.reasonCode} className="flex items-start justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-start gap-2">
              <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ backgroundColor: REASON_COLORS[index % REASON_COLORS.length] }} />
              <span className="break-words">{row.label}</span>
            </span>
            <span className="shrink-0 font-medium">{row.percentage.toLocaleString(undefined, { maximumFractionDigits: 2 })}%</span>
          </li>
        ))}
      </ul>
      </div>
    </div>
  );
}
