import { Select, Switch, Tooltip } from "antd";
import { useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import type { useMonitorControls } from "./sales-order-planning-monitor-controls";
import type { PlanningMonitorLine, PlanningMonitorOverview } from "~/sdk";
import { RealPlanningErrorResponseCodeEnum } from "~/sdk";
const monitorDebugEnabled = import.meta.env.VITE_PRODUCTION_PLANNING_DEBUG_ENABLED === "true";
type MonitorDebugCase = "mixed" | "allocation" | "returned" | "replanned" | "long" | "pagination" | "empty" | "overviewError" | "linesError" | "invalidFilter" | "invalidPage" | "outOfRange" | "allocationLimit" | "inconsistent";
function MonitorDebugControls({ value, onChange }: { value?: MonitorDebugCase; onChange: (value: MonitorDebugCase | undefined) => void }) {
  return monitorDebugEnabled ? <div className="section py-3 flex flex-wrap items-center gap-3 bg-orange-50"><Switch checked={!!value} onChange={active => onChange(active ? "mixed" : undefined)} />Debug: Monitor Detail{value && <Tooltip title="Local samples only. Filters, paging, expand and Retry are simulated; Planning links are disabled."><span className="text-neutral-50">Debug preview</span></Tooltip>}{value && <Select<MonitorDebugCase> className="w-64 max-w-full" aria-label="Monitor Detail debug scenario" value={value} onChange={onChange} options={[{ value: "mixed", label: "Mixed status" }, { value: "allocation", label: "Multiple allocations" }, { value: "returned", label: "After Lane validation / returns" }, { value: "replanned", label: "Returned quantities replanned" }, { value: "long", label: "Long text" }, { value: "pagination", label: "25 lines / pagination" }, { value: "empty", label: "No matching lines" }, { value: "overviewError", label: "Overview error / local Retry" }, { value: "linesError", label: "Lines error / local Retry" }, { value: "invalidFilter", label: "Invalid status / Reset" }, { value: "invalidPage", label: "Invalid page / Reset" }, { value: "outOfRange", label: "Empty later page" }, { value: "allocationLimit", label: "Allocation limit error" }, { value: "inconsistent", label: "Inconsistent data error" }]} />}</div> : null;
}

type MonitorListDebugCase = "normal" | "listError" | "empty" | "outOfRange" | "invalidFilter" | "invalidPage";
/** Local List adapter; synthetic rows never navigate to real SO detail. */
export function useMonitorListDebug(controls: ReturnType<typeof useMonitorControls>) {
  const [scenario, setScenario] = useState<MonitorListDebugCase>();
  const [recovered, setRecovered] = useState(false);
  const savedSearch = useRef<string | undefined>(undefined);
  const location = useLocation(), navigate = useNavigate();
  const active = monitorDebugEnabled && scenario !== undefined;
  const sample = useMemo(() => monitorDebugFixture("mixed").overview, []);
  function select(value: MonitorListDebugCase | undefined) {
    if (!monitorDebugEnabled) return;
    if (value && !active) savedSearch.current = location.search;
    setScenario(value); setRecovered(false);
    navigate({ pathname: location.pathname, search: value === undefined ? savedSearch.current ?? "" : value === "invalidFilter" ? "?status=INVALID" : value === "invalidPage" ? "?page=0" : value === "outOfRange" ? "?page=9" : value === "empty" ? "?search=DEBUG-NO-MATCH" : "" }, { replace: true, state: location.state });
  }
  const matches = (!controls.text.search || sample.orderCode.toLowerCase().includes(controls.text.search.toLowerCase()) || sample.customerPoNumber?.toLowerCase().includes(controls.text.search.toLowerCase()))
    && (!controls.text.company || sample.Project?.Customer?.company.toLowerCase().includes(controls.text.company.toLowerCase()))
    && (!controls.text.project || sample.Project?.name.toLowerCase().includes(controls.text.project.toLowerCase()))
    && (!controls.status || controls.status === sample.planningStatus);
  return {
    active,
    controls: monitorDebugEnabled ? <div className="section py-3 flex flex-wrap items-center gap-3 bg-orange-50"><Switch checked={active} onChange={enabled => select(enabled ? "normal" : undefined)} aria-label="Debug Monitor List" />Debug: Monitor List{active && <><Tooltip title="Local samples only; View actions are disabled."><span className="text-neutral-50">Debug preview</span></Tooltip><Select<MonitorListDebugCase> className="w-64 max-w-full" value={scenario} onChange={select} aria-label="Monitor List debug scenario" options={[{ value: "normal", label: "Normal sample" }, { value: "listError", label: "List error / local Retry" }, { value: "empty", label: "No matching orders" }, { value: "outOfRange", label: "Empty later page" }, { value: "invalidFilter", label: "Invalid status / Reset" }, { value: "invalidPage", label: "Invalid page / Reset" }]} /></>}</div> : null,
    query: active ? {
      data: { records: matches && controls.page === 1 ? [sample] : [], count: matches ? 1 : 0 },
      isFetching: false, isError: scenario === "listError" && !recovered,
      error: new Error("Debug: unable to load Sales Orders."), refetch: async () => { setRecovered(true); },
    } : undefined,
  };
}
function monitorDebugFixture(mode: MonitorDebugCase) {
  const records: PlanningMonitorLine[] = Array.from({ length: mode === "pagination" ? 25 : 3 }, (_, i) => {
    if (mode === "returned" || mode === "replanned") {
      const returnedPcs = [2, 8, 0][i];
      const allocations: PlanningMonitorLine["allocations"] = [{
        id: `debug-return-${i}`, planningId: "debug-original-plan", planningCode: "DEBUG-PP-ORIGINAL",
        bcProdOrderNo: null, yardCode: "M1", laneCode: `M-${i + 1}`,
        allocatedQty: 8, returnedPcs, currentPlannedPcs: 8 - returnedPcs,
      }];
      if (mode === "replanned" && returnedPcs > 0) allocations.push({
        id: `debug-replacement-${i}`, planningId: "debug-replacement-plan", planningCode: "DEBUG-PP-REPLACEMENT",
        bcProdOrderNo: null, yardCode: "M2", laneCode: `M2-${i + 1}`,
        allocatedQty: returnedPcs, returnedPcs: 0, currentPlannedPcs: returnedPcs,
      });
      const planned = allocations.reduce((total, row) => total + row.currentPlannedPcs, 0);
      return {
        id: `debug-line-${i}`, displayOrder: i + 1, snapProductCode: "PL1006404300XXXXN00",
        snapProductName: "Joe Green Wall Panel - L Joint (NW)", itemCode: "PL10064043002250N00", lengthMm: 2250,
        quantity: 8, qtyProductionPlanned: planned, qtyRemainingToPlan: 8 - planned,
        planningStatus: planned === 0 ? "NOT_PLANNED" : planned === 8 ? "FULL" : "PARTIAL", allocations
      };
    }
    const planned = i % 3 === 0 ? 0 : i % 3 === 1 ? 4 : 8;
    return { id: `debug-line-${i}`, displayOrder: i + 1, snapProductCode: "PL1006404300XXXXN00", snapProductName: "Joe Green Wall Panel - L Joint (NW)" + (mode === "long" ? " Long product name".repeat(10) : ""), itemCode: "PL10064043002250N00", lengthMm: 2250, quantity: 8, qtyProductionPlanned: planned, qtyRemainingToPlan: 8 - planned, planningStatus: planned === 0 ? "NOT_PLANNED" : planned === 8 ? "FULL" : "PARTIAL", allocations: planned ? Array.from({ length: mode === "allocation" ? 2 : 1 }, (_, j) => ({ id: `debug-allocation-${i}-${j}`, planningId: `debug-plan-${j}`, planningCode: `DEBUG-PP-2611-${j + 1}`, bcProdOrderNo: null, yardCode: "M1", laneCode: mode === "long" ? "LONG-LANE-".repeat(10) : `M-${j + 1}`, allocatedQty: planned / (mode === "allocation" ? 2 : 1), returnedPcs: 0, currentPlannedPcs: planned / (mode === "allocation" ? 2 : 1) })) : [] };
  });
  const overview: PlanningMonitorOverview = { id: 900001, orderCode: "DEBUG-SO-900001", customerPoNumber: "DEBUG-PO", Project: { id: "debug-project", code: "DEBUG-PROJECT", name: "Debug project" + (mode === "long" ? " Long project".repeat(15) : ""), Customer: { id: "debug-customer", company: "Debug company" + (mode === "long" ? " Long company".repeat(15) : "") } }, panelLineCount: records.length, fullLineCount: records.filter(x => x.planningStatus === "FULL").length, partialLineCount: records.filter(x => x.planningStatus === "PARTIAL").length, notPlannedLineCount: records.filter(x => x.planningStatus === "NOT_PLANNED").length, planningStatus: "PARTIAL", status: "order_confirmed" };
  overview.planningStatus = records.every(row => row.planningStatus === "FULL") ? "FULL"
    : records.every(row => row.planningStatus === "NOT_PLANNED") ? "NOT_PLANNED" : "PARTIAL";
  return { overview, records };
}

/** Optional local adapter. Remove this hook and the route's debug bindings to detach it. */
export function useMonitorDetailDebug(controls: ReturnType<typeof useMonitorControls>) {
  const [scenario, setScenario] = useState<MonitorDebugCase>();
  const [recovered, setRecovered] = useState(false);
  const savedSearch = useRef<string | undefined>(undefined);
  const location = useLocation();
  const navigate = useNavigate();
  const active = monitorDebugEnabled && scenario !== undefined;
  const fixture = useMemo(() => active && scenario ? monitorDebugFixture(scenario) : undefined, [active, scenario]);
  const filtered = useMemo(() => fixture?.records.filter(row =>
    (!controls.status || row.planningStatus === controls.status)
    && (!controls.text.search || row.itemCode?.toLowerCase().includes(controls.text.search.toLowerCase()))
  ) ?? [], [fixture, controls.status, controls.text.search]);

  function select(value: MonitorDebugCase | undefined) {
    if (!monitorDebugEnabled) return;
    if (value && !active) savedSearch.current = location.search;
    setRecovered(false);
    setScenario(value);
    navigate({
      pathname: location.pathname,
      search: value ? (value === "empty" ? "?search=DEBUG-NO-MATCH" : value === "invalidFilter" ? "?status=INVALID" : value === "invalidPage" ? "?page=0" : value === "outOfRange" ? "?page=9" : "") : savedSearch.current ?? "",
    }, { replace: true, state: location.state });
  }
  async function retry() { setRecovered(true); }

  return {
    active,
    key: active ? scenario : undefined,
    controls: <MonitorDebugControls value={active ? scenario : undefined} onChange={select} />,
    overview: fixture ? {
      data: fixture.overview, isPending: false, isFetching: false,
      isSuccess: scenario !== "overviewError" || recovered,
      isError: scenario === "overviewError" && !recovered,
      error: new Error("Unable to load the Sales Order overview."), refetch: retry,
    } : undefined,
    lines: fixture ? {
      data: { records: filtered.slice((controls.page - 1) * controls.pageSize, controls.page * controls.pageSize), count: filtered.length },
      isError: ["linesError", "allocationLimit", "inconsistent"].includes(scenario ?? "") && !recovered, isPending: false,
      isFetching: false, dataUpdatedAt: 0,
      error: scenario === "allocationLimit" || scenario === "inconsistent" ? { isAxiosError: true, response: { status: 500, data: { message: scenario === "allocationLimit" ? "Debug: allocation limit exceeded." : "Debug: planning data is inconsistent.", code: scenario === "allocationLimit" ? RealPlanningErrorResponseCodeEnum.ProductionPlanningMonitorAllocationLimit : RealPlanningErrorResponseCodeEnum.ProductionPlanningDataInconsistent } } } : new Error("Unable to load panel lines."), refetch: retry,
    } : undefined,
  };
}
