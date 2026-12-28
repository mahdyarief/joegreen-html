// Executes the exact HTML renderers used by the wizard/detail, not only API logic.
// This is not browser/visual QA; no DOM package or browser process is required.
import assert from "node:assert/strict";
import { buildCuttingList } from "../js/api/production-plannings.js";
import { currentPlanDensity, planningYards } from "../js/api/planning-master-data.js";
import { processAutoBundles, hydratePlanningCalculations, getPanelLengthError } from "../js/pages/inventories/production-planning-logic.js";
import { summarizeConcreteVolume } from "../js/pages/inventories/production-planning-volume.js";
import { renderAutoBundleResults, renderSelectedSources } from "../js/pages/inventories/production-planning-summary.js";
import { groupPlanningSources, renderPlanningSources, renderPlanningSourceLines } from "../js/pages/inventories/production-planning-sources.js";
import { laneUtilization, planningLaneRows, renderPlanningPoLanes } from "../js/pages/inventories/production-planning-po-lanes.js";
import { planningToday, plannings, products, salesOrders } from "../js/mock/production-plannings.js";
import { brokenProductReasons } from "../js/pages/inventories/broken-product-logic.js";
import { renderCuttingSheet } from "../js/pages/plans/cutting-list-view.js";
const source={id:"s1",sourceType:"SO",OrderId:7,orderCode:"SO-7",customerPoNumber:"PO-7",productNameSnapshot:"Green <Panel>",itemCodeSnapshot:"PS10064076003000W30",quantity:23,lengthMm:3000,widthMm:600,dryWeightPerM2:50,concreteDensityKgPerM3:2400,thicknessMm:100,diameterMm:64,minPcsPerBundle:4,maxPcsPerBundle:6};
const result=processAutoBundles([source]);
// Previously the real non-empty renderer threw ReferenceError: editable is not defined.
const rendered=String(renderAutoBundleResults(result));
assert.match(rendered,/Total PCS/);assert.match(rendered,/4 bundles · 23 PCS/);assert.match(rendered,/Green &lt;Panel&gt;/);assert.doesNotMatch(rendered,/data-check-source/);
const remainder=String(renderAutoBundleResults(processAutoBundles([{...source,quantity:2}])));
assert.match(remainder,/Remainder/);assert.match(remainder,/Below the target minimum to preserve Qty to Plan/);
assert.match(String(renderAutoBundleResults(null)),/No bundle results/);
const volume=summarizeConcreteVolume([{...source,concreteDensityKgPerM3:null}],true),summary=String(renderSelectedSources(volume));
assert.match(summary,/Concrete Volume/);assert.match(summary,/Estimated volume/);assert.match(summary,/Partial/);assert.doesNotMatch(summary,/NaN/);
const detail={sources:[{...source,plannedQty:12,concreteVolumeM3:"0.48",displayOrder:1},{...source,id:"s2",plannedQty:6,concreteVolumeM3:"0.24",displayOrder:2},{...source,id:"s3",OrderId:8,orderCode:"SO-8",plannedQty:6,concreteVolumeM3:null},{...source,id:"s4",sourceType:"WITHOUT_SO",OrderId:null,plannedQty:6,concreteVolumeM3:"0.24"},{...source,id:"s5",sourceType:"EXTRA",OrderId:null,plannedQty:1,concreteVolumeM3:"0.04"}],lanes:[{id:"l1",laneCode:"L01"},{id:"l2",laneCode:"L02"}],poLines:[{ProductionPlanningSourceId:"s1",ProductionPlanningLaneId:"l1",bundleCount:2},{ProductionPlanningSourceId:"s2",ProductionPlanningLaneId:"l2",bundleCount:1}]};
const groups=groupPlanningSources(detail);assert.equal(groups.length,4);assert.deepEqual(groups.map(g=>g.type),["SO","SO","WITHOUT_SO","EXTRA"]);assert.equal(groups[0].lines.length,2);assert.equal(groups[0].pcs,18);assert.equal(groups[0].bundles,3);assert.equal(groups[1].volumeState,"INCOMPLETE");
assert.deepEqual(groups[0].lines[0].laneCodes,["L01"]);assert.deepEqual(groups[0].lines[1].laneCodes,["L02"]);assert.deepEqual(groups[1].lines[0].laneCodes,[]);
assert.match(String(renderPlanningSources(detail)),/18 \/ 3/);assert.match(String(renderPlanningSources(detail)),/Customer PO: PO-7/);assert.match(String(renderPlanningSources(detail)),/Partial/);
assert.match(String(renderPlanningSourceLines(groups[0])),/SALES ORDER/);assert.match(String(renderPlanningSourceLines(groups[0])),/L01/);assert.doesNotMatch(String(renderPlanningSourceLines(groups[2])),/SALES ORDER<br>/);
const estimatedSource = { ...source, plannedQty: 12, concreteVolumeM3: "0.48", isDensityEstimated: true, densityUsedKgPerM3: 1100 };
const [draftGroup] = groupPlanningSources({ ...detail, sources: [estimatedSource] });
assert.match(String(renderPlanningSourceLines(draftGroup)), /Volume estimated using 1,100 kg\/m³/);
const [legacyGroup] = groupPlanningSources({ ...detail, sources: [{ ...estimatedSource, densityUsedKgPerM3: null }] });
assert.match(String(renderPlanningSourceLines(legacyGroup)), /Volume estimated\. Confirm/);
const poDetail = {
  ...detail,
  sources: detail.sources.map(row => ({ ...row, ProductMasterId: "product-1", productCodeSnapshot: "PX1006407600XXXXW30" })),
  pos: [{ id: "po1", poType: "REGULAR", bcProdOrderNo: "BC-1", bcProductionOrderCreateStatus: 3 },
    { id: "po2", poType: "EXTRA", bcProdOrderNo: "BC-EXTRA", bcProductionOrderCreateStatus: 4 }],
  lanes: [...detail.lanes].reverse().map(lane => ({ ...lane, capacityMm: 100000 })),
  poLines: [...detail.poLines.map(line => ({ ...line, ProductionPlanningPoId: "po1", allocatedQty: line.bundleCount * 6 })),
    ...detail.lanes.map(lane => ({ ProductionPlanningSourceId: "s5", ProductionPlanningLaneId: lane.id, ProductionPlanningPoId: "po2", allocatedQty: 1, bundleCount: 1 }))],
};
const laneRows = planningLaneRows(poDetail);
assert.deepEqual(laneRows.map(lane => [lane.laneCode, lane.pcs, lane.bundles, lane.usedMm, lane.capacityMm]),
  [["L01", 13, 3, 39000, 100000], ["L02", 7, 2, 21000, 100000]]);
