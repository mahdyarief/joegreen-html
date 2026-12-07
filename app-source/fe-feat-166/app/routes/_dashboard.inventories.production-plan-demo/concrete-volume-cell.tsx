import { WarningOutlined } from "@ant-design/icons";
import { Tooltip } from "antd";
import type { ConcreteVolumeRow } from "~/lib/production-plan-demo-summary";
import PlanningVolumeValue from "~/components/planning-volume-value";

export default function ConcreteVolumeCell({ volumeM3, error, isDensityEstimated }: Pick<ConcreteVolumeRow, "volumeM3" | "error" | "isDensityEstimated">) {
  if (volumeM3 != null) return <><PlanningVolumeValue value={volumeM3} />
    {error && <div className="text-xs text-amber-700">{isDensityEstimated
      ? <Tooltip title={error} trigger={["hover", "focus", "click"]}><span tabIndex={0} className="inline-flex cursor-help items-center gap-1">Estimated volume <WarningOutlined /></span></Tooltip>
      : error}</div>}</>;

  return <div className="text-amber-700">
    <span className="inline-flex items-center gap-1">
      <WarningOutlined /> Not calculated
    </span>
    <div className="text-xs">{error ?? "Concrete volume is unavailable."}</div>
  </div>;
}
