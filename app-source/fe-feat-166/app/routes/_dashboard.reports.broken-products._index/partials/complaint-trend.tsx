import { Line } from "react-chartjs-2";
import "~/lib/chartRegister";
import dayjs from "~/lib/dayjs";
import type { V1ReportsCustomerComplaintTrendGet200ResponseDataInner } from "~/sdk";
import type { ComplaintGranularity } from "../hooks/useCustomerComplaintReport";

export default function ComplaintTrend({ periods, granularity }: {
  periods: V1ReportsCustomerComplaintTrendGet200ResponseDataInner[];
  granularity: ComplaintGranularity;
}) {
  const received = periods.map((row) => row.complaintsReceived);
  const approved = periods.map((row) => row.approvedReplacementClaims);
  const label = (period: string) => {
    if (granularity === "monthly") return dayjs(`${period}-01`).format("MMM YYYY");
    const date = dayjs(period).format("DD MMM YYYY");
    return granularity === "weekly" ? `Week of ${date}` : date;
  };

  return (
    <div>
      <div className="h-[250px] min-w-0">
        <Line
          aria-label="Complaint trend"
          role="img"
          data={{
            labels: periods.map((row) => label(row.period)),
            datasets: [
              { label: "Complaints received", data: received, borderColor: "#ef4444", backgroundColor: "#ef4444", borderWidth: 2, pointRadius: periods.length > 45 ? 0 : 3 },
              { label: "Approved replacement claims", data: approved, borderColor: "#2fb567", backgroundColor: "#2fb567", borderWidth: 2, pointRadius: periods.length > 45 ? 0 : 3 },
            ],
          }}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: "index", intersect: false },
            plugins: { legend: { display: false }, datalabels: { display: false } },
            scales: {
              x: { grid: { display: false }, ticks: { maxTicksLimit: 7, maxRotation: 0 } },
              y: { beginAtZero: true, suggestedMax: 1, ticks: { precision: 0 }, grid: { color: "#eef0f4" } },
            },
          }}
        />
      </div>
      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-600">
        <span className="flex items-center gap-2"><span className="size-2 rounded-full bg-red-500" />Complaints received</span>
        <span className="flex items-center gap-2"><span className="size-2 rounded-full bg-green-500" />Approved replacement claims</span>
      </div>
    </div>
  );
}
