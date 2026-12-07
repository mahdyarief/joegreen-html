import { Bar } from "react-chartjs-2";
import "~/lib/chartRegister";

interface BarChartProps {
  labels: string[];
  data: number[];
  colors?: string[];
  yMax?: number;
  horizontal?: boolean;
  height?: number;
  maintainAspectRatio?: boolean;
  labelMaxLength?: number;
}

const DEFAULT_COLOR = "#28a745";

const BarChart = ({
  labels,
  data,
  colors,
  yMax = 100,
  horizontal = false,
  height,
  maintainAspectRatio = true,
  labelMaxLength = 18,
}: BarChartProps) => {
  const truncateLabel = (value: string) => {
    if (!labelMaxLength || value.length <= labelMaxLength) {
      return value;
    }
    return `${value.slice(0, labelMaxLength)}...`;
  };

  return (
    <Bar
      height={height ?? (horizontal ? labels.length * 28 : 120)}
      data={{
        labels,
        datasets: [
          {
            data,
            backgroundColor:
              colors && colors.length
                ? colors
                : DEFAULT_COLOR,
            borderRadius: 4,
          },
        ],
      }}
      options={{
        maintainAspectRatio,
        responsive: true,
        indexAxis: horizontal ? "y" : "x",
        plugins: {
          legend: { display: false },
        },
        scales: {
          x: {
            min: horizontal ? 0 : undefined,
            max: horizontal ? yMax : undefined,
            grid: { display: horizontal },
            ticks:
              !horizontal
                ? {
                    callback: (_, index) =>
                      truncateLabel(String(labels[index] ?? "")),
                  }
                : undefined,
          },
          y: {
            min: horizontal ? undefined : 0,
            max: horizontal ? undefined : yMax,
            grid: { display: !horizontal },
            ticks:
              horizontal
                ? {
                    callback: (_, index) =>
                      truncateLabel(String(labels[index] ?? "")),
                  }
                : undefined,
          },
        },
      }}
    />
  );
};

export default BarChart;
