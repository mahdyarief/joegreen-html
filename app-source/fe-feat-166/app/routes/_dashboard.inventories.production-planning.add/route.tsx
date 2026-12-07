import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { Alert, App, Button, Modal, Spin } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router";
import type { Dayjs } from "dayjs";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import dayjs, { nowSG } from "~/lib/dayjs";
import { withPermission } from "~/lib/permission";
import { planningListBackUrl } from "~/lib/production-planning-navigation";
import { planningApiError, planningAvailabilityRejection, planningEditQueryOptions, preparePlanningProcess } from "~/lib/production-planning-api";
import { planningIssueMessage, editPlanningIssues, planningLaneIssues } from "~/lib/production-planning-issues";
import { planningEditSeed, planningEditCorrections } from "~/lib/production-planning-edit";
import { planningCreateInput, realSourceError } from "~/lib/production-planning-real";
import { summarizeConcreteVolume } from "~/lib/production-plan-demo-summary";
import type { PlanningOrder } from "~/lib/production-plan-demo-bundles";
import type { ExtraItem } from "~/lib/production-plan-demo-extras";
import { extraUsageMm } from "~/lib/production-plan-demo-extras";
import { formatPlanningCount, formatPlanningMeters } from "~/lib/production-planning-format";
import type { RealPlanningCreateInput, RealPlanningYardOption, RealPlanningEditData } from "~/sdk";
import { useCreateProductionPlanning, useUpdateProductionPlanning } from "~/hooks/use-production-planning-mutations";
import { queries } from "~/queries";
import RealSoSelection from "./real-so-selection";
import { withSoSelectionDebug, type SelectionDebugFixture } from "./so-selection-debug";
import SelectSoLinesStep from "../_dashboard.inventories.production-plan-demo/select-so-lines-step";
import WithoutSoSection from "../_dashboard.inventories.production-plan-demo/without-so-section";
import AutoBundleStep from "../_dashboard.inventories.production-plan-demo/auto-bundle-step";
import AutoLaneStep from "../_dashboard.inventories.production-plan-demo/auto-lane-step";
import SummaryStep from "../_dashboard.inventories.production-plan-demo/summary-step";
import PlanningSteps from "../_dashboard.inventories.production-plan-demo/planning-steps";
import ProductionPlanningDebug, { ProductionPlanningDebugNotice, PRODUCTION_PLANNING_DEBUG_ENABLED, type ProductionPlanningDebugScenario, type ProductionPlanningDebugBoundary } from "../_dashboard.inventories.production-plan-demo/debug/production-planning-debug";
import { createProductionPlanningDebugFixture, createBoundaryOverflowFixture } from "../_dashboard.inventories.production-plan-demo/debug/production-planning-debug-fixtures";
import { initialPlanningState, planningReducer, calculationSources, previewPlanningReduction, planningLaneOptions, hasUnreadyOrders, type OrderLoad } from "../_dashboard.inventories.production-plan-demo/planning-state";
import "../_dashboard.inventories.production-plan-demo/style.css";
import EditPlanningDebug from "../_dashboard.inventories.production-plan-demo/debug/production-planning-edit-debug";
import { createPlanningEditDebugFixture, editDebugScenarios, type EditDebugScenario } from "../_dashboard.inventories.production-plan-demo/debug/production-planning-edit-debug-fixtures";
import LaneAvailabilityDebug, { debugAvailabilityFacts } from "../_dashboard.inventories.production-plan-demo/debug/lane-availability-debug";

type AvailabilityRecovery = {
  yardId: string;
  status: "pending" | "failed" | "ready";
  yardRejected: boolean;
  yardUnavailable: boolean;
  messages: string[];
};

