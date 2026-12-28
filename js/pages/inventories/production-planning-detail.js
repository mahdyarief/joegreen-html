import { html,toast } from "../../lib/dom.js";
import { api } from "../../api.js";
import { formatLaneLabel } from "../../lib/lane-label.js";
import { auth } from "../../auth.js";
import { pageTitle } from "../../components/page-title.js";
import { imageZoom,initImageZooms } from "../../components/image-zoom.js";
import { openModal } from "../../components/modal.js";
import { table,dl,loading,controls,filters,input,select,backSearch } from "./inventory-ui.js";
import { mountStockIn } from "./production-planning-stock-in.js";
import { mountPlanningPoLanes } from "./production-planning-po-lanes.js";
import { renderPlanningSources, mountPlanningSourceExpansion } from "./production-planning-sources.js";
import { isUuid } from "./stock-logic.js";
import { planningBadge,formatPlanningCount,formatPlanningVolume,formatPlanningMeters,bundleMilestone,planningOperationalProgress,formatPlanningDateTime } from "./planning-shared.js";
const reportPath = "/inventories/production-plan-report";
const planningPath = "/inventories/production-planning";
const planningTabs = [["po-lane", "Lanes"], ["sources", "Sources"], ["bundles", "Bundles"]];
const stockTab = ["stock-in", "Stock In & Validation"];

function backToReport(query) {
  const filters = new URLSearchParams();
  for (const key of ["productionDueDate", "shift", "yard"]) {
    if (query.has(key)) filters.set(key, query.get(key));
  }
  return filters.size ? `${reportPath}?${filters}` : backSearch("report-list-search", reportPath);
}

function planningActions(data, { plan, back, monitor, canReadReport, reportEntry }) {
  const processed = !plan || plan.status === "PROCESSED";
  const { id, productionDueDate, shift, YardConfigurationId: yard } = data;
  const cuttingQuery = new URLSearchParams({ date: productionDueDate, shift, yard });
  const reportQuery = new URLSearchParams({ productionDueDate, shift, yard });
  return html`<div class="flex flex-wrap gap-2">
    ${processed && canReadReport ? html`<a class="btn" data-variant="outline" data-tour="planning-cutting-list" href="#/plans/cutting-list?${cuttingQuery}">Cutting List</a>` : ""}
    ${processed && canReadReport && !reportEntry ? html`<a class="btn" data-variant="outline" href="#${reportPath}/${id}?${reportQuery}">Production Plan Report</a>` : ""}
    ${monitor ? html`<a class="btn" data-variant="outline" href="#${back}">Back to SO Monitor</a>` : ""}
    ${plan?.status === "DRAFT" && plan.permissions.canEdit && auth.has("inventory.production_planning.update") ? html`<a class="btn" href="#${planningPath}/${id}/edit">Edit Draft</a>` : ""}
    ${plan && processed && auth.has("inventory.production_planning.print") ? html`<button class="btn" data-variant="outline" data-pdf="print">Print</button>` : ""}
    ${plan && processed && auth.has("inventory.production_planning.download") ? html`<button class="btn" data-variant="outline" data-pdf="download">Download PDF</button>` : ""}
  </div>`;
}

function planOverview(data, plan) {
  const progress = plan ? planningOperationalProgress(plan) : null;
  return html`<section aria-label="Overview" class="card gap-0 px-4 py-3">
    <div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
      ${plan ? html`<span class="flex gap-2">${planningBadge(plan.status)}${plan.status === "DRAFT" ? "" : planningBadge(plan.qrStatus)}</span>` : ""}
      <span class="whitespace-nowrap"><span class="text-muted-foreground">Date</span> <strong>${data.productionDueDate}</strong></span>
      <span class="whitespace-nowrap"><span class="text-muted-foreground">Shift</span> <strong>${data.shift === "NIGHT" ? "Night" : "Day"}</strong></span>
      <span class="whitespace-nowrap"><span class="text-muted-foreground">Yard</span> <strong>${data.yardCode}</strong></span>
      ${plan ? html`
        <span class="whitespace-nowrap"><span class="text-muted-foreground">Pcs</span> <strong class="tabular-nums">${plan.totalPcs}</strong></span>
        <span class="whitespace-nowrap"><span class="text-muted-foreground">Bundles</span> <strong class="tabular-nums">${plan.totalBundles}</strong></span>
        <span class="whitespace-nowrap"><span class="text-muted-foreground">Concrete</span> <strong class="tabular-nums">${formatPlanningVolume(plan.concreteVolumeM3)} m³</strong></span>
        <span class="whitespace-nowrap"><span class="text-muted-foreground">Length</span> <strong class="tabular-nums">${formatPlanningMeters(plan.totalPanelLengthMm)} m</strong></span>
        <span class="whitespace-nowrap"><span class="text-muted-foreground">Stock in</span> <strong class="tabular-nums">${bundleMilestone(progress.stockIn, plan.totalBundles)}</strong></span>
        <span class="whitespace-nowrap"><span class="text-muted-foreground">Stock out</span> <strong class="tabular-nums">${bundleMilestone(progress.stockOut, plan.totalBundles)}</strong></span>` : ""}
    </div>
    ${plan ? html`<details class="mt-2 text-sm">
      <summary class="cursor-pointer text-muted-foreground">More details</summary>
      <div class="mt-2">${dl([["YARD", `${plan.yardCode} - ${plan.yardName}`], ["SOURCES", planningBadge(plan.sourceCategory)], ["SALES ORDER COUNT", plan.salesOrderCount], ["LANES", plan.laneCount], ["CREATED BY", plan.CreatedByAccount?.fullName ?? "—"], ["CREATED AT", formatPlanningDateTime(plan.createdAt)]])}</div>
    </details>` : ""}
  </section>`;
}

