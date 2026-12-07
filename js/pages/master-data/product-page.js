import { html, toast } from "../../lib/dom.js";
import { formatNumber } from "../../lib/format.js";
import { validate, values } from "../../lib/form.js";
import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { pageTitle } from "../../components/page-title.js";
import { breadcrumb } from "../../components/breadcrumb.js";
import { dataTable } from "../../components/data-table.js";
import { statusBadge } from "../../components/status-badge.js";
import { filterBar,mountFilterBar } from "../../components/filter-bar.js";
import { uploadField,initUploads } from "../../components/upload.js";
import { imageZoom,initImageZooms } from "../../components/image-zoom.js";
import { categoryBadge,syncButton, lockedBusy, field,skeleton,queryTools,linkButton } from "./md-ui.js";
import { DEFAULT_PANEL_LENGTH_STEP_MM, wireOptions,isPatternWireType } from "./product-logic.js";
import { openBcImport } from "./bc-import.js";
import { bindPanelWeight, panelWeightControl } from "./product-weight-field.js";
const BASE="/master-data/product";
export default async function Product(el,ctx) { return ctx.path===BASE ? list(el,ctx) : formPage(el,ctx); }
async function list(el,ctx) {
  document.title="Product | JOE Green"; const q=queryTools(ctx); let modal,disposed=false,syncCleanup;
  const bcActions = auth.has("settings.system_setting.manage") ? html`
    <button class="btn" data-variant="outline" id="bc-import" data-tour="product-bc-import">Import From BC</button>
    <button class="btn" data-variant="outline" id="bc-sync" data-tour="product-bc-sync" title="Pull all products from Business Central">Sync From BC</button>
    <a class="btn" data-variant="outline" data-tour="product-bc-logs" href="#/settings/bc-integration-logs?domain=ITEM">BC Integration Logs</a>` : "";
  el.innerHTML=html`${pageTitle({title:"Product",action:bcActions})}${filterBar({statuses:["ALL","PUBLISHED","DRAFT","INACTIVE"],status:ctx.query.get("status")||"ALL",search:ctx.query.get("search")||"",searchPlaceholder:"Search code, name, dimension",selects:[{id:"category",label:"Category",placeholder:"All Category",value:ctx.query.get("category"),options:[{value:"PANEL",label:"Panel"},{value:"ACCESSORY",label:"Accessory"}]}]})}<div id="products" class="p-4 lg:px-6 min-w-0" data-tour="product-table">${skeleton()}</div>`;
  const cleanup=mountFilterBar(el,p=>q.set(p,true),{debounce:500}), target=el.querySelector("#products");el.querySelector("[data-search]")?.setAttribute("data-tour","product-search");initImageZooms(target);
  async function load() {
    try {
      const { data, meta } = await api.products.list({ ...Object.fromEntries(ctx.query), page:q.page, pageSize:q.pageSize });
      if (disposed) return;
      const canEdit = auth.has("master_data.product_master.update");
      target.innerHTML = dataTable({
        rows: data.map((row, i) => ({ ...row, number: (meta.page - 1) * meta.pageSize + i + 1 })),
        meta, pagination: "simple", pageSizeOptions: meta.total > 50 ? [10, 20, 50, 100] : [], showQuickJumper: true,
        empty: "No products match the current filters.",
        columns: [
          { title: "#", render: row => row.number },
          { title: "PRODUCT MASTER CODE", className: "whitespace-nowrap", render: row => html`<div class="flex items-center gap-2">
            ${row.ImageUpload?.url ? imageZoom({ src: row.ImageUpload.url, alt: row.name, className: "size-8 border rounded-md object-contain" }) : ""}${row.code}
          </div>` },
          { title: "PRODUCT NAME", render: row => row.name },
          { title: "DIMENSION", render: row => row.displaySpecification || "-" },
          { title: "CATEGORY", render: row => categoryBadge(row.category) },
          { title: "WEIGHT", className: "text-right whitespace-nowrap", render: productWeight },
          { title: "STATUS", render: row => statusBadge(row.status, { inactive: "destructive" }) },
          { title: "ACTIONS", render: row => html`<div class="flex gap-2">${linkButton(`${BASE}/${row.id}`, "Detail", "eye")}${canEdit ? linkButton(`${BASE}/${row.id}/edit`, "Edit", "pencil") : ""}</div>` },
        ],
      });
    } catch (err) {
      if (disposed) return;
      toast("error", "Unable to Load Products", err.message);
      target.innerHTML = html`<p>Unable to load products.</p>`;
    }
  }
  target.addEventListener("click",e=>{const pg=e.target.closest("[data-page]");if(pg)q.set({page:pg.dataset.page});});
  el.querySelector("#bc-import")?.addEventListener("click",()=>{modal=openBcImport("products",load);});
  const sync=el.querySelector("#bc-sync");if(sync)syncCleanup=syncButton(sync,{status:()=>api.products.bcSyncStatus(),enqueue:()=>api.products.bcSync(),reload:load,title:"Product master sync queued",description:"Product master sync from BC has been added to the queue.",errorTitle:"Unable to queue product master sync"});
  await load();return()=>{disposed=true;cleanup?.();syncCleanup?.();modal?.close();};
}

