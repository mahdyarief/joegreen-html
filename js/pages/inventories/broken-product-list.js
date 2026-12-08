import { html,toast } from "../../lib/dom.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { statusBadge } from "../../components/status-badge.js";
import { openModal } from "../../components/modal.js";
import { validate,values,busy } from "../../lib/form.js";
import { controls,filters,input,select,table,tableLoad } from "./inventory-ui.js";
import { scanInput } from "./scan-input.js";
import { normalizeCode } from "./stock-logic.js";
import { brokenProductReasons } from "./broken-product-logic.js";
import { emit } from "../../tour/events.js";
export default async function BrokenProduct(el,ctx){document.title="Broken Product | JOE Green";let modal,scanner;el.innerHTML=html`${pageTitle({title:"Broken Product",description:"Track, report, and resolve broken products in stock.",action:html`<button class="btn" id="add-broken" data-tour="broken-add">+ Add Broken Product</button>`})}${filters(html`${input(ctx.query,"keyword","Search Broken Product")}${select(ctx.query,"status","All",["Approved","Reported","Replacement Issued","Closed"].map(v=>[v,v]))}${input(ctx.query,"dateFrom","Start date","date")}${input(ctx.query,"dateTo","End date","date")}`)}<div id="broken" class="p-4 lg:px-6 min-w-0"></div>`;
  const state=controls(el,ctx),target=el.querySelector("#broken"),from=ctx.query.get("dateFrom"),to=ctx.query.get("dateTo");
  const load = () => tableLoad(target,
    () => api.brokenProduct.list({ ...Object.fromEntries(ctx.query), page: state.page, pageSize: state.pageSize }),
    res => target.innerHTML = table({
      rows: res.data, meta: res.meta, pagination: "simple", showQuickJumper: true,
      columns: [
        { title: html`<input type="checkbox" aria-label="Select all broken products">`,
          render: r => html`<input type="checkbox" aria-label="Select ${r.bundleCode ?? r.bundleId}">` },
        { title: "#", className: "text-right", render: r => (state.page - 1) * state.pageSize + r._index + 1 },
        { title: "DATE", render: r => r.date.split("-").reverse().join("-") },
        { title: "BUNDLE / BATCH", render: r => html`<div class="max-w-44 truncate font-medium" title="${r.bundleId}">${r.bundleCode ?? r.bundleId}</div>
          <div class="max-w-44 truncate text-xs text-muted-foreground" title="${r.batchId}">${r.batchId}</div>` },
        { title: "PRODUCT", render: r => html`<div class="max-w-72 truncate font-medium" title="${r.productName}">${r.productName}</div>
          <div class="max-w-72 truncate text-xs text-muted-foreground" title="${r.itemCode} · ${r.productCode}">${r.itemCode} · ${r.productCode}</div>` },
        { title: "TOTAL PIECES", className: "text-right", render: r => r.piecesPerBundle },
        { title: "BROKEN", className: "text-right", render: r => html`<strong>${r.totalBroken}</strong>` },
        { title: "STATUS", render: r => statusBadge(r.status === "Approved" ? "PROCESSING" : r.status, { label: r.status }) },
        { title: "REPLACEMENT PO", render: r => r.replacementFile || "-" },
      ],
    }),
  );
  function add(){let selected,busySave=false;modal=openModal({title:"BROKEN PRODUCT REPORT",size:"xl",dismissible:false,body:html`<div id="scan"></div><h3 class="my-4 font-semibold">Item List</h3><div id="items"></div>`,footer:html`<button class="btn" data-variant="outline" data-cancel>Cancel</button><button class="btn" data-confirm data-tour="broken-confirm" disabled>CONFIRM</button>`});
    emit("broken:opened");
    modal.el.addEventListener("cancel",e=>{e.preventDefault();if(!busySave)modal.close();});modal.closed.then(()=>scanner?.destroy());modal.footer.querySelector("[data-cancel]").onclick=()=>{if(!busySave)modal.close();};
    const showItem=()=>table({rows:selected?[selected]:[],empty:"Please scan the QR code on the bundle",columns:[{title:"#",render:()=>1},{title:"BUNDLE SERIAL",render:r=>r.bundleCode},{title:"PRODUCT CODE",render:r=>r.Item.itemCode},{title:"PRODUCT NAME",render:r=>r.ProductMaster.name},{title:"CATEGORY",render:r=>statusBadge(r.ProductMaster.category)},{title:"PIECES",render:r=>r.piecesCount}]});
    modal.body.querySelector("#items").innerHTML=showItem();scanner=scanInput(modal.body.querySelector("#scan"),{onScan:async raw=>{try{selected=await api.stock.lookupBundle(normalizeCode(raw));modal.body.querySelector("#items").innerHTML=showItem();modal.footer.querySelector("[data-confirm]").disabled=false;emit("broken:scanned",{bundleCode:selected.bundleCode});}catch(err){toast("error","Bundle not found");throw err;}}});
    modal.footer.querySelector("[data-confirm]").onclick=()=>{if(!selected)return;scanner.destroy();modal.body.innerHTML=html`<h3 class="font-semibold mb-4">Scanned Item</h3>${showItem()}<p class="my-4">Pieces in this bundle: ${selected.piecesCount}</p><form id="broken-form" class="flex flex-col gap-4" novalidate><div class="field"><label for="broken-qty">Broken Quantity</label><div class="button-group flex w-fit"><button type="button" class="btn" data-variant="outline" data-qty-minus aria-label="Decrease broken quantity">−</button><input id="broken-qty" class="input w-24 text-center" type="number" name="brokenQuantity" min="1" max="${selected.piecesCount}" value="1" required readonly data-required="Required"><button type="button" class="btn" data-qty-plus data-tour="broken-qty-plus" aria-label="Increase broken quantity">+</button></div></div><div class="field"><label for="broken-reason">Reason</label><select class="select" id="broken-reason" name="reason" data-tour="broken-reason" required data-required="Please select reason"><option value="">Enter reason</option>${brokenProductReasons(selected.ProductMaster.category).map(([v,l])=>html`<option value="${v}">${l}</option>`)}</select></div><div class="field"><label for="broken-remarks">Remarks</label><textarea id="broken-remarks" name="remarks" data-tour="broken-remarks" rows="4" placeholder="Additional notes about the damage...."></textarea></div><div class="field"><label for="broken-file">Attach File</label><input id="broken-file" type="file" name="attachment"></div></form>`;const qtyInput=modal.body.querySelector("[name=brokenQuantity]"),minus=modal.body.querySelector("[data-qty-minus]"),plus=modal.body.querySelector("[data-qty-plus]");const updateQty=delta=>{qtyInput.value=String(Math.min(selected.piecesCount,Math.max(1,Number(qtyInput.value)+delta)));minus.disabled=Number(qtyInput.value)<=1;plus.disabled=Number(qtyInput.value)>=selected.piecesCount;if(delta)emit("broken:qty-changed",{qty:Number(qtyInput.value)});};minus.onclick=()=>updateQty(-1);plus.onclick=()=>updateQty(1);updateQty(0);emit("broken:form-opened",{bundleCode:selected.bundleCode});modal.footer.querySelector("[data-confirm]").onclick=async()=>{const form=modal.body.querySelector("form");if(busySave||!validate(form))return;const fields=values(form);const body={...fields,bundleCode:selected.bundleCode,brokenQuantity:Number(fields.brokenQuantity),attachmentName:form.elements.attachment.files[0]?.name??null};busySave=true;modal.footer.querySelectorAll("button").forEach(b=>b.disabled=true);await busy(form,async()=>{try{const report=await api.brokenProduct.create(body);toast("success","Broken Product Reported","The broken product has been reported.");modal.close();await load();emit("broken:saved",{bundleCode:selected.bundleCode,qty:report.totalBroken});}catch(err){toast("error","Unable to Report Broken Product",err.message);}});busySave=false;modal.footer.querySelectorAll("button").forEach(b=>b.disabled=false);};};
  }
  el.querySelector("#add-broken").onclick=add;target.onclick=e=>{if(e.target.closest("[data-retry]"))load();};if(from&&to&&to<from)target.innerHTML=html`<p role="alert" class="text-destructive">End date must be on or after start date.</p>`;else await load();return()=>{state.cleanup();scanner?.destroy();modal?.close();};
}