export default async function PlanningDetail(el, ctx) {
  const reportEntry = ctx.path.startsWith(`${reportPath}/`);
  const canReadPlanning = auth.has("inventory.production_planning.read");
  const canReadReport = auth.user?.permissionType === "INTERNAL" && auth.has("inventory.production_plan_report.read");
  if (reportEntry ? !canReadReport : !canReadPlanning) return ctx.navigate("/403", { replace: true });

  const monitor = ctx.query.get("monitor");
  const back = reportEntry ? backToReport(ctx.query) : monitor
    ? `/inventories/sales-order-planning-monitor/${encodeURIComponent(monitor)}`
    : backSearch("planning-list-search", planningPath);
  const defaultTab = reportEntry ? "stock-in" : "po-lane";
  const tabs = [...(canReadPlanning ? planningTabs : []), ...(canReadReport ? [stockTab] : [])];
  const requestedTab = ctx.query.get("tab");
  const tab = tabs.some(([value]) => value === requestedTab) ? requestedTab : defaultTab;
  const stockIn = tab === "stock-in";

  if (!isUuid(ctx.params.id)) {
    el.innerHTML = html`<div class="p-8">Invalid production planning link. <a class="btn" href="#${back}">Back to list</a></div>`;
    return;
  }
  el.innerHTML = loading();
  let data;
  try {
    data = await (stockIn ? api.productionPlanReports : api.productionPlannings).get(ctx.params.id);
  } catch (error) {
    if (!el.isConnected) return;
    el.innerHTML = html`<div class="p-6 flex flex-col gap-4">
      <div class="alert" data-variant="destructive">${error.message || "Production planning could not be loaded."}</div>
      <div class="flex gap-2"><button class="btn" data-retry-detail>Retry</button><a class="btn" data-variant="outline" href="#${back}">Back to list</a></div>
    </div>`;
    el.querySelector("[data-retry-detail]").onclick = async () => (await import("../../router.js")).refresh();
    return;
  }
  if (!el.isConnected) return;

  const p = stockIn ? null : data;
  const visibleTabs = p?.status === "DRAFT" ? tabs.filter(([value]) => value !== "stock-in") : tabs;
  document.title = `${data.code} | JOE Green`;
  el.innerHTML = html`
    ${pageTitle({ title: data.code, backUrl: back, action: planningActions(data, { plan: p, back, monitor, canReadReport, reportEntry }) })}
    <div class="p-4 lg:px-6 flex min-w-0 flex-col gap-4">
      ${planOverview(data, p)}
      <div class="button-group w-fit flex flex-wrap" role="tablist" aria-label="Production plan detail">
        ${visibleTabs.map(([value, label]) => html`<button type="button" class="btn" data-variant="${tab === value ? "primary" : "outline"}" role="tab" aria-controls="planning-tab" aria-selected="${tab === value}" data-tab="${value}" data-tour="planning-detail-tab-${value}">${label}</button>`)}
      </div>
      <div id="planning-tab" role="tabpanel" aria-label="${visibleTabs.find(([value]) => value === tab)?.[1]}" class="min-w-0"></div>
    </div>`;
  const state = controls(el, ctx, { pagination: !stockIn });
  const target = el.querySelector("#planning-tab");
  el.querySelectorAll("[data-tab]").forEach(button => {
    button.onclick = () => {
      if (button.dataset.tab === tab) return;
      state.set({ tab: button.dataset.tab === defaultTab ? "" : button.dataset.tab, page: "", pageSize: "", search: "", sourceType: "", status: "" });
    };
  });
  if (stockIn) {
    const cleanup = mountStockIn(target, data, ctx.query.get("lane"), ctx.query.get("poLine"));
    return () => { cleanup(); state.cleanup(); };
  }

  let modal, nested, stopImageZooms;
  if(tab==="bundles"){
    target.innerHTML=html`${filters(html`${input(ctx.query,"search","Search Bundle, Item, Order ID or PO")}${select(ctx.query,"sourceType","All Types",[["SO","Sales Order"],["WITHOUT_SO","Without Sales Order"],["EXTRA","Extra"]])}${select(ctx.query,"status","All Bundle Statuses",[["QR_GENERATED","QR Generated"],["IN_STOCK","In Stock"],["STOCK_OUT","Stock Out"],["INVALID","Invalid"]])}`)}<div id="bundle-table" class="min-w-0 mt-4">${loading()}</div><label class="flex gap-2 items-center mt-3">Rows per page<select class="select w-24" data-query="pageSize">${[10,20,50,100].map(n=>html`<option ${Number(ctx.query.get("pageSize")??10)===n?"selected":""}>${n}</option>`)}</select></label>`;
    nested=controls(target,ctx,{pagination:false});
    async function loadBundles(){
      const outlet=target.querySelector("#bundle-table");outlet.innerHTML=loading();
      try{
        const data=await api.productionPlannings.bundles(p.id,{version:p.version,page:state.page,pageSize:state.pageSize,search:ctx.query.get("search"),sourceType:ctx.query.get("sourceType"),status:ctx.query.get("status")});
        if(!outlet.isConnected)return;
        const filtered = ctx.query.get("search") || ctx.query.get("sourceType") || ctx.query.get("status");
        outlet.innerHTML = table({ rows: data.data, meta: data.meta,
          empty: filtered ? "No bundles match the selected filters." : "No planning bundles.",
          columns: [
            { title: "QR CODE", render: row => {
              if (row.qrPreviewUrl) return imageZoom({ src: row.qrPreviewUrl, alt: `QR for ${row.bundleCode}`, className: "size-16 object-contain" });
              if (p.status === "DRAFT" || row.status === "INVALID") return "—";
              return html`<span class="text-xs text-muted-foreground">${row.qrGenerated ? "Image unavailable" : "Not generated"}</span>`;
            } },
            { title: "BUNDLE CODE", render: row => html`<strong>${row.bundleCode ?? "—"}</strong><p class="text-xs text-muted-foreground">${row.itemCode}</p>` },
            { title: "YARD / LANE", className: "whitespace-nowrap", render: row => `${row.yardCode} / ${formatLaneLabel(row.laneCode, row.yardCode)}` },
            { title: "SOURCE", render: row => html`${planningBadge(row.sourceType)}${row.orderCode ? html`<p class="mt-1 text-xs text-muted-foreground">${row.orderCode}</p>` : ""}` },
            { title: "PO NUMBER (BC)", className: "break-words", render: row => row.bcProdOrderNo ?? "—" },
            { title: "PCS", className: "text-right", render: row => formatPlanningCount(row.piecesCount) },
            { title: "BUNDLE STATUS", render: row => planningBadge(row.status) },
          ],
        });
        outlet.dataset.tour = "planning-bundle-results";
      }catch(err){outlet.innerHTML=html`<div class="alert" data-variant="destructive"><p>${err.message}</p><p>Bundles could not be loaded. Your filters are retained.</p><button class="btn" data-retry-bundles>Retry Bundles</button></div>`;outlet.querySelector("[data-retry-bundles]").onclick=loadBundles;}
    }
    stopImageZooms=initImageZooms(target);await loadBundles();
  }else if(tab==="po-lane"){
    mountPlanningPoLanes(target, p);
  }else{
    target.innerHTML = renderPlanningSources(p, { canReadOrders: auth.has("order.order.read_any") });
    mountPlanningSourceExpansion(target, p);
  }
  target.querySelector("#expand")?.addEventListener("click",e=>{const expand=e.target.textContent==="Expand All";target.querySelectorAll("[data-expansion]").forEach(tr=>tr.hidden=!expand);target.querySelectorAll("[data-expand]").forEach(b=>b.setAttribute("aria-expanded",String(expand)));e.target.textContent=expand?"Collapse All":"Expand All";});
  el.querySelectorAll("[data-pdf]").forEach(b=>{b.disabled=!p.exportStatus?.some(l=>l.exportStatus==="READY");if(b.disabled)b.title="No lane PDFs are ready — reload the page later to check again";b.onclick=async()=>{const status=await api.productionPlannings.exportStatus(p.id);modal=openModal({title:b.dataset.pdf==="print"?"Print Lane PDF":"Download Lane PDF",body:html`<p>Select a lane to continue. Only lanes marked Ready are available.</p><select class="select w-full mt-4" id="pdf-lane"><option value="">Select a lane</option>${status.lanes.map(l=>html`<option value="${l.id}" ${l.exportStatus!=="READY"?"disabled":""}>${formatLaneLabel(l.laneCode, p.yardCode)} — ${l.exportStatus}</option>`)}</select>`,footer:html`<button class="btn" data-variant="outline" data-cancel>Cancel</button><button class="btn" data-go>${b.dataset.pdf==="print"?"Print":"Download PDF"}</button>`});modal.footer.querySelector("[data-cancel]").onclick=()=>modal.close();modal.footer.querySelector("[data-go]").onclick=()=>{try{const laneId=modal.body.querySelector("select").value;if(!laneId)return;if(b.dataset.pdf==="print")api.productionPlannings.printLanePdf(p.id,laneId);else api.productionPlannings.downloadLanePdf(p.id,laneId);modal.close();}catch(err){toast("error",b.dataset.pdf==="print"?"Unable to print PDF":"Unable to download PDF",err.message);}};};});
  return()=>{state.cleanup();nested?.cleanup();stopImageZooms?.();modal?.close();};
}
