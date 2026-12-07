import { Doughnut } from "react-chartjs-2";
import "~/lib/chartRegister";
import { Chart } from "chart.js";

interface DoughnutContributionChartProps {
  labels: string[];
  data: number[];
  colors?: string[];
  centerText?: string;
}

const DoughnutContributionChart = ({
  labels,
  data,
  colors = ["#2196F3", "#4CAF50", "#FF9800", "#9C27B0", "#E91E63", "#9E9E9E"],
  centerText = "100%",
}: DoughnutContributionChartProps) => {
  const formatPercentage = (value?: number) => {
    const numeric = Number(value ?? 0);
    const text = Number.isInteger(numeric) ? `${numeric}` : numeric.toFixed(2);
    return `${text}%`;
  };

  const centerTextPlugin = {
    id: "centerText",
    beforeDraw(chart: Chart) {
      const { width, height, ctx } = chart;
      ctx.save();
      ctx.font = "600 16px sans-serif";
      ctx.fillStyle = "#333";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(centerText, width / 2, height / 2);
      ctx.restore();
    },
  };

  return (
    <div className="flex gap-6 items-center">
      <div className="w-[250px] h-[250px] shrink-0">
        <Doughnut
          data={{
            labels,
            datasets: [
              {
                data,
                backgroundColor: colors,
                borderWidth: 0,
                spacing: 6,
              },
            ],
          }}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            cutout: "65%",
            plugins: {
              legend: { display: false },
              datalabels: { display: false },
            },
          }}
          plugins={[centerTextPlugin]}
        />
      </div>

      {/* List */}
      <div className="flex flex-col gap-2 w-full overflow-hidden">
        {labels.map((label, index) => (
          <div
            key={label}
            className="flex items-start justify-between text-sm gap-3 min-w-0"
          >
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: colors[index] }}
              />
              <span
                className="text-gray-700 truncate"
                title={label}
              >
                {label}
              </span>
            </div>

            <span className="font-medium text-gray-900 shrink-0">
              {formatPercentage(data[index])}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DoughnutContributionChart;
