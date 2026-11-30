import { html, toast } from "../../lib/dom.js";
import { auth } from "../../auth.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { controls, table, loading } from "./inventory-ui.js";
import { renderMovementFilter } from "./movement-filter.js";
import { isUuid,isDateOnly,isStockReportTimezone,getStockReportPaginationError,typeBadge } from "./stock-logic.js";
export default async function StockDetail(el,ctx) {
  if(!auth.has("inventory.item.read"))return ctx.navigate("/403",{replace:true});
  document.title="Stock Movement History | JOE Green"; const tz=Intl.DateTimeFormat().resolvedOptions().timeZone;
  el.innerHTML=html`${pageTitle({title:"Stock Management - —",backUrl:"/inventories/inventory-management",action:html`<div class="card px-4 py-2">Current Stock: <strong id="current-stock">—</strong></div>`})}${renderMovementFilter(ctx.query)}<div id="movements" class="p-4 lg:px-12 min-w-0">${loading()}</div>`;
  const state=controls(el,ctx), target=el.querySelector("#movements");
  const date=ctx.query.get("createdAt"),search=(ctx.query.get("search")??"").trim();
  const error=!isUuid(ctx.params.id)?"Invalid Item ID.":!isStockReportTimezone(tz)?"Display timezone is unavailable.":date&&(!isDateOnly(date)||date<"1001-01-01"||date>"9998-12-31")?"Enter a valid movement date.":search.length>150?"Search must not exceed 150 characters.":getStockReportPaginationError(state.page,state.pageSize);
  if(error){target.innerHTML=html`<p role="status" class="text-destructive">${error}</p>`;return state.cleanup;}
  async function load(){try{const [item,response]=await Promise.all([api.stock.item(ctx.params.id),api.stock.inventoryMovements({itemId:ctx.params.id,page:state.page,pageSize:state.pageSize,search,createdAt:date,timezone:tz})]);if(!target.isConnected)return;el.querySelector("h1").textContent=`Stock Management - ${item.ProductMaster.name}`;el.querySelector("#current-stock").textContent=item.stockPcs;
    const formatter=options=>new Intl.DateTimeFormat("en-GB",{timeZone:tz,...options}); target.innerHTML=html`<p class="mb-4 text-muted-foreground">${item.itemCode}</p>${table({rows:response.records,meta:{page:response.page,pageSize:response.pageSize,total:response.count},columns:[{title:"#",render:r=>(state.page-1)*state.pageSize+r._index+1},{title:"MOVEMENT CODE",render:r=>r.movementCode},{title:"MOVEMENT DATE",render:r=>formatter({day:"2-digit",month:"short",year:"numeric"}).format(new Date(r.createdAt))},{title:"MOVEMENT TIME",render:r=>formatter({hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date(r.createdAt))},{title:"CREATED BY",render:r=>r.CreatedByAccount?.fullName||"—"},{title:"TYPE",render:r=>typeBadge(r.movementType)},{title:"QTY BEFORE",render:r=>r.qtyBefore},{title:"QTY IN",render:r=>r.movementType==="IN"?html`<span class="text-primary">+${r.qty}</span>`:"—"},{title:"QTY OUT",render:r=>r.movementType==="OUT"?html`<span class="text-destructive">-${r.qty}</span>`:"—"},{title:"QTY AFTER",render:r=>r.qtyAfter},{title:"REFERENCE",render:r=>r.refType==="PRODUCTION_PLANNING"&&auth.has("inventory.production_planning.read")?html`<a class="text-primary underline" href="#/inventories/production-planning/${r.refId}">${r.refCode}</a>`:r.refCode}]})}`;
  }catch(err){target.innerHTML=html`<p role="status" class="text-destructive">${err.message||"Unable to load stock movement history."}</p>`;toast("error","Unable to load stock movement history",err.message);}}
  await load();return state.cleanup;
}
