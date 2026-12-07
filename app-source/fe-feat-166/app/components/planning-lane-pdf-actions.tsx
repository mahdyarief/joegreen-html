import { useEffect, useRef, useState } from "react";
import { App, Button, Modal, Select, Tooltip } from "antd";
import PrintIcon from "~/assets/print-icon";
import DownloadIcon from "~/assets/download-icon";
import { usePermission } from "~/lib/permission";
import { printPdfBlob } from "~/lib/pdf";
import { planningApiError } from "~/lib/production-planning-api";
import { usePlanningPdfAction, type PlanningPdfMode } from "~/hooks/use-planning-pdf-action";
import type { usePlanningExportStatus } from "~/hooks/use-planning-export-status";
import type { RealPlanningDetail } from "~/sdk";

const lanePdfStatuses = {
  PENDING: { label: "Pending", hint: "This PDF is waiting to be prepared" },
  PROCESSING: { label: "Processing", hint: "This PDF is being prepared" },
  FAILED: { label: "Failed", hint: "This PDF could not be prepared — contact your administrator for help" },
  READY: { label: "Ready", hint: "This PDF is ready to print or download" },
};
const unavailablePdfStatus = { label: "Unavailable", hint: "Unable to check this PDF's status — reload the page to try again" };

export default function PlanningLanePdfActions({ detail, status }: {
  detail: Pick<RealPlanningDetail, "id" | "status"> & { lanes: Pick<RealPlanningDetail["lanes"][number], "id" | "laneCode">[] };
  status: Pick<ReturnType<typeof usePlanningExportStatus>, "data" | "isError" | "isFetching">;
}) {
  const { has } = usePermission();
  const { notification } = App.useApp();
  const [mode, setMode] = useState<PlanningPdfMode>();
  const [laneId, setLaneId] = useState<string>();
  const mutation = usePlanningPdfAction();
  const submitting = useRef(false);
  const dismissed = useRef(false);
  const downloadTab = useRef<Window | null>(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; downloadTab.current?.close(); }; }, []);
  const lanes = new Map(status.data?.lanes.map(lane => [lane.id, lane]));
  const available = !status.isError && !status.isFetching && !!status.data;
  const ready = (id: string) => available && lanes.get(id)?.exportStatus === "READY" && !!lanes.get(id)?.ExportUploadId;
  const laneOptions = detail.lanes.map(lane => {
    const state = lanes.get(lane.id)?.exportStatus;
    const display = state && available && (state !== "READY" || ready(lane.id)) ? lanePdfStatuses[state] : unavailablePdfStatus;
    // Use one status tooltip instead of Select's native label tooltip.
    return { value: lane.id, label: `${lane.laneCode} — ${display.label}`, title: "", disabled: !ready(lane.id), hint: display.hint };
  });
  const hasReady = detail.lanes.some(lane => ready(lane.id));
  const explanation = status.isError ? "Unable to check PDF availability — reload the page to try again" : !available ? "Checking PDF availability" : !hasReady ? "No lane PDFs are ready — reload the page later to check again" : "";
  const permitted = (action: PlanningPdfMode) => has(action === "print" ? "inventory.production_planning.print" : "inventory.production_planning.download");
  const close = () => {
    dismissed.current = true;
    downloadTab.current?.close();
    downloadTab.current = null;
    setMode(undefined); setLaneId(undefined);
    // Keep pending state until settlement so closing cannot admit a duplicate request.
    if (!submitting.current) mutation.reset();
  };
  const open = (action: PlanningPdfMode) => { if (submitting.current) return; dismissed.current = false; setMode(action); setLaneId(undefined); mutation.reset(); };
  const confirm = async () => {
    if (!mode || !laneId || !ready(laneId) || !permitted(mode) || submitting.current) return;
    // Open synchronously during the user gesture, before awaiting a signed URL.
    const tab = mode === "download" ? window.open("about:blank", "_blank") : null;
    if (mode === "download" && !tab) { notification.error({ message: "Unable to download PDF", description: "Your browser blocked the download window. Allow pop-ups for this site, then try again." }); return; }
    if (tab) tab.opener = null;
    downloadTab.current = tab;
    dismissed.current = false;
    submitting.current = true;
    try {
      const result = await mutation.mutateAsync({ id: detail.id, laneId, mode });
      if (!mounted.current || dismissed.current) { tab?.close(); return; }
      if (result instanceof Blob) printPdfBlob(result);
      else if (tab && !tab.closed) tab.location.replace(result);
      else throw new Error("The download window was closed. Select Download PDF to try again.");
      setMode(undefined); setLaneId(undefined);
    } catch (failure) {
      tab?.close();
      if (mounted.current && !dismissed.current) notification.error({ message: mode === "print" ? "Unable to print PDF" : "Unable to download PDF", description: planningApiError(failure).message });
    } finally { submitting.current = false; downloadTab.current = null; }
  };
  if (detail.status !== "PROCESSED") return null;
  return <>
    {(["print", "download"] as const).filter(permitted).map(action => <Tooltip key={action} title={explanation}><Button size="middle" color="primary" variant="outlined" icon={action === "print" ? <PrintIcon /> : <DownloadIcon />} disabled={!hasReady || mutation.isPending} onClick={() => open(action)}>{action === "print" ? "Print" : "Download PDF"}</Button></Tooltip>)}
    <Modal title={mode === "print" ? "Print Lane PDF" : "Download Lane PDF"} open={!!mode} onCancel={close} footer={<div className="flex justify-end gap-3"><Button onClick={close}>Cancel</Button><Button color="primary" variant="solid" loading={mutation.isPending} disabled={!laneId || !ready(laneId) || !mode || !permitted(mode)} onClick={() => void confirm()}>{mode === "print" ? "Print" : "Download PDF"}</Button></div>}>
      <div className="space-y-4">
        <p>Select a lane to continue. Only lanes marked Ready are available.</p>
        {explanation && <p className="text-neutral-50">{explanation}</p>}
        <Select className="w-full" variant="filled" aria-label="Select a lane for the PDF" placeholder="Select a lane" value={laneId} loading={status.isFetching} disabled={!available || mutation.isPending} onChange={setLaneId} options={laneOptions} optionRender={option => <Tooltip title={option.data.hint}><span className="block whitespace-normal break-words">{option.label}</span></Tooltip>} />
      </div>
    </Modal>
  </>;
}
