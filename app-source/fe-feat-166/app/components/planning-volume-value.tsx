import { Tooltip } from "antd";
import { formatPlanningVolume } from "~/lib/production-planning-format";

export default function PlanningVolumeValue({ value }: { value: number | string | null | undefined }) {
  const text = formatPlanningVolume(value);
  if (text !== "< 0.01") return <>{text}</>;
  return <Tooltip title={`${value} m³`}><span tabIndex={0}>{text}</span></Tooltip>;
}