export function RealProductionPlanningForm({ editId, editDebugPreview }: { editId?: string; editDebugPreview?: ReturnType<typeof createPlanningEditDebugFixture> }) {
  const location = useLocation(), navigate = useNavigate();
  const { notification } = App.useApp();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [date, setDate] = useState<Dayjs | null>(() => nowSG().subtract(1, "day"));
  const [orders, setOrders] = useState<PlanningOrder[]>([]);
  const [expansionRequest, setExpansionRequest] = useState<{ expanded: boolean; revision: number }>();
  const [collapsedOrders, setCollapsedOrders] = useState<ReadonlySet<number>>(new Set());
  const onExpansionChange = useCallback((id: number, expanded: boolean) => setCollapsedOrders(previous => {
    if (previous.has(id) === !expanded) return previous;
    const next = new Set(previous);
    if (expanded) next.delete(id); else next.add(id);
    return next;
  }), []);
  const onExpandAll = useCallback((expanded: boolean) => setExpansionRequest(previous => ({ expanded, revision: (previous?.revision ?? 0) + 1 })), []);
  const [state, dispatch] = useReducer(planningReducer, { ...initialPlanningState, real: true });
  const [hydrated, setHydrated] = useState(!editId);
  const [initialEditOrders, setInitialEditOrders] = useState<ReadonlySet<number>>(new Set());
  const [hydrationError, setHydrationError] = useState<string>();
  const editData = useRef<RealPlanningEditData | undefined>(undefined);
  const [editRequiresReset, setEditRequiresReset] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [failure, setFailure] = useState<ReturnType<typeof planningApiError> | null>(null);
  const [recovery, setRecovery] = useState<AvailabilityRecovery | null>(null);
  const recoveryRef = useRef<AvailabilityRecovery | null>(null);
  const recoveryEpoch = useRef(0);
  const currentYard = useRef(state.yardCode);
  currentYard.current = state.yardCode;
  const updateRecovery = (next: AvailabilityRecovery | null) => { recoveryRef.current = next; setRecovery(next); };
  useEffect(() => () => { recoveryEpoch.current++; }, []);
  const [uncertain, setUncertain] = useState<"DRAFT" | "PROCESSED" | null>(null);
  const [saved, setSaved] = useState(false);
  const [editDebugFixture, setEditDebugFixture] = useState<ReturnType<typeof createPlanningEditDebugFixture>>();
  const [debugScenario, setDebugScenario] = useState<ProductionPlanningDebugScenario>();
  const [debugFixture, setDebugFixture] = useState<SelectionDebugFixture | undefined>(() => editDebugPreview
    ? withSoSelectionDebug(editDebugPreview.supporting, editDebugPreview.data.draft.productionDueDate, editDebugPreview.data.current.salesOrders) : undefined);
  const [debugBoundary, setDebugBoundary] = useState<ProductionPlanningDebugBoundary>();
  const debugFormKey = debugScenario ? `${debugScenario}:${debugBoundary ?? "valid"}` : "real";
  const [debugResult, setDebugResult] = useState<string>();
  useEffect(() => { setDebugResult(undefined); }, [state, date, debugFixture]);
  const realFormSnapshot = useRef<{ state: typeof state; orders: PlanningOrder[]; date: Dayjs | null; step: number; selectedYard?: RealPlanningYardOption; yardSearch: string; failure: typeof failure; collapsedOrders: ReadonlySet<number> } | null>(null);
  const [sourceSession, setSourceSession] = useState(0);
  const sourceSessionRef = useRef(0);
  const submitting = useRef(false);
  const submittedLabels = useRef<{ sources: string[]; lanes: string[] }>({ sources: [], lanes: [] });
  const pendingProcess = useRef<ReturnType<typeof preparePlanningProcess<RealPlanningCreateInput>> | null>(null);
  const mutation = useCreateProductionPlanning();
  const updateMutation = useUpdateProductionPlanning();
  const editQuery = useQuery({ ...queries.productionPlannings.editData(editId ?? ""), ...planningEditQueryOptions, enabled: !editDebugPreview && !editDebugFixture && Boolean(editId) && !hydrated });
  useEffect(() => {
    const data = editDebugPreview?.data ?? editQuery.data;
    if (editDebugFixture || (!editDebugPreview && !editQuery.isSuccess) || !data || hydrated) return;
    if ((!editDebugPreview && editQuery.isFetching) || hydrationError) return;
    try {
      if (data.draft.id !== editId) throw new Error("The loaded Draft does not match this page. Reload and try again.");
      const seed = planningEditSeed(data);
      dispatch({ type: "hydrate-edit", state: { ...seed.state, previewOccupancy: editDebugPreview?.supporting.previewOccupancy } });
      setOrders(seed.orders); setInitialEditOrders(new Set(seed.orders.map(order => order.id)));
      editData.current = data;
      setSelectedYard({ id: data.draft.YardConfigurationId, code: "", name: data.current.yard?.name ?? "Saved Yard" });
      setEditRequiresReset(data.validation.requiresReset);
      setDate(dayjs(data.draft.productionDueDate)); setHydrated(true);
    } catch (error) { setHydrationError(planningApiError(error).message); }
  }, [editDebugPreview, editDebugFixture, editId, editQuery.data, editQuery.isSuccess, editQuery.isFetching, hydrated, hydrationError]);
  const locked = mutation.isPending || updateMutation.isPending || uncertain !== null || saved;
  const sourceLocked = useRef(false);
  sourceLocked.current = locked || editRequiresReset;
  const onOrders = useCallback((next: PlanningOrder[]) => {
    if (sourceLocked.current || submitting.current) return;
    const ids = new Set(next.map(order => order.id));
    setOrders(next);
    // New SOs open by default; retain each mounted SO's individual expansion.
    setExpansionRequest(undefined);
    setInitialEditOrders(previous => new Set([...previous].filter(id => ids.has(id))));
    setCollapsedOrders(previous => new Set([...previous].filter(id => ids.has(id))));
    dispatch({ type: "orders", ids });
  }, []);
  const onSessionOrders = useMemo(() => {
    const session = sourceSession;
    return (next: PlanningOrder[]) => { if (session === sourceSessionRef.current) onOrders(next); };
  }, [sourceSession, onOrders]);
  const onDateChange = (next: Dayjs | null) => {
    if (sourceLocked.current || submitting.current) return;
    if (next?.format("YYYY-MM-DD") !== date?.format("YYYY-MM-DD")) {
      onOrders([]);
      dispatch({ type: "reset-calculation" });
    }
    setDate(next);
  };
  const deliveryPeriods = useMemo(() => new Map(orders.map(order => {
    const start = order.deliveryStartDate, end = order.deliveryEndDate;
    return [order.id, start && end ? start === end ? dayjs(start).format("DD MMM YYYY")
      : `${dayjs(start).format("DD MMM YYYY")} – ${dayjs(end).format("DD MMM YYYY")}` : "-"];
  })), [orders]);
  const [yardSearch, setYardSearch] = useState("");
  const [selectedYard, setSelectedYard] = useState<RealPlanningYardOption>();
  function selectEditDebug(scenario: EditDebugScenario | undefined) {
    if (!editId || !PRODUCTION_PLANNING_DEBUG_ENABLED || locked || submitting.current || recoveryRef.current?.status === "pending") return;
    sourceSessionRef.current++;
    setSourceSession(sourceSessionRef.current);
    setExpansionRequest(undefined);
    setEditDebugFixture(scenario ? createPlanningEditDebugFixture(scenario) : undefined);
  }
  function selectDebugScenario(scenario: ProductionPlanningDebugScenario | undefined, boundary?: ProductionPlanningDebugBoundary) {
    if (editId || !PRODUCTION_PLANNING_DEBUG_ENABLED || locked || submitting.current || recoveryRef.current?.status === "pending") return;
    if (!scenario && !debugFixture) return;
    if (scenario) {
      if (!debugFixture) realFormSnapshot.current = { state, orders, date, step, selectedYard, yardSearch, failure, collapsedOrders };
      setCollapsedOrders(new Set());
      const fixture = withSoSelectionDebug(scenario === "boundary" && boundary ? createBoundaryOverflowFixture(boundary) : createProductionPlanningDebugFixture(scenario), nowSG().format("YYYY-MM-DD"));
      setDebugFixture(fixture);
      setOrders(fixture.orders);
      dispatch({ type: "hydrate-edit", state: {
        ...initialPlanningState, real: true, orderIds: new Set(fixture.orders.map(order => order.id)),
        orderLoads: Object.fromEntries(fixture.orders.map(order => [order.id, "ready" as const])),
        salesSources: fixture.orders.flatMap(order => fixture.orderLines.get(order.id) ?? []).map(line => ({ real: true, line,
          checked: fixture.requestedPcs.has(line.id), qtyToPlan: fixture.requestedPcs.get(line.id) ?? 0 })),
        withoutSo: fixture.withoutSo, previewOccupancy: fixture.previewOccupancy,
      } });
      setDate(nowSG()); setStep(0); setSelectedYard(undefined); setYardSearch("");
      setFailure(null);
    } else {
      const snapshot = realFormSnapshot.current;
      if (snapshot) {
        dispatch({ type: "hydrate-edit", state: snapshot.state });
        setOrders(snapshot.orders); setDate(snapshot.date); setStep(snapshot.step); setSelectedYard(snapshot.selectedYard); setYardSearch(snapshot.yardSearch);
        setFailure(snapshot.failure);
        setCollapsedOrders(snapshot.collapsedOrders);
      } else {
        // Never enable a real writer over a fixture if its restore point is missing.
        dispatch({ type: "hydrate-edit", state: { ...initialPlanningState, real: true } });
        setOrders([]); setDate(nowSG().subtract(1, "day")); setStep(0); setSelectedYard(undefined); setYardSearch(""); setFailure(null);
        setCollapsedOrders(new Set());
      }
      setDebugFixture(undefined); realFormSnapshot.current = null;
    }
    sourceSessionRef.current++;
    setSourceSession(sourceSessionRef.current);
    setExpansionRequest(undefined);
    setDebugScenario(scenario); setDebugBoundary(scenario === "boundary" ? boundary : undefined); setDebugResult(undefined); setConfirm(false);
  }
  const yardsQuery = useQuery({ ...queries.productionPlannings.yards({ search: yardSearch || undefined }),
    enabled: !editDebugFixture && !debugFixture && step >= 2, refetchOnWindowFocus: false, refetchOnReconnect: false });
  const lanesQuery = useQuery({ ...queries.productionPlannings.yardLanes(state.yardCode ?? ""),
    enabled: !editDebugFixture && !debugFixture && step >= 2 && Boolean(state.yardCode), refetchOnWindowFocus: false, refetchOnReconnect: false });
  const activeRecovery = !debugFixture && recovery?.yardId === state.yardCode ? recovery : null;

  /** A definite rejection earns one fresh read; old cache and late responses cannot certify recovery. */
  async function recoverAvailability(yardRejected: boolean, messages: string[]) {
    const yardId = state.yardCode;
    if (!yardId || debugFixture || editDebugFixture) return;
    const epoch = ++recoveryEpoch.current, session = sourceSessionRef.current;
    const pending: AvailabilityRecovery = { yardId, status: "pending", yardRejected, yardUnavailable: yardRejected, messages };
    updateRecovery(pending);
    const laneQuery = queries.productionPlannings.yardLanes(yardId);
    const yardQuery = queries.productionPlannings.yards({ search: selectedYard?.code || lanesQuery.data?.code || selectedYard?.name || undefined });
    const stillCurrent = () => epoch === recoveryEpoch.current && session === sourceSessionRef.current && currentYard.current === yardId;
    try {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: laneQuery.queryKey, exact: true }),
        ...(yardRejected ? [queryClient.cancelQueries({ queryKey: yardQuery.queryKey, exact: true })] : []),
      ]);
      if (!stillCurrent()) return;
      const [laneResult, yardResult] = await Promise.allSettled([
        queryClient.fetchQuery({ ...laneQuery, staleTime: 0, retry: false }),
        yardRejected ? queryClient.fetchQuery({ ...yardQuery, staleTime: 0, retry: false }) : Promise.resolve(null),
      ]);
      if (!stillCurrent()) return;
      if (laneResult.status !== "fulfilled" || laneResult.value.YardConfigurationId !== yardId || yardResult.status !== "fulfilled") {
        updateRecovery({ ...pending, status: "failed" });
        return;
      }
      // Positive membership can certify a previously rejected Yard; a search omission alone cannot.
      const yardUnavailable = yardRejected && !yardResult.value?.some(yard => yard.id === yardId);
      dispatch({ type: "lane-data", lanes: laneResult.value.lanes });
      if (!yardUnavailable) setSelectedYard({ id: yardId, code: laneResult.value.code, name: laneResult.value.name });
      updateRecovery({ ...pending, status: "ready", yardUnavailable });
    } catch {
      if (stillCurrent()) updateRecovery({ ...pending, status: "failed" });
    }
  }
  const yards = useMemo(() => {
    if (debugFixture) return state.yardCode === debugFixture.yard.id || `${debugFixture.yard.code} ${debugFixture.yard.name}`.toLowerCase().includes(yardSearch.trim().toLowerCase()) ? [debugFixture.yard] : [];
    const values = new Map((yardsQuery.data ?? []).map(yard => [yard.id, yard]));
    if (selectedYard && !values.has(selectedYard.id)) values.set(selectedYard.id, selectedYard);
    return [...values.values()];
  }, [debugFixture, state.yardCode, yardSearch, yardsQuery.data, selectedYard]);
  useEffect(() => {
    if (debugFixture && step >= 2 && state.yardCode === debugFixture.yard.id) dispatch({ type: "lane-data", lanes: debugFixture.lanes });
  }, [debugFixture, state.yardCode, step]);
  useEffect(() => {
    const data = lanesQuery.data;
    const currentRecovery = recoveryRef.current;
    const recovering = !!currentRecovery && currentRecovery.yardId === state.yardCode && currentRecovery.status !== "ready";
    if (!locked && !recovering && !editDebugFixture && !debugFixture && step >= 2 && !lanesQuery.isError && !lanesQuery.isFetching && data && data.YardConfigurationId === state.yardCode) dispatch({ type: "lane-data", lanes: data.lanes });
  }, [locked, recovery, editDebugFixture, debugFixture, lanesQuery.data, lanesQuery.isError, lanesQuery.isFetching, state.yardCode, step]);
  const { lines, count, valid } = useMemo(() => calculationSources({ salesSources: state.salesSources, withoutSo: state.withoutSo }), [state.salesSources, state.withoutSo]);
  const sourceErrors = lines.map(realSourceError).filter(Boolean);
  const sourcesReady = valid && count > 0 && count + state.extras.length <= 100 && !hasUnreadyOrders(state) && sourceErrors.length === 0;
  const dateValid = !!date?.isValid() && date.year() >= 1 && date.year() <= 9999;
  const canNext = sourcesReady && dateValid && !locked && !editRequiresReset;
  const graphReady = !!state.allocation && state.allocation.unallocated.length === 0
    && state.allocation.allocatedBundles === state.bundles?.totalBundles
    && state.allocation.allocatedPcs === state.bundles?.totalPcs;
  // A cached dropdown from before Edit cannot override the newer explicit Yard validation.
  const yardVerifiedAfterEdit = yardsQuery.isSuccess && !yardsQuery.isFetching
    && yardsQuery.dataUpdatedAt > editQuery.dataUpdatedAt
    && yardsQuery.data?.some(yard => yard.id === state.yardCode);
  const initialYardUnavailable = !!editData.current && state.yardCode === editData.current.draft.YardConfigurationId
    && editData.current.current.yard?.status !== "ACTIVE" && !yardVerifiedAfterEdit;
  const yardUnavailable = activeRecovery ? activeRecovery.yardUnavailable : initialYardUnavailable;
  const laneIssues = yardUnavailable
    ? [`${selectedYard?.code || selectedYard?.name || "Selected Yard"}: This Yard is no longer available for planning. Choose another Yard.`]
    : planningLaneIssues(state);
  const recoveryBlocked = !!activeRecovery && activeRecovery.status !== "ready";
  const laneReady = graphReady && laneIssues.length === 0 && !recoveryBlocked
    && (debugFixture ? state.yardCode === debugFixture.yard.id
      : lanesQuery.data?.YardConfigurationId === state.yardCode && !lanesQuery.isError && !lanesQuery.isFetching);
  const canSubmit = canNext && !!state.bundles && laneReady;
  const summaryReady = sourcesReady && dateValid && !!state.bundles && graphReady;
  const volume = useMemo(() => summarizeConcreteVolume([...lines, ...state.extras], true), [lines, state.extras]);
  const canProcess = canSubmit && volume.totalM3 != null;
  const selectedOrderCount = new Set(state.salesSources.filter(source => source.checked).map(source => source.line.orderId)).size;
  const extraPcs = state.extras.reduce((sum, extra) => sum + extra.quantity, 0);
  const totalPcs = lines.reduce((sum, line) => sum + line.quantity, 0) + extraPcs;
  const extraLengthMm = state.extras.reduce((sum, extra) => sum + extraUsageMm(extra), 0);
  const onLoad = useCallback((orderId: number, load: OrderLoad) => dispatch({ type: "order-load", orderId, load }), []);
  const onHeaders = useCallback((headers: PlanningOrder[]) => {
    const latest = new Map(headers.map(header => [header.id, header]));
    setOrders(previous => previous.map(order => latest.get(order.id) ?? order));
  }, []);
  const onCheck = useCallback((id: string, checked: boolean) => dispatch({ type: "check", id, checked }), []);
  const onCheckOrder = useCallback((orderId: number, checked: boolean) => dispatch({ type: "check-order", orderId, checked }), []);
  const onQty = useCallback((id: string, qty: number | null) => dispatch({ type: "sales-qty", id, qty }), []);

  async function send(status: "DRAFT" | "PROCESSED", retry = false) {
    if (editDebugFixture) return;
    if (editDebugPreview && !debugFixture) return;
    // Debug fixtures must never enter a real writer, including manual retry.
    if (debugFixture) {
      if (retry || !(status === "PROCESSED" ? canProcess : canSubmit)) return;
      try {
        if (editDebugPreview && (!Number.isSafeInteger(state.version) || !state.version || state.version < 1)) throw new Error("Draft version is unavailable. Select the debug scenario again.");
        const input = planningCreateInput(date!.format("YYYY-MM-DD"), state.yardCode!, lines, state.extras, state.allocation!, planningLaneOptions(state), status);
        if (status === "PROCESSED" && [...lines, ...state.extras].some(source => !source.itemCode || source.itemCode.length > 33)) throw new Error("Process supports item codes up to 33 characters. Review the selected sources.");
        setDebugResult(`${status === "DRAFT" ? "Save Draft" : "Process Planning"} simulation completed: ${formatPlanningCount(input.sources.length)} sources, ${formatPlanningCount(totalPcs)} PCS, ${formatPlanningCount(state.bundles!.totalBundles + state.extras.length)} bundles across ${formatPlanningCount(input.lanes.length)} lanes. No planning was saved and no Sales Order quantity was changed.`);
        setFailure(null); setConfirm(false);
      } catch (error) { setFailure(planningApiError(error)); }
      return;
    }
    if (submitting.current || saved || (!retry && !(status === "PROCESSED" ? canProcess : canSubmit))) return;
    if (!retry && recoveryRef.current && recoveryRef.current.yardId === state.yardCode && recoveryRef.current.status !== "ready") return;
    if (retry && (uncertain !== "PROCESSED" || !pendingProcess.current)) return;
    submitting.current = true;
    setFailure(null);
    try {
      let input: RealPlanningCreateInput, idempotencyKey: string | undefined;
      if (retry) { input = pendingProcess.current!.input; idempotencyKey = pendingProcess.current!.idempotencyKey; }
      else {
        input = planningCreateInput(date!.format("YYYY-MM-DD"), state.yardCode!, lines, state.extras, state.allocation!, state.realLanes ?? [], status);
        submittedLabels.current = { sources: [...lines, ...state.extras].map(line => `${line.kind === "SO" ? line.orderCode + (line.displayOrder != null ? " / Line " + line.displayOrder : "") : line.kind === "EXTRA" ? "Extra / " + line.laneCode : "Without SO"} / ${line.itemCode ?? line.snapProductCode}`), lanes: input.lanes.map(lane => state.realLanes?.find(option => option.BcResourceId === lane.BcResourceId)?.no ?? "Lane") };
        if (status === "PROCESSED") {
          if (input.sources.some(source => source.sourceType !== "SO" && !source.ProductMasterId)) throw new Error("Review planning sources.");
          const tooLong = [...lines, ...state.extras].some(line => line.itemCode!.length > 33);
          if (tooLong) throw new Error("Process supports item codes up to 33 characters. Save Draft and contact an administrator.");
          pendingProcess.current = preparePlanningProcess(input);
          input = pendingProcess.current.input; idempotencyKey = pendingProcess.current.idempotencyKey;
        }
      }
      const savedResult = editId ? await updateMutation.mutateAsync({ id: editId, realPlanningUpdateInput: { ...input, version: state.version! }, idempotencyKey }) : await mutation.mutateAsync({ realPlanningCreateInput: input, idempotencyKey });
      setSaved(true); setUncertain(null); setConfirm(false); pendingProcess.current = null;
      notification.success({ message: status === "DRAFT" ? "Production planning draft saved" : "Production planning processed", description: savedResult.code });
      navigate(planningListBackUrl(location.state));
    } catch (error) {
      const parsed = planningApiError(error);
      const availabilityRejected = planningAvailabilityRejection(parsed);
      const issues = parsed.issues.map(issue => ({ ...issue, message: planningIssueMessage(issue, submittedLabels.current.sources, submittedLabels.current.lanes) }));
      if (availabilityRejected && !issues.length) issues.push({ path: "lanes", message: parsed.message });
      setFailure({ ...parsed, message: availabilityRejected ? status === "DRAFT" ? "Draft was not saved." : "Production planning was not processed." : parsed.message, issues });
      if (parsed.outcomeUnknown) { setUncertain(status); setConfirm(false); }
      else {
        setUncertain(null); pendingProcess.current = null;
        if (availabilityRejected) {
          setConfirm(false);
          void recoverAvailability(parsed.issues.some(issue => issue.path === "YardConfigurationId"), issues.length ? issues.map(issue => issue.message) : [parsed.message]);
        }
      }
    } finally { submitting.current = false; }
  }

  const editIssues = editData.current ? editPlanningIssues(editData.current, state, !editRequiresReset) : [];
  const availabilityFailure = failure !== null && planningAvailabilityRejection(failure);
  const editDebugControls = editId && !editDebugPreview ? <EditPlanningDebug disabled={locked || activeRecovery?.status === "pending"} value={editDebugFixture?.scenario} onChange={selectEditDebug} /> : null;
  if (editDebugFixture) return <>
    <div className="section py-3">{editDebugControls}</div>
    <RealProductionPlanningForm key={editDebugFixture.scenario} editId={editDebugFixture.data.draft.id} editDebugPreview={editDebugFixture} />
  </>;
  if ((!editDebugPreview && editQuery.isError) || hydrationError) return <div className="section py-6">{editDebugControls}<Alert type="error" showIcon message={hydrationError ?? planningApiError(editQuery.error).message} action={<Button onClick={() => { setHydrationError(undefined); if (!editDebugPreview) void editQuery.refetch(); }}>Retry</Button>} /><Button className="mt-3" onClick={() => navigate(planningListBackUrl(location.state))}>Back to list</Button></div>;
  if (!hydrated) return <div className="section py-6">{editDebugControls}<Spin /> Loading Draft…</div>;
  const pageTitle = editId
    ? `Edit Production Planning${editData.current?.draft.code ? ` - ${editData.current.draft.code}` : ""}`
    : "Create Production Planning";
  return <div className="production-plan-demo real-production-planning">
    <Meta title={pageTitle} />
    <PageTitle title={pageTitle} backUrl={planningListBackUrl(location.state)} backLabel="Back to Production Planning" />
    <div className="section ppd-content">
      {editDebugControls}
      {!editId && <div inert={locked}><ProductionPlanningDebug disabled={locked || activeRecovery?.status === "pending"} value={debugScenario} boundary={debugBoundary} onBoundaryChange={boundary => selectDebugScenario("boundary", boundary)} onChange={scenario => selectDebugScenario(scenario)} /></div>}
      {editDebugPreview ? <Alert className="mb-4" type="info" showIcon message="Debug Edit: local sample data"
        description={<><p>{editDebugScenarios.find(option => option.value === editDebugPreview.scenario)?.purpose}</p><p className="mt-2">Local preview only. Reset uses the existing Edit rules; no data is saved.</p></>} />
        : debugFixture && <ProductionPlanningDebugNotice scenario={debugFixture.scenario} boundary={debugBoundary} />}
      {debugFixture && debugResult && <Alert className="mb-4" type="info" showIcon message="Local simulation result" description={debugResult} />}
      {debugFixture && step >= 2 && <LaneAvailabilityDebug key={debugFormKey} disabled={locked || editRequiresReset || !state.allocation} onApply={variation => {
        if (!PRODUCTION_PLANNING_DEBUG_ENABLED || !debugFixture || locked || editRequiresReset || !state.allocation || submitting.current) return;
        const baseline = debugScenario === "boundary" && debugBoundary
          ? createBoundaryOverflowFixture(debugBoundary)
          : debugScenario ? createProductionPlanningDebugFixture(debugScenario) : debugFixture;
        const base = editDebugPreview?.supporting.lanes ?? baseline.lanes;
        const facts = debugAvailabilityFacts(base, state.allocation, state.extras, variation);
        setDebugFixture(previous => previous ? { ...previous, ...facts } : previous);
        dispatch({ type: "hydrate-edit", state: { ...state, previewOccupancy: facts.previewOccupancy } });
        dispatch({ type: "lane-data", lanes: facts.lanes });
        setFailure(null); setConfirm(false);
      }} />}
      {failure && (!availabilityFailure || step === 3) && <Alert className="mb-4" type="error" showIcon message={failure.message}
        description={<>{failure.issues.length > 0 && <ul>{failure.issues.map((issue, i) => <li key={i}>{issue.message}</li>)}</ul>}
          {availabilityFailure && <p>Go back to Auto Lane, review your selections and calculate again. Your entries and previous results have been retained.</p>}
          {uncertain && <p>The result could not be confirmed. Your entries have been preserved. {uncertain === "PROCESSED" ? "Retry processing or check the planning list." : "Check the planning list before saving again to avoid creating a duplicate Draft."}</p>}</>}
        action={uncertain === "PROCESSED" ? <Button loading={mutation.isPending || updateMutation.isPending} onClick={() => void send("PROCESSED", true)}>Retry Processing</Button> : undefined} />}
      {step === 3 && !failure && !editRequiresReset && laneIssues.length > 0 && <Alert className="mb-4" type="error" showIcon message="Review the selected Yard and lanes"
        description={<><ul>{laneIssues.map((issue, index) => <li key={index}>{issue}</li>)}</ul><p>Go back to Auto Lane, review your selections and calculate again. Previous results have been retained.</p></>} />}
      {editRequiresReset && <Alert className="mb-4" type="warning" showIcon message="Draft data has changed"
        description={<div className="ppd-reset-notice">
          <p>Review the changes below, then reset the calculations to update this Draft.</p>
          {editIssues.length > 0 && <ul className="ppd-draft-issue-list" tabIndex={0} aria-label="Draft issues to review">{editIssues.map((message, index) => <li key={index}>{message}</li>)}</ul>}
          <div className="ppd-reset-effects">
            <p><strong>Cleared:</strong> Auto Bundle, Auto Lane, Summary calculations and Extra items.</p>
            <p><strong>Kept:</strong> Selected sources, requested quantities, production due date and Yard.</p>
          </div>
          <p><strong>Next:</strong> Correct any remaining source issues, then use Next to calculate bundles and lanes again.</p>
          <div><Button className="ppd-reset-notice-button" danger variant="outlined" icon={<ReloadOutlined />} disabled={locked} onClick={() => { dispatch({ type: "reset-calculation", corrections: editData.current ? planningEditCorrections(state, editData.current) : undefined }); setEditRequiresReset(false); setStep(0); }}>Reset calculations</Button></div>
        </div>} />}
      {state.sourceRevision > 0 && !summaryReady && !editRequiresReset && editIssues.length === 0 && <Alert className="mb-4" type="warning" showIcon message="Source data was refreshed. Review quantities and calculate bundles and lanes again if results were cleared." />}
      {!editRequiresReset && editIssues.length > 0 && <Alert className="mb-4" type="warning" showIcon message="Review Draft Sources"
        description={<div className="ppd-reset-notice">
          <p>The following source issues still need your attention before you continue.</p>
          <ul className="ppd-draft-issue-list" tabIndex={0} aria-label="Draft issues to review">{editIssues.map((message, index) => <li key={index}>{message}</li>)}</ul>
          <p><strong>Next:</strong> Correct the requested quantities, refresh Sales Order lines, or remove and reselect unavailable products as needed.</p>
          <p>Reset does not change requested quantities or replace products automatically.</p>
        </div>} />}
      <div inert={locked || editRequiresReset}>
        <PlanningSteps current={step} />
        <div hidden={step !== 0}>
          <RealSoSelection key={`sources:${debugFormKey}:${sourceSession}`} date={date} onDate={onDateChange} orders={orders} onOrders={onSessionOrders} locked={locked || editRequiresReset}
              localCandidates={debugFixture?.salesOrderCandidates}
              onExpandAll={onExpandAll} allExpanded={orders.length > 0 && orders.every(order => !collapsedOrders.has(order.id))}>
              <SelectSoLinesStep selectionPreview headerLookupEnabled={false} real expansionRequest={expansionRequest} onExpansionChange={onExpansionChange}
                localOnly={!!debugFixture} localOrders={debugFixture?.orders} localOrderLines={debugFixture?.orderLines} collapsedOrderIds={collapsedOrders}
                deliveryPeriods={deliveryPeriods} initialEditOrders={initialEditOrders} date={date} onDate={onDateChange} orders={orders}
                onOrders={onSessionOrders} onOrderHeaders={onHeaders} sources={state.salesSources} onLoad={onLoad} onCheck={onCheck} onCheckOrder={onCheckOrder} onQty={onQty} />
          </RealSoSelection>
          <WithoutSoSection key={`without-so:${debugFormKey}:${sourceSession}`} real localProducts={debugFixture?.products} rows={state.withoutSo} onAdd={source => dispatch({ type: "add-product", source })}
            onRemove={id => dispatch({ type: "remove-product", id })} onQty={(id, qty) => dispatch({ type: "product-qty", id, qty })} />
          {(count > 100 || sourceErrors.length > 0) && <Alert type="error" showIcon message={count > 100 ? "Select up to 100 sources, including Extra." : sourceErrors[0]} />}
        </div>
        {step === 1 && <AutoBundleStep real result={state.bundles} error={state.error} blocked={!canNext} onProcess={() => dispatch({ type: "process" })} />}
        {step === 2 && <AutoLaneStep key={`auto-lane:${debugFormKey}:${sourceSession}`} bundles={state.bundles} yardCode={state.yardCode} lanesByGroup={state.lanesByGroup}
          reductionState={state} onPreviewReduce={() => {
            const result = previewPlanningReduction(state);
            return { result, apply: () => { if (result.ok) dispatch({ type: "reduce-to-fit", expectedState: state, result }); } };
          }}
          realYards={yards} realLanes={state.realLanes ?? []} previewOccupancy={state.previewOccupancy} lookupLoading={!debugFixture && (activeRecovery?.status === "pending" || yardsQuery.isFetching || lanesQuery.isFetching)}
          laneIssues={editRequiresReset ? [] : laneIssues} yardUnavailable={yardUnavailable}
          lookupError={!debugFixture && (activeRecovery?.status === "failed" || yardsQuery.isError || lanesQuery.isError) ? "Unable to load Yard or lane options." : undefined}
          onRetry={async () => {
            if (debugFixture) return;
            if (activeRecovery) {
              const yardId = state.yardCode, session = sourceSessionRef.current;
              await recoverAvailability(activeRecovery.yardRejected, activeRecovery.messages);
              // Recovery may use a different search key; retry the displayed error only if it remains failed.
              const yardKey = queries.productionPlannings.yards({ search: yardSearch || undefined }).queryKey;
              if (currentYard.current === yardId && sourceSessionRef.current === session
                && queryClient.getQueryState(yardKey)?.status === "error") await yardsQuery.refetch();
              return;
            }
            void yardsQuery.refetch(); if (state.yardCode) void lanesQuery.refetch();
          }} onSearchYards={setYardSearch}
          localProducts={debugFixture?.products}
          extras={state.extras} onAddExtra={(extra: ExtraItem) => { if (state.allocation) dispatch({ type: "add-extra", extra, allocation: state.allocation }); }}
          onRemoveExtra={id => dispatch({ type: "remove-extra", id })} result={state.allocation} error={state.laneError} blocked={!canNext}
          onYard={id => {
            if (id === state.yardCode) return;
            currentYard.current = id; recoveryEpoch.current++; updateRecovery(null);
            if (availabilityFailure) setFailure(null);
            setSelectedYard(yards.find(yard => yard.id === id)); dispatch({ type: "yard", code: id }); dispatch({ type: "lane-data", lanes: [] });
          }}
          onLanes={(groupKey, codes) => dispatch({ type: "lanes", groupKey, codes })}
          onReset={() => dispatch({ type: "reset-lanes" })} onProcess={() => dispatch({ type: "process-lanes" })} />}
        {step === 3 && <SummaryStep real realYard={yards.find(yard => yard.id === state.yardCode)} date={date} yardCode={state.yardCode}
          selectedLanes={state.allocation?.lanes.filter(lane => lane.bundles.length > 0).map(lane => lane.code) ?? []}
          lines={lines} extras={state.extras} bundles={state.bundles} allocation={state.allocation} ready={summaryReady} />}
        <div className="ppd-footer">
          <div className="ppd-totals">
            <span>Sales Orders <strong>{formatPlanningCount(selectedOrderCount)}</strong></span>
            <span>Sources <strong>{formatPlanningCount(count + state.extras.length)}</strong></span>
            <span>Total PCS <strong>{sourcesReady && Number.isSafeInteger(totalPcs) ? formatPlanningCount(totalPcs) : "Unavailable"}</strong></span>
            <span>Bundles <strong>{state.bundles && sourcesReady ? formatPlanningCount(state.bundles.totalBundles + state.extras.length) : "-"}</strong></span>
            {state.extras.length > 0 && <span>Extra <strong>{formatPlanningCount(extraPcs)} PCS / {formatPlanningMeters(extraLengthMm)} m</strong></span>}
          </div>
          <div className="ppd-actions">
            {step > 0 && <Button size="large" className="ppd-navigation-button" onClick={() => setStep(step - 1)}>BACK</Button>}
            {step < 3 ? <Button size="large" className="ppd-navigation-button" variant="solid" color="default" disabled={!canNext || (step === 1 && !state.bundles) || (step === 2 && !laneReady)} onClick={() => { if (step === 2 && availabilityFailure) setFailure(null); setStep(step + 1); }}>NEXT</Button>
              : <Button size="large" className="ppd-navigation-button ppd-submit-button" variant="solid" color="default" disabled={!canSubmit} onClick={() => { setFailure(null); setConfirm(true); }}>SUBMIT</Button>}
          </div>
        </div>
      </div>
      {(mutation.isPending || updateMutation.isPending) && <div role="status" className="py-3"><Spin size="small" /> Saving production planning…</div>}
    </div>
    <Modal className="ppd-modal" open={confirm && !uncertain} title={debugFixture ? "Simulate Production Planning" : "Confirm Production Planning"} closable={!mutation.isPending && !updateMutation.isPending}
      maskClosable={!mutation.isPending && !updateMutation.isPending} onCancel={() => { if (!mutation.isPending && !updateMutation.isPending) setConfirm(false); }}
      footer={[
        <Button key="draft" disabled={!canSubmit} loading={mutation.isPending || updateMutation.isPending} onClick={() => void send("DRAFT")}>{debugFixture ? "Simulate Save Draft" : "Save Draft"}</Button>,
        <Button key="process" type="primary" disabled={!canProcess} loading={mutation.isPending || updateMutation.isPending} onClick={() => void send("PROCESSED")}>{debugFixture ? "Simulate Process" : "Process Planning"}</Button>,
      ]}>
      {debugFixture && <Alert className="mb-3" type="info" showIcon message="Local simulation only" description="Checks the current form and prepares a local request. Server validation, persistence and concurrency are not tested." />}
      <p><strong>Save Draft:</strong> Save the plan for further review or editing. Sales Order quantities remain available for planning.</p>
      <p className="mt-3"><strong>Process Planning:</strong> Confirm the plan and allocate the selected Sales Order quantities to production. Once processed, the plan cannot be edited or deleted.</p>
      {volume.totalM3 == null && <Alert className="mt-3" type="warning" showIcon message="Complete and confirm the required product data before processing. You can save this plan as a Draft." />}
      {failure && !uncertain && !availabilityFailure && <Alert className="mt-3" type="error" showIcon message={failure.message} />}
    </Modal>
  </div>;
}

function CreateProductionPlanningPage() { return <RealProductionPlanningForm />; }
export default withPermission(CreateProductionPlanningPage, "inventory.production_planning.create");
