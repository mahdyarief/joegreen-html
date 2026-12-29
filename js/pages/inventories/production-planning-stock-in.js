import { emit } from "../../tour/events.js";
import { html,toast } from "../../lib/dom.js";
import { api } from "../../api.js";
import { formatLaneLabel } from "../../lib/lane-label.js";
import { auth } from "../../auth.js";
import { icon } from "../../lib/icons.js";
import { bundleQrSheet, bundleQrSvg, downloadBundleQrSheet, printBundleQrSheet } from "../../lib/bundle-qr-sheet.js";
import { confirm } from "../../components/confirm.js";
import { openModal } from "../../components/modal.js";
import { table, card, dl, beforeUnload } from "./inventory-ui.js";
import { planningBadge, formatPlanningCount, reportHints, formatPlanningDateTime } from "./planning-shared.js";
const quantity = (bundles, pieces) => html`${formatPlanningCount(bundles)} ${bundles === 1 ? "bundle" : "bundles"}<p class="text-xs text-muted-foreground">${formatPlanningCount(pieces)} PCS</p>`;

function stockInSummary(data) {
  const metrics = [
    ["Planned bundles", data.plannedBundles], ["Stock In", data.stockInBundles], ["Pending bundles", data.lanes.reduce((n, lane) => n + lane.pendingBundles, 0)],
    ["Stock Out", data.stockOutBundles], ["Invalid", data.invalidBundles],
  ];
  return html`<div class="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm tabular-nums">
    ${planningBadge(data.status)}
    ${metrics.map(([label, value]) => html`<span>${label} <strong>${formatPlanningCount(value)}</strong></span>`)}
    <span>Stock In progress <strong>${data.percentageStockIn == null ? "—" : `${Math.round(data.percentageStockIn)}%`}</strong></span>
    <span>Closed lanes <strong>${data.completed + data.notCompleted} / ${data.laneCount}</strong></span>
    <span>Sales Orders <strong>${formatPlanningCount(data.soCount)}</strong></span>
  </div>`;
}

function laneSources(lane) {
  const { validation } = lane;
  return html`
    ${validation ? card("Lane Validation", dl([
      ["Note", validation.note], ["Validated by", validation.validatedBy.fullName],
      ["Validated at", formatPlanningDateTime(validation.validatedAt)],
      ["Historical shortfall", `${lane.gapPcs} PCS`],
      ["Returned to Sales Order", `${lane.returnedPcs ?? "—"} PCS`],
    ])) : ""}
    ${table({ rows: lane.sources, columns: [
      { title: "SOURCE", render: source => html`<button class="btn" data-variant="outline" data-source-qr="${source.poLineId}">${source.sourceType === "SO" ? source.orderCode : planningBadge(source.sourceType)} · Bundles</button>` },
      { title: "PRODUCT / ITEM", render: source => html`<strong>${source.productName}</strong><p class="text-xs">${source.itemCode}</p>` },
      { title: "LENGTH (mm)", render: source => source.lengthMm },
      { title: "PLANNED", render: source => quantity(source.plannedBundles, source.plannedPcs) },
      { title: "STOCK-IN", render: source => quantity(source.stockInBundles, source.stockInPcs) },
      { title: "PENDING", render: source => quantity(source.pendingBundles, source.pendingPcs) },
      { title: "QTY CHANGE RETURN", render: s => s.customReturn ?? "—" },
      { title: "ADJUSTMENT RETURN", render: s => s.adjustmentReturn ?? "—" },
      { title: "LANE RETURN", render: s => s.validationReturn ?? "—" },
      { title: "RETURNED TO SO (PCS)", render: source => source.returnedPcs ?? "—" },
    ] })}`;
}