assert.deepEqual(laneRows.map(lane => [...lane.orders.keys()]), [["po1", "po2"], ["po1", "po2"]]);
const laneMarkup = String(renderPlanningPoLanes(poDetail));
assert.match(laneMarkup, /LANE<\/th>.*PRODUCTION ORDER<\/th>.*PRODUCTS<\/th>/s);
assert.match(laneMarkup, /Green &lt;Panel&gt;/);
assert.match(laneMarkup, /Product ID PX1006407600XXXXW30/);
assert.match(laneMarkup, /PS10064076003000W30/);
assert.match(laneMarkup, /BC-1[\s\S]*?From plan sources[\s\S]*?Created in Business Central/);
assert.match(laneMarkup, /BC-EXTRA[\s\S]*?Extra for stock[\s\S]*?Business Central creation failed/);
assert.doesNotMatch(laneMarkup, /data-expand/);
assert.equal(laneUtilization(9400, 10000).state, "Under");
assert.equal(laneUtilization(9500, 10000).state, "Optimal");
assert.equal(laneUtilization(10000, 10000).state, "Optimal");
assert.equal(laneUtilization(10100, 10000).state, "Over");
assert.match(laneMarkup, /Under|Optimal|Over/);
assert.equal(getPanelLengthError({minLengthMm:500,maxLengthMm:3300,lengthStepMm:50},520),"Length must increase by 50 mm from 500 mm");
assert.equal(getPanelLengthError({minLengthMm:500,maxLengthMm:3300,lengthStepMm:50},400),"Length must be between 500 and 3300 mm");
const floorSlot = { date: "2026-12-31", shift: "NIGHT" };
const floorYard = { id: "yard-m2", code: "M2", name: "Manual Yard 2", lanes: [{ laneCode: "M2-01" }, { laneCode: "M2-02" }, { laneCode: "M2-03" }] };
const floorPlan = {
  status: "PROCESSED", YardConfigurationId: floorYard.id, productionDueDate: floorSlot.date, shift: floorSlot.shift,
  lanes: floorYard.lanes.map((lane, index) => ({ ...lane, id: lane.laneCode, cementType: ["OPC", "GGBS", null][index] })),
  sources: [
    { ...source, id: "regular", lengthMm: 501, itemCodeSnapshot: "PS10064076000501W30" },
    { ...source, id: "short-wire", lengthMm: 500, itemCodeSnapshot: "PS10064076000500W30" },
    { ...source, id: "short-non", lengthMm: 500, itemCodeSnapshot: "ZX10064076000500N00" },
    { ...source, id: "regular-non", lengthMm: 501, itemCodeSnapshot: "ZX10064076000501N00" },
  ],
  poLines: [["regular", "M2-01"], ["short-wire", "M2-01"], ["short-non", "M2-02"], ["regular-non", "M2-03"]].map(([id, laneId]) => ({
    ProductionPlanningSourceId: id, ProductionPlanningLaneId: laneId, allocatedQty: 1, bundleCount: 1,
  })),
};
const floor = buildCuttingList([floorPlan], floorYard.id, floorSlot.date, floorSlot.shift);
assert.deepEqual(floor.rows.map(row => [row.wireKind, row.isBlock]), [["WIRE", false], ["WIRE", true], ["NON", true], ["NON", false]]);
const floorSheet = String(renderCuttingSheet({ ...floor, yard: floorYard, shiftVolumeLimitM3: 80 }, floorSlot));
const [laneSummary, wiredLane, blockNonLane, regularNonLane] = floorSheet.split('<tbody class="cutting-lane-block">');
const summaryRows = laneSummary.split("</tr>");
const laneRow = summaryRows.find(row => row.includes("LANE</th>"));
const laneFlags = [...laneRow.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(match => match[1].includes('class="cutting-lane-flag">BLOCK'));
assert.deepEqual(laneFlags, [true, true, false]);
const wireIndex = summaryRows.findIndex(row => row.includes("WIRE</th>"));
const [wiredSummary, blockNonSummary, regularNonSummary] = [...summaryRows[wireIndex].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(match => match[1].trim());
assert.match(wiredSummary, />W30</);
assert.doesNotMatch(wiredSummary, /BLOCK/);
assert.equal(blockNonSummary, "—");
assert.equal(regularNonSummary, "—");
assert.match(summaryRows[wireIndex + 1], /CUSTOMISATION<\/th>/);
for (const row of summaryRows.slice(wireIndex - 3, wireIndex + 2)) {
  assert.match(row, /data-cement-type="OPC".*data-cement-type="GGBS".*data-cement-type=""/s);
}
const [regularCut, blockCut] = wiredLane.split("</tr>");
assert.match(regularCut, />W30<.*>501</s);
assert.match(regularCut, /cutting-lane[^>]*>.*cutting-lane-flag">BLOCK<.*<\/td>/s);
assert.match(blockCut, />500</);
assert.match(blockNonLane, /cutting-lane-flag">BLOCK<.*cutting-wire">—<\/td>.*>500</s);
assert.match(regularNonLane, /cutting-wire">—<\/td>.*>501</s);
assert.doesNotMatch(floorSheet, /cutting-lane-total|BLOCK \+ WIRE/);
assert.match(wiredSummary, /<b>WIRE KECIL<\/b>/);
assert.match(regularCut, /<b>WIRE KECIL<\/b>/);
for (const wireCode of ["W45", "W60"]) {
  const rows = floor.rows.map(row => row.wireKind === "WIRE" ? { ...row, wireCode } : row);
  const sheet = String(renderCuttingSheet({ ...floor, rows, yard: floorYard, shiftVolumeLimitM3: 80 }, floorSlot));
  const [summary, detail] = sheet.split('<tbody class="cutting-lane-block">');
  assert.match(summary, /<b>WIRE BESAR<\/b>/);
  assert.match(detail, /<b>WIRE BESAR<\/b>/);
}
assert(brokenProductReasons("PANEL").some(([code])=>code==="CRACK_BROKEN_PANEL"));assert(brokenProductReasons("ACCESSORY").some(([code])=>code==="TOO_COARSE"));assert(!brokenProductReasons("ACCESSORY").some(([code])=>code==="CRACK_BROKEN_PANEL"));
const stagedPlan = plannings[0];
const draft = { ...structuredClone(stagedPlan), id: "50000000-0000-4000-8000-000000001001", productionDueDate: planningToday(), shift: "NIGHT", status: "DRAFT", permissions: { canEdit: true, canDelete: true } };
plannings.push(draft);
const hydratedSources = draft.sources.map(currentPlanDensity);
const hydrated=hydratePlanningCalculations(draft,hydratedSources,planningYards().find(y=>y.id===draft.YardConfigurationId).lanes);
assert.equal(hydrated.allocation.unallocated.length,0);
assert.equal(hydrated.bundleResult.totalPcs,draft.totalPcs);
assert(hydrated.allocation.lanes[0].bundles.length>0);
console.log("PASS: actual Auto Bundle/summary/source HTML renderers, escaped data, Remainder/Partial states, grouped counts and per-source lane allocation");

// A bounded outlet harness drives the real page's four render branches. It does
// not parse HTML or replace browser QA; it catches renderer scope/runtime errors
// and ensures saved Draft calculations survive moving between wizard steps.
class OutletNode {
  constructor(parent=null){this.parentElement=parent;this.nodes=new Map();this.handlers=new Map();this.isConnected=true;this.dataset={};this.classList={add(){},remove(){},toggle(){}};}
  set innerHTML(value){this.markup=String(value);this.nodes.clear();}
  get innerHTML(){return this.markup??"";}
  querySelector(selector){if(!this.nodes.has(selector))this.nodes.set(selector,new OutletNode(this));return this.nodes.get(selector);}
  querySelectorAll(){return [];}
  addEventListener(type,handler){const list=this.handlers.get(type)??[];list.push(handler);this.handlers.set(type,list);}
  removeEventListener(type,handler){this.handlers.set(type,(this.handlers.get(type)??[]).filter(fn=>fn!==handler));}
  value=""; options=[]; selectedOptions=[]; closest(){return null;} getAttribute(){return null;} remove(){}
  append(){} after(){} setAttribute(){} removeAttribute(){}
  async click(){const event={target:this,preventDefault(){},stopPropagation(){}};await this.onclick?.(event);for(const handler of this.handlers.get("click")??[])await handler(event);}
}
const originalObserver=globalThis.MutationObserver;
globalThis.MutationObserver=class { observe(){} disconnect(){} };
const originalDocument=globalThis.document,originalWindow=globalThis.window,originalStorage=globalThis.localStorage;
globalThis.document={title:"",createElement:()=>new OutletNode(),getElementById:()=>null};globalThis.window={addEventListener(){},removeEventListener(){}};
globalThis.localStorage={getItem:()=>JSON.stringify({user:{id:1,fullName:"Renderer QA",permissions:["*"],permissionType:"INTERNAL"}})};
try {
  const {default:PlanningForm}=await import("../js/pages/inventories/production-planning-form.js");
  const root=new OutletNode(),cleanup=await PlanningForm(root,{
    params:{id:draft.id},path:`/inventories/production-planning/${draft.id}/edit`,query:new URLSearchParams(),
    navigate(){}, beforeLeave(){ return () => {}; },
  });
  assert.match(root.querySelector("#planning-body").innerHTML,/Planning Information/);
  await root.querySelector("#next").click();assert.match(root.querySelector("#planning-body").innerHTML,/Auto Bundle/);
  await root.querySelector("#planning-body").querySelector("#auto-bundle").click();assert.match(root.querySelector("#planning-body").innerHTML,new RegExp(draft.totalPcs + " PCS"));
  await root.querySelector("#next").click();assert.match(root.querySelector("#planning-body").innerHTML,/Lane Visualization/);
  await root.querySelector("#planning-body").querySelector("#auto-lane").click();assert.match(root.querySelector("#planning-body").innerHTML,/All Bundles Allocated/);
  await root.querySelector("#next").click();
  const reviewHtml = root.querySelector("#planning-body").innerHTML;
  assert.match(reviewHtml, /Selected Sources/);
  const expectedVolume = draft.sources.map(currentPlanDensity).reduce((sum, line) =>
    sum + line.dryWeightPerM2 * line.widthMm * line.lengthMm * line.plannedQty / 1_000_000 / line.concreteDensityKgPerM3, 0);
  assert.ok(reviewHtml.includes(`Total · ${expectedVolume.toFixed(2)} m³`));
  assert.equal(root.querySelector("#submit-plan").disabled,false);cleanup();
  console.log("PASS: real Draft wizard Select Sources → Auto Bundle renderer → Auto Lane → Summary through outlet harness");
  const {items}=await import("../js/mock/stock.js");
  const cases=[
    ["inventory-management-list","/inventories/inventory-management",{},"","#stock-table",/CURRENT STOCK/],
    ["inventory-management-detail",`/inventories/inventory-management/${items[0].id}`,{id:items[0].id},"","#movements",/MOVEMENT CODE/],
    ["adjustment-list","/inventories/adjustment",{},"","#adjustments",/REPACKING DATETIME/],
    ["broken-product-list","/inventories/broken-product",{},"","#broken",/REPLACEMENT PO/],
    ["production-planning-list","/inventories/production-planning",{},"","#plans",/CONCRETE VOLUME/],
    ["production-planning-detail",`/inventories/production-planning/${plannings[0].id}`,{id:plannings[0].id},"","#planning-tab",/PCS \/ BUNDLES/],
    ["production-planning-detail",`/inventories/production-planning/${plannings[0].id}`,{id:plannings[0].id},"tab=po-lane","#planning-tab",/PRODUCTS/],
    ["production-planning-detail",`/inventories/production-planning/${plannings[0].id}`,{id:plannings[0].id},"tab=bundles","#planning-tab #bundle-table",/data:image\/svg\+xml/],
    ["so-planning-monitor-list","/inventories/sales-order-planning-monitor",{},"","#monitor-table",/ORDER LINES/],
    ["so-planning-monitor-detail","/inventories/sales-order-planning-monitor/" + salesOrders[0].id,{id:String(salesOrders[0].id)},"","#monitor-lines",/REMAINING TO PLAN/],
    ["production-plan-report-list","/inventories/production-plan-report",{},"","#lane-usage",/lanes used/],
    ["production-plan-report-list","/inventories/production-plan-report",{},`productionDueDate=${plannings[0].productionDueDate}&shift=DAY&yard=${plannings[0].YardConfigurationId}`,"#lane-usage",new RegExp(plannings[0].code)],
    ["production-plan-report-list","/inventories/production-plan-report",{},`productionDueDate=${plannings[0].productionDueDate}&shift=DAY&yard=${plannings[0].YardConfigurationId}&view=table`,"#lane-usage",new RegExp(stagedPlan.sources[0].itemCodeSnapshot)],
    ["production-planning-detail",`/inventories/production-plan-report/${plannings[0].id}`,{id:plannings[0].id},"","#planning-tab #lanes",/STOCK-IN/],
    ["production-planning-detail",`/inventories/production-planning/${plannings[0].id}`,{id:plannings[0].id},"tab=stock-in","#planning-tab #lanes",/STOCK-IN/],
    ["production-planning-detail",`/inventories/production-plan-report/${plannings[0].id}`,{id:plannings[0].id},"tab=po-lane","#planning-tab",/PRODUCTS/],
  ];
  const sourceListPagers = {
    "inventory-management-list": { quickJumper: true, total: items.length },
    "adjustment-list": { quickJumper: false, total: 0 },
    "broken-product-list": { quickJumper: true, total: 0 },
    "production-planning-list": { quickJumper: true, total: plannings.length },
    "so-planning-monitor-list": { quickJumper: true, total: salesOrders.length },
  };
  for (const [module, path, params, query, selector, expected] of cases) {
    const outlet = new OutletNode();
    const page = (await import(`../js/pages/inventories/${module}.js`)).default;
    const destroy = await page(outlet, { params, path, query: new URLSearchParams(query),
      navigate(destination) { throw new Error(`Unexpected navigation to ${destination}`); } });
    let target = outlet;
    for (const part of selector.split(" ").filter(Boolean)) target = target.querySelector(part);
    assert.match(target.innerHTML, expected, `${module} ${query}: initial HTML render`);
    const pager = sourceListPagers[module];
    if (pager) {
      assert.equal(target.innerHTML.includes("data-table-go-page"), pager.quickJumper, `${module}: source quick-jumper setting`);
      assert.match(target.innerHTML, /class="order-3">1 \/ /, `${module}: source simple pager`);
      assert.equal(target.innerHTML.includes("data-table-page-size"), pager.total > 50, `${module}: AntD's 50-row size changer threshold`);
    }
    destroy?.();
  }
  console.log("PASS: actual initial render branches for all Inventory pages and all Planning detail tabs through outlet harness");

  const { default: PlanningDetail } = await import("../js/pages/inventories/production-planning-detail.js");
  const id = stagedPlan.id;
  for (const [entry, permission, requestedTab, visibleTab, hiddenTab] of [
    ["production-plan-report", "inventory.production_plan_report.read", "po-lane", "stock-in", "po-lane"],
    ["production-planning", "inventory.production_planning.read", "stock-in", "po-lane", "stock-in"],
  ]) {
    globalThis.localStorage.getItem = () => JSON.stringify({ user: { id: 1, permissionType: "INTERNAL", permissions: [permission] } });
    const outlet = new OutletNode();
    const dispose = await PlanningDetail(outlet, {
      params: { id }, path: `/inventories/${entry}/${id}`, query: new URLSearchParams({ tab: requestedTab }),
      navigate(destination) { throw new Error(`Unexpected navigation to ${destination}`); },
    });
    assert(outlet.innerHTML.includes(`aria-selected="true" data-tab="${visibleTab}"`));
    assert(!outlet.innerHTML.includes(`data-tab="${hiddenTab}"`));
    assert.equal(outlet.innerHTML.includes('data-tour="planning-cutting-list"'), entry === "production-plan-report");
    assert(!outlet.querySelector("#planning-tab").querySelector("#lanes").innerHTML.includes("data-validate"));
    dispose?.();
  }
  console.log("PASS: shared detail honors planning and report permissions on direct tab links");
} finally {globalThis.MutationObserver=originalObserver;globalThis.document=originalDocument;globalThis.window=originalWindow;globalThis.localStorage=originalStorage;}
