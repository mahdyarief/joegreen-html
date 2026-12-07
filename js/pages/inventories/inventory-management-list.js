import { html } from "../../lib/dom.js";
import { auth } from "../../auth.js";
import { pageTitle } from "../../components/page-title.js";
import { controls } from "./inventory-ui.js";
import { renderStockFilter, renderStockList } from "./stock-list-view.js";
import { movementModal } from "./inventory-movement-modal.js";
import { emit } from "../../tour/events.js";
export default async function StockList(el,ctx) {
  document.title = "Stock Management | JOE Green"; let modal;
  const canIn=auth.has("inventory.stock_movement.stock_in"), canOut=auth.has("inventory.stock_movement.stock_out");
  el.innerHTML=html`${pageTitle({ title:"Stock Management",description:"Track, update, and optimize inventory levels in real time.",action:html`<div class="flex flex-wrap gap-2">${auth.has(["inventory.scan_report.read_own","inventory.scan_report.read_all"])?html`<a class="btn" data-variant="outline" data-tour="stock-scan-history" href="#/inventories/stock-management/scan-report">Scan History</a>`:""}${auth.user.permissionType==="INTERNAL"&&auth.has("inventory.production_plan_report.read")?html`<a class="btn" data-variant="outline" href="#/inventories/production-plan-report">Production Plan Report</a>`:""}${canIn||canOut?html`<div class="dropdown-menu"><button class="btn" aria-haspopup="menu" aria-expanded="false" data-tour="stock-web-create">+ Create</button><div data-popover aria-hidden="true"><div role="menu">${canIn?html`<button role="menuitem" data-direction="IN" data-tour="stock-web-in">+ Stock In</button>`:""}${canIn&&canOut?html`<hr role="separator">`:""}${canOut?html`<button role="menuitem" data-direction="OUT">+ Stock Out</button>`:""}</div></div></div>`:""}</div>` })}${renderStockFilter(ctx.query)}<div id="stock-table" class="min-w-0 p-4 lg:px-6"></div>`;
  const state=controls(el,ctx), target=el.querySelector("#stock-table"), load=()=>renderStockList(target,ctx,state);
  el.onclick=e=>{ if(e.target.closest('[data-tour="stock-web-create"]'))emit("stock:web-menu"); const b=e.target.closest("[data-direction]"); if(b) modal=movementModal(b.dataset.direction,load); if(e.target.closest("[data-refresh]"))load(); };
  await load(); return()=>{state.cleanup();modal?.close();};
}
