import { Scanner } from "@yudiel/react-qr-scanner";
import { WarningOutlined } from "@ant-design/icons";
import { Alert, App, Button, Input, Modal, Space, Table, Typography } from "antd";
import { isAxiosError } from "axios";
import { useEffect, useRef, useState } from "react";
import { useBlocker } from "react-router";
import { InventoryWriteOutcomeUnknownError, useStockInPlanningInventory, useStockOutPlanningInventory } from "~/hooks/use-planning-inventory-mutations";
import { usePermission } from "~/lib/permission";
import { QRScanner } from "~/lib/qr-scanner";
import { lookupPlanningInventoryBundle } from "~/queries/planning-inventory";
import type { InventoryMovementSubmitResponseData, PlanningInventoryLookupResponseData } from "~/sdk";
import StockProcessResultModal from "~/routes/_dashboard.inventories.stock-management._index/partials/stock-process-result-modal";
import CubeScanIcon from "~/assets/cube-scan-icon";
import DeleteIcon from "~/assets/delete-icon";

type Bundle = PlanningInventoryLookupResponseData;
type Props = { open: boolean; direction: "IN" | "OUT"; onClose: () => void };

/** Accept one raw/manual/device code or the existing URL/query QR payload. Never batch-split input. */
function normalizeCode(input: string): string {
  const value = input.trim();
  if (/[\r\n]/.test(value)) throw new Error("Enter one bundle code at a time.");
  const query = value.includes("?") ? value.slice(value.indexOf("?") + 1) : value.startsWith("code=") || value.startsWith("type=") ? value : undefined;
  const params = query === undefined ? undefined : new URLSearchParams(query.split("#")[0]);
  if (params && (params.getAll("code").length !== 1 || (params.has("type") && params.get("type") !== "bundle"))) {
    throw new Error("Scan a bundle QR code or enter its bundle code.");
  }
  const code = params ? params.get("code")?.trim() : value;
  if (!code || code.length > 52 || /[\r\n]/.test(code)) throw new Error("Enter one valid bundle code of up to 52 characters.");
  return code;
}

function errorMessage(error: unknown, fallback: string) {
  // Service/readiness failures use the existing action copy, not internal module rollout text.
  if (isAxiosError(error) && error.response?.status === 503) return fallback;
  return isAxiosError<{ message?: string }>(error) && typeof error.response?.data?.message === "string"
    ? error.response.data.message : error instanceof Error ? error.message : fallback;
}

