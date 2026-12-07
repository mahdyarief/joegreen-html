import { Line } from "react-chartjs-2"
import "~/lib/chartRegister"

interface LineDataset {
  label: string
  data: number[]
  color?: string
}

interface LineChartProps {
  labels?: string[]
  datasets?: LineDataset[]
  data?: number[]
  label?: string
  color?: string
  yMax?: number
  yStep?: number
  height?: number
}

const LineChart = ({
  labels = [],
  datasets,
  data,
  label = "Series",
  color = "#28a745",
  yMax = 2,
  yStep = 0.5,
  height = 120,
}: LineChartProps) => {
  const normalizedDatasets =
    datasets ??
    (data !== undefined
      ? [
          {
            label,
            data,
            color,
          },
        ]
      : [])

  return (
    <Line
      height={height}
      data={{
        labels,
        datasets: normalizedDatasets.map((ds) => ({
          label: ds.label,
          data: ds.data,
          borderColor: ds.color ?? "#28a745",
          backgroundColor: ds.color ?? "#28a745",
          tension: 0,
          pointRadius: 4,
          borderWidth: 2,
        })),
      }}
      options={{
        responsive: true,
        plugins: {
          legend: { display: false },
        },
        scales: {
          x: {
            grid: { color: "#d9d9d9" },
          },
          y: {
            min: 0,
            max: yMax,
            ticks: { stepSize: yStep },
            grid: { color: "#d9d9d9" },
          },
        },
      }}
    />
  )
}

export default LineChart
