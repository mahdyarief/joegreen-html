import { Select, Switch } from "antd";
import { scenarios, STOCK_REPORT_DEBUG_ENABLED, type useStockReportDebug, type Scenario } from "./stock-report-debug";

export default function DebugControls({ debug }: { debug: ReturnType<typeof useStockReportDebug> }) {
  if (!STOCK_REPORT_DEBUG_ENABLED) return null;
  return <div className="section flex flex-wrap items-center gap-3 border-b bg-orange-50 py-3">
    <label className="flex items-center gap-2"><Switch checked={debug.active} onChange={(v) => debug.change(v)} />Debug</label>
    {debug.active && <>
      <Select<Scenario> aria-label="Stock Report debug scenario" className="w-72 max-w-full" value={debug.scenario}
        options={Object.entries(scenarios).map(([value, label]) => ({ value, label }))}
        onChange={(v) => debug.change(true, v)} />
      <span className="text-body-2 text-orange-700">Dummy presentation only. Simulated timezone: Asia/Singapore. Period selection does not change fixtures.</span>
    </>}
  </div>;
}
