// Execute the same source template functions used by the Master Data pages.
// This verifies markup branches and escaping; it is not browser/visual acceptance.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { html } from "../js/lib/dom.js";
import { pageTitle } from "../js/components/page-title.js";
import { breadcrumb } from "../js/components/breadcrumb.js";
import { uploadField } from "../js/components/upload.js";
import { dataTable } from "../js/components/data-table.js";
import { statusBadge } from "../js/components/status-badge.js";
import { bsoStatusBadge } from "../js/pages/master-data/project-bso-status.js";
import { field } from "../js/pages/master-data/md-ui.js";
import { formatNumber } from "../js/lib/format.js";
import { renderTruckForm } from "../js/pages/master-data/truck-form.js";
import { DEFAULT_PANEL_LENGTH_STEP_MM, isPatternWireType, wireOptions } from "../js/pages/master-data/product-logic.js";
import { panelWeightControl } from "../js/pages/master-data/product-weight-field.js";
import { api } from "../js/api.js";
const panelTypeOptions = await api.panelTypes.options();
const productSource=readFileSync(new URL("../js/pages/master-data/product-page.js",import.meta.url),"utf8");
const { thicknessCodes } = await api.bcMapping.get();
const productTemplate=productSource.slice(productSource.indexOf("  const wireCodes ="),productSource.indexOf('  const form=el.querySelector("form"),uploads='));
function productMarkup(patch={}) {
  const initial={name:"Panel <safe>",category:"PANEL",status:"PUBLISHED",panelType:"XS",wireType:"WIRED",wiredCode:"30",thicknessMm:100,diameterMm:64,hollowCount:7,widthMm:600,dryWeightPerM2:110,minLengthMm:500,maxLengthMm:3300,unitOfMeasure:"PC",concreteDensityKgPerM3:null};
  const scope={initial,add:false,readonly:true,bc:false,identity:true,disabled:true,title:"Detail Product",BASE:"/master-data/product",html,pageTitle,breadcrumb,uploadField,field,panelTypeOptions,thicknessCodes,DEFAULT_PANEL_LENGTH_STEP_MM,isPatternWireType,wireOptions,formatNumber,panelWeightControl,el:{innerHTML:""},...patch};
  return Function(...Object.keys(scope),`${productTemplate};return el.innerHTML.toString();`)(...Object.values(scope));
}
let markup=productMarkup();assert(markup.includes("Panel &lt;safe&gt;"));assert(markup.includes("Core Information")&&markup.includes("Dimension Components")&&markup.includes("Logistics")&&markup.includes("Optional"));assert(markup.includes("Weight, Length &amp; Production"));assert(markup.includes("Planning uses the fallback density until this panel type is configured."));assert(markup.includes("Not configured"));
assert.match(markup,/<input[^>]+name="name"[^>]+disabled/);assert.match(markup,/<select[^>]+name="category"[^>]+disabled/);assert(markup.includes("Select Product’s Category")&&markup.includes("Select Wired Thickness"));
markup=productMarkup({readonly:false,disabled:true,identity:true});assert.match(markup,/<select[^>]+name="status"(?:(?!<\/select>).)*>/s);assert(!/<select[^>]+name="status"[^>]+disabled/.test(markup));assert(!/<option value="00"/.test(markup));
markup=productMarkup({add:true,readonly:false,disabled:false,identity:false,initial:{category:"PANEL",status:"DRAFT"}});assert(markup.includes("Weight &amp; Length"));assert(!markup.includes("Concrete Density"));assert(markup.includes("e.g. 100")&&markup.includes("e.g. 500"));
assert.match(markup, /<input[^>]+name="minLengthMm"[^>]+step="50"/);
markup = productMarkup({ thicknessCodes: ["42"] });
assert.match(markup, /value="42"\s*>4\.2 mm \(42\)/);
assert.match(markup, /value="30"\s+selected>3 mm \(30\) \(Existing\)/);
// Source useFormItemStyle: label top12/left18, 18px bold; large controls79px with content below43px.
for(const type of ["text","number","password","textarea"]){const rendered=String(field({label:"Source Label",name:`source-${type}`,type}));assert(rendered.includes("absolute left-[18px] top-3")&&rendered.includes("text-lg font-bold"));assert(rendered.includes("px-[18px] pt-[43px] pb-3 text-base"));assert(rendered.includes(type==="textarea"?"min-h-[151px]":"h-[79px]"));}
const sourceSelect=String(field({label:"Role",name:"role",options:[{value:"internal",label:"Internal"}]}));assert(sourceSelect.includes('data-md-floating="true"')&&sourceSelect.includes('data-md-size="large"'));assert(sourceSelect.includes("h-[79px]"));
const sourceDefault=String(field({label:"Default",name:"default",size:"default"}));assert(sourceDefault.includes("h-14")&&sourceDefault.includes("pt-[43px]"));
const toolbar=String(field({label:"Item No.",name:"itemNo",floating:false,size:"compact"}));assert(toolbar.includes("h-11")&&!toolbar.includes("pt-[43px]")&&!toolbar.includes("absolute left-"));
const truckMarkup=String(renderTruckForm());assert(truckMarkup.includes("gap-x-9 gap-y-9"));assert.equal((truckMarkup.match(/absolute left-\[18px\] top-3/g)??[]).length,5);assert(truckMarkup.includes('name="maximumLoad"')&&truckMarkup.includes("h-[79px]"));

