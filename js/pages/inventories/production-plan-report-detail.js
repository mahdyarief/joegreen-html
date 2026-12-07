import { emit } from "../../tour/events.js";
import { html,toast } from "../../lib/dom.js";
import { api } from "../../api.js";
import { formatLaneLabel } from "../../lib/lane-label.js";
import { auth } from "../../auth.js";
import { pageTitle } from "../../components/page-title.js";
import { bundleQrSheet, bundleQrSvg, downloadBundleQrSheet, printBundleQrSheet } from "../../lib/bundle-qr-sheet.js";
import { confirm } from "../../components/confirm.js";
import { openModal } from "../../components/modal.js";
import { table,card,dl,loading,beforeUnload,backSearch } from "./inventory-ui.js";
import { isUuid } from "./stock-logic.js";
import { planningBadge,formatPlanningPercentage,reportHints,formatPlanningDateTime } from "./planning-shared.js";
const quantity=(b,p)=>html`${b} bundles<p class="text-xs text-muted-foreground">${p} PCS</p>`;
export default async function ReportDetail(el,ctx){if(auth.user?.permissionType!=="INTERNAL")return ctx.navigate("/403",{replace:true});document.title="Production Plan Report Detail | JOE Green";if(!isUuid(ctx.params.id)){el.innerHTML=html`<p class="p-8 text-destructive">Invalid Planning ID.</p>`;return;}let data,modal,page=1,size=10,disposed=false,printing=false;el.innerHTML=loading();
  async function load(){try{data=await api.productionPlanReports.get(ctx.params.id);if(!disposed)render();}catch(err){el.innerHTML=html`<div class="alert" data-variant="destructive"><strong>Unable to load Production Plan Report.</strong><p>${err.message}</p><p>Refresh this page, or return to the report list and open the report again. If the problem continues, contact an administrator.</p></div>`;}}
  const laneLabel = lane => formatLaneLabel(lane.laneCode, data.yardCode);
  const mayPrint = auth.has("inventory.production_planning.print");
  const mayDownload = auth.has("inventory.production_planning.download");

  function bundleScope(lane) {
    return (data.qrBundles ?? []).filter(bundle => !lane || bundle.laneId === lane.id);
  }

  function qrActions(lane) {
    const rows = bundleScope(lane);
    const printable = rows.some(bundle => bundle.printable);
    const scope = lane ? "Lane" : "All Lanes";
    return html`
      ${mayPrint ? html`<button class="btn" data-variant="outline" data-print-qr ${printable ? "" : "disabled"}>Print ${scope} QR</button>` : ""}
      ${mayDownload ? html`<button class="btn" data-variant="outline" data-download-qr ${printable ? "" : "disabled"}>Download ${scope} QR</button>` : ""}
    `;
  }

  function bindQrActions(root, lane, onPrinted) {
    const recordPrinted = async rows => {
      if (disposed) return;
      await api.productionPlanReports.markQrPrinted(data.id, rows.map(bundle => bundle.id));
      if (!disposed) {
        onPrinted?.();
        await load();
      }
    };
    const download = root.querySelector("[data-download-qr]");
    if (download) download.onclick = async () => {
      if (printing) return;
      const rows = bundleScope(lane).filter(bundle => bundle.printable);
      if (!rows.length) return;
      printing = true;
      download.disabled = true;
      try {
        downloadBundleQrSheet(`${data.code}-${lane?.laneCode ?? "all-lanes"}-qr.html`, bundleQrSheet(data.code, rows));
        await recordPrinted(rows);
      } catch (error) { toast("error", "Unable to download bundle QR codes", error.message); }
      finally { printing = false; download.disabled = false; }
    };
    const print = root.querySelector("[data-print-qr]");
    if (print) print.onclick = async () => {
      if (printing) return;
      const rows = bundleScope(lane).filter(bundle => bundle.printable);
      if (!rows.length) return;
      printing = true;
      print.disabled = true;
      let closePrintSheet;
      try {
        closePrintSheet = await printBundleQrSheet(bundleQrSheet(data.code, rows));
        if (disposed) return;
        const printed = await confirm({
          title: "Confirm bundle QR printing",
          description: `Did all ${rows.length} QR labels in this print job print successfully?`,
          action: "Mark as Printed",
          destructive: false,
        });
        if (printed) await recordPrinted(rows);
      } catch (error) { toast("error", "Unable to complete QR printing", error.message); }
      finally { closePrintSheet?.(); printing = false; print.disabled = false; }
    };
  }

  function openBundleQrs(lane) {
    const rows = bundleScope(lane);
    const current = modal = openModal({
      title: `Bundle QR Codes · ${laneLabel(lane)}`, size: "lg",
      description: `${rows.filter(bundle => bundle.generated).length} of ${rows.length} QR codes generated`,
      body: html`<div class="min-w-0" data-qr-list></div>`,
      footer: html`${qrActions(lane)}<button class="btn" data-close-qr>Close</button>`,
    });
    const list = current.body.querySelector("[data-qr-list]");
    const pageSize = 8;
    let qrPage = 1;
    function renderQrList() {
      list.innerHTML = table({
        rows: rows.slice((qrPage - 1) * pageSize, qrPage * pageSize),
        meta: rows.length > pageSize ? { page: qrPage, pageSize, total: rows.length } : undefined,
        pagination: "simple",
        empty: "No bundles in this lane.",
        columns: [
          { title: "QR CODE", render: bundle => bundle.printable ? html`<div class="w-24">${bundleQrSvg(bundle.bundleCode)}</div>` : "—" },
          { title: "BUNDLE", render: bundle => html`<strong>${bundle.bundleCode ?? "—"}</strong><p class="text-xs">${bundle.itemCode ?? ""} · ${bundle.piecesCount} PCS</p>` },
          { title: "BUNDLE STATUS", render: bundle => ({ IN_STOCK: "Stocked In", STOCK_OUT: "Stocked Out", INVALID: "Invalid" })[bundle.status] ?? (bundle.generated ? "Unscanned" : "Not Generated") },
          { title: "PRINT STATUS", render: bundle => bundle.printedAt ? html`Printed<p class="text-xs">${formatPlanningDateTime(bundle.printedAt)}</p>` : "Not Printed" },
        ],
      });
      list.querySelectorAll("[data-page]").forEach(button => button.onclick = () => {
        qrPage = Number(button.dataset.page);
        renderQrList();
      });
    }
    renderQrList();
    bindQrActions(current.footer, lane, () => current.close());
    current.footer.querySelector("[data-close-qr]").onclick = () => current.close();
  }

  function render(){document.title=`${data.code} | JOE Green`;el.innerHTML=html`${pageTitle({title:data.code,backUrl:backSearch("report-list-search","/inventories/production-plan-report"),action:html`<div class="flex flex-wrap gap-2" id="report-qr-actions">${qrActions()}</div>`})}<div class="p-4 lg:px-6 min-w-0 flex flex-col gap-4">${card("Overview",html`${dl([["PLANNING CODE",data.code],["PRODUCTION DUE DATE",data.productionDueDate],["SHIFT",data.shift==="NIGHT"?"Night":"Day"],["YARD",data.yardCode],["SALES ORDER COUNT ⓘ",data.soCount],["CLOSED LANES / TOTAL ⓘ",`${data.completed+data.notCompleted} / ${data.laneCount}`],["REPORT STATUS ⓘ",planningBadge(data.status)]])}<div class="bg-muted rounded-lg p-4 mt-4">${dl([["PLANNED BUNDLES ⓘ",data.plannedBundles],["STOCK-IN BUNDLES ⓘ",data.stockInBundles],["GAP BUNDLES ⓘ",data.gapBundles],["STOCK-OUT BUNDLES",data.stockOutBundles],["INVALID BUNDLES",data.invalidBundles],["% STOCK-IN ⓘ",formatPlanningPercentage(data.percentageStockIn)]])}</div>`)}<button class="btn w-fit" data-variant="outline" id="expand">Expand All</button><div id="lanes" class="min-w-0"></div><label class="flex gap-2 items-center">Rows per page<select class="select w-24" id="lane-size"><option ${size===10?"selected":""}>10</option><option ${size===20?"selected":""}>20</option></select></label></div>`;
    bindQrActions(el.querySelector("#report-qr-actions"));
    const rows=data.lanes.slice((page-1)*size,page*size),columns=[{title:html`<span class="sr-only">Expand lane sources</span>`,render:r=>html`<button class="btn" data-variant="outline" data-expand="${r.id}" aria-expanded="false">⌄</button>`},{title:"LANE",render:laneLabel},{title:"PLANNED ⓘ",render:r=>quantity(r.plannedBundles,r.plannedPcs)},{title:"STOCK-IN ⓘ",render:r=>quantity(r.stockInBundles,r.stockInPcs)},{title:"GAP ⓘ",render:r=>quantity(r.gapBundles,r.gapPcs)},{title:"STATUS ⓘ",render:r=>planningBadge(r.laneStatus)},
      {title:"BUNDLE QR",render:lane=>{
        const bundles=bundleScope(lane), generated=bundles.filter(bundle=>bundle.generated).length, printed=bundles.filter(bundle=>bundle.printedAt).length;
        return html`<button class="btn" data-variant="outline" data-bundle-qr="${lane.id}">View Bundle QR</button>
          <p class="mt-1 text-xs">${generated}/${bundles.length} Generated · ${printed}/${generated} Printed</p>`;
      }}];if(auth.has("inventory.production_plan_report.validate"))columns.push({title:"ACTION",render:r=>r.laneStatus==="ON_CHECKING"?html`<button class="btn" data-variant="outline" data-validate="${r.id}" data-tour="planning-validate" aria-label="Validate Lane ${laneLabel(r)}" title="${r.stockInBundles===0?reportHints.noStockIn:`Validate Lane. ${reportHints.validate}`}" ${r.canValidate?"":"disabled"}>✓</button>`:"-"});const target=el.querySelector("#lanes");target.innerHTML=table({rows,meta:{page,pageSize:size,total:data.lanes.length},columns});
    target.querySelectorAll("[data-bundle-qr]").forEach(button=>button.onclick=()=>openBundleQrs(rows.find(lane=>lane.id===button.dataset.bundleQr)));
    target.querySelectorAll("[data-page]").forEach(b=>b.onclick=()=>{page=Number(b.dataset.page);render();});el.querySelector("#lane-size").onchange=e=>{size=Number(e.target.value);page=1;render();};target.querySelectorAll("[data-expand]").forEach(b=>{const lane=rows.find(l=>l.id===b.dataset.expand),tr=document.createElement("tr");tr.hidden=true;tr.dataset.expansion=lane.id;tr.innerHTML=html`<td colspan="${columns.length}">${lane.validation?card("Lane Validation",dl([["Note",lane.validation.note],["Validated by",lane.validation.validatedBy.fullName],["Validated at",formatPlanningDateTime(lane.validation.validatedAt)],["Gap",quantity(lane.gapBundles,lane.gapPcs)],["Returned to Sales Order",`${lane.returnedPcs??"—"} PCS`]])):""}${table({rows:lane.sources,columns:[{title:"SOURCE",render:s=>s.sourceType==="SO"?s.orderCode:planningBadge(s.sourceType)},{title:"PRODUCT / ITEM",render:s=>html`<strong>${s.productName}</strong><p class="text-xs">${s.itemCode}</p>`},{title:"LENGTH",render:s=>`${s.lengthMm} mm`},{title:"PLANNED ⓘ",render:s=>quantity(s.plannedBundles,s.plannedPcs)},{title:"STOCK-IN ⓘ",render:s=>quantity(s.stockInBundles,s.stockInPcs)},{title:"GAP ⓘ",render:s=>quantity(s.gapBundles,s.gapPcs)},{title:"RETURNED TO SO (PCS) ⓘ",render:s=>s.returnedPcs==null?"—":`${s.returnedPcs} PCS`}]})}</td>`;b.closest("tr").after(tr);b.onclick=()=>{tr.hidden=!tr.hidden;b.setAttribute("aria-expanded",String(!tr.hidden));};});el.querySelector("#expand").onclick=e=>{const show=e.target.textContent==="Expand All";target.querySelectorAll("[data-expansion]").forEach(tr=>tr.hidden=!show);target.querySelectorAll("[data-expand]").forEach(b=>b.setAttribute("aria-expanded",String(show)));e.target.textContent=show?"Collapse All":"Expand All";};target.querySelectorAll("[data-validate]").forEach(b=>b.onclick=()=>validate(rows.find(l=>l.id===b.dataset.validate)));
  }
  function validate(lane){let saving=false,locked=false;const returns=lane.sources.filter(s=>s.sourceType==="SO"&&s.unscannedPcs>0),total=returns.reduce((n,s)=>n+s.unscannedPcs,0);modal=openModal({title:`Validate Lane ${laneLabel(lane)}`,size:"xl",dismissible:false,body:html`<div class="alert"><strong>This validation is permanent</strong><ul class="list-disc pl-5"><li>${total>0?"Gap bundles become invalid. SO gap quantities can be planned again.":"Gap bundles become invalid. No quantity will be returned to Sales Orders."}</li><li>Further Stock In and re-IN are blocked. Eligible Stock Out remains allowed.</li></ul></div><div class="my-4">${dl([["PLANNING CODE",data.code],["PRODUCTION DUE DATE",data.productionDueDate],["YARD",data.yardCode],["LANE",laneLabel(lane)],["PLANNED",quantity(lane.plannedBundles,lane.plannedPcs)],["STOCK-IN",quantity(lane.stockInBundles,lane.stockInPcs)],["GAP",quantity(lane.gapBundles,lane.gapPcs)],["TO RETURN TO SO ⓘ",`${total} PCS`]])}</div><div class="field"><label for="validation-note">Reason for validation *</label><textarea id="validation-note" data-tour="planning-validate-note" rows="3" maxlength="1000" placeholder="Why will the remaining bundles not be stocked in?"></textarea><p class="text-xs text-muted-foreground" data-note-count>0 / 1000</p><p class="text-xs text-muted-foreground">Required, up to 1,000 characters. Saved with your name and validation time.</p></div><div id="validation-error" class="mt-3"></div>${total>0?html`<h3 class="my-3 font-semibold">Sales Order quantities to return</h3>${table({rows:returns,columns:[{title:"SO CODE",render:s=>s.orderCode},{title:"PRODUCT / ITEM",render:s=>s.itemCode},{title:"LENGTH",render:s=>s.lengthMm},{title:"RETURNED TO SO (PCS)",render:s=>s.unscannedPcs}]})}`:html`<p class="my-3 text-muted-foreground">No SO quantity to return. This gap belongs to Without SO or Extra.</p>`}`,footer:html`<p><span data-return-label>To Return to SO:</span> <strong>${total} PCS</strong></p><button class="btn" data-variant="outline" data-cancel>Cancel</button><button class="btn" data-submit data-tour="planning-validate-submit" disabled>Confirm Validate</button>`});const current=modal,note=current.body.querySelector("textarea"),submit=current.footer.querySelector("[data-submit]"),close=()=>{if(!saving)current.close();};current.footer.querySelector("[data-cancel]").onclick=close;current.el.addEventListener("cancel",e=>{e.preventDefault();close();});note.oninput=()=>{submit.disabled=!note.value.trim()||note.value.length>1000;current.body.querySelector("[data-note-count]").textContent=`${note.value.length} / 1000`;};submit.onclick=async()=>{if(saving||locked||!note.value.trim())return;saving=true;window.addEventListener("beforeunload",beforeUnload);submit.disabled=true;note.disabled=true;current.footer.querySelector("[data-cancel]").disabled=true;try{const response=await api.productionPlanReports.validateLane(data.id,lane.id,{note:note.value.trim(),expectedStockInBundles:lane.stockInBundles});toast("success","Lane validated",response.message);current.close();emit("planning:lane-validated", { id: data.id });await load();}catch(err){if(err.status===409){locked=true;current.body.querySelector("#validation-error").innerHTML=html`<div class="alert" data-variant="destructive"><strong>Lane data has changed</strong><p>${err.message}</p><p>Refresh, then close this dialog to review the latest Lane status.</p><button class="btn" data-refresh>Refresh Report</button></div>`;submit.hidden=true;current.footer.querySelector("[data-cancel]").textContent="Close";current.footer.querySelector("[data-return-label]").textContent="Preview return quantity:";current.body.querySelector("[data-refresh]").onclick=async e=>{await load();e.target.textContent="Report refreshed. Close this dialog to review the Lane.";e.target.disabled=true;};}else{current.body.querySelector("#validation-error").innerHTML=html`<div class="alert" data-variant="destructive"><strong>Validation was not completed.</strong><p>${err.message}</p></div>`;toast("error","Validation was not completed.",err.message);}}finally{saving=false;current.footer.querySelector("[data-cancel]").disabled=false;window.removeEventListener("beforeunload",beforeUnload);if(!locked){note.disabled=false;submit.disabled=false;}}};}
  await load();return()=>{disposed=true;modal?.close();window.removeEventListener("beforeunload",beforeUnload);};
}
