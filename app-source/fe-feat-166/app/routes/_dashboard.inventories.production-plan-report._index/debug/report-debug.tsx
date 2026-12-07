import { useId, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Select, Switch } from "antd";
import type { ProductionPlanReportApiValidateProductionPlanReportLaneRequest, ProductionPlanReportDetailResponseData, ProductionPlanReportListResponseData, ProductionPlanReportSummaryResponseData, ProductionPlanReportValidateResponse } from "~/sdk";
import { InventoryWriteOutcomeUnknownError } from "~/hooks/use-planning-inventory-mutations";
import { closeDebugLane, debugReport, debugUuid, isReportScenario, reportScenarios, summarizeDebugPlan, type ReportScenario } from "./report-fixtures";

export const REPORT_DEBUG_ENABLED = import.meta.env.DEV && import.meta.env.VITE_PRODUCTION_PLAN_REPORT_DEBUG_ENABLED === "true";

async function pause(ms: number, signal?: AbortSignal) {
  await new Promise<void>((resolve, reject) => {
    const abort = () => { clearTimeout(timer); reject(new DOMException("Aborted", "AbortError")); };
    const timer = setTimeout(() => { signal?.removeEventListener("abort", abort); resolve(); }, ms);
    if (signal?.aborted) abort(); else signal?.addEventListener("abort", abort, { once: true });
  });
}

/** Optional presentation-only session; no API imports, real cache writes, or browser persistence. */
export function useReportDebug(initial: unknown, request: { id?: string; dueDate: string; page?: number; pageSize?: number; ready: boolean; canValidate?: boolean }) {
  const session = useId();
  const client = useQueryClient();
  const [scenario, setScenario] = useState<ReportScenario | undefined>(() => REPORT_DEBUG_ENABLED && isReportScenario(initial) ? initial : undefined);
  const [revision, setRevision] = useState(0);
  const active = REPORT_DEBUG_ENABLED && scenario !== undefined;
  const key = ["productionPlanReportPreview", session, scenario, revision, request.dueDate, request.id] as const;
  const store = useMemo(() => new Map<string, ProductionPlanReportDetailResponseData>(), [session, scenario, revision, request.dueDate, request.id]);
  const currentScenario = scenario ?? "mixed";
  const plan = (id: string) => {
    const data = store.get(id) ?? debugReport(currentScenario, id, request.dueDate);
    store.set(id, data);
    return { ...data, lanes: data.lanes.map((lane) => ({ ...lane, canValidate: lane.canValidate && request.canValidate !== false })) };
  };
  const options = { enabled: active && request.ready, retry: false, gcTime: 0, staleTime: Infinity };
  const summary = useQuery<ProductionPlanReportSummaryResponseData, Error>({
    ...options, enabled: options.enabled && !request.id, queryKey: [...key, "summary"], queryFn: async ({ signal }) => {
      await pause(currentScenario === "loading" ? 3000 : 200, signal);
      if (currentScenario === "summary-error") throw new Error("Debug: summary could not be loaded.");
      const rows = currentScenario === "empty" ? [] : Array.from({ length: currentScenario === "pagination" ? 25 : 1 }, (_, i) => plan(debugUuid(i + 1)));
      const plannedBundles = rows.reduce((n, p) => n + p.plannedBundles, 0), stockInBundles = rows.reduce((n, p) => n + p.stockInBundles, 0);
      return { plannedBundles, stockInBundles, gapBundles: plannedBundles - stockInBundles, percentageStockIn: plannedBundles ? Math.round(stockInBundles / plannedBundles * 10000) / 100 : null };
    },
  });
  const reports = useQuery<ProductionPlanReportListResponseData, Error>({
    ...options, enabled: options.enabled && !request.id, queryKey: [...key, "list", request.page, request.pageSize], queryFn: async ({ signal }) => {
      await pause(currentScenario === "loading" ? 3000 : 200, signal);
      if (currentScenario === "list-error") throw new Error("Debug: reports could not be loaded.");
      const rows = currentScenario === "empty" ? [] : Array.from({ length: currentScenario === "pagination" ? 25 : 1 }, (_, i) => plan(debugUuid(i + 1)));
      const page = request.page ?? 1, pageSize = request.pageSize ?? 10;
      return { count: rows.length, records: rows.slice((page - 1) * pageSize, page * pageSize), page, pageSize, pageNum: Math.ceil(rows.length / pageSize) };
    },
  });
  const detail = useQuery<ProductionPlanReportDetailResponseData, Error>({
    ...options, enabled: options.enabled && Boolean(request.id), queryKey: [...key, "detail", request.canValidate], queryFn: async ({ signal }) => {
      await pause(currentScenario === "loading" ? 3000 : 200, signal);
      if (currentScenario === "detail-error") throw new Error("The report overview and Lane details could not be retrieved.");
      return plan(request.id!);
    },
  });
  const validate = useMutation<ProductionPlanReportValidateResponse, Error, ProductionPlanReportApiValidateProductionPlanReportLaneRequest>({
    retry: false, meta: { invalidates: [] },
    mutationFn: async (body) => {
      if (!active || request.canValidate === false || body.id !== request.id) throw new Error("Debug validation is unavailable.");
      await pause(700);
      const data = plan(body.id), lane = data.lanes.find((row) => row.id === body.laneId);
      if (!lane?.canValidate || !body.productionPlanReportValidateBody.note.trim()) throw new Error("Debug: this Lane cannot be validated.");
      if (currentScenario === "validate-error") throw new Error("Debug: validation was rejected (422). Review the note.");
      store.set(body.id, summarizeDebugPlan({ ...data, lanes: data.lanes.map((row) => row.id === lane.id ? closeDebugLane(row, body.productionPlanReportValidateBody.note) : row) }));
      if (currentScenario === "conflict") throw Object.assign(new Error("This Lane has already been validated by another operator."), { isAxiosError: true, response: { status: 409, data: { message: "This Lane has already been validated by another operator." } } });
      if (currentScenario === "uncertain") throw new InventoryWriteOutcomeUnknownError("Debug: response lost after a simulated local save. Review the refreshed report.");
      return { message: "Debug: Lane validated locally. No API request was sent." };
    },
    onSettled: () => client.invalidateQueries({ queryKey: key }, { throwOnError: false }),
  });
  return { active, scenario, key: key.join(":"), summary, reports, detail, validate,
    change: (value?: ReportScenario) => { if (REPORT_DEBUG_ENABLED && !validate.isPending) { setScenario(value); setRevision((n) => n + 1); } } };
}

export function ReportDebugControls({ debug, disabled = false }: { debug: ReturnType<typeof useReportDebug>; disabled?: boolean }) {
  if (!REPORT_DEBUG_ENABLED) return null;
  return <div className="section flex flex-wrap items-center gap-3 border-b bg-orange-50 py-3">
    <label className="flex items-center gap-2"><Switch checked={debug.active} disabled={disabled} onChange={(on) => debug.change(on ? "mixed" : undefined)} />Debug: Production Plan Report</label>
    {debug.active && <><Select<ReportScenario> aria-label="Report debug scenario" className="w-80 max-w-full" value={debug.scenario} disabled={disabled}
      options={Object.entries(reportScenarios).map(([value, label]) => ({ value, label }))} onChange={debug.change} />
      <span className="text-body-2 text-orange-700">Local presentation only. Validate is simulated; no operational requests or stock changes.</span></>}
  </div>;
}