const bcSource=readFileSync(new URL("../js/pages/master-data/bc-import.js",import.meta.url),"utf8");
const bcTemplate=bcSource.slice(bcSource.indexOf("  function disableReason(r)"),bcSource.indexOf("  target.onchange"));
function bcMarkup(domain,rows,selected=new Set()) {
  const counter={textContent:""},target={innerHTML:""},submit={},close={};
  const scope={domain,rows,selected,disposed:false,busy:false,searching:false,page:1,target,submit,close,modal:{body:{querySelector:()=>counter}},html,dataTable,statusBadge,bsoStatusBadge,statusHelp:{products:"Product status help",customers:"Customer status help",projects:"Project status help"},skipNote:Function("html","auth",`${bcSource.slice(bcSource.indexOf("const canMap"),bcSource.indexOf("export function openBcImport")).replace("export function bcMappingFixLink", "function bcMappingFixLink")};return skipNote;`)(html,{has:()=>true})};
  const rendered=Function(...Object.keys(scope),`${bcTemplate};render();return target.innerHTML.toString();`)(...Object.values(scope));return {markup:rendered,count:counter.textContent,submit};
}
const base={no:"BC-1",description:"<unsafe>",thickness:70,diameter:64,hollow:7,width:600,length:3000,baseUOM:"PC",wiredNonWired:"Wired",localStatus:{status:"NEW"}};
markup=bcMarkup("products",[base,{...base,no:"BC-2",localStatus:{status:"CONFLICT"}}]).markup;{const skipped=bcMarkup("products",[{...base,no:"QX1",localStatus:{status:"SKIPPED",skipReason:"R1: prefix QX not mapped",skipFix:{group:"prefixes",key:"QX"}}}]).markup;assert(skipped.includes("R1: prefix QX not mapped")&&skipped.includes("bc-mapping?group=prefixes&amp;key=QX")&&skipped.includes("Add mapping"));}assert(markup.includes("&lt;unsafe&gt;"));assert(markup.includes("ITEM NO.")&&markup.includes("DIMENSION")&&markup.includes("STATUS ⓘ"));assert.match(markup,/<input[^>]+data-bc-select="BC-2"[^>]+disabled/);
const cap=bcMarkup("products",Array.from({length:6},(_,i)=>({...base,no:`BC-${i+1}`})),new Set(["BC-1","BC-2","BC-3","BC-4","BC-5"]));assert.equal(cap.count,"5/5 selected");assert.match(cap.markup,/<input[^>]+data-bc-select="BC-6"[^>]+disabled/);assert(cap.markup.includes("Maximum 5 products can be selected."));
markup=bcMarkup("projects",[{no:"BSO-1",projectCode:"P1",bsoStatus:"IN_PROGRESS",localStatus:{isImported:false,projectId:1}},{no:"BSO-2",bsoStatus:"COMPLETED",localStatus:{}},{no:"BSO-3",bsoStatus:null,localStatus:{}}]).markup;assert(markup.includes("Imported")&&markup.includes("Completed")&&markup.includes("Unknown"));for(const no of ["BSO-1","BSO-2","BSO-3"])assert(new RegExp(`<input[^>]+data-bc-select="${no}"[^>]+disabled`).test(markup));
console.log("PASS: actual Product form template add/detail/inactive lock states, source labels/placeholders, escaped fields; actual BC candidate table statuses, project restrictions and five-item cap");