function productWeight(row) {
  const panel = row.category === "PANEL";
  const weight = panel ? row.dryWeightPerM2 : row.unitWeightKg;
  if (weight == null) return "-";
  const unit = panel ? "kg/m²" : `kg${row.unitOfMeasure ? `/${row.unitOfMeasure}` : ""}`;
  return html`${formatNumber(weight, { maximumFractionDigits: 2 })} <span class="text-xs text-muted-foreground">${unit}</span>`;
}
async function formPage(el,ctx){const add=ctx.path.endsWith("/add"), edit=ctx.path.endsWith("/edit"), readonly=!add&&!edit;el.innerHTML=skeleton();try{
  const initial=add?{category:"PANEL",status:"DRAFT",wireType:"NON_WIRE",wiredCode:"00"}:await api.products.get(ctx.params.id),bc=initial.source==="BC",inactive=initial.status==="INACTIVE",disabled=readonly||inactive,identity=disabled||bc||initial.everPublished;
  const [panelTypeOptions, { thicknessCodes }] = await Promise.all([
    api.panelTypes.options({ include: [initial.panelType] }),
    api.bcMapping.get(),
  ]);
  const title=add?"Add New Product":readonly?initial.name:"Edit Product";document.title=`${readonly?"Detail Product":title} | JOE Green`;
  const wireCodes = new Set(thicknessCodes);
  if (isPatternWireType(initial.wireType) && initial.wiredCode) wireCodes.add(initial.wiredCode);
  const wireThicknessOptions = [...wireCodes].map(code => ({
    value: code,
    label: `${formatNumber(Number(code) / 10)} mm (${code})${thicknessCodes.includes(code) ? "" : " (Existing)"}`,
  }));
  const lengthStepMm = initial.lengthStepMm ?? DEFAULT_PANEL_LENGTH_STEP_MM;
  const f=(props)=>field({...props,placeholder:props.placeholder??({category:"Select Product’s Category",status:"Select Product’s Status",thicknessMm:"e.g. 100",diameterMm:"e.g. 64",hollowCount:"e.g. 7",widthMm:"e.g. 600"}[props.name]),value:initial[props.name]??"",disabled:props.disabled??disabled});
  const core=[{label:"Product Name",name:"name",required:true,placeholder:"Enter Product’s Name",disabled:disabled||bc},{label:"Category",name:"category",required:true,options:[{value:"PANEL",label:"Panel"},{value:"ACCESSORY",label:"Accessories"}],disabled:!add||bc||disabled},{label:"Dimension",name:"displaySpecification",required:true,placeholder:"e.g. 50pc/kit",disabled:disabled||bc},{label:"Status",name:"status",required:true,disabled:readonly,options:[{value:"PUBLISHED",label:"Published"},{value:"DRAFT",label:"Draft"},...(!add?[{value:"INACTIVE",label:"Inactive"}]:[])]}];
  el.innerHTML=html`${pageTitle({title,description:initial.code,backUrl:BASE})}<div class="p-4 lg:px-6 flex flex-col gap-4">${breadcrumb([{label:"Master Data"},{label:"Product",href:BASE},{label:title}])}<form novalidate class="flex flex-col gap-9"><div class="card"><header><h2>Core Information</h2></header><section class="grid md:grid-cols-2 gap-x-9 gap-y-9">${core.map(f)}${uploadField({existing:initial.ImageUpload})}</section></div><div class="card" data-panel><header><h2>Dimension Components</h2></header><section class="grid md:grid-cols-3 gap-x-9 gap-y-9">${f({label:"Panel Type",name:"panelType",required:true,placeholder:"Select Panel Type",disabled:identity,options:panelTypeOptions})}${[["thicknessMm","Thickness (mm)",999],["diameterMm","Diameter (mm)",255],["hollowCount","Number of Hollow",99],["widthMm","Width (mm)",999]].map(([name,label,max])=>f({name,label,type:"number",min:0,max,step:1,required:true,disabled:identity}))}${f({label:"Wired/Non Wire",name:"wireType",placeholder:"Select",options:wireOptions,required:true,disabled:identity})}${f({label:"Wired Thickness (mm)",name:"wiredCode",required:true,placeholder:"Select Wired Thickness",disabled:identity,options:wireThicknessOptions})}</section></div><div class="card" data-panel><header><h2>Panel Configuration (Weight${add?" & Length":", Length & Production"})</h2></header><section class="flex flex-col gap-6"><div class="alert"><p>Enter panel dimensions in whole millimetres (mm).</p><p>Panel weight (kg) = dry weight (kg/m²) × width (mm) × length (mm) × pieces ÷ 1,000,000.</p></div><div class="grid md:grid-cols-2 gap-x-9 gap-y-9"><div>${f({label:"Dry Weight (kg/m²)",name:"dryWeightPerM2",placeholder:"e.g. 12.5",type:"number",min:0.01,max:9999.99,step:0.01,required:true,disabled:disabled||bc})}${panelWeightControl(initial, !disabled && !bc)}</div>${!add?[["Concrete Density (kg/m³)","concreteDensityKgPerM3","Used to calculate concrete volume."],["Minimum PCS per Bundle","minPcsPerBundle","Target minimum; a smaller remainder is allowed."],["Maximum PCS per Bundle","maxPcsPerBundle","Thickness-based maximum reference for production planning."]].map(([label,key,hint])=>field({label,name:`production-${key}`,value:initial[key]==null?"Not configured":formatNumber(initial[key],{maximumFractionDigits:key==="concreteDensityKgPerM3"?3:0}),disabled:true,hint:key==="concreteDensityKgPerM3"&&initial[key]==null?"Planning uses the fallback density until this panel type is configured.":hint,hintTone:key==="concreteDensityKgPerM3"&&initial[key]==null?"warning":"muted"})):""}${field({label:"Length Step (mm)",name:"production-lengthStep",value:lengthStepMm,disabled:true,hint:`Increments of ${lengthStepMm} mm`})}${f({label:"Minimum Length (mm)",name:"minLengthMm",placeholder:"e.g. 500",type:"number",min:0,step:lengthStepMm,required:true,message:"Please enter minimum length",disabled:disabled||bc,hint:"Minimum length customer can order"})}${f({label:"Maximum Length (mm)",name:"maxLengthMm",placeholder:"e.g. 3300",type:"number",min:0,step:lengthStepMm,required:true,message:"Please enter maximum length",disabled:disabled||bc,hint:"Maximum length customer can order"})}</div></section></div><div class="card"><header><h2>Logistics</h2></header><section class="grid md:grid-cols-2 gap-x-9 gap-y-9">${f({label:"Unit of Measure",name:"unitOfMeasure",required:true,placeholder:"e.g. PC, ROLL, BOX",disabled:disabled||(bc&&initial.category==="PANEL")})}${f({label:"Unit Weight (kg)",name:"unitWeightKg",type:"number",min:0,required:true,placeholder:"Enter Unit Weight"})}</section></div><div class="card"><header><h2>Optional</h2></header><section>${f({label:"Notes",name:"notes",type:"textarea",placeholder:"Enter Notes"})}</section></div><div class="flex justify-end"><button class="btn" type="submit" ${readonly?"disabled":""}>Save</button></div></form></div>`;
  const form=el.querySelector("form"),uploads=initUploads(form);form.elements.status.closest(".field")?.setAttribute("data-tour","product-status");form.querySelector('[type="submit"]')?.setAttribute("data-tour","product-save");form.querySelector("[data-upload-input]").addEventListener("change",e=>{const file=e.target.files?.[0];if(file&&!['image/png','image/jpeg'].includes(file.type)){e.target.value="";e.stopImmediatePropagation();toast("error","Upload Failed","Only PNG or JPEG images are allowed.");}},true);if(disabled||bc)form.querySelectorAll("[data-upload] button,[data-upload] input").forEach(i=>i.disabled=true);
  function visibility(){const panel=form.elements.category.value==="PANEL",pattern=isPatternWireType(form.elements.wireType.value);form.querySelectorAll("[data-panel]").forEach(c=>{c.hidden=!panel;c.querySelectorAll("input,select").forEach(input=>{input.disabled=input.name.startsWith("production-")||!panel||disabled||(bc||initial.everPublished)&&["panelType","thicknessMm","diameterMm","hollowCount","widthMm","wireType","wiredCode"].includes(input.name)||bc&&["dryWeightPerM2","minLengthMm","maxLengthMm"].includes(input.name);});});for(const key of ["displaySpecification","unitWeightKg"]){const input=form.elements[key];input.closest(".field").hidden=panel;input.disabled=panel||disabled||(key==="displaySpecification"&&bc);}form.elements.wiredCode.closest(".field").hidden=!pattern;form.elements.wiredCode.disabled=!panel||!pattern||identity;if(!pattern)form.elements.wiredCode.value="00";if(bc)for(const input of form.querySelectorAll("input,select,textarea"))if(input.name!=="status")input.disabled=true;}
  visibility();bindPanelWeight(form, { add });form.elements.category.onchange=visibility;form.elements.wireType.onchange=()=>{form.elements.wiredCode.value=isPatternWireType(form.elements.wireType.value)?"":"00";visibility();};
  form.onsubmit=async e=>{e.preventDefault();if(readonly)return;for(const key of ["minLengthMm","maxLengthMm"]){const i=form.elements[key];i.setCustomValidity(i.value&&Number(i.value)%lengthStepMm?`Value must be in increments of ${lengthStepMm} mm`:"");}form.elements.unitWeightKg.setCustomValidity(form.elements.unitWeightKg.value&&Number(form.elements.unitWeightKg.value)<=0?"Unit Weight must be greater than 0":"");if(!validate(form))return;const data=values(form);delete data.imageUpload;if("panelWeightProfileId" in data)data.panelWeightProfileId ||= null;for(const key of ["thicknessMm","diameterMm","hollowCount","widthMm","dryWeightPerM2","minLengthMm","maxLengthMm","unitWeightKg"])if(key in data)data[key]=Number(data[key]);if(add&&data.category==="PANEL"){data.lengthStepMm=lengthStepMm;data.wiredCode=data.wiredCode||"00";}if(!add)delete data.category;
    const imageInput=form.querySelector('[name="imageUpload"]');if(!bc&&imageInput.value!==(initial.ImageUpload?.url??"")){data.ImageUploadId=imageInput.value?crypto.randomUUID():null;if(uploads.imageUpload)data.ImageUpload={id:data.ImageUploadId,url:uploads.imageUpload.url,originalName:uploads.imageUpload.name};}
    const body=inactive?{status:data.status}:data;await lockedBusy(form,async()=>{try{await(add?api.products.create(body):api.products.update(initial.id,body));toast("success",add?"Product Created Successfully":"Product Updated Successfully",add?"The new Product has been added to the system.":"The product information has been updated.");ctx.navigate(BASE);}catch(err){toast("error",add?"Error Creating Product":"Error Updating Product",err.message);}});};
}catch(err){el.innerHTML=html`<p class="p-5">${err.message}</p>`;toast("error","Unable to Load Product",err.message);}}
