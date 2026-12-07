import Edit2Icon from "~/assets/edit-2-icon";
import PlanningLanePdfActions from "~/components/planning-lane-pdf-actions";
import PlanningQrStatus from "~/components/planning-qr-status";
import { usePlanningExportStatus } from "~/hooks/use-planning-export-status";

import { Alert, Button } from "antd";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import Meta from "~/components/meta";
import PageTitle from "~/components/page-title";
import { queries } from "~/queries";
import { planningApiError } from "~/lib/production-planning-api";
import { planningListBackUrl, planningMonitorReturn } from "~/lib/production-planning-navigation";
import { Can } from "~/components/can";
import { withPermission } from "~/lib/permission";
import PlanningBundles from "./planning-bundles";
import PlanningDetailTabs from "./planning-detail-tabs";
import RealPlanningOverview from "./real-planning-overview";
import RealPlanningSources from "./real-planning-sources";
import RealPlanningPoLanes from "./real-planning-po-lanes";

function ProductionPlanningDetailPage() {
  const { id = "" } = useParams();
  const location = useLocation(), navigate = useNavigate();
  const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  const detail = useQuery({ ...queries.productionPlannings.detail(id), enabled: validId, refetchOnWindowFocus: false, refetchOnReconnect: false });

  const record = detail.data;
  const exportStatus = usePlanningExportStatus(record);
  const backUrl = planningListBackUrl(location.state);
  const monitorReturn = planningMonitorReturn(location.state);
  const returnToMonitor = monitorReturn && <Link to={monitorReturn.to} state={monitorReturn.state}><Button>Back to SO Monitor</Button></Link>;
  if (!validId) return <div className="section py-6"><Alert type="error" showIcon message="Invalid production planning link." action={<Button onClick={() => navigate(backUrl)}>Back to list</Button>} /></div>;
  if (detail.isPending) return <div className="section py-6">Loading production planning…</div>;
  if (detail.isError || !record) return <div className="section py-6"><Alert type="error" showIcon message={detail.isError ? planningApiError(detail.error).message : "Production planning not found."} action={<Button onClick={() => void detail.refetch()}>Retry</Button>} /><div className="mt-3 flex gap-3"><Button onClick={() => navigate(backUrl)}>Back to list</Button>{returnToMonitor}</div></div>;
  return <><Meta title={record.code} /><PageTitle title={record.code} description="View production planning details and bundle progress." backUrl={backUrl} backLabel="Back to Production Planning" action={<div className="flex flex-wrap gap-3"><PlanningLanePdfActions key={record.id} detail={record} status={exportStatus} />{returnToMonitor}{record.status === "DRAFT" && record.permissions.canEdit && <Can permission="inventory.production_planning.update"><Button variant="solid" color="default" icon={<Edit2Icon className="size-4" />} onClick={() => navigate(`/inventories/production-planning/${record.id}/edit`, { state: location.state })}>Edit Draft</Button></Can>}</div>} />
    <div className="section py-6"><RealPlanningOverview record={record} qrStatus={record.status === "DRAFT" ? "-" : exportStatus.isError ? <span className="text-danger">Status unavailable</span> : !exportStatus.data || exportStatus.isFetching ? "Loading…" : <PlanningQrStatus status={exportStatus.data.lanes.every(lane => lane.exportStatus === "READY") ? "GENERATED" : "NOT_GENERATED"} />} /></div>
    <PlanningDetailTabs items={[
      { key: "sources", label: "Sources", children: <RealPlanningSources key={record.id + ":" + record.version} detail={record} /> },
      { key: "po-lane", label: "PO & Lanes", children: <RealPlanningPoLanes key={record.id + ":" + record.version} detail={record} /> },
      { key: "bundles", label: "Planning Bundles", children: <PlanningBundles key={record.id + ":" + record.version} detail={record} onReload={() => void detail.refetch()} /> },
    ]} />
  </>;
}
export default withPermission(ProductionPlanningDetailPage, "inventory.production_planning.read");