export default function PlanningInventoryMovementModal({ open, direction, onClose }: Props) {
  const { message } = App.useApp();
  const { has } = usePermission();
  const permitted = has(direction === "IN" ? "inventory.stock_movement.stock_in" : "inventory.stock_movement.stock_out");
  const stockIn = useStockInPlanningInventory();
  const stockOut = useStockOutPlanningInventory();
  const mutation = direction === "IN" ? stockIn : stockOut;
  const [step, setStep] = useState<"scan" | "summary" | "result">("scan");
  const [input, setInput] = useState("");
  const [scanError, setScanError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [bundles, setBundles] = useState<Bundle[]>([]);
  const selected = useRef<Bundle[]>([]);
  const pendingCodes = useRef(new Set<string>());
  const latestScanAttempt = useRef(0);
  const [lookingUp, setLookingUp] = useState(false);
  const [cameraUnavailable, setCameraUnavailable] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [result, setResult] = useState<InventoryMovementSubmitResponseData>();
  const [bundlePage, setBundlePage] = useState(1);
  const epoch = useRef(0);
  const posting = useRef(false);
  const blocker = useBlocker(() => posting.current);
  useEffect(() => {
    if (blocker.state === "blocked") blocker.reset();
  }, [blocker]);
  useEffect(() => {
    const preventUnload = (event: BeforeUnloadEvent) => {
      if (!posting.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", preventUnload);
    return () => window.removeEventListener("beforeunload", preventUnload);
  }, []);
  useEffect(() => {
    epoch.current++;
    selected.current = [];
    pendingCodes.current.clear();
    setBundles([]); setInput(""); setScanError(""); setSubmitError(""); setStep("scan"); setUnknown(false); setResult(undefined); setCameraUnavailable(false); setLookingUp(false); setReviewing(false); setBundlePage(1);
    return () => { epoch.current++; };
  }, [open, direction]);

  const close = () => {
    if (posting.current || mutation.isPending) return;
    // Ignore late reads immediately, including before the parent's close render.
    epoch.current++;
    onClose();
  };

  const add = async (raw: string) => {
    if (!open || step !== "scan" || posting.current || unknown || !permitted) return;
    const token = epoch.current;
    let code: string;
    try { code = normalizeCode(raw); } catch (failure) { latestScanAttempt.current++; setScanError(errorMessage(failure, "Please enter a bundle code")); return; }
    if (pendingCodes.current.has(code)) return;
    const attempt = ++latestScanAttempt.current;
    if (selected.current.length + pendingCodes.current.size >= 100) { setScanError("A maximum of 100 bundles can be selected."); return; }
    pendingCodes.current.add(code); setLookingUp(true);
    try {
      const bundle = await lookupPlanningInventoryBundle(code);
      if (token !== epoch.current) return;
      if (selected.current.some((row) => row.id.toLowerCase() === bundle.id.toLowerCase())) {
        if (attempt === latestScanAttempt.current) setScanError("This bundle has already been scanned"); return;
      }
      const eligible = direction === "IN" ? ["QR_GENERATED", "STOCK_OUT"].includes(bundle.status) : bundle.status === "IN_STOCK";
      if (!eligible) throw new Error(`Bundle ${bundle.bundleCode} is not eligible for Stock ${direction === "IN" ? "In" : "Out"}.`);
      if (selected.current.length >= 100) throw new Error("A maximum of 100 bundles can be selected.");
      selected.current = [...selected.current, bundle]; setBundles(selected.current);
      // Clear only the submitted code; do not erase the next code entered during lookup.
      setInput((current) => {
        try { return normalizeCode(current) === code ? "" : current; }
        catch { return current; }
      });
      if (attempt === latestScanAttempt.current) setScanError("");
    } catch (failure) { if (token === epoch.current && attempt === latestScanAttempt.current) setScanError(errorMessage(failure, "Failed to scan bundle")); }
    finally { if (token === epoch.current) { pendingCodes.current.delete(code); setLookingUp(pendingCodes.current.size > 0); } }
  };

  const submit = async () => {
    if (posting.current || mutation.isPending || unknown || !permitted || !selected.current.length) return;
    posting.current = true;
    try {
      const data = await mutation.mutateAsync({ bundleIds: new Set(selected.current.map((row) => row.id)) });
      setResult(data); setStep("result");
    } catch (failure) {
      if (failure instanceof InventoryWriteOutcomeUnknownError) { setSubmitError(""); setUnknown(true); }
      else setSubmitError(errorMessage(failure, direction === "IN" ? "Failed to stock in" : "Failed to stock out"));
    } finally { posting.current = false; }
  };
  const refreshSelected = async () => {
    if (reviewing) return;
    setReviewing(true);
    const token = epoch.current;
    const refreshed = [...selected.current];
    let failures = 0;
    // Explicit operator review, bounded to 100 selected codes with at most five reads in flight.
    for (let offset = 0; offset < refreshed.length; offset += 5) {
      if (token !== epoch.current) return;
      const rows = await Promise.allSettled(refreshed.slice(offset, offset + 5).map((row) => lookupPlanningInventoryBundle(row.bundleCode)));
      rows.forEach((row, index) => {
        if (row.status === "fulfilled" && row.value.id.toLowerCase() === refreshed[offset + index].id.toLowerCase()) refreshed[offset + index] = row.value;
        else failures++;
      });
    }
    if (token !== epoch.current) return;
    selected.current = refreshed; setBundles(refreshed); setReviewing(false);
    if (failures) void message.error({ key: "planning-inventory-feedback", content: `${failures} bundle status reads failed. Unrefreshed rows retain their earlier preview; retry review.` });
  };
  const summary = new Map<string, { key: string; planning: string; item: string; name: string; bundles: number; pcs: number }>();
  for (const bundle of bundles) {
    const key = `${bundle.ProductionPlanning.id}:${bundle.Item.id}`;
    const row = summary.get(key) ?? { key, planning: bundle.ProductionPlanning.code, item: bundle.Item.itemCode, name: bundle.ProductMaster.name, bundles: 0, pcs: 0 };
    row.bundles++; row.pcs += bundle.piecesCount; summary.set(key, row);
  }
  const busy = mutation.isPending || lookingUp;
  if (step === "result" && result) {
    const items = result.results.map((row) => ({
      bundleCode: bundles.find((bundle) => bundle.id.toLowerCase() === row.bundleId.toLowerCase())?.bundleCode ?? row.bundleId,
      status: row.status,
      ...(row.status === "FAILED" ? { reason: row.reasonMessage } : {}),
    }));
    return <StockProcessResultModal open={open} type={direction === "IN" ? "stock-in" : "stock-out"} onClose={onClose}
      result={{ state: result.failedCount === 0 ? "success" : result.successCount === 0 ? "failed" : "partial",
        successItems: items.filter((row) => row.status === "SUCCESS"), failedItems: items.filter((row) => row.status === "FAILED") }} />;
  }
  return <Modal open={open} title={<div className="text-left text-lg font-bold">STOCK {direction === "IN" ? "IN" : "OUT"}</div>} width={1100}
    closable={!mutation.isPending} maskClosable={!mutation.isPending} keyboard={!mutation.isPending} onCancel={close}
    footer={step === "result" || unknown ? <Space>{unknown && <Button className="rounded-full!" loading={reviewing} onClick={() => void refreshSelected()}>Refresh Bundle Status</Button>}<Button className="rounded-full!" disabled={mutation.isPending} onClick={close}>Close</Button></Space> : <div>
      {step === "summary" && <div role="status" aria-live="polite" aria-atomic="true" className="mb-2 min-h-5 break-words text-left text-body-1 font-medium leading-5 text-red-600">{submitError}</div>}
      <div className="flex justify-between gap-2">
      <Button className="rounded-full!" color="default" disabled={mutation.isPending} onClick={step === "summary" ? () => { if (!posting.current) { setCameraUnavailable(false); setStep("scan"); } } : close}>{step === "summary" ? "Back" : "Cancel"}</Button>
      <Button block className="rounded-full!" variant="solid" color="default" loading={mutation.isPending} disabled={busy || !bundles.length || !permitted}
        onClick={step === "scan" ? () => { if (!pendingCodes.current.size && !posting.current) { setSubmitError(""); setBundlePage(1); setStep("summary"); } } : submit}>{step === "scan" ? "Summary" : `Confirm Stock ${direction === "IN" ? "In" : "Out"}`}</Button>
      </div>
    </div>}>
    {unknown && <Alert className="mb-4" type="warning" showIcon message="Submission is unconfirmed. Review current stock, bundle status and movement history before starting another action. Current state alone cannot identify this request." />}
    {step !== "result" && <Typography.Paragraph>Total Bundles: {bundles.length} / 100 · Total PCS: {bundles.reduce((total, bundle) => total + bundle.piecesCount, 0)}</Typography.Paragraph>}
    {open && step === "scan" && !unknown && <>
      <div className="mb-4">
        <Input.Search size="middle" value={input} disabled={mutation.isPending} status={scanError ? "error" : undefined} aria-describedby="planning-inventory-scan-error" placeholder="Scan, type or paste a bundle code"
          onChange={(event) => setInput(event.target.value)} onSearch={() => void add(input)} enterButton="Scan" loading={lookingUp} />
        <div id="planning-inventory-scan-error" role="status" aria-live="polite" aria-atomic="true" className="mt-1 min-h-5 break-words text-left text-body-1 font-medium leading-5 text-red-600">{scanError}</div>
        {cameraUnavailable && <div role="status" aria-live="polite" className="mt-1 flex items-start gap-2 text-left text-body-1 font-medium leading-5 text-amber-800">
          <WarningOutlined aria-hidden="true" className="mt-0.5 shrink-0 text-amber-800" />
          <span>Camera unavailable. You can enter the code above.</span>
        </div>}
      </div>
      <QRScanner onScan={(value) => { if (document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") return add(value); }} />
      {!cameraUnavailable && <div className="max-w-[250px] mx-auto mb-4 rounded-lg overflow-hidden"><Scanner
        paused={lookingUp || mutation.isPending}
        allowMultiple={false}
        scanDelay={2000}
        constraints={{ facingMode: "environment", aspectRatio: 1, width: { ideal: 400 }, height: { ideal: 400 } }}
        onScan={(codes) => { const value = codes[0]?.rawValue; if (value) void add(value); }}
        onError={() => setCameraUnavailable(true)} /></div>}
    </>}
    {step === "summary" && <Typography.Title level={4} className="mb-4">Summary of Stock {direction === "IN" ? "In" : "Out"} Items</Typography.Title>}
    {step === "summary" && <Table size="large" rowKey="key" scroll={{ x: 1000 }} pagination={false} dataSource={[...summary.values()]}
      columns={[{ title: "#", width: 50, align: "center", render: (_, __, index) => index + 1 }, { title: "PLANNING", dataIndex: "planning" }, { title: "ITEM CODE", dataIndex: "item" }, { title: "ITEM NAME", dataIndex: "name" }, { title: "TOTAL BUNDLES", dataIndex: "bundles", align: "center" }, { title: "TOTAL PCS", dataIndex: "pcs", align: "center" }]} />}
    <Typography.Title level={4} className="mt-4 mb-4">Item List</Typography.Title>
    {step !== "result" && <Table size="large" rowKey="id" scroll={{ x: 1100 }} dataSource={bundles} pagination={{ pageSize: 10, current: bundlePage, onChange: setBundlePage }}
      locale={{ emptyText: <div className="py-10 flex items-center justify-center gap-3 text-secondary"><CubeScanIcon className="size-6 text-primary" /><span>Please scan the QR code on the bundle</span></div> }}
      columns={[{ title: "#", width: 50, align: "center", render: (_, __, index) => (bundlePage - 1) * 10 + index + 1 }, { title: "BUNDLE CODE", dataIndex: "bundleCode" }, { title: "ITEM CODE", render: (_, row) => row.Item.itemCode }, { title: "ITEM NAME", render: (_, row) => row.ProductMaster.name }, { title: "PLANNING", render: (_, row) => row.ProductionPlanning.code },
        { title: "BC PRODUCTION ORDER NO.", render: (_, row) => row.bcProdOrderNo || "—" }, { title: "LANE", render: (_, row) => row.Lane.laneCode }, { title: "PCS / BUNDLE", dataIndex: "piecesCount", align: "center" },
        ...(unknown ? [{ title: "CURRENT BUNDLE STATUS", dataIndex: "status" }] : []),
        ...(step === "scan" && !unknown ? [{ title: "ACTION", width: 70, align: "center" as const, render: (_: unknown, row: Bundle) => <Button danger type="text" title="Remove bundle" aria-label={`Remove bundle ${row.bundleCode}`} disabled={busy} onClick={() => { selected.current = selected.current.filter((item) => item.id !== row.id); setBundles(selected.current); }}><DeleteIcon aria-hidden="true" className="size-4" /></Button> }] : [])]} />}
  </Modal>;
}
