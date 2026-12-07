import { Select, Switch } from "antd";
import { PRODUCTION_PLANNING_DEBUG_ENABLED } from "./production-planning-debug";
import { editDebugScenarios, type EditDebugScenario } from "./production-planning-edit-debug-fixtures";

export default function EditPlanningDebug({ value, disabled, onChange }: {
  value?: EditDebugScenario;
  disabled: boolean;
  onChange: (scenario: EditDebugScenario | undefined) => void;
}) {
  if (!PRODUCTION_PLANNING_DEBUG_ENABLED) return null;
  return <div className="mb-4 flex flex-wrap items-center gap-3 rounded border border-orange-200 bg-orange-50 p-3">
    <label className="flex items-center gap-2">
      <Switch checked={value !== undefined} disabled={disabled} onChange={active => onChange(active ? "normal" : undefined)} />
      Debug: Edit Production Planning
    </label>
    {value && <Select<EditDebugScenario> aria-label="Edit Production Planning debug scenario"
      className="w-64 max-w-full" value={value} disabled={disabled}
      options={editDebugScenarios.map(option => ({ value: option.value, label: option.label }))}
      onChange={onChange} />}
  </div>;
}