export function mountStockIn(el, initialReport, laneId, poLineId) {
  let data = initialReport, modal, size = 10, disposed = false, printing = false;
  const focusedIndex = data.lanes.findIndex(lane => (lane.BcResourceId ?? lane.id) === laneId);
  const focusedLane = data.lanes[focusedIndex]?.id;
  const pageForLane = () => focusedLane ? Math.floor(focusedIndex / size) + 1 : 1;
  let page = pageForLane();

  async function load() {
    try {
      data = await api.productionPlanReports.get(data.id);
      if (!disposed && el.isConnected) render();
    } catch (error) {
      if (disposed || !el.isConnected) return;
      el.innerHTML = html`<div class="alert" data-variant="destructive">
        <p>${error.message || "Unable to load Stock In progress."}</p>
        <button class="btn mt-2" data-retry-stock-in>Retry</button>
      </div>`;
      el.querySelector("[data-retry-stock-in]").onclick = load;
    }
  }

  const laneLabel = lane => formatLaneLabel(lane.laneCode, data.yardCode);
  const mayPrint = auth.has("inventory.production_planning.print");
  const mayDownload = auth.has("inventory.production_planning.download");

  function bundleScope(lane, lineId) {
    return (data.qrBundles ?? []).filter(bundle => (!lane || bundle.laneId === lane.id) && (!lineId || bundle.poLineId === lineId));
  }

  // One SO can have several items in a lane, so the order code alone does not identify the source.
  function sourceLabel(lane, lineId) {
    const source = lane.sources.find(row => row.poLineId === lineId);
    return `${source.orderCode ?? "Stock"} · ${source.itemCode}`;
  }

  function qrActions(lane, lineId) {
    const rows = bundleScope(lane, lineId);
    const printable = rows.some(bundle => bundle.printable);
    const scope = lineId ? sourceLabel(lane, lineId) : lane ? "Lane" : "All Lanes";
    const wrap = lineId ? "h-auto! min-h-9 max-w-full whitespace-normal!" : "";
    return html`
      ${mayPrint ? html`<button class="btn ${wrap}" data-variant="outline" data-print-qr ${printable ? "" : "disabled"}>Print ${scope} QR</button>` : ""}
      ${mayDownload ? html`<button class="btn ${wrap}" data-variant="outline" data-download-qr ${printable ? "" : "disabled"}>Download ${scope} QR</button>` : ""}
    `;
  }

  function bindQrActions(root, lane, lineId, onPrinted) {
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
      const rows = bundleScope(lane, lineId).filter(bundle => bundle.printable);
      if (!rows.length) return;
      printing = true;
      download.disabled = true;
      try {
        const source = lineId ? `-${sourceLabel(lane, lineId).replace(/[^\w-]+/g, "-")}` : "";
        downloadBundleQrSheet(`${data.code}-${lane?.laneCode ?? "all-lanes"}${source}-qr.html`, bundleQrSheet(data.code, rows));
        await recordPrinted(rows);
      } catch (error) { toast("error", "Unable to download bundle QR codes", error.message); }
      finally { printing = false; download.disabled = false; }
    };
    const print = root.querySelector("[data-print-qr]");
    if (print) print.onclick = async () => {
      if (printing) return;
      const rows = bundleScope(lane, lineId).filter(bundle => bundle.printable);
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

  function openBundleQrs(lane, lineId) {
    const rows = bundleScope(lane, lineId);
    const current = modal = openModal({
      title: `Bundle QR Codes · ${laneLabel(lane)}`, size: "lg",
      description: `${rows.filter(bundle => bundle.generated).length} of ${rows.length} QR codes generated`,
      body: html`<div class="min-w-0" data-qr-list></div>`,
      footer: html`${qrActions(lane, lineId)}<button class="btn" data-close-qr>Close</button>`,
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
          { title: "BUNDLE", render: bundle => html`<strong>${bundle.bundleCode ?? "—"}</strong><p class="text-xs">${bundle.orderCode ?? "Stock"} · ${bundle.itemCode ?? ""} · ${bundle.plannedPcs !== bundle.piecesCount ? `${bundle.plannedPcs} → ` : ""}${bundle.piecesCount} PCS</p>` },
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
    bindQrActions(current.footer, lane, lineId, () => current.close());
    current.footer.querySelector("[data-close-qr]").onclick = () => current.close();
  }

  function render({ focus = false } = {}) {
    el.innerHTML = html`<div class="flex flex-col gap-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        ${stockInSummary(data)}
        <div class="flex flex-wrap gap-2">
          <button type="button" class="btn" data-variant="outline" id="expand">Expand All</button>
          <div class="contents" id="report-qr-actions">${qrActions()}</div>
        </div>
      </div>
      <div id="lanes" class="min-w-0"></div>
      <label class="flex items-center gap-2 text-sm">Rows per page
        <select class="select w-24" id="lane-size">
          <option ${size === 10 ? "selected" : ""}>10</option><option ${size === 20 ? "selected" : ""}>20</option>
        </select>
      </label>
    </div>`;
    bindQrActions(el.querySelector("#report-qr-actions"));

    const rows = data.lanes.slice((page - 1) * size, page * size);
    const byId = new Map(rows.map(lane => [lane.id, lane]));
    const columns = [
      { title: "LANE", render: lane => html`<button type="button" class="btn" data-variant="outline" data-expand="${lane.id}" aria-expanded="false" aria-label="Sources for lane ${laneLabel(lane)}">${icon("chevronDown", 'class="size-4"')} ${laneLabel(lane)}</button>` },
      { title: "PLANNED", render: lane => quantity(lane.plannedBundles, lane.plannedPcs) },
      { title: "STOCK-IN", render: lane => quantity(lane.stockInBundles, lane.stockInPcs) },
      { title: "PENDING", render: lane => quantity(lane.pendingBundles, lane.pendingPcs) },
      { title: "RETURNED TO SO (PCS)", render: lane => lane.returnedPcs },
      { title: "STATUS", render: lane => planningBadge(lane.laneStatus) },
      { title: "BUNDLE QR", render: lane => {
        const bundles = bundleScope(lane);
        const generated = bundles.filter(bundle => bundle.generated).length;
        const printed = bundles.filter(bundle => bundle.printedAt).length;
        return html`<div class="flex gap-2" data-lane-qr="${lane.id}">
            <button type="button" class="btn" data-variant="outline" data-bundle-qr="${lane.id}">View Bundle QR</button>
            ${mayPrint && ["QR_GENERATED", "QR_PRINTED"].includes(lane.laneStatus) ? html`<button type="button" class="btn" data-variant="outline" data-print-qr aria-label="Print QR for lane ${laneLabel(lane)}" ${bundles.some(bundle => bundle.printable) ? "" : "disabled"}>Print QR</button>` : ""}
          </div>
          <p class="mt-1 text-xs">${generated}/${bundles.length} Generated · ${printed}/${generated} Printed</p>`;
      } },
    ];
    if (auth.has("inventory.production_plan_report.validate")) {
      columns.push({ title: "ACTION", render: lane => lane.canValidate ? html`
        <button type="button" class="btn" data-variant="outline" data-validate="${lane.id}" data-tour="planning-validate"
          aria-label="Validate Lane ${laneLabel(lane)}" title="${lane.canValidate ? reportHints.validate : reportHints.noStockIn}" ${lane.canValidate ? "" : "disabled"}>
          ${icon("check", 'class="size-4"')} Validate Lane
        </button>` : "—" });
    }

    const target = el.querySelector("#lanes");
    target.innerHTML = table({ rows, meta: { page, pageSize: size, total: data.lanes.length }, columns, empty: "No lanes in this plan." });
    target.querySelectorAll("[data-bundle-qr]").forEach(button => button.onclick = () => openBundleQrs(byId.get(button.dataset.bundleQr)));
    target.querySelectorAll("[data-lane-qr]").forEach(cell => bindQrActions(cell, byId.get(cell.dataset.laneQr)));
    target.querySelectorAll("[data-validate]").forEach(button => button.onclick = () => validate(byId.get(button.dataset.validate)));
    target.querySelectorAll("[data-page]").forEach(button => button.onclick = () => {
      page = Number(button.dataset.page);
      render();
    });
    el.querySelector("#lane-size").onchange = event => {
      size = Number(event.target.value);
      page = pageForLane();
      render();
    };

    const expansions = [...target.querySelectorAll("[data-expand]")].map(button => {
      const lane = byId.get(button.dataset.expand);
      const row = button.closest("tr");
      const detail = document.createElement("tr");
      detail.hidden = true;
      detail.innerHTML = html`<td colspan="${columns.length}">${laneSources(lane)}</td>`;
      detail.querySelectorAll("[data-source-qr]").forEach(link => {
        link.onclick = () => openBundleQrs(lane, link.dataset.sourceQr);
      });
      row.after(detail);

      const setExpanded = expanded => {
        detail.hidden = !expanded;
        button.setAttribute("aria-expanded", String(expanded));
      };
      button.onclick = () => setExpanded(detail.hidden);
      if (lane.id === focusedLane) {
        row.dataset.focusedLane = lane.BcResourceId ?? lane.id;
        row.classList.remove("odd:bg-table-stripe");
        row.classList.add("bg-primary/10");
        if (focus) {
          button.focus({ preventScroll: true });
          button.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
      }
      return { detail, setExpanded };
    });
    const expand = el.querySelector("#expand");
    expand.onclick = () => {
      const show = expansions.some(({ detail }) => detail.hidden);
      expansions.forEach(({ setExpanded }) => setExpanded(show));
      expand.textContent = show ? "Collapse All" : "Expand All";
    };
  }
  function validate(lane){let saving=false,locked=false;const laneCode=lane.laneCode,returns=[...lane.sources.filter(s=>s.sourceType==="SO"&&s.unscannedPcs>0).map(s=>({orderCode:s.orderCode,itemCode:s.itemCode,lengthMm:s.lengthMm,laneCode,pcs:s.unscannedPcs,inLane:true})),...lane.resultReturns],total=returns.reduce((n,s)=>n+s.pcs,0),here=returns.reduce((n,s)=>n+(s.inLane?s.pcs:0),0);modal=openModal({title:`Validate Lane ${laneLabel(lane)}`,size:"xl",dismissible:false,body:html`<div class="alert"><strong>This validation is permanent</strong><ul class="list-disc pl-5"><li>${total>0?"Pending bundles become invalid. Pending SO quantities can be planned again.":"Pending bundles become invalid. No quantity will be returned to Sales Orders."}</li><li>Further Stock In and re-IN are blocked. Eligible Stock Out remains allowed.</li></ul></div><div class="my-4">${dl([["PLANNING CODE",data.code],["PRODUCTION DUE DATE",data.productionDueDate],["YARD",data.yardCode],["LANE",laneLabel(lane)],["PLANNED",quantity(lane.plannedBundles,lane.plannedPcs)],["STOCK-IN",quantity(lane.stockInBundles,lane.stockInPcs)],["PENDING",quantity(lane.pendingBundles,lane.pendingPcs)],["ALREADY RETURNED",`${lane.returnedPcs} PCS`],["ADDITIONAL RETURN",`${total} PCS`],["TOTAL AFTER VALIDATION",`${here+lane.returnedPcs} PCS${total>here?` on this lane, ${total-here} PCS on the other lane`:""}`],["QR TO INVALIDATE",[...lane.pendingCodes,...lane.resultCodes].join(", ") || "—"]])}</div>${!lane.stockInPcs ? html`<label class="my-4 flex items-start gap-2 font-semibold"><input type="checkbox" data-empty-lane required>I confirm no bundles were received. Close this lane and invalidate all unused labels.</label>` : ""}<div class="field"><label for="validation-note">Reason for validation *</label><textarea id="validation-note" data-tour="planning-validate-note" rows="3" maxlength="1000" placeholder="Why will the remaining bundles not be stocked in?"></textarea><p class="text-xs text-muted-foreground" data-note-count>0 / 1000</p><p class="text-xs text-muted-foreground">Required, up to 1,000 characters. Saved with your name and validation time.</p></div><div id="validation-error" class="mt-3"></div>${total>0?html`<h3 class="my-3 font-semibold">Sales Order quantities to return</h3>${table({rows:returns,columns:[{title:"SO CODE",render:s=>s.orderCode},{title:"PRODUCT / ITEM",render:s=>s.itemCode},{title:"LENGTH",render:s=>s.lengthMm},{title:"LANE",render:s=>formatLaneLabel(s.laneCode,data.yardCode)},{title:"RETURNED TO SO (PCS)",render:s=>s.pcs}]})}`:html`<p class="my-3 text-muted-foreground">${lane.returnedPcs ? `No further SO quantity to return. ${lane.returnedPcs} PCS were already returned.` : "No SO quantity to return. This gap belongs to Without SO or Extra."}</p>`}`,footer:html`<p><span data-return-label>To Return to SO:</span> <strong>${total} PCS</strong></p><button class="btn" data-variant="outline" data-cancel>Cancel</button><button class="btn" data-submit data-tour="planning-validate-submit" disabled>Confirm Validate</button>`});const current=modal,note=current.body.querySelector("textarea"),submit=current.footer.querySelector("[data-submit]"),close=()=>{if(!saving)current.close();};current.footer.querySelector("[data-cancel]").onclick=close;current.el.addEventListener("cancel",e=>{e.preventDefault();close();});const empty=current.body.querySelector("[data-empty-lane]");note.oninput=()=>{submit.disabled=Boolean(empty&&!empty.checked)||!note.value.trim()||note.value.length>1000;current.body.querySelector("[data-note-count]").textContent=`${note.value.length} / 1000`;};if(empty)empty.onchange=note.oninput;submit.onclick=async()=>{if(saving||locked||(empty&&!empty.checked)||!note.value.trim())return;saving=true;window.addEventListener("beforeunload",beforeUnload);submit.disabled=true;note.disabled=true;current.footer.querySelector("[data-cancel]").disabled=true;try{const response=await api.productionPlanReports.validateLane(data.id,lane.id,{note:note.value.trim(),expectedStockInBundles:lane.stockInBundles,expectedKey:lane.validationKey,confirmEmpty:empty?.checked});toast("success","Lane validated",response.message);current.close();emit("planning:lane-validated", { id: data.id });await load();}catch(err){if(err.status===409){locked=true;current.body.querySelector("#validation-error").innerHTML=html`<div class="alert" data-variant="destructive"><strong>Lane data has changed</strong><p>${err.message}</p><p>Refresh, then close this dialog to review the latest Lane status.</p><button class="btn" data-refresh>Refresh Report</button></div>`;submit.hidden=true;current.footer.querySelector("[data-cancel]").textContent="Close";current.footer.querySelector("[data-return-label]").textContent="Preview return quantity:";current.body.querySelector("[data-refresh]").onclick=async e=>{await load();e.target.textContent="Report refreshed. Close this dialog to review the Lane.";e.target.disabled=true;};}else{current.body.querySelector("#validation-error").innerHTML=html`<div class="alert" data-variant="destructive"><strong>Validation was not completed.</strong><p>${err.message}</p></div>`;toast("error","Validation was not completed.",err.message);}}finally{saving=false;current.footer.querySelector("[data-cancel]").disabled=false;window.removeEventListener("beforeunload",beforeUnload);if(!locked){note.disabled=false;submit.disabled=false;}}};}
  render({ focus: true });
  const selected = data.lanes[focusedIndex];
  if (poLineId && selected?.sources.some(s => s.poLineId === poLineId)) openBundleQrs(selected, poLineId);
  return () => {
    disposed = true;
    modal?.close();
    window.removeEventListener("beforeunload", beforeUnload);
  };
}
