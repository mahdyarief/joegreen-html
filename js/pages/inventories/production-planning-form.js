import { emit } from "../../tour/events.js";
import { html,toast } from "../../lib/dom.js";
import { formatDate } from "../../lib/format.js";
import { formatLaneLabel } from "../../lib/lane-label.js";
import { activePackingOptions } from "../../lib/packing-instruction.js";
import { laneCementTypes } from "../../lib/production-plan-record.js";
import { currentPlanDensity } from "../../api/planning-master-data.js";
import { planningToday } from "../../api/production-plannings.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { steps } from "../../components/steps.js";
import { openModal } from "../../components/modal.js";
import { confirm } from "../../components/confirm.js";
import { table,card,dl,loading,beforeUnload,backSearch } from "./inventory-ui.js";
import { searchSelect } from "../../components/search-select.js";
import { isUuid } from "./stock-logic.js";
import { processAutoBundles,allocateLanes,getPanelLengthError,hydratePlanningCalculations,productKeyOf } from "./production-planning-logic.js";
import { generateItemCode } from "./item-code-logic.js";
import { renderAutoBundleResults, renderSelectedSources,renderSummaryExtraItems } from "./production-planning-summary.js";
import { planningVolumeLine, summarizeConcreteVolume } from "./production-planning-volume.js";
import { planningBadge,formatPlanningVolume,formatPlanningMeters,sourceColorIndex } from "./planning-shared.js";
import { resolveDisplaySpecification } from "../../lib/product-dimension.js";

const laneAssignmentKey = lane => String(lane.BcResourceId ?? lane.id);

