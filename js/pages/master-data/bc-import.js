// Shared only within Master Data; BC transport remains owned by each domain API.
import { html, toast } from "../../lib/dom.js";
import { values } from "../../lib/form.js";
import { api } from "../../api.js";
import { openModal } from "../../components/modal.js";
import { dataTable } from "../../components/data-table.js";
import { field } from "./md-ui.js";
import { statusBadge } from "../../components/status-badge.js";
import { bsoStatusBadge } from "./project-bso-status.js";
import { auth } from "../../auth.js";
import { emit } from "../../tour/events.js";
const configs = {
  products: { title: "Import Product From BC", singular: "Items", plural: "Products", key: "itemNos", fields: [["no","Item No. / Product Prefix","e.g. PX or PC070"],["description","Description","Description"],["wiredNonWired","Wire","Wired / Non-Wired"],["thickness","Thickness (mm)","0"],["hollow","Hollow","0"],["diameter","Diameter (mm)","0"],["width","Width (mm)","0"],["length","Length (mm)","0"]], hint: "Search by a BC Item No. prefix or a Product Prefix. PX looks up the configured PS and PC prefixes in BC." },
  customers: { title: "Import Customer From BC", singular: "Customers", plural: "Customers", key: "customerNos", fields: [["customerNo","Customer No.","C-00001"],["customerName","Customer Name","Customer name"],["businessRegistrationNumber","Business Reg. No.","Business reg. no."]], hint: "* Customer No. uses prefix search. Customer Name and Business Reg. No. use case-insensitive partial search in Business Central." },
  projects: { title: "Import Projects From BC", singular: "Projects", plural: "Projects", key: "bsoNos", fields: [["codePrefix","Project Code","Project code"],["bsoNoPrefix","BSO No","BSO no"],["projectName","Project Name","Project name"],["customerNoPrefix","Customer No.","Customer no."]], hint: "* Project Code, BSO No, and Customer No. use prefix search. Project Name uses case-insensitive partial search in Business Central." },
};
const statusHelp = {
  products: "New: This BC item does not exist in E-Ordering yet and can be selected. Imported: This BC item is already linked in E-Ordering and cannot be selected. Conflict: This BC item matches a local code with different source identity and needs review. Skipped: This BC item is not selectable. It may be a soft-deleted Product Master, an unsupported non-panel item, or a panel row whose prefix/dimensions/wire tail cannot be mapped yet.",
  customers: "New: This BC customer does not exist in E-Ordering yet and can be selected for import. Imported: This BC customer already exists in E-Ordering and cannot be selected for import.",
  projects: "New: This BC project does not exist in E-Ordering yet and can be selected for import. Imported: This BC project already exists in E-Ordering and cannot be selected for import. Completed: This BSO is completed in BC and cannot be selected for new Project import. Unknown: This BSO status is not supported for new Project import. Please sync/check BC status before importing.",
};
export function getImportResultSummary(result, domain) {
  const summary = result?.summary, noun = { products:"item",customers:"customer",projects:"project" }[domain];
  if (!summary) return { hasWarning:false, description:`BC ${noun} import has finished processing.` };
  const count = value => typeof value === "number" && Number.isFinite(value) ? value : 0;
  const found = (summary.foundItemNos ?? summary.foundCustomerNos ?? summary.foundBsoNos ?? []).length;
  const missing = (summary.missingItemNos ?? summary.missingCustomerNos ?? summary.missingBsoNos ?? []).length;
  const conflicted=count(summary.conflicted),skipped=count(summary.skipped),failed=count(summary.failed);
  const hasWarning=missing>0||conflicted>0||skipped>0||failed>0||count(summary.skippedCompletedBsos)>0||count(summary.skippedUnsupportedStatusBsos)>0;
  const parts = domain === "projects" ? [`Selected ${summary.selectedBsoNos?.length??0}`,`found ${found}`,`imported ${count(summary.imported??summary.synced)}`,`already imported ${count(summary.alreadyImported??summary.merged)}`,`missing ${missing}`,`conflict ${conflicted}`,`skipped ${skipped}`,`completed skipped ${count(summary.skippedCompletedBsos)}`,`unsupported status skipped ${count(summary.skippedUnsupportedStatusBsos)}`,`failed ${failed}`] : [`Found ${found}`,`synced ${count(summary.synced)}`,`merged ${count(summary.merged)}`,`missing ${missing}`,`conflict ${conflicted}`,`skipped ${skipped}`,`failed ${failed}`];
  return { hasWarning,description:parts.join(", ") };
}
// MD-01: link a skipped item to the catalog relevant to its BC code.
export function bcCatalogLink(fix, tour = "bc-import-open-catalog") {
  if (!fix || !auth.has("settings.system_setting.manage")) return "";
  const panel = ["prefixes", "panelCodes"].includes(fix.group);
  if (!panel && !["wireLetters", "wireTails"].includes(fix.group)) return "";
  const href = `#/master-data/product/${panel ? "panel-types" : "wire-types"}`;
  return html`<a class="text-xs text-primary underline" href="${href}" data-bc-catalog data-tour="${tour}">${panel ? "Panel Types" : "Wire Types"}</a>`;
}
function skipNote(r, badge) {
  const s = r.localStatus ?? {};
  if (!s.skipReason) return badge;
  return html`${badge}<p class="mt-1 max-w-64 text-xs text-muted-foreground">${s.skipReason}</p>${bcCatalogLink(s.skipFix)}`;
}
export function openBcImport(domain, onImported, options = {}) {
  const config = configs[domain], selected = new Set(); let rows = [], busy = false, searching = false, timer, disposed = false, page = 1, resolvePoll;
  const modal = openModal({ title: config.title, size: "xl", dismissible: false, body: html`<form class="grid sm:grid-cols-2 ${domain === "products" ? "lg:grid-cols-3" : ""} gap-4" data-tour="bc-import-form" novalidate>${config.fields.map(([name,label,placeholder]) => field({ name, label, placeholder, size:"compact", floating:false, ...(name === "wiredNonWired" ? { options: [{ value: "Wired",label:"Wired"},{value:"Non-Wired",label:"Non-Wired"}] } : {}) }))}<div class="flex items-end"><button class="btn" type="submit" data-tour="bc-import-search">Search</button></div></form><p class="text-xs text-chart-3 my-4">${config.hint}</p><p class="text-right text-sm mb-3" id="bc-selected">0/5 selected</p><div id="bc-results" class="min-w-0" data-tour="bc-import-results"></div>`, footer: html`<button class="btn" data-variant="outline" data-close data-tour="bc-import-close">Close</button><button class="btn" data-import data-tour="bc-import-submit" disabled>Import Selected</button>` });
  emit("bc:import-opened", { domain });
  const form = modal.body.querySelector("form");
  if (domain === "projects" && options.customerNo) {
    form.elements.customerNoPrefix.value = options.customerNo;
    form.elements.customerNoPrefix.readOnly = true;
  }
  for (const [name] of config.fields) form.querySelector(`[name="${name}"]`).dataset.tour = `bc-import-field-${name}`;
  const target = modal.body.querySelector("#bc-results"), submit = modal.footer.querySelector("[data-import]"), close = modal.footer.querySelector("[data-close]");
  function cleanup() { disposed = true; clearTimeout(timer); resolvePoll?.(); }
  modal.closed.then(cleanup);
  // Emit after close: the tour overlay lives inside the dialog, so the dialog must be gone before the step advances.
  const requestClose = () => { if (!busy) { cleanup(); modal.close(); emit("bc:import-closed", { domain }); } };
  close.onclick = requestClose; modal.el.addEventListener("cancel", e => { e.preventDefault(); requestClose(); }); modal.el.addEventListener("click", e => { if (e.target === modal.el) requestClose(); });
  if (domain === "products") for (const key of ["thickness","hollow","diameter","width","length"]) { const input = form.querySelector(`[name="${key}"]`); /* form.elements.length is the field count, not the "length" field */ input.inputMode = "numeric"; input.oninput = e => e.target.value = e.target.value.replace(/\D/g, ""); }
  function disableReason(r) { if(!r.no)return domain==="projects"?"Missing BSO No.":"Missing BC reference."; if (domain === "products") return r.localStatus.status !== "NEW" ? statusHelp.products : ""; if (r.localStatus.isImported || domain==="projects"&&r.localStatus.projectId) return domain==="projects"?"This BC project already exists in E-Ordering and cannot be selected for import.":"This BC customer already exists in E-Ordering and cannot be selected for import."; if (domain === "projects" && r.localStatus.customerMissing) return "Import the BC customer first."; if (domain === "projects" && r.bsoStatus !== "IN_PROGRESS") return r.bsoStatus === "COMPLETED" ? "This BSO is completed in BC and cannot be selected for new Project import." : "This BSO status is not supported for new Project import. Please sync/check BC status before importing."; return ""; }
  function render() {
    if (disposed) return;
    const selectColumn = { title: "", render: r => html`<input type="checkbox" data-bc-select="${r.no}" data-tour="bc-import-select-${r.no}" aria-label="Select ${r.no}" title="${disableReason(r) || (selected.size >= 5 && !selected.has(r.no) ? `Maximum 5 ${domain} can be selected.` : "")}" ${selected.has(r.no) ? "checked" : ""} ${busy || searching || disableReason(r) || selected.size >= 5 && !selected.has(r.no) ? "disabled" : ""}>` };
    const columns = domain === "products" ? [{ title: "ITEM NO.",render:r=>html`<span data-tour="bc-import-item-${r.no}-${r.localStatus.status}">${r.no}</span>` },{title:"DESCRIPTION",render:r=>r.description||"-"},{title:"DIMENSION",render:r=>html`${[r.thickness,r.diameter,r.hollow,r.width,r.length].filter(v=>v!=null).join(" x ")}${r.hasDimensionMismatch ? html`<p class="mt-1 text-xs text-muted-foreground">Uses BC dimensions · <span class="break-all">${r.normalizedItemCode}</span></p>`:""}`},{title:"UOM",render:r=>html`${r.baseUOM||"-"}${r.pieceUom ? html`<p class="text-xs text-muted-foreground">Pieces: ${r.pieceUom}</p>` : ""}`},{title:"WIRE",render:r=>r.wiredNonWired||"-"}] : domain === "customers" ? [{title:"CUSTOMER NO.",render:r=>r.no},{title:"CUSTOMER NAME",render:r=>r.name||"-"},{title:"BUSINESS REGISTRATION NO.",render:r=>r.businessRegistrationNumber||"-"},{title:"EMAIL",render:r=>r.email||"-"},{title:"PHONE",render:r=>r.phoneNo||"-"}] : [{title:"PROJECT CODE",render:r=>r.projectCode||"-"},{title:"BSO NO",render:r=>r.no},{title:"PROJECT NAME",render:r=>r.displayName||r.projectName||r.projectCode||r.no},{title:"CUSTOMER NO.",render:r=>r.sellToCustomerNo},{title:"BSO STATUS",render:r=>r.bsoStatus ? bsoStatusBadge(r.bsoStatus) : statusBadge("FAILED",{label:"Unknown"})}];
    columns.push({ title: html`<span title="${statusHelp[domain]}">STATUS ⓘ</span>`, render: r => { const label = domain === "products" ? ({NEW:"New",IMPORTED:"Imported",CONFLICT:"Conflict",SKIPPED:"Skipped"}[r.localStatus.status]) : (r.localStatus.isImported || domain==="projects" && r.localStatus.projectId) ? "Imported" : domain === "projects" && r.bsoStatus !== "IN_PROGRESS" ? r.bsoStatus === "COMPLETED" ? "Completed" : "Unknown" : "New"; const badge = statusBadge(label==="Imported"?"PROCESSING":["Conflict","Unknown"].includes(label)?"FAILED":label==="Completed"?"STALE":"BC_PENDING",{label}); return skipNote(r, badge); } });
    target.innerHTML = dataTable({ rows: rows.slice((page-1)*10,page*10), meta: { page,pageSize:10,total:rows.length }, columns: [selectColumn,...columns] }); modal.body.querySelector("#bc-selected").textContent = `${selected.size}/5 selected`; submit.disabled = busy || searching || !selected.size; close.disabled = busy;
  }
  target.onchange = e => { const no = e.target.dataset.bcSelect; if (!no || busy || searching) return; if (e.target.checked && selected.size < 5) selected.add(no); else selected.delete(no); render(); };
  target.onclick = e => { if (e.target.closest("[data-bc-catalog]") && !busy) { cleanup(); modal.close(); return; } const pg = e.target.closest("[data-page]"); if (pg) { page = Number(pg.dataset.page); render(); } };
  form.onsubmit = async e => {
    e.preventDefault(); if (busy || searching) return;
    const filters = Object.fromEntries(Object.entries(values(form)).map(([k,v])=>[k,v.trim()]));
    if (!Object.values(filters).some(Boolean)) return toast("error",`Unable to Search BC ${config.singular}`,"Fill at least one search field.");
    searching=true;form.querySelector('button[type="submit"]').disabled=true;target.setAttribute("aria-busy","true");render();
    try { const result = await api[domain].bcSearch({ ...filters,limit:50 }, options); if (disposed) return; rows = domain==="projects" ? result.items.filter(row=>row.no) : result.items; selected.clear(); page=1; emit("bc:searched", { domain }); }
    catch(err) { toast("error",`Unable to Search BC ${config.singular}`,err.message || `Failed to search BC ${domain==="products"?"items":domain}. Please try again.`); }
    finally { searching=false;if(!disposed){form.querySelector('button[type="submit"]').disabled=false;target.setAttribute("aria-busy","false");render();} }
  };
  submit.onclick = async () => { if (busy || searching || !selected.size) return; let submitted=false; busy = true; form.querySelectorAll("input,select,button").forEach(i=>i.disabled=true); render(); try {
    const result = await api[domain].bcImport({ [config.key]: [...selected] }, options);
    if (!result.jobId) { toast("warning","Import Submitted","Import was submitted but no job status was returned."); await onImported(); return; }
    submitted=true; toast("info",`Importing ${config.plural}`,`Selected BC ${config.plural.toLowerCase()} are being imported.`);
    const deadline=Date.now()+60000;
    while (!disposed) {
      const status = await api[domain].bcImportStatus(result.jobId); if (disposed) break;
      if (status.isFinished) { if (status.state === "failed") toast("error","Import Failed",status.failedReason || `BC ${domain==="products"?"item":domain==="customers"?"customer":"project"} import failed. Please try again.`); else if (status.state === "unknown") toast("error","Unable to Confirm Import Status",`The import job status is no longer available. Please refresh or search again to confirm the ${domain==="products"?"product":domain==="customers"?"customer":"project"} data.`); else { const summary=getImportResultSummary(status.result,domain);toast(summary.hasWarning?"warning":"success",summary.hasWarning?"Import Completed With Notes":"Import Completed",summary.description); rows=[];selected.clear(); } await onImported(); break; }
      if (Date.now()>deadline) { toast("warning","Import Still Processing",`The import is taking longer than expected. Please refresh the ${domain==="products"?"product":domain==="customers"?"customer":"project"} list in a moment.`); await onImported(); break; }
      await new Promise(resolve=>{resolvePoll=resolve;timer=setTimeout(resolve,5000);});
    }
  } catch(err) { toast("error",submitted?"Unable to Check Import Status":`Unable to Import ${config.plural}`,err.message||(submitted?"Failed to check import status.":`Failed to import selected ${domain==="products"?"BC items":domain}.`)); } finally { busy=false; if (!disposed) { form.querySelectorAll("input,select,button").forEach(i=>i.disabled=false); render(); } } };
  render(); return { close() { cleanup();modal.close(); } };
}
