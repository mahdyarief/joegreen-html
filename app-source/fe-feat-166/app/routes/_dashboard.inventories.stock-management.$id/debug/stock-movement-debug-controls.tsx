import { Select, Switch } from "antd";
import { DEBUG_SCENARIOS, type DebugScenario } from "./stock-movement-debug";

export default function StockMovementDebugControls({ enabled, scenario, disabled, onChange }: {
  enabled: boolean;
  scenario: DebugScenario;
  disabled: boolean;
  onChange: (enabled: boolean, scenario: DebugScenario) => void;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-md border border-orange-200 bg-orange-50 p-3">
      <label className="flex items-center gap-2">
        <Switch size="small" checked={enabled} disabled={disabled} onChange={(value) => onChange(value, scenario)} />
        <span>Debug</span>
      </label>
      {enabled ? <Select<DebugScenario> aria-label="Debug scenario" className="w-80 max-w-full" value={scenario}
        disabled={disabled} options={Object.entries(DEBUG_SCENARIOS).map(([value, label]) => ({ value, label }))}
        onChange={(value) => onChange(true, value)} /> : null}
      {enabled ? <span className="text-xs text-orange-700">Local dummy history and Undo only. No BE/BC writes. Stock header stays live.</span> : null}
    </div>
  );
}