export default async function PlanningForm(el,ctx){
  let draftId=ctx.params.id,lastSaved=null,draftStatus="",autoSaveTimer,step=0,sources=[],selectedOrders=[],bundleResult=null,allocation=null,yardId="",laneAssignments=new Map(),laneOptions=[],dueDate=planningToday(),shift="DAY",version,code="",requiresReset=false,busy=false,modal,disposed=false,editSeed,issues=[];
  let slotState="EMPTY",slotPlan=null,slotLocked=false,slotMessage="",slotRequest=0;
  let saveRequest, confirmingLeave = false, leaving = false;
  const sourcePagination = new Map();
  const products=await api.productionPlannings.products(),yards=await api.productionPlannings.yards();
  if(ctx.params.id){if(!isUuid(ctx.params.id)){el.innerHTML=html`<div class="p-8">Invalid Draft link.</div>`;return;}el.innerHTML=loading();try{const data=await api.productionPlannings.editData(ctx.params.id),p=data.draft;editSeed=p;issues=data.validation.issues??[];code=p.code;version=p.version;dueDate=p.productionDueDate;shift=p.shift??"DAY";yardId=p.YardConfigurationId??"";sources=p.sources.map(currentPlanDensity).map(s=>({...s,displaySpecification:resolveDisplaySpecification(s,products),remaining:data.current.salesOrders.flatMap(o=>o.lines).find(l=>l.id===s.OrderItemId)?.qtyRemainingToPlan,orderedQuantity:data.current.salesOrders.flatMap(o=>o.lines).find(l=>l.id===s.OrderItemId)?.quantity,minPcsPerBundle:products.find(p=>p.id===s.ProductMasterId)?.minPcsPerBundle??4,maxPcsPerBundle:products.find(p=>p.id===s.ProductMasterId)?.maxPcsPerBundle??6}));requiresReset=data.validation.requiresReset;selectedOrders=[...new Set(sources.filter(s=>s.sourceType==="SO").map(s=>s.OrderId))];}catch(err){el.innerHTML=html`<div class="alert" data-variant="destructive">${err.message}<button class="btn" data-retry-draft>Retry</button><a class="btn" href="#/inventories/production-planning">Back to list</a></div>`;el.querySelector("[data-retry-draft]").onclick=async()=>{const {refresh}=await import("../../router.js");refresh();};return;}}
  const reportLane = editSeed ? ctx.query?.get("reportLane") : null;
  const back = reportLane
    ? `/inventories/production-plan-report?${new URLSearchParams({ productionDueDate: dueDate, shift, yard: yardId })}`
    : backSearch("planning-list-search", "/inventories/production-planning");
  const planningTitle = () => draftId ? `Edit Production Planning - ${code}` : "Create Production Planning";
  const lanePackingInstructionOptions = () => ["", ...activePackingOptions()];
  const lanePackingInstructionLabel = value => value || "None";
  const normalizeCementType = value => (value === undefined || value === null) ? "OPC" : value;
  const normalizeLaneSetting = (lane, setting = {}, current) => {
    const base = current ?? (typeof laneSettings !== "undefined" ? laneSettings.get(laneAssignmentKey(lane)) : undefined) ?? {};
    const merged = { ...base, ...setting };
    return {
      customisation: typeof merged.customisation === "string" ? merged.customisation : "",
      cementType: normalizeCementType(merged.cementType),
      packingInstruction: typeof merged.packingInstruction === "string" ? merged.packingInstruction : "",
    };
  };
  const laneSettings = new Map(editSeed?.lanes.map(lane => [laneAssignmentKey(lane), normalizeLaneSetting(lane, {
    customisation: lane.customisation ?? "", cementType: lane.cementType ?? "OPC", packingInstruction: lane.packingInstruction ?? "",
  }, {})]));
  const settingsFor = lane => laneSettings.get(laneAssignmentKey(lane)) ?? normalizeLaneSetting(lane, {}, {});
  const selectedYardCode = () => yards.find(yard => yard.id === yardId)?.code;
  const laneLabel = code => formatLaneLabel(code, selectedYardCode()) ?? "-";
  const invalidate=()=>{resetLaneAllocation();bundleResult=null;};
  const hasPlanData=()=>Boolean(allocation || bundleResult);
  const selectedLanes = () => [...laneAssignments].map(([id, productKey]) => {
    const lane = laneOptions.find(option => option.id === id);
    return lane && { ...lane, productKey };
  }).filter(Boolean);
  let laneRequest = 0;
  let loadingLanes = false;
  async function loadLaneOptions() {
    const request = ++laneRequest;
    laneOptions = [];
    loadingLanes = Boolean(yardId);
    try {
      if (yardId) {
        const response = await api.productionPlannings.yardLanes(yardId, { productionDueDate: dueDate, shift, excludePlanId: draftId });
        if (request === laneRequest) laneOptions = response.lanes;
      }
    } finally {
      if (request === laneRequest) loadingLanes = false;
    }
  }
  function resetLaneAllocation() {
    sources = sources.filter(source => source.sourceType !== "EXTRA");
    allocation = null;
    laneAssignments.clear();
  }
  async function checkSlot() {
    slotMessage = "";
    if (!dueDate || !shift || !yardId) { slotState = "EMPTY"; slotPlan = null; slotLocked = false; return; }
    if (typeof api?.productionPlannings?.findBySlot !== "function") return;
    const request = ++slotRequest;
    try {
      const result = await api.productionPlannings.findBySlot({ productionDueDate: dueDate, shift, YardConfigurationId: yardId });
      if (request !== slotRequest) return;
      slotState = result?.state ?? "EMPTY";
      slotPlan = result?.plan ?? null;
    } catch (error) {
      if (request !== slotRequest) return;
      slotState = "ERROR"; slotPlan = null; slotLocked = true;
      slotMessage = "Unable to check this planning slot. Writing is blocked until it can be loaded.";
      toast("error", "Slot check failed", error.message);
      return;
    }
    if (request !== slotRequest) return;
    if (slotState === "CONFLICT") {
      slotLocked = true;
      slotMessage = "This date, shift and yard already has another planning. Writing is blocked.";
      toast("error", "Slot conflict", "This date, shift and yard already has another planning. Writing is blocked.");
    } else if (slotState === "PROCESSED") {
      slotLocked = true;
      slotMessage = `Slot is locked by ${slotPlan?.code ?? "a processed plan"}.`;
      toast("info", "Processed plan", `Slot is locked by ${slotPlan?.code ?? "a processed plan"}.`);
    } else if (slotState === "DRAFT" && slotPlan?.id && slotPlan.id !== draftId) {
      slotLocked = true;
      if (!slotPlan?.id || !slotPlan?.code) {
        slotMessage = "A draft exists for this slot, but its details are not available.";
        toast("info", "Draft exists", "A draft exists for this slot, but its details are not available for this account.");
        return;
      }
      const cont = await confirm({ title: "Draft exists", description: `A draft (${slotPlan.code ?? slotPlan.id}) exists for this slot. Continue editing it?`, action: "Continue", cancel: "Keep current" });
      if (request !== slotRequest) return;
      if (cont) { ctx.navigate(`/inventories/production-planning/${slotPlan.id}/edit`); return; }
      slotMessage = `Draft ${slotPlan.code} already exists for this slot. To continue, open the Production Planning list and edit ${slotPlan.code}.`;
    } else {
      slotLocked = false;
      slotMessage = slotState === "EMPTY" ? "New plan: source selection is available." : "";
    }
  }
  const sourceLine=s=>({...s,id:s.id,quantity:s.plannedQty,itemCode:s.itemCodeSnapshot,kind:s.sourceType});
  function sourceError(){if(!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)||!sources.some(s=>s.checked!==false))return "Review the due date and selected sources.";if(sources.length>100)return "Select up to 100 sources, including Extra.";for(const s of sources.filter(s=>s.checked!==false)){if(s.sourceUnavailable)return "This line is no longer available. Uncheck it or refresh the order.";if(!Number.isInteger(s.plannedQty)||s.plannedQty<1)return "Enter a positive whole quantity.";if(s.sourceType==="SO"&&s.remaining===0)return "No remaining quantity. Uncheck this line.";if(s.sourceType==="SO"&&s.plannedQty>s.remaining)return `Enter a whole quantity from 1 to ${s.remaining}.`;}return "";}
  function sourceTable(rows,editable=true,kind="so"){
    const orderId = kind === "so" ? rows[0]?.OrderId : null;
    const paginated = orderId != null;
    const state = sourcePagination.get(String(orderId)) ?? { page: 1, pageSize: 10 };
    const page = Math.max(1, Math.min(state.page, Math.ceil(rows.length / state.pageSize) || 1));
    const meta = paginated ? { page, pageSize: state.pageSize, total: rows.length } : undefined;
    if (paginated) sourcePagination.set(String(orderId), { page, pageSize: state.pageSize });
    const visibleRows = paginated ? rows.slice((page - 1) * state.pageSize, page * state.pageSize) : rows;
    const markup = table({rows:visibleRows,meta,pageSizeOptions:paginated?[5,10,20,50]:[],empty:kind==="without-so"?"No products added":"No sales orders selected",columns:[{title:"Select",render:r=>editable&&r.sourceType==="SO"?html`<input type="checkbox" data-check-source="${r.id}" aria-label="Select ${r.itemCodeSnapshot}" ${r.checked!==false?"checked":""}>`:""},{title:"Source / Product",render:r=>html`<strong>${r.orderCode??(r.sourceType==="EXTRA"?"Extra":"Product Without SO")} / ${r.productNameSnapshot}</strong><p class="text-xs text-muted-foreground">${r.itemCodeSnapshot}</p>`},{title:"Product Dimension",render:r=>html`${resolveDisplaySpecification(r,products)}<p class="text-xs">Current Thickness ${r.thicknessMm} mm · Bundle Range ${r.minPcsPerBundle} - ${r.maxPcsPerBundle} PCS</p>`},{title:"Length (mm)",render:r=>r.lengthMm},{title:"Sales Order Qty (PCS)",render:r=>r.orderedQuantity??"-"},{title:"Remaining to Plan (PCS)",render:r=>r.remaining??"-"},{title:editable?"Qty to Plan (PCS)":"Planned Qty (PCS)",render:r=>editable?html`<input class="input w-28" type="number" min="1" max="${r.remaining??65535}" value="${r.plannedQty}" aria-label="Qty to Plan ${r.itemCodeSnapshot}" data-qty="${r.id}" ${r.checked===false?"disabled":""}>`:r.plannedQty},{title:"Action",render:r=>editable?html`<button class="btn" data-variant="destructive" data-remove-source="${r.id}">Delete Row</button>`:"-"}]});
    return paginated ? html`<div data-source-order="${orderId}">${markup}</div>` : markup;
  }
  function changeSourcePage(orderId, patch) {
    const expanded = [...el.querySelectorAll("#planning-body details")].map(detail => detail.open);
    const toggleLabel = el.querySelector("#toggle-so").textContent;
    sourcePagination.set(orderId, { ...sourcePagination.get(orderId), ...patch });
    render();
    el.querySelectorAll("#planning-body details").forEach((detail, index) => { detail.open = expanded[index]; });
    el.querySelector("#toggle-so").textContent = toggleLabel;
  }
  function installLaneSelectors(body) {
    if (!bundleResult) return;
    const groups = new Map();
    for (const { line, bundleCount, pcsPerBundle } of bundleResult.groups) {
      const key = productKeyOf(line);
      if (!groups.has(key)) {
        const product = products.find(row => row.id === key);
        groups.set(key, { key, code: product?.code ?? key, name: line.productNameSnapshot, bundles: 0, requiredMm: 0 });
      }
      const group = groups.get(key);
      group.bundles += bundleCount;
      group.requiredMm += bundleCount * pcsPerBundle * line.lengthMm;
    }
    const assigned = selectedLanes();
    const assignedById = new Map(assigned.map(lane => [lane.id, lane]));
    const rows = [...groups.values()].flatMap(group => {
      const groupLanes = assigned.filter(lane => lane.productKey === group.key);
      if (!groupLanes.length) return [{ group, lane: null, isFirst: true }];
      return groupLanes.map((lane, index) => ({ group, lane, isFirst: index === 0 }));
    });
    const host = document.createElement("div");
    host.className = "my-4 min-w-0";
    host.innerHTML = table({ rows, columns: [
      { title: "Product", render: row => row.isFirst ? html`<strong>${row.group.name ?? row.group.code}</strong><p class="text-xs text-muted-foreground">${row.group.code}</p>` : "" },
      { title: "Bundles", render: row => row.isFirst ? row.group.bundles : "" },
      { title: "Required (m)", render: row => row.isFirst ? formatPlanningMeters(row.group.requiredMm) : "" },
      { title: "Lane", render: row => row.lane ? html`<span class="font-medium whitespace-nowrap">Lane ${laneLabel(row.lane.laneCode)}</span>` : "-" },
      { title: "Cement Type *", render: row => {
        if (!row.lane) return "—";
        const label = laneLabel(row.lane.laneCode);
        const setting = normalizeLaneSetting(row.lane, settingsFor(row.lane));
        return html`<div data-lane-setting-row="${row.lane.id}">
          <select class="select h-9 w-full min-w-28" data-lane-cement-type="${row.lane.id}" aria-label="Cement type for lane ${label}" required>
            <option value="" ${setting.cementType ? "" : "selected"}>Cement type</option>
            ${laneCementTypes.map(type => html`<option value="${type}" ${type === setting.cementType ? "selected" : ""}>${type}</option>`)}
          </select>
          <p class="mt-1 text-xs text-destructive hidden" data-lane-error="cementType" data-lane-error-for="${row.lane.id}" role="alert"></p>
        </div>`;
      } },
      { title: "Customization", render: row => {
        if (!row.lane) return "—";
        const label = laneLabel(row.lane.laneCode);
        const setting = normalizeLaneSetting(row.lane, settingsFor(row.lane));
        return html`<div data-lane-setting-row="${row.lane.id}"><input type="text" class="input h-9 w-full min-w-36" data-lane-customisation="${row.lane.id}" aria-label="Customization for lane ${label}" placeholder="Customization" value="${setting.customisation ?? ""}"></div>`;
      } },
      { title: "Packing Instruction", render: row => {
        if (!row.lane) return "—";
        const label = laneLabel(row.lane.laneCode);
        const setting = normalizeLaneSetting(row.lane, settingsFor(row.lane));
        const options = lanePackingInstructionOptions();
        return html`<div data-lane-setting-row="${row.lane.id}"><select class="select h-9 w-full min-w-44" data-lane-packing-instruction="${row.lane.id}" aria-label="Packing instruction for lane ${label}">
          ${options.map(option => html`<option value="${option}" ${option === setting.packingInstruction ? "selected" : ""}>${lanePackingInstructionLabel(option)}</option>`)}
        </select></div>`;
      } },
      { title: "Action", render: row => row.isFirst ? html`<button class="btn" data-variant="outline" data-select-lanes="${row.group.key}" data-tour="planning-select-lanes" ${yardId && !loadingLanes ? "" : "disabled"}>Select Lanes</button>` : "" },
    ] });
    body.querySelector("#auto-lane").parentElement.after(host);
    const saveLaneSetting = (id, setting) => {
      const lane = assignedById.get(id);
      const next = normalizeLaneSetting(lane, { ...settingsFor(lane), ...setting });
      laneSettings.set(laneAssignmentKey(lane), next);
      return next;
    };
    const updateLaneError = (input, message) => {
      const row = input.closest("[data-lane-setting-row]");
      const error = row?.querySelector(`[data-lane-error="cementType"][data-lane-error-for="${input.dataset.laneCementType}"]`);
      if (error) {
        error.textContent = message;
        error.classList.toggle("hidden", !message);
      }
      input.classList.toggle("border-destructive", Boolean(message));
      input.setAttribute("aria-invalid", message ? "true" : "false");
    };
    host.querySelectorAll("[data-lane-customisation]").forEach(input => {
      input.oninput = () => saveLaneSetting(input.dataset.laneCustomisation, { customisation: input.value });
    });
    host.querySelectorAll("[data-lane-cement-type]").forEach(input => {
      input.onchange = () => {
        const next = saveLaneSetting(input.dataset.laneCementType, { cementType: input.value || null });
        updateLaneError(input, laneCementTypes.includes(next.cementType) ? "" : "Select OPC or GGBS.");
      };
      updateLaneError(input, laneCementTypes.includes(settingsFor(assignedById.get(input.dataset.laneCementType)).cementType) ? "" : "Select OPC or GGBS.");
    });
    host.querySelectorAll("[data-lane-packing-instruction]").forEach(input => {
      input.onchange = () => saveLaneSetting(input.dataset.lanePackingInstruction, { packingInstruction: input.value });
    });
    host.querySelectorAll("[data-select-lanes]").forEach(button => button.onclick = () => {
      const group = groups.get(button.dataset.selectLanes);
      const pending = new Set(assigned.filter(lane => lane.productKey === group.key).map(lane => lane.id));
      const outside = laneAssignments.size - pending.size;
      modal = openModal({
        title: `Select Lanes for ${group.name ?? group.code}`,
        size: "lg",
        body: html`<p class="font-semibold">${group.code} · ${selectedYardCode()} · ${dueDate} · ${shift === "NIGHT" ? "Night" : "Day"}</p>
          <p>Assign one Product ID per lane for this date and shift.</p>
          <p data-pending-count class="my-3">${pending.size} selected</p>
          <p class="text-destructive mb-3" role="alert" data-lane-limit></p>
          ${laneOptions.length ? "" : html`<p>No lanes available</p>`}
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">${laneOptions.map(lane => {
            const otherProduct = laneAssignments.get(lane.id);
            const reason = lane.occupied ? (lane.reservedByDraft && !lane.reservedByProcessed ? "Reserved (Draft)" : "Used this shift")
              : lane.status === "CONFIGURED" && lane.capacityMm === 0 ? "No capacity"
              : lane.ready === false ? "Not ready"
              : otherProduct != null && otherProduct !== group.key ? `Assigned to ${groups.get(otherProduct)?.name ?? otherProduct}`
              : lane.capacityMm <= lane.otherUsedMm ? "Full" : "";
            const ref = lane.occupiedBy?.code ? ` · ${lane.occupiedBy.code}` : "";
            return html`<label class="border rounded-lg p-3 flex flex-col gap-2 ${reason ? "bg-muted/40 border-dashed" : ""}" title="${(reason || "Available") + ref}">
              <input type="checkbox" data-pending-lane="${lane.id}" data-tour="planning-lane-${lane.laneCode}" ${pending.has(lane.id) ? "checked" : ""} ${reason ? "disabled" : ""}>
              <strong>${laneLabel(lane.laneCode)}</strong>
              ${reason ? "" : html`<span class="text-xs">Available ${formatPlanningMeters(lane.capacityMm - lane.otherUsedMm)} m</span>`}
              <span class="text-xs">Capacity ${formatPlanningMeters(lane.capacityMm)} m</span>
              <span class="badge" data-variant="secondary">${reason ? reason : "Available"}</span>
            </label>`;
          })}</div>`,
        footer: html`<button class="btn" data-variant="outline" data-cancel>Cancel</button><button class="btn" data-apply data-tour="planning-apply-lanes">Apply</button>`,
      });
      const laneLimit = modal.body.querySelector("[data-lane-limit]");
      const count = modal.body.querySelector("[data-pending-count]");
      modal.body.querySelectorAll("[data-pending-lane]").forEach(input => input.onchange = () => {
        if (input.checked && outside + pending.size >= 100) {
          input.checked = false;
          laneLimit.textContent = "Select up to 100 lanes across all groups.";
          return;
        }
        laneLimit.textContent = "";
        if (input.checked) pending.add(input.dataset.pendingLane);
        else pending.delete(input.dataset.pendingLane);
        count.textContent = `${pending.size} selected`;
      });
      modal.footer.querySelector("[data-cancel]").onclick = () => modal.close();
      modal.footer.querySelector("[data-apply]").onclick = () => {
        for (const [id, key] of laneAssignments) if (key === group.key) laneAssignments.delete(id);
        for (const id of pending) laneAssignments.set(id, group.key);
        sources = sources.filter(source => source.sourceType !== "EXTRA");
        bundleResult = processAutoBundles(sources.filter(source => source.checked !== false).map(sourceLine));
        allocation = null;
        modal.close();
        render();
        emit("planning:lanes-selected");
      };
    });
    const extras=sources.filter(s=>s.sourceType==="EXTRA");
    if(extras.length){const extraHost=document.createElement("div");extraHost.innerHTML=card("Extra Items",table({rows:extras,columns:[{title:"Lane",render:r=>laneLabel(allocation?.lanes.find(l=>l.id===r.laneId)?.laneCode)},{title:"Product / Item Code",render:r=>html`${r.productNameSnapshot}<p>${r.itemCodeSnapshot}</p>`},{title:"Product Dimension",render:r=>resolveDisplaySpecification(r,products)},{title:"Length (mm)",render:r=>r.lengthMm},{title:"Bundles",render:()=>1},{title:"PCS / Bundle",render:r=>r.plannedQty},{title:"Used (m)",render:r=>formatPlanningMeters(r.lengthMm*r.plannedQty)},{title:"Action",render:r=>html`<button class="btn" data-variant="destructive" data-remove-extra="${r.id}">Delete</button>`}]}));body.append(extraHost);extraHost.querySelectorAll("[data-remove-extra]").forEach(b=>b.onclick=()=>{const source=sources.find(s=>s.id===b.dataset.removeExtra),lane=allocation?.lanes.find(l=>l.id===source.laneId);if(lane){lane.bundles=lane.bundles.filter(b=>b.line.id!==source.id);lane.usedMm-=source.plannedQty*source.lengthMm;lane.balanceMm+=source.plannedQty*source.lengthMm;bundleResult.totalBundles--;bundleResult.totalPcs-=source.plannedQty;}sources=sources.filter(s=>s.id!==source.id);render();});}
  }
  function render(){if(disposed)return;const title=planningTitle();document.title=`${title} | JOE Green`;const regular=sources.filter(s=>s.sourceType!=="EXTRA"&&s.checked!==false),total=sources.filter(s=>s.checked!==false).reduce((n,s)=>n+s.plannedQty,0);
    el.innerHTML=html`${pageTitle({title,backUrl:back})}<div class="p-4 lg:px-6 flex flex-col gap-4 min-w-0">${steps({items:["Select Sources","Auto Bundle","Auto Lane","Summary"].map(title=>({title})),current:step})}${requiresReset?html`<div class="alert" data-variant="destructive"><h2>Draft data has changed</h2><p>Saved lane availability has changed. Recalculate bundles before processing.</p><p><strong>Cleared:</strong> Auto Bundle, Auto Lane, Summary calculations and Extra items.</p><p><strong>Kept:</strong> Selected sources, requested quantities, production due date and Yard.</p><button class="btn" id="reset-calculations">Reset calculations</button></div>`:""}${!requiresReset&&issues.length?html`<div class="alert"><h3>Review Draft Sources</h3><ul class="list-disc pl-5">${issues.map(issue=>html`<li>${issue.message}</li>`)}</ul></div>`:""}<div id="planning-body" class="min-w-0 flex flex-col gap-6"></div><p id="planning-error" role="alert" class="text-destructive"></p><footer class="flex flex-wrap items-center justify-between gap-4 border-t pt-4"><p>Sales Orders <strong>${selectedOrders.length}</strong> · Sources <strong>${sources.length}</strong> · Total PCS <strong>${total}</strong> · Bundles <strong>${bundleResult?.totalBundles??"—"}</strong></p><div class="flex flex-wrap items-center gap-2"><span id="draft-status" class="text-sm text-muted-foreground" aria-live="polite">${draftStatus}</span><button class="btn" data-variant="outline" id="save-draft" data-tour="planning-save-draft" ${requiresReset||slotLocked?"disabled":""}>Save Draft</button><button class="btn" data-variant="outline" id="previous" ${step===0?"disabled":""}>BACK</button>${step<3?html`<button class="btn" id="next" data-tour="planning-next">NEXT</button>`:html`<button class="btn" id="submit-plan" data-tour="planning-submit">SUBMIT</button>`}</div></footer></div>`;
    const body=el.querySelector("#planning-body");body.inert=requiresReset;
    if(step===0){body.innerHTML=html`${card("Planning Information",html`<div class="grid grid-cols-1 md:grid-cols-3 gap-3"><div class="field min-w-0"><label for="selection-date">Production Due Date *</label><input id="selection-date" data-tour="planning-date" class="input w-full min-w-0" type="date" value="${dueDate}" required></div><div class="field min-w-0"><label for="planning-shift">Shift *</label><select class="select w-full min-w-0" id="planning-shift" data-tour="planning-shift" required><option value="DAY" ${shift==="DAY"?"selected":""}>Day</option><option value="NIGHT" ${shift==="NIGHT"?"selected":""}>Night</option></select></div><div class="field min-w-0"><label for="yard">Yard *</label><input class="input mb-2 w-full" id="yard-search" aria-label="Search yard" placeholder="Search yard" hidden><select class="select w-full" id="yard" data-tour="planning-yard" ${!dueDate||!shift?"disabled":""}><option value="">Select yard</option>${yards.map(y=>html`<option value="${y.id}" ${yardId===y.id?"selected":""}>${y.code} - ${y.name}</option>`)}</select></div></div>${slotMessage?html`<p class="mt-2 text-sm ${slotLocked?"text-destructive":"text-muted-foreground"}">${slotMessage}</p>`:""}<div class="flex flex-wrap gap-2 mt-4"><button class="btn" data-picker="NORMAL" data-tour="planning-pick-so" ${selectedOrders.length>=20||!yardId||slotLocked?"disabled":""}>+ Select Sales Orders</button><button class="btn" data-variant="outline" data-picker="URGENT" ${selectedOrders.length>=20||!yardId||slotLocked?"disabled":""}>Select Urgent Sales Orders</button></div>`)}${card("Selected Sales Orders",html`<div class="flex justify-between gap-2 mb-3"><span class="badge" data-variant="secondary">${selectedOrders.length} SO</span><div class="flex flex-wrap gap-2"><button class="btn" data-variant="outline" id="toggle-so">Collapse All</button><button class="btn" data-variant="destructive" id="clear-so" title="Remove all selected SOs and their requested quantities">Clear All Sales Orders</button></div></div>${html`${selectedOrders.map(orderId=>{const orderSources=sources.filter(s=>s.sourceType==="SO"&&s.OrderId===orderId),first=orderSources[0];return html`<details class="border rounded-lg p-3 mb-3" open><summary class="cursor-pointer font-semibold">${first?.orderCode??orderId} / Customer PO: ${first?.customerPoNumber??"-"}<span class="ml-3 text-xs">${orderSources.filter(s=>s.checked!==false).length} lines selected</span></summary><div class="flex flex-wrap gap-2 my-3"><button class="btn" data-variant="outline" data-refresh-order="${orderId}">Refresh Lines</button><button class="btn" data-variant="destructive" data-remove-order="${orderId}">Remove SO</button></div>${dl([["Project",first?.Project?.name??"-"],["Project Code",first?.Project?.code??"-"],["Customer",first?.Customer?.company??"-"],["Customer Code",first?.Customer?.code??"-"],["Delivery Period",first?.deliveryStartDate?`${formatDate(first.deliveryStartDate)}${first.deliveryEndDate&&first.deliveryEndDate!==first.deliveryStartDate?` – ${formatDate(first.deliveryEndDate)}`:""}`:"-"]])}${sourceTable(orderSources)}</details>`;})}`}`)}${card("Product Without Sales Order",html`<button class="btn mb-3" data-variant="outline" id="add-product">Add Product</button>${sourceTable(sources.filter(s=>s.sourceType==="WITHOUT_SO"),true,"without-so")}`)}`;
      body.querySelectorAll("[data-source-order]").forEach(container => {
        container.onclick = event => {
          const button = event.target.closest("[data-page]");
          if (button && !button.disabled) changeSourcePage(container.dataset.sourceOrder, { page: Number(button.dataset.page) });
        };
        container.onchange = event => {
          if (!event.target.matches("[data-table-page-size]")) return;
          event.stopPropagation();
          changeSourcePage(container.dataset.sourceOrder, { page: 1, pageSize: Number(event.target.value) });
        };
      });
      const yardSearch=body.querySelector("#yard-search"),yardSelectEl=body.querySelector("#yard");
      if(yardSearch&&yardSelectEl){
        yardSearch.oninput=e=>{const term=e.target.value.toLowerCase();for(const option of yardSelectEl.options)option.hidden=!!option.value&&!option.textContent.toLowerCase().includes(term);};
        searchSelect(yardSelectEl,{placeholder:"Select yard",searchLabel:"Search yard",debounce:0,onSearch:term=>{yardSearch.value=term;yardSearch.dispatchEvent(new Event("input",{bubbles:true}));}});
      }
      const confirmComboChange = async () => {
        if (!hasPlanData()) return true;
        return await confirm({ title:"Change planning slot?", description:"Changing Production Due Date, Shift or Yard clears lane allocation and bundle results. Saved draft allocation is kept until a new save succeeds.", action:"Change slot", cancel:"Keep current" });
      };
      const applyComboChange = async (patch) => {
        const prev = { dueDate, shift, yardId };
        const next = { dueDate, shift, yardId, ...patch };
        if (next.dueDate === prev.dueDate && next.shift === prev.shift && next.yardId === prev.yardId) return;
        if (!(await confirmComboChange())) { render(); return; }
        dueDate = next.dueDate; shift = next.shift; yardId = next.yardId;
        laneSettings.clear();
        // keep sources but invalidate calculations; when date changes, sources remain but user may need to refresh; keep as-is to avoid losing input
        invalidate();
        render();
        await loadLaneOptions();
        await checkSlot();
        render();
        if (shift !== prev.shift) emit("planning:shift-selected", { shift });
      };
      body.querySelector("#planning-shift").onchange = async event => { await applyComboChange({ shift: event.target.value }); };
      body.querySelector("#selection-date").onchange = async event => { await applyComboChange({ dueDate: event.target.value }); };
      body.querySelector("#yard").onchange = async event => { await applyComboChange({ yardId: event.target.value }); };
      body.querySelectorAll("[data-picker]").forEach(b=>b.onclick=async()=>{ if(!dueDate||!shift||!yardId){toast("error","Incomplete slot","Select Production Due Date, Shift and Yard first.");return;} await checkSlot(); if(slotLocked||slotState==="ERROR"||slotState==="CONFLICT"){render();return;} pickOrders(b.dataset.picker); });body.querySelector("#add-product").onclick=async()=>{ if(!dueDate||!shift||!yardId){toast("error","Incomplete slot","Select Production Due Date, Shift and Yard first.");return;} await checkSlot(); if(slotLocked||slotState==="ERROR"||slotState==="CONFLICT"){render();return;} addProduct(); };body.querySelector("#toggle-so").onclick=e=>{const expanded=e.target.textContent==="Expand All";body.querySelectorAll("details").forEach(d=>d.open=expanded);e.target.textContent=expanded?"Collapse All":"Expand All";};body.querySelector("#clear-so").onclick=async()=>{if(await confirm({title:"Clear Selected Sales Orders?",description:"Remove all selected SOs and their requested quantities?",action:"Clear All SO"})){sources=sources.filter(s=>s.sourceType!=="SO");selectedOrders=[];invalidate();render();}};
      body.querySelectorAll("[data-check-source]").forEach(input=>input.onchange=()=>{sources.find(s=>s.id===input.dataset.checkSource).checked=input.checked;invalidate();render();});body.querySelectorAll("[data-refresh-order]").forEach(b=>b.onclick=async()=>{try{const lines=await api.productionPlannings.salesOrderLines(Number(b.dataset.refreshOrder));for(const source of sources.filter(s=>s.OrderId===Number(b.dataset.refreshOrder))){const current=lines.find(l=>l.id===source.OrderItemId);source.sourceUnavailable=!current;if(current){source.remaining=current.qtyRemainingToPlan;source.orderedQuantity=current.quantity;source.displaySpecification=resolveDisplaySpecification(current);}}invalidate();render();}catch(err){toast("error","Unable to load order lines",err.message);}});body.querySelectorAll("[data-remove-order]").forEach(b=>b.onclick=async()=>{if(await confirm({title:"Remove Sales Order?",description:"Remove this Sales Order and its requested quantities?",action:"Remove SO"})){sources=sources.filter(s=>s.OrderId!==Number(b.dataset.removeOrder));selectedOrders=selectedOrders.filter(id=>id!==Number(b.dataset.removeOrder));invalidate();render();}});body.querySelectorAll("[data-qty]").forEach(input=>input.oninput=()=>{sources.find(s=>s.id===input.dataset.qty).plannedQty=Number(input.value);invalidate();el.querySelector("#planning-error").textContent=sourceError();});body.querySelectorAll("[data-remove-source]").forEach(b=>b.onclick=()=>{sources=sources.filter(s=>s.id!==b.dataset.removeSource);selectedOrders=[...new Set(sources.filter(s=>s.sourceType==="SO").map(s=>s.OrderId))];invalidate();render();});
    }else if(step===1){body.innerHTML=html`${card("Planning Information",dl([["Production Due Date",dueDate],["Shift",shift==="NIGHT"?"Night":"Day"],["Yard",yards.some(y=>y.id===yardId)?`${yards.find(y=>y.id===yardId).code} - ${yards.find(y=>y.id===yardId).name}`:"Unavailable"]]))}${card("Auto Bundle",html`<button class="btn mb-4" id="auto-bundle" data-tour="planning-auto-bundle">Process Auto Bundle</button>${renderAutoBundleResults(bundleResult)}`)}`;body.querySelector("#auto-bundle").onclick=()=>{try{const error=sourceError();if(error)throw new Error(error);bundleResult=processAutoBundles(regular.map(sourceLine));allocation=null;render();emit("planning:bundled");}catch(err){el.querySelector("#planning-error").textContent=err.message;}};
    }else if(step===2){body.innerHTML=html`${card("Auto Lane",html`<div class="mb-4 rounded border p-3 text-sm"><p><strong>Production Due Date:</strong> ${dueDate} · <strong>Shift:</strong> ${shift==="NIGHT"?"Night":"Day"} · <strong>Yard:</strong> ${yards.some(y=>y.id===yardId)?`${yards.find(y=>y.id===yardId).code} - ${yards.find(y=>y.id===yardId).name}`:"Unavailable"}</p></div><div class="flex flex-wrap gap-2 mb-4"><button class="btn" data-variant="outline" id="reset-lanes">Reset</button><button class="btn" id="auto-lane" data-tour="planning-auto-lane" ${loadingLanes||!yardId||slotLocked?"disabled":""}>Process Auto Lane</button></div>`)}${card("Lane Visualization",allocation?html`<p class="mb-3">${allocation.unallocated.length?"Incomplete":"All Bundles Allocated"}</p><h3 class="font-semibold mb-3">Lane Configuration</h3>${table({rows:allocation.lanes,columns:[{title:"Lane",render:r=>laneLabel(r.laneCode)},{title:"Product",render:r=>{const product=products.find(p=>p.id===r.productKey);return product?html`<strong>${product.name}</strong><p class="text-xs text-muted-foreground">${product.code}</p>`:(r.productKey??"—");}},{title:"Capacity (m)",render:r=>formatPlanningMeters(r.capacityMm)},{title:"Other plans (m)",render:r=>formatPlanningMeters(r.otherUsedMm)},{title:"Bundles",render:r=>r.bundles.length},{title:"PCS",render:r=>r.bundles.reduce((n,b)=>n+b.pcsPerBundle,0)},{title:"This plan (m)",render:r=>formatPlanningMeters(r.usedMm)},{title:"Balance (m)",render:r=>html`<span class="${r.balanceMm<0?"text-destructive":""}">${formatPlanningMeters(r.balanceMm)}</span>`}]})}${allocation.unallocated.length?html`<div class="alert mt-4" data-variant="destructive">${allocation.unallocated.length} bundle(s) unallocated<button class="btn mt-2" id="reduce">Reduce Plan Qty to Fit</button></div>`:""}<h3 class="font-semibold mt-5 mb-3">Lane Usage</h3><div class="grid grid-cols-1 lg:grid-cols-2 gap-4">${allocation.lanes.map(l=>html`<div
      class="border rounded-lg p-3 ${reportLane === (l.BcResourceId ?? l.id) ? "border-primary" : ""}"
      data-allocation-lane="${l.BcResourceId ?? l.id}" tabindex="-1"><strong>${laneLabel(l.laneCode)}</strong>${(()=>{const product=products.find(p=>p.id===l.productKey);return product?html`<p class="text-xs text-muted-foreground">${product.name} · ${product.code}</p>`:"";})()}<p>${formatPlanningMeters(l.otherUsedMm)} m other plans + ${formatPlanningMeters(l.usedMm)} / ${formatPlanningMeters(l.capacityMm)} m</p><div class="flex h-6 w-full overflow-hidden rounded bg-muted" role="img" aria-label="Lane ${laneLabel(l.laneCode)} usage"><span class="bg-muted-foreground/50" title="Other plans" style="width:${(l.otherUsedMm??0)/(l.capacityMm||1)*100}%"></span>${l.bundles.map(b=>html`<span class="${b.line.sourceType==="EXTRA"?"opacity-60 border border-dashed":""}" style="width:${b.usedMm/(l.capacityMm||1)*100}%;background:var(--chart-${sourceColorIndex(b.line.id)})" title="${b.line.orderCode??(b.line.sourceType==="EXTRA"?"Extra":"Product Without SO")} / ${b.line.itemCodeSnapshot??b.line.itemCode} / ${b.line.lengthMm} mm / ${b.pcsPerBundle} PCS / ${formatPlanningMeters(b.usedMm)} m"></span>`)}</div><p>Balance: ${formatPlanningMeters(l.balanceMm)} m · ${l.bundles.length} bundles / ${l.bundles.reduce((n,b)=>n+b.pcsPerBundle,0)} PCS</p>${l.bundles.some(b=>b.line.sourceType==="EXTRA")?html`<p class="text-xs">Regular: ${formatPlanningMeters(l.bundles.filter(b=>b.line.sourceType!=="EXTRA").reduce((n,b)=>n+b.usedMm,0))} m / Extra: ${formatPlanningMeters(l.bundles.filter(b=>b.line.sourceType==="EXTRA").reduce((n,b)=>n+b.usedMm,0))} m</p>`:""}${l.bundles.length&&l.balanceMm>0?html`<button class="btn mt-3" data-extra="${l.id}">+ Add Extra</button>`:""}</div>`)}</div>`:html`<p>No lane allocation results</p>`)}`;
      const legend=document.createElement("details");legend.innerHTML=html`<summary class="font-semibold cursor-pointer">Source Lines</summary><ul class="flex flex-col gap-2 mt-3">${sources.filter(s=>s.checked!==false).map(s=>html`<li class="flex gap-2 items-center text-sm"><span class="size-3 shrink-0 rounded" style="background:var(--chart-${sourceColorIndex(s.id)})"></span>${s.orderCode??(s.sourceType==="EXTRA"?"Extra":"Product Without SO")} / ${s.itemCodeSnapshot}</li>`)}</ul>`;body.append(legend);installLaneSelectors(body);body.querySelector("#auto-lane").onclick=()=>{try{if(!bundleResult)throw new Error("Bundle results are no longer available");if(!yardId||!laneAssignments.size)throw new Error("Review the selected Yard and lanes");allocation=allocateLanes(bundleResult,selectedLanes());/* PRD-04: selection order */render();emit("planning:allocated");}catch(err){el.querySelector("#planning-error").textContent=err.message;}};body.querySelector("#reset-lanes").onclick=()=>{allocation=null;sources=sources.filter(s=>s.sourceType!=="EXTRA");if(bundleResult)bundleResult=processAutoBundles(sources.filter(s=>s.checked!==false).map(sourceLine));render();};body.querySelectorAll("[data-extra]").forEach(b=>b.onclick=()=>addProduct(allocation.lanes.find(l=>l.id===b.dataset.extra)));body.querySelector("#reduce")?.addEventListener("click",()=>{const allocated=new Map();allocation.lanes.flatMap(l=>l.bundles).forEach(b=>allocated.set(b.line.id,(allocated.get(b.line.id)??0)+b.pcsPerBundle));const reduction=openModal({title:"Reduce Plan Qty to Fit",size:"lg",body:table({rows:sources,columns:[{title:"Source / Item",render:r=>r.itemCodeSnapshot},{title:"Current Qty (PCS)",render:r=>r.plannedQty},{title:"New Qty (PCS)",render:r=>html`${allocated.get(r.id)??0}${!allocated.get(r.id)?html`<span class="badge ml-1" data-variant="outline">Excluded on Apply</span>`:""}`},{title:"Reduction (PCS)",render:r=>r.plannedQty-(allocated.get(r.id)??0)}]}),footer:html`<button class="btn" data-variant="outline" data-cancel>Cancel</button><button class="btn" data-apply data-tour="planning-apply-lanes">Apply</button>`});reduction.footer.querySelector("[data-cancel]").onclick=()=>reduction.close();reduction.footer.querySelector("[data-apply]").onclick=()=>{sources=sources.map(s=>({...s,plannedQty:allocated.get(s.id)??0})).filter(s=>s.plannedQty>0);
        const remainingProducts = new Set(sources.map(productKeyOf));
        for (const [id, key] of laneAssignments) if (!remainingProducts.has(key)) laneAssignments.delete(id);
        bundleResult=processAutoBundles(sources.map(sourceLine));allocation=allocateLanes(bundleResult,selectedLanes());/* PRD-04: selection order */reduction.close();render();};});
    }else{const active=sources.filter(s=>s.checked!==false),volumeSummary=summarizeConcreteVolume(active.map(planningVolumeLine),true),volume=volumeSummary.totalM3,regularVolume=summarizeConcreteVolume(active.filter(s=>s.sourceType!=="EXTRA").map(planningVolumeLine),true),extraVolume=summarizeConcreteVolume(active.filter(s=>s.sourceType==="EXTRA").map(planningVolumeLine),true);body.innerHTML=html`${card("Planning Information",dl([["Production Due Date",dueDate],["Shift",shift==="NIGHT"?"Night":"Day"],["Yard",yards.some(y=>y.id===yardId)?`${yards.find(y=>y.id===yardId).code} - ${yards.find(y=>y.id===yardId).name}`:"Unavailable"],["Selected Lanes",allocation?html`<div class="flex flex-wrap gap-1">${allocation.lanes.map(l=>html`<span class="badge" data-variant="secondary">${laneLabel(l.laneCode)}</span>`)}</div>`:"Unavailable"]]))}${card("Plan Totals",html`<p class="mb-3"><span class="badge" data-variant="outline">Regular Bundles Allocated: ${allocation?.lanes.flatMap(l=>l.bundles).filter(b=>b.line.sourceType!=="EXTRA").length??0} / ${bundleResult?.groups.reduce((n,g)=>n+g.bundleCount,0)??0}</span></p>${dl([["Total PCS",total],["Total Bundles",bundleResult?.totalBundles??0],["Total Panel Length (m)",formatPlanningMeters(sources.reduce((n,s)=>n+s.plannedQty*s.lengthMm,0))],["Concrete Volume (m³)",volumeSummary.availableM3==null?"Not calculated":html`${formatPlanningVolume(volumeSummary.availableM3)}${volumeSummary.unavailableLines?html`<span class="badge ml-2" data-variant="outline">Partial</span>`:""}`]])}${extraVolume.rows.length?html`<div class="grid sm:grid-cols-2 gap-2 mt-4 text-xs text-muted-foreground"><p>PCS: ${active.filter(s=>s.sourceType!=="EXTRA").reduce((n,s)=>n+s.plannedQty,0)} regular (+ ${active.filter(s=>s.sourceType==="EXTRA").reduce((n,s)=>n+s.plannedQty,0)} extra)</p><p>Bundles: ${bundleResult?.groups.reduce((n,g)=>n+g.bundleCount,0)??0} regular (+ ${extraVolume.rows.length} extra)</p><p>Panel Length: ${formatPlanningMeters(active.filter(s=>s.sourceType!=="EXTRA").reduce((n,s)=>n+s.plannedQty*s.lengthMm,0))} m regular (+ ${formatPlanningMeters(active.filter(s=>s.sourceType==="EXTRA").reduce((n,s)=>n+s.plannedQty*s.lengthMm,0))} m extra)</p><p>Concrete Volume: ${formatPlanningVolume(regularVolume.availableM3)} m³ regular (+ ${formatPlanningVolume(extraVolume.availableM3)} m³ extra)</p></div>`:""}`)}${volume==null?html`<div class="alert" data-variant="destructive"><h3>Concrete volume needs confirmation</h3><p>${volumeSummary.unavailableLines} sources need confirmed density or complete volume data. For missing densities, planning uses the fallback under Panel Types → Planning defaults. You can save a Draft. Complete and confirm the required product data before processing.</p></div>`:""}${card("Selected Sources",renderSelectedSources(regularVolume))}${extraVolume.rows.length?card("Extra Items",renderSummaryExtraItems(extraVolume,allocation?.lanes??[],selectedYardCode())):""}`;body.querySelectorAll("[data-packing-source]").forEach(input => {
      const packed = sources.find(source => source.id === input.dataset.packingSource); if (packed && !packed.packingInstruction?.trim()) packed.packingInstruction = input.value;
      input.onchange = () => { sources.find(source => source.id === input.dataset.packingSource).packingInstruction = input.value; };
    });
    el.querySelector("#submit-plan").disabled=!allocation||allocation.unallocated.length>0||slotLocked;el.querySelector("#submit-plan").onclick=()=>{modal=openModal({title:"Confirm Production Planning",dismissible:false,body:html`<div class="flex flex-col gap-4"><p><strong>Save Draft:</strong> Save the plan for further review or editing. Sales Order quantities remain available for planning.</p><p><strong>Process Planning:</strong> Confirm the plan and allocate the selected Sales Order quantities to production. Once processed, the plan cannot be edited or deleted.</p><p class="text-sm text-muted-foreground">Lanes: ${(allocation?.lanes?.length ?? 0)} · Total PCS: ${total} · Bundles: ${bundleResult?.totalBundles ?? 0}</p>${volume==null?html`<div class="alert">Complete and confirm the required product data before processing. You can save this plan as a Draft.</div>`:""}</div>`,footer:html`<button class="btn" data-variant="outline" data-cancel>Cancel</button><button class="btn" data-variant="outline" data-draft>Save Draft</button><button class="btn" data-process data-tour="planning-process" ${volume==null?"disabled":""}>Process Planning</button>`});modal.footer.querySelector("[data-cancel]").onclick=()=>{if(!busy)modal.close();};modal.footer.querySelector("[data-draft]").onclick=()=>save("DRAFT");modal.footer.querySelector("[data-process]").onclick=event=>{const btn=event.currentTarget;btn.disabled=true;save("PROCESSED");};};}
    el.querySelector("#previous").onclick=()=>{if(step>0){step--;render();}};el.querySelector("#save-draft").onclick=()=>saveDraftInPlace(false);el.querySelector("#next")?.addEventListener("click",()=>{const error=step===0?sourceError():step===1&&!bundleResult?"Planning sources are not ready":step===2&&(!allocation||allocation.unallocated.length)?"Planning results are not ready":step===2?laneSettingsError((allocation?.lanes??selectedLanes()).map(lane=>({ cementType: settingsFor(lane).cementType }))):"";if(error){el.querySelector("#planning-error").textContent=error;return;}step++;render();emit("planning:step", { step });});el.querySelector("#reset-calculations")?.addEventListener("click",()=>{requiresReset=false;sources=sources.filter(s=>s.sourceType!=="EXTRA");invalidate();render();});
  }
  async function pickOrders(mode) {
    let page=1,pending=new Map(),search="",timer,readToken=0,records=[],meta={page:1,pageSize:10,total:0},reading=false,adding=false,readError="";
    const picker=modal=openModal({title:mode==="URGENT"?"Select Urgent Sales Orders":"Select Sales Orders",size:"xl",body:html`<div class="alert"><p>Delivery starts ${mode==="URGENT"?"after":"on or before"} <strong>${formatDate(dueDate)}</strong></p><p>${mode==="URGENT"?"Select urgent orders for earlier production.":"Select outstanding orders to include in this planning."}</p></div><input class="input w-full my-3" id="order-search" data-tour="planning-so-search" maxlength="150" placeholder="Search Order ID or Customer PO"><p class="text-right mb-3">Available slots: ${20-selectedOrders.length}</p><div id="candidates" class="min-w-0"></div>`,footer:html`<div class="flex-1"><p id="selected-count">0 sales order(s) selected</p><p id="selected-total">Total after adding: ${selectedOrders.length} / 20</p></div><button class="btn" data-variant="destructive" data-clear>Clear Selection</button><button class="btn" data-variant="outline" data-cancel>Cancel</button><button class="btn" data-add data-tour="planning-so-add" disabled>Add Selected</button>`});
    const target=picker.body.querySelector("#candidates"),add=picker.footer.querySelector("[data-add]");
    function renderCandidates(){
      if(!picker.el.open||disposed)return;
      picker.footer.querySelector("#selected-count").textContent=`${pending.size} sales order(s) selected`;
      picker.footer.querySelector("#selected-total").textContent=`Total after adding: ${pending.size+selectedOrders.length} / 20`;
      add.disabled=reading||adding||pending.size===0;
      if(reading){target.innerHTML=loading();return;}
      if(readError){target.innerHTML=html`<div class="alert" data-variant="destructive"><h3>Unable to load sales orders</h3><p>${readError}</p><button class="btn" data-retry-candidates>Retry</button></div>`;target.querySelector("[data-retry-candidates]").onclick=load;return;}
      const available=records.filter(o=>!selectedOrders.includes(o.id)),unchecked=available.filter(o=>!pending.has(o.id)),fits=selectedOrders.length+pending.size+unchecked.length<=20;
      target.innerHTML=table({rows:records,meta,empty:search?"No matching sales orders":"No outstanding sales orders for this date",columns:[
        {title:available.length&&fits?html`<input type="checkbox" data-pick-all aria-label="Select all Sales Orders on this page" ${available.every(o=>pending.has(o.id))?"checked":""}>`:"",render:r=>html`<input type="checkbox" data-pick="${r.id}" data-tour="planning-so-pick-${r.id}" ${pending.has(r.id)||selectedOrders.includes(r.id)?"checked":""} ${selectedOrders.includes(r.id)||selectedOrders.length+pending.size>=20&&!pending.has(r.id)?"disabled":""} aria-label="Select ${r.orderCode}">`},
        {title:"ORDER ID",render:r=>html`<strong>${r.orderCode}</strong>${selectedOrders.includes(r.id)?html`<span class="badge ml-1" data-variant="secondary">✓ Already Added</span>`:""}`},
        {title:"CUSTOMER PO",render:r=>r.customerPoNumber||"-"},{title:"PROJECT",render:r=>html`<p class="text-xs text-muted-foreground">${r.Project?.code||"-"}</p>${r.Project?.name||"-"}`},{title:"COMPANY NAME",render:r=>r.Project?.Customer?.company||"-"},{title:"DELIVERY START DATE",render:r=>r.deliveryStartDate},
        {title:"ORDER LINES ⓘ",render:r=>r.lines.length},{title:"FULL ⓘ",render:r=>r.lines.filter(l=>l.qtyRemainingToPlan===0).length},{title:"PARTIAL ⓘ",render:r=>r.lines.filter(l=>l.qtyRemainingToPlan>0&&l.qtyProductionPlanned>0).length},{title:"NOT PLANNED ⓘ",render:r=>r.lines.filter(l=>l.qtyProductionPlanned===0).length},
      ]});
      target.querySelectorAll("[data-pick]").forEach(input=>input.onchange=()=>{const order=records.find(o=>String(o.id)===input.dataset.pick);if(input.checked){if(selectedOrders.length+pending.size>=20)return;pending.set(order.id,order);}else pending.delete(order.id);renderCandidates();});
      target.querySelector("[data-pick-all]")?.addEventListener("change",event=>{available.forEach(order=>event.target.checked?pending.set(order.id,order):pending.delete(order.id));renderCandidates();});
      target.querySelectorAll("[data-page]").forEach(button=>button.onclick=()=>{page=Number(button.dataset.page);load();});
    }
    async function load(){const token=++readToken;reading=true;readError="";renderCandidates();try{const result=await api.productionPlannings.salesOrderCandidates({productionDueDate:dueDate,selectionMode:mode,search,page,pageSize:10});if(token!==readToken||!picker.el.open||disposed)return;records=result.data;meta=result.meta;}catch(error){if(token===readToken)readError=error.message||"Sales orders unavailable";}finally{if(token===readToken){reading=false;renderCandidates();}}}
    picker.body.querySelector("#order-search").oninput=event=>{clearTimeout(timer);timer=setTimeout(()=>{search=event.target.value.trim().slice(0,150);page=1;load();},500);};
    picker.closed.then(()=>{readToken++;clearTimeout(timer);});picker.footer.querySelector("[data-cancel]").onclick=()=>picker.close();picker.footer.querySelector("[data-clear]").onclick=()=>{pending.clear();renderCandidates();};
    add.onclick=async()=>{if(reading||adding||!pending.size)return;adding=true;renderCandidates();try{
      const selected=[...pending.values()],loaded=await Promise.all(selected.map(async order=>({order,lines:await api.productionPlannings.salesOrderLines(order.id)})));
      if(!picker.el.open||disposed)return;
      for(const {order,lines} of loaded){if(selectedOrders.includes(order.id))continue;selectedOrders.push(order.id);for(const line of lines.filter(l=>l.qtyRemainingToPlan>0))sources.push({id:`so-${line.id}`,sourceType:"SO",OrderId:order.id,OrderItemId:line.id,ProductMasterId:line.ProductMasterId,itemCodeSnapshot:line.itemCode,productNameSnapshot:line.snapProductName,displaySpecification:resolveDisplaySpecification(line),lengthMm:line.lengthMm,plannedQty:line.qtyRemainingToPlan,orderedQuantity:line.quantity,remaining:line.qtyRemainingToPlan,thicknessMm:line.thicknessMm,diameterMm:line.diameterMm,widthMm:line.snapWidthMm,dryWeightPerM2:line.snapDryWeightPerM2,densityUsedKgPerM3:line.concreteDensityKgPerM3,minPcsPerBundle:line.minPcsPerBundle,maxPcsPerBundle:line.maxPcsPerBundle,orderCode:order.orderCode,customerPoNumber:order.customerPoNumber,deliveryStartDate:order.deliveryStartDate,deliveryEndDate:order.deliveryEndDate,Project:order.Project,Customer:order.Project.Customer,displayOrder:line.displayOrder});}
      invalidate();picker.close();render();emit("planning:sources-added");
    }catch(error){toast("error","Unable to load order lines",error.message||"Refresh the order or uncheck its selected lines before continuing.");}finally{adding=false;renderCandidates();}};
    await load();
  }
  function addProduct(lane){const eligible=products.filter(p=>!lane||p.id===lane.productKey&&p.minLengthMm<=lane.balanceMm);modal=openModal({title:lane?`Add Extra - ${laneLabel(lane.laneCode)}`:"Add Product",body:html`<form class="flex flex-col gap-4"><div class="field"><label>Product<input class="input w-full mb-2" name="productSearch" placeholder="Search product" aria-label="Search product"><select class="select w-full" name="product"><option value="">Select a product</option>${eligible.map(p=>html`<option value="${p.id}">${p.name} (${p.code})</option>`)}</select></label></div><div class="field"><label>Length (mm)<input class="input" type="number" name="length" placeholder="Enter panel length"></label><p class="text-xs text-muted-foreground" data-length-help></p></div><div class="field"><label>Item Code<input class="input" name="itemCode" readonly placeholder="-"></label></div><div class="field"><label>Product Dimension<input class="input" name="dimension" readonly></label></div><div class="field"><label>Qty to Plan (PCS)<input class="input" type="number" name="qty" min="1" value="1" placeholder="Enter quantity"></label></div><p role="alert" class="text-destructive"></p>${lane?html`<p class="text-sm" data-extra-preview></p>`:""}</form>`,footer:html`<button class="btn" data-variant="outline" data-cancel>Cancel</button><button class="btn" data-add disabled>Add</button>`});const form=modal.body.querySelector("form");form.oninput=form.onchange=()=>{const term=form.elements.productSearch.value.toLowerCase();for(const option of form.elements.product.options)option.hidden=!!option.value&&!option.textContent.toLowerCase().includes(term);const p=eligible.find(p=>p.id===form.elements.product.value);form.elements.itemCode.value=p?generateItemCode(p.code,form.elements.namedItem("length").value):"";form.elements.dimension.value=resolveDisplaySpecification(p,products);form.querySelector("[data-length-help]").textContent=p?`(${p.minLengthMm} - ${p.maxLengthMm}, +${p.lengthStepMm})`:"";const length=form.elements.namedItem("length").value?Number(form.elements.namedItem("length").value):null,qty=Number(form.elements.qty.value);if(lane){const used=(length??0)*qty,existing=sources.find(s=>s.sourceType==="EXTRA"&&s.laneId===lane.id&&s.ProductMasterId===p?.id&&s.lengthMm===length);form.querySelector("[data-extra-preview]").textContent=`Used: ${formatPlanningMeters(used)} m / Remaining after Add: ${formatPlanningMeters(lane.balanceMm-used)} m${existing?` · Adds PCS to the existing extra bundle (${existing.plannedQty} PCS).`:""}`;}modal.footer.querySelector("[data-add]").disabled=!p||!!getPanelLengthError(p,length)||!Number.isInteger(qty)||qty<1||!!lane&&length*qty>lane.balanceMm;};modal.footer.querySelector("[data-cancel]").onclick=()=>modal.close();modal.footer.querySelector("[data-add]").onclick=()=>{const p=eligible.find(p=>p.id===form.elements.product.value),length=form.elements.namedItem("length").value?Number(form.elements.namedItem("length").value):null,qty=Number(form.elements.qty.value);let error=!p?"Select a product":getPanelLengthError(p,length)||(!Number.isInteger(qty)||qty<1?"Enter a positive whole quantity.":"");if(!error&&sources.length>=100)error="Select up to 100 sources, including Extra.";if(!error&&qty>65535)error="An Extra bundle supports up to 65,535 PCS.";if(!error&&sources.some(s=>s.sourceType==="WITHOUT_SO"&&s.ProductMasterId===p.id&&s.lengthMm===length)&&!lane)error="This product and length are already in Product Without Sales Order.";if(!error&&lane&&length*qty>lane.balanceMm)error="Bundle exceeds lane capacity";if(error){form.querySelector('[role="alert"]').textContent=error;return;}const source={id:crypto.randomUUID(),sourceType:lane?"EXTRA":"WITHOUT_SO",laneId:lane?.id,ProductMasterId:p.id,itemCodeSnapshot:generateItemCode(p.code,length),productNameSnapshot:p.name,displaySpecification:resolveDisplaySpecification(p,products),lengthMm:length,plannedQty:qty,thicknessMm:p.thicknessMm,diameterMm:p.diameterMm,widthMm:p.widthMm,dryWeightPerM2:p.dryWeightPerM2,densityUsedKgPerM3:p.concreteDensityKgPerM3,minPcsPerBundle:p.minPcsPerBundle,maxPcsPerBundle:p.maxPcsPerBundle};const existingExtra=lane?sources.find(s=>s.sourceType==="EXTRA"&&s.laneId===lane.id&&s.ProductMasterId===p.id&&s.lengthMm===length):null;if(existingExtra){if(existingExtra.plannedQty+qty>65535){form.querySelector('[role="alert"]').textContent="An Extra bundle supports up to 65,535 PCS.";return;}existingExtra.plannedQty+=qty;const existingBundle=lane.bundles.find(b=>b.line.id===existingExtra.id);existingBundle.pcsPerBundle+=qty;existingBundle.usedMm+=length*qty;existingBundle.line.quantity+=qty;lane.usedMm+=length*qty;lane.balanceMm-=length*qty;bundleResult.totalPcs+=qty;modal.close();render();return;}sources.push(source);if(lane){const b={id:crypto.randomUUID(),line:sourceLine(source),pcsPerBundle:qty,bundleCount:1,usedMm:length*qty};lane.bundles.push(b);lane.usedMm+=b.usedMm;lane.balanceMm-=b.usedMm;bundleResult.totalBundles++;bundleResult.totalPcs+=qty;}else invalidate();modal.close();render();};}
  function save(status) {
    runSave(async () => {
      el.querySelector("#planning-body").inert = true;
      el.querySelector("#planning-error").textContent = "Saving production planning…";
      modal?.footer.querySelectorAll("button").forEach(button => { button.disabled = true; });
      el.querySelectorAll("button").forEach(button => { button.disabled = true; });
      const draft = structuredClone(draftInput()), input = { ...draft, status, version };
      const laneError = laneSettingsError(draft.lanes);
      if (laneError) { el.querySelector("#planning-error").textContent = laneError; toast("error", "Unable to save production planning", laneError); return; }
      try {
        const response = draftId ? await api.productionPlannings.update(draftId, input) : await api.productionPlannings.create(input);
        lastSaved = JSON.stringify(draft);
        if (status === "DRAFT") { draftId = response.id; version = response.version; code = response.code; }
        toast("success", status === "DRAFT" ? "Production planning draft saved" : "Production planning processed", response.code);
        modal?.close();
        if (status === "PROCESSED") { if (autoSaveTimer) { clearInterval(autoSaveTimer); autoSaveTimer = null; } emit("planning:processed", response); }
        ctx.navigate(back);
      } catch (error) {
        modal?.close();
        toast("error", "Unable to save production planning", error.message);
        if (error.code === "LANE_CAPACITY_CHANGED") {
          resetLaneAllocation();
          step = 2;
          await loadLaneOptions();
        }
        render();
        el.querySelector("#planning-error").textContent = error.message;
      }
    });
  }
  // PRD-06: Save Draft on any step and auto-save keep the planner on the page. The first save creates the draft and
  // moves the URL to its edit link, later saves update it. Auto-save skips when nothing changed since the last save.
  function draftInput() {
    const lanes = (allocation?.lanes ?? selectedLanes()).map(lane => {
      const { customisation, cementType, packingInstruction } = settingsFor(lane);
      return { ...lane, customisation: customisation?.trim() ?? "", cementType: cementType || null, packingInstruction: packingInstruction?.trim() ?? "" };
    });
    return { productionDueDate: dueDate, shift, status: "DRAFT", YardConfigurationId: yardId,
      sources: sources.filter(source => source.checked !== false), lanes, unallocated: allocation?.unallocated.length ?? 0 };
  }
  const changed=()=>JSON.stringify(draftInput())!==lastSaved;
  function setDraftStatus(text){draftStatus=text;const status=el.querySelector("#draft-status");if(status)status.textContent=text;}
  function laneSettingsError(lanes) {
    const invalid = (lanes ?? []).find(lane => !laneCementTypes.includes(lane.cementType));
    return invalid ? "Select OPC or GGBS for every selected lane." : "";
  }
  async function saveDraftInPlace(auto){
    if(busy||requiresReset||disposed||slotLocked||!dueDate||!shift||!yardId||(auto&&(confirmingLeave||!changed())))return;
    // Reserve a save promise up front so a Back navigation that starts during this save
    // waits for the save to finish instead of reading a stale (already resolved) promise.
    let resolveSave;
    const savePromise = new Promise(resolve => { resolveSave = resolve; });
    saveRequest = savePromise;
    busy = true;
    try {
      if (draftId) {
        try { await api.productionPlannings.get(draftId); }
        catch (error) {
          if (autoSaveTimer) { clearInterval(autoSaveTimer); autoSaveTimer = null; }
          disposed = true;
          setDraftStatus("Draft was deleted or processed.");
          return;
        }
      }
      const draft = structuredClone(draftInput());
      if(!draft.sources.length){ if(!auto) toast("error","Unable to save draft","Select at least one planning source."); return; }
      const laneError = laneSettingsError(draft.lanes);
      if(laneError){ if(!auto){ toast("error","Unable to save draft",laneError); el.querySelector("#planning-error").textContent=laneError; } return; }
      setDraftStatus("Saving draft…");
      const input = { ...draft, version };
      const response = draftId ? await api.productionPlannings.update(draftId, input) : await api.productionPlannings.create(input);
      draftId = response.id; version = response.version; code = response.code; lastSaved = JSON.stringify(draft);
      if (!(disposed || !el.isConnected)) {
        const reportQuery = reportLane ? `?${new URLSearchParams({ reportLane })}` : "";
        ctx.replaceCurrentUrl(`/inventories/production-planning/${draftId}/edit${reportQuery}`);
        if (!leaving) {
          const title = planningTitle();
          el.querySelector("h1").textContent = title;
          document.title = `${title} | JOE Green`;
          setDraftStatus(`${auto ? "Auto-saved" : "Draft saved"} ${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`);
          if (!auto) { toast("success", "Production planning draft saved", response.code); emit("planning:draft-saved", response); }
        }
      }
    } catch (error) {
      setDraftStatus(auto ? `Auto-save failed: ${error.message}` : "");
      if (error.code === "LANE_CAPACITY_CHANGED") {
        resetLaneAllocation();
        step = Math.min(step, 2);
        await loadLaneOptions();
        render();
        if (el.isConnected) el.querySelector("#planning-error").textContent = error.message;
      }
      if (!auto) toast("error", "Unable to save draft", error.message);
    } finally {
      busy = false;
      saveRequest = null;
      resolveSave();
    }
  }
  function runSave(work) {
    if (busy || requiresReset || disposed || slotLocked) return;
    busy = true;
    saveRequest = work().finally(() => { busy = false; saveRequest = null; });
  }
  const autoSaveMinutes=Number((await api.settings.leadTimes()).find(r=>r.key==="planning.autoSaveMinutes")?.value)||1;
  const savedYardUnavailable = Boolean(yardId) && !yards.some(yard => yard.id === yardId);
  if (savedYardUnavailable) {
    yardId = "";
    resetLaneAllocation();
    issues.push({ message: "The saved yard is inactive. Select an active yard in Auto Lane." });
  }
  if (yardId) await loadLaneOptions();
  if (yardId) await checkSlot();
  if (editSeed && !savedYardUnavailable && !requiresReset) {
    try {
      const unavailableLane = editSeed.lanes.some(saved => !laneOptions.some(lane => lane.BcResourceId === (saved.BcResourceId ?? saved.id) && lane.ready));
      if (unavailableLane) {
        resetLaneAllocation();
        issues.push({ message: "A saved lane is unavailable for this shift. Recalculate Auto Lane." });
      } else {
        const hydrated = hydratePlanningCalculations(editSeed, sources, laneOptions);
        bundleResult = hydrated.bundleResult;
        allocation = hydrated.allocation;
        laneAssignments = hydrated.laneAssignments;
        if (allocation.lanes.some(lane => lane.balanceMm < 0)) {
          resetLaneAllocation();
          bundleResult = processAutoBundles(sources.filter(source => source.checked !== false).map(sourceLine));
          issues.push({ message: "Saved lane capacity has changed for this shift. Recalculate Auto Lane." });
        }
      }
    } catch (error) {
      issues.push({ message: error.message });
    }
  }
  const openedLane = reportLane && allocation?.lanes.find(lane => (lane.BcResourceId ?? lane.id) === reportLane);
  if (openedLane) step = 2;
  lastSaved = JSON.stringify(draftInput());
  render();
  if (!el.isConnected) return;
  if (openedLane) {
    const card = [...el.querySelectorAll("[data-allocation-lane]")].find(node => node.dataset.allocationLane === reportLane);
    (card?.querySelector("[data-extra]") ?? card)?.focus({ preventScroll: true });
    card?.scrollIntoView({ block: "center" });
  }
  const stopGuard = ctx.beforeLeave(async () => {
    leaving = true;
    await saveRequest;

    if (!changed()) return true;
    leaving = false;
    confirmingLeave = true;
    try {
      return await confirm({
        title: "Leave Production Planning?",
        description: "Any changes since the last save will be lost.",
        cancel: "Keep Editing",
        action: "Leave Page",
      });
    } finally { confirmingLeave = false; }
  });
  const unsavedGuard = event => { if (busy || changed()) beforeUnload(event); };
  window.addEventListener("beforeunload", unsavedGuard);
  autoSaveTimer=setInterval(()=>saveDraftInPlace(true),autoSaveMinutes*60000);
  return () => {
    disposed = true;
    clearInterval(autoSaveTimer);
    stopGuard();
    modal?.close();
    window.removeEventListener("beforeunload", unsavedGuard);
  };
}
