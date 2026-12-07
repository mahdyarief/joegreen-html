import { Switch } from "antd";
import { SCAN_HISTORY_DEBUG_ENABLED, type useScanHistoryDebug } from "./scan-history-debug";

export default function DebugControls({ debug }: { debug: ReturnType<typeof useScanHistoryDebug> }) {
  if (!SCAN_HISTORY_DEBUG_ENABLED) return null;
  return <div className="section flex flex-wrap items-center gap-3 border-b bg-orange-50 py-3">
    <label className="flex items-center gap-2"><Switch checked={debug.active} onChange={debug.setActive} />Debug Long Text</label>
    {debug.active && <span className="text-body-2 text-orange-700">Dummy text only. No history or user lookup requests. Dates do not filter fixtures.</span>}
  </div>;
}
