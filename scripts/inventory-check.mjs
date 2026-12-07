// Deterministic in-memory checks for WP5/WP6; no browser or real backend writes.
import assert from "node:assert/strict";
import { stock } from "../js/api/stock.js";
import { adjustments } from "../js/api/adjustments.js";
import { brokenProduct } from "../js/api/broken-product.js";
import { buildPackingList, productionPlannings } from "../js/api/production-plannings.js";
import { salesOrderPlanningMonitors } from "../js/api/sales-order-planning-monitors.js";
import { deriveReport, productionPlanReports } from "../js/api/production-plan-reports.js";
import { items,bundles } from "../js/mock/stock.js";
import { plannings,salesOrders,products,yards,laneLifecycleDemo } from "../js/mock/production-plannings.js";
import { generateItemCode } from "../js/pages/inventories/item-code-logic.js";
import { normalizeCode,getStockReportPeriodError } from "../js/pages/inventories/stock-logic.js";
import { canAllocateResultLengthsToSourcePanels,normalizeResultRows } from "../js/pages/inventories/adjustment-logic.js";
import { processAutoBundles,allocateLanes } from "../js/pages/inventories/production-planning-logic.js";
import { concreteDensity } from "../js/mock/concrete-density.js";
import { planningVolumeLine, summarizeConcreteVolume } from "../js/pages/inventories/production-planning-volume.js";
const memory = new Map(); globalThis.localStorage={getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value),removeItem:key=>memory.delete(key)};
const { auth }=await import("../js/auth.js");auth.save({id:1,fullName:"Inventory QA",permissions:["*"],permissionType:"INTERNAL"});
assert.equal(normalizeCode("https://x/?type=bundle&code=B1"),"B1");
assert.throws(()=>normalizeCode("B1\nB2"),/one bundle code/);
assert.throws(()=>normalizeCode("type=item&code=B1"),/bundle QR/);
assert.equal(generateItemCode("PX1006407600XXXXW30",3000),"PS10064076003000W30");
assert.equal(generateItemCode("PS10064076003000W30",2500),"PC10064076002500W30");
assert.equal(getStockReportPeriodError("2026-01-31","2026-04-30"),"");
assert.equal(getStockReportPeriodError("2026-01-31","2026-05-01"),"Date range must not exceed 3 months.");
assert.equal(canAllocateResultLengthsToSourcePanels(3000,2,[{lengthMm:1500,bundles:[{qty:1,piecesCount:4}]}]),true);
assert.equal(canAllocateResultLengthsToSourcePanels(3000,2,[{lengthMm:2000,bundles:[{qty:1,piecesCount:3}]}]),false);
assert.equal(normalizeResultRows([{lengthMm:1000,bundles:[{qty:1,piecesCount:2}]},{lengthMm:1000,bundles:[{qty:2,piecesCount:3}]}]).length,1);
const grouped=processAutoBundles([{id:"line",category:"PANEL",quantity:23,lengthMm:3000,thicknessMm:100,diameterMm:7,minPcsPerBundle:4,maxPcsPerBundle:6}]);
assert.deepEqual(grouped.groups.flatMap(g=>Array(g.bundleCount).fill(g.pcsPerBundle)),[6,6,6,5]);
assert.equal(allocateLanes(grouped,[{id:"lane",laneCode:"L01",capacityMm:70000,otherUsedMm:0,thicknessMm:100,diameterMm:7,ready:true}]).unallocated.length,0);
assert(allocateLanes(grouped,[{id:"lane",laneCode:"L01",capacityMm:1000,otherUsedMm:0,thicknessMm:100,diameterMm:7,ready:true}]).unallocated.length>0);
// PRD-03 / PRD-04: one Product ID per lane, lanes filled in the given (selection) order, longest first in a lane.
{const base={category:"PANEL",thicknessMm:100,diameterMm:7,minPcsPerBundle:4,maxPcsPerBundle:6};
const wire=processAutoBundles([{...base,id:"w1",ProductMasterId:"WIRE",quantity:12,lengthMm:3000},{...base,id:"w2",ProductMasterId:"WIRE",quantity:6,lengthMm:4500}]);
const mixed=processAutoBundles([{...base,id:"w",ProductMasterId:"WIRE",quantity:12,lengthMm:3000},{...base,id:"n",ProductMasterId:"NONWIRE",quantity:12,lengthMm:3000}]);
const lane=(id)=>({id,laneCode:id,capacityMm:100000,otherUsedMm:0,thicknessMm:100,diameterMm:7,ready:true});
const m=allocateLanes(mixed,[lane("L1"),lane("L2"),lane("L3"),lane("L4")]);
assert(m.lanes.every(l=>new Set(l.bundles.map(b=>b.line.ProductMasterId)).size<=1),"a lane holds one Product ID");
assert.deepEqual(m.lanes.map(l=>l.bundles.length>0),[true,true,false,false],"used lanes are a prefix of the selection");
const o=allocateLanes(wire,[lane("L3"),lane("L1")]);
assert.equal(o.lanes[0].laneCode,"L3");assert(o.lanes[0].bundles.length>0&&o.lanes[1].bundles.length===0,"first selected lane fills first");
const lengths=o.lanes[0].bundles.map(b=>b.line.lengthMm);assert.deepEqual(lengths,[...lengths].sort((a,b)=>b-a),"longest first in a lane");
const full=allocateLanes(mixed,[{...lane("L1"),capacityMm:18000},lane("L2"),lane("L3")]);
assert.deepEqual(full.lanes.map(l=>l.bundles.map(b=>b.line.ProductMasterId)),[["WIRE"],["WIRE"],["NONWIRE","NONWIRE"]],"overflow goes to the next selected lane");
const differentSize = processAutoBundles([{...base, id:"other", ProductMasterId:"OTHER", thicknessMm:150, diameterMm:64, quantity:4, lengthMm:3000}]);
const reused = allocateLanes(differentSize, [lane("L1")]);
assert.equal(reused.unallocated.length, 0, "an available lane can take any panel size that fits its capacity");
assert.equal(reused.lanes[0].thicknessMm, 150);
assert.equal(reused.lanes[0].diameterMm, 64);
const assigned = allocateLanes(mixed, [{ ...lane("L1"), productKey:"NONWIRE" }, { ...lane("L2"), productKey:"WIRE" }]);
assert.deepEqual(assigned.lanes.map(l => l.bundles[0].line.ProductMasterId), ["NONWIRE", "WIRE"]);
}
console.log("PASS: QR normalization, item code prefixes, month boundaries, exact panel allocation, auto bundles lane capacities, one product per lane and lane order (PRD-03/04)");
const volumeLine={quantity:10,lengthMm:3000,widthMm:640,dryWeightPerM2:50,concreteDensityKgPerM3:2400};
assert.equal(summarizeConcreteVolume([volumeLine]).totalM3,0.4);
const estimated=summarizeConcreteVolume([{...volumeLine,concreteDensityKgPerM3:null}],true);
assert.equal(estimated.availableM3,0.96);assert.equal(estimated.totalM3,null);assert.equal(estimated.rows[0].isDensityEstimated,true);
assert.equal(summarizeConcreteVolume([{...volumeLine,dryWeightPerM2:null}],true).rows[0].error,"Dry weight is missing or invalid.");
for(const row of items){const physical=bundles.filter(b=>b.Item.id===row.id&&b.status==="IN_STOCK").reduce((n,b)=>n+b.piecesCount,0);assert(row.stockPcs>=physical,`Balance undercounts IN_STOCK bundles for ${row.itemCode}`);}
const stocked=bundles.find(b=>b.status==="IN_STOCK"&&!b.validationLocked),stockedItem=items.find(i=>i.id===stocked.Item.id),initialStock=stockedItem.stockPcs;
assert.equal((await stock.submitMovement("OUT",[stocked.id])).successCount,1);assert.equal(stockedItem.stockPcs,initialStock-stocked.piecesCount);
assert.equal((await stock.submitMovement("IN",[stocked.id])).successCount,1);assert.equal(stockedItem.stockPcs,initialStock);
console.log("PASS: dry-mass/density volumes, partial estimates, missing-weight errors and seeded Stock Out balances");

assert.equal((await stock.items({page:2,pageSize:10})).data.length,10);
assert.equal((await stock.items({lowStockOnly:true,pageSize:100})).data.every(i=>i.stockPcs<10),true);
const bundle=bundles.find(b=>b.bundleCode==="Batch-A003-B001"),item=items.find(i=>i.id===bundle.Item.id),before=item.stockPcs;
assert.equal((await stock.submitMovement("IN",[bundle.id])).successCount,1);assert.equal(item.stockPcs,before+5);
assert.equal((await stock.submitMovement("IN",[bundle.id])).failedCount,1);
assert.equal((await stock.submitMovement("OUT",[bundle.id])).successCount,1);assert.equal(item.stockPcs,before);
assert((await stock.inventoryMovements({itemId:item.id,page:1,pageSize:100})).count>=20);
await assert.rejects(stock.submitMovement("IN",[bundles.find(b=>b.bundleCode.includes("TIMEOUT")).id]),e=>e.unknown===true);
await assert.rejects(stock.submitMovement("IN",[bundle.id,bundle.id]),/unique/);
await stock.submitMovement("IN",[bundle.id]);
await assert.rejects(brokenProduct.create({bundleCode:bundle.bundleCode,brokenQuantity:6,reason:"CRACK_BROKEN_PANEL"}),/between/);
await assert.rejects(brokenProduct.create({bundleCode:bundle.bundleCode,brokenQuantity:1,reason:"TOO_COARSE"}),/Please select reason/);
await brokenProduct.create({bundleCode:bundle.bundleCode,brokenQuantity:2,reason:"CRACK_BROKEN_PANEL",remarks:"QA"});
assert((await brokenProduct.list({status:"Reported",pageSize:100})).data.every(r=>r.status==="Reported"));
console.log("PASS: stock paging/low-stock, in/out balances/history, repeat/unknown/dedup safeguards, broken quantity validation and report filtering");

const source=bundles.find(b=>b.bundleCode==="BATCH-26020001-B0003"),sourceItem=items.find(i=>i.id===source.Item.id);
const adjustment=await adjustments.create({groups:[{ProductMasterId:source.ProductMaster.id,sourceLengthMm:source.Item.lengthMm,sourceBundleIds:[source.id],results:[{lengthMm:1500,bundles:[{qty:1,piecesCount:5}]}]}]});
assert.equal(source.status,"INVALID");const detail=await adjustments.get(adjustment.id);assert.equal(detail.generatedBundles.length,1);assert.equal(detail.groups[0].summary.offcutLengthMm,7500);
assert.equal((await adjustments.list({searchNewItemCode:detail.groups[0].resultConfigs[0].itemCode.slice(0,8)})).data.some(r=>r.id===adjustment.id),true);
await assert.rejects(adjustments.create({groups:[{ProductMasterId:source.ProductMaster.id,sourceLengthMm:source.Item.lengthMm,sourceBundleIds:[source.id],results:[]}]}),/QR Generated/);
console.log("PASS: adjustment saves bundles/codes/offcut, invalidates source and rejects reuse");

const reportRows=(await productionPlanReports.list({page:1,pageSize:100})).data;
assert(reportRows.length>=12);assert.deepEqual(new Set(reportRows.map(r=>r.status)),new Set(["ON_CHECKING","FULL_STOCK_IN","PARTIAL_STOCK_IN","QR_GENERATED"]));
const report=await productionPlanReports.get(reportRows.find(r=>r.id!==laneLifecycleDemo.id&&r.status==="ON_CHECKING"&&r.stockInBundles>0).id),lane=report.lanes.find(l=>l.canValidate),so=lane.sources.find(s=>s.sourceType==="SO"),line=so?salesOrders.flatMap(o=>o.lines).find(l=>l.id===so.OrderItemId):null,remaining=line?.qtyRemainingToPlan;
await assert.rejects(productionPlanReports.validateLane(report.id,lane.id,{note:"QA",expectedStockInBundles:lane.stockInBundles+1}),e=>e.status===409);
await productionPlanReports.validateLane(report.id,lane.id,{note:"QA closes remaining gap",expectedStockInBundles:lane.stockInBundles});
assert.equal((await productionPlanReports.get(report.id)).lanes.find(l=>l.id===lane.id).laneStatus,"NOT_COMPLETED");if(line)assert.equal(line.qtyRemainingToPlan,remaining+so.gapPcs);
if(line){const monitor=(await salesOrderPlanningMonitors.lines(so.OrderId,{pageSize:100})).data.find(l=>l.id===line.id);assert.equal(monitor.qtyRemainingToPlan,line.qtyRemainingToPlan);assert(monitor.allocations.some(a=>a.returnedPcs>0));}
const demo = await productionPlanReports.get(laneLifecycleDemo.id);
assert.deepEqual(demo.lanes.map(lane => [lane.laneCode, lane.laneStatus]), [
  ["L01", "QR_GENERATED"], ["L02", "QR_PRINTED"], ["L03", "ON_CHECKING"],
  ["L04", "COMPLETED"], ["L05", "NOT_COMPLETED"], ["L07", "QR_NOT_GENERATED"],
]);
const singleLanePlan = structuredClone(laneLifecycleDemo);
singleLanePlan.lanes = singleLanePlan.lanes.slice(0,1);
singleLanePlan.poLines = singleLanePlan.poLines.filter(line => line.ProductionPlanningLaneId === singleLanePlan.lanes[0].id);
singleLanePlan.bundles = singleLanePlan.bundles.filter(bundle => singleLanePlan.poLines.some(line => line.id === bundle.ProductionPlanningPoLineId));
assert.equal(deriveReport(singleLanePlan).status,"QR_GENERATED");
singleLanePlan.bundles[0].qrPrintedAt = new Date().toISOString();
assert.equal(deriveReport(singleLanePlan).status,"QR_PRINTED");
singleLanePlan.poLines = singleLanePlan.poLines.slice(0,1);
singleLanePlan.poLines[0].bundleCount = 1;
singleLanePlan.poLines[0].allocatedQty = singleLanePlan.bundles[0].piecesCount;
singleLanePlan.bundles = singleLanePlan.bundles.slice(0,1);
singleLanePlan.bundles[0].status = "IN_STOCK";
assert.equal(deriveReport(singleLanePlan).lanes[0].laneStatus,"COMPLETED");
assert.equal(deriveReport(singleLanePlan).status,"FULL_STOCK_IN");
const demoLane = demo.lanes[0];
const demoBundle = demo.qrBundles.find(bundle => bundle.laneId === demoLane.id && bundle.printable);
await assert.rejects(productionPlanReports.validateLane(demo.id,demoLane.id,{note:"QA",expectedStockInBundles:0}),e=>e.status===409);
await productionPlanReports.markQrPrinted(demo.id,[demoBundle.id]);
assert.equal((await productionPlanReports.get(demo.id)).lanes[0].laneStatus,"QR_PRINTED");
assert.equal((await stock.submitMovement("IN",[demoBundle.id])).successCount,1);
assert.equal((await productionPlanReports.get(demo.id)).lanes[0].laneStatus,"ON_CHECKING");
assert.equal((await stock.submitMovement("OUT",[demoBundle.id])).successCount,1);
assert.equal((await productionPlanReports.get(demo.id)).lanes[0].laneStatus,"ON_CHECKING");
console.log("PASS: derived report status coverage, 409 lock, lane validation, released Sales Order quantities and Monitor allocations");

const order=salesOrders.find(o=>o.lines.some(l=>l.qtyRemainingToPlan>6)),planLine=order.lines.find(l=>l.qtyRemainingToPlan>6),product=products.find(p=>p.id===planLine.ProductMasterId),sourceId=crypto.randomUUID(),planned=6;
const inputSource={id:sourceId,sourceType:"SO",OrderId:order.id,OrderItemId:planLine.id,ProductMasterId:product.id,itemCodeSnapshot:planLine.itemCode,productNameSnapshot:product.name,lengthMm:planLine.lengthMm,plannedQty:planned,thicknessMm:product.thicknessMm,diameterMm:product.diameterMm,widthMm:product.widthMm,dryWeightPerM2:product.dryWeightPerM2,densityUsedKgPerM3:2400,minPcsPerBundle:4,maxPcsPerBundle:6,orderCode:order.orderCode,Project:order.Project,Customer:order.Project.Customer};
const planningSlot = { productionDueDate: new Date().toISOString().slice(0, 10), shift: "NIGHT" };
const laneOptions = await productionPlannings.yardLanes(yards[0].id, planningSlot);
const auto = processAutoBundles([{ ...inputSource, quantity: planned }]);
const lanes = allocateLanes(auto, laneOptions.lanes.filter(lane => lane.ready)).lanes.filter(lane => lane.bundles.length);
const initialRemaining=planLine.qtyRemainingToPlan,inputPlan={status:"DRAFT",...planningSlot,YardConfigurationId:yards[0].id,sources:[inputSource],lanes};
const draft=await productionPlannings.create(inputPlan);assert.equal(planLine.qtyRemainingToPlan,initialRemaining);assert.equal((await productionPlannings.editData(draft.id)).draft.status,"DRAFT");
await assert.rejects(productionPlannings.update(draft.id,{...inputPlan,status:"PROCESSED",version:99}),/changed/);
await productionPlannings.update(draft.id,{...inputPlan,status:"PROCESSED",version:draft.version});assert.equal(planLine.qtyRemainingToPlan,initialRemaining-planned);
await assert.rejects(async () => productionPlannings.create({...inputPlan,status:"PROCESSED"}), {code:"LANE_CAPACITY_CHANGED"});
const processed = await productionPlannings.get(draft.id);
assert.equal(processed.sources[0].densityUsedKgPerM3, concreteDensity.byPanelType.XS);
assert.equal(processed.concreteVolumeM3, summarizeConcreteVolume([planningVolumeLine({ ...inputSource, densityUsedKgPerM3: concreteDensity.byPanelType.XS })], true).totalM3);
await assert.rejects(productionPlannings.editData(draft.id),/already processed/);assert((await productionPlannings.bundles(draft.id,{pageSize:100})).data.length>0);
const qrPreviews = (await productionPlannings.bundles(laneLifecycleDemo.id, { pageSize: 100 })).data;
assert.ok(qrPreviews.some(bundle => bundle.qrGenerated && bundle.qrPreviewUrl?.startsWith("data:image/svg+xml")));
assert.ok(qrPreviews.some(bundle => bundle.status === "PENDING_QR" && bundle.qrPreviewUrl === null));
assert.ok(qrPreviews.some(bundle => bundle.status === "INVALID" && bundle.qrPreviewUrl === null));
const draft2=await productionPlannings.create(inputPlan);await productionPlannings.remove(draft2.id,draft2.version);await assert.rejects(productionPlannings.get(draft2.id),/not found/);
const extraSource={...inputSource,id:crypto.randomUUID(),sourceType:"EXTRA",OrderId:null,OrderItemId:null,plannedQty:2};
const mixedLane={...lanes[0],bundles:[...lanes[0].bundles,{id:crypto.randomUUID(),line:{...extraSource,quantity:2},pcsPerBundle:2,usedMm:extraSource.lengthMm*2}]};
const mixedDraft=await productionPlannings.create({...inputPlan,sources:[inputSource,extraSource],lanes:[mixedLane]});const mixedDetail=await productionPlannings.get(mixedDraft.id);assert.equal(mixedDetail.pos.filter(po=>po.poType==="REGULAR").length,1);assert.equal(mixedDetail.pos.filter(po=>po.poType==="EXTRA").length,1);const extraPo=mixedDetail.pos.find(po=>po.poType==="EXTRA");assert.equal(mixedDetail.poLines.find(line=>line.ProductionPlanningSourceId===extraSource.id).ProductionPlanningPoId,extraPo.id);
await productionPlannings.remove(mixedDraft.id,mixedDraft.version);
assert.equal((await salesOrderPlanningMonitors.lines(1,{page:3,pageSize:10})).data.length,5);
// PRD-08 packing list: same slot as the cutting list, bundle counts agree, "n × pcs" breakdown adds up, QR list matches.
{const slot={date:inputPlan.productionDueDate,yardId:yards[0].id,shift:inputPlan.shift},pk=await productionPlannings.packingList(slot),ct=await productionPlannings.cuttingList(slot);
assert(pk.totalBundles>0);assert.equal(pk.totalBundles,ct.totalBundles,"packing and cutting list count the same bundles");
assert(pk.rows.every(row => row.bundleSizes.reduce((sum, size) => sum + size.count * size.pieces, 0) === row.pcs), "packing sizes add up to PCS");
assert(pk.rows.every(row => row.bundleDetails.length === row.bundles), "each planned bundle appears in the details");
assert.equal(pk.qrBundles.length,pk.totalQrReady);assert.equal(pk.totalQrReady,pk.rows.reduce((sum,r)=>sum+r.qrReady,0));}

{
  const plan = structuredClone(processed);
  const [source] = plan.sources;
  const [line] = plan.poLines;
  const [bundle] = plan.bundles;
  source.packingInstruction = "3 + 3 per bundle";
  plan.bundles.push({ ...bundle, bundleCode: "TEST-PACK-2", piecesCount: 5, plannedPiecesCount: 4 });
  const longerSource = { ...source, id: "test-packing-source", lengthMm: source.lengthMm + 100,
    itemCodeSnapshot: generateItemCode(source.itemCodeSnapshot, source.lengthMm + 100), packingInstruction: "" };
  plan.sources.push(longerSource);
  plan.poLines.push({ ...line, id: "test-packing-line", ProductionPlanningSourceId: longerSource.id });
  plan.bundles.push({ ...bundle, bundleCode: "TEST-PACK-3", ProductionPlanningPoLineId: "test-packing-line" });
  const packing = buildPackingList([plan], plan.YardConfigurationId, plan.productionDueDate, plan.shift);
  assert.equal(packing.rows.length, 2, "different lengths of one Product ID have separate packing rows");
  const mixedSizes = packing.rows.find(row => row.itemCode === source.itemCodeSnapshot);
  assert.equal(mixedSizes.instruction, source.packingInstruction);
  assert.deepEqual(mixedSizes.bundleSizes, [{ pieces: 6, count: 1 }, { pieces: 4, count: 1 }]);
  assert.deepEqual(mixedSizes.bundleDetails.map(row => [row.bundleCode, row.plannedPieces]), [[bundle.bundleCode, 6], ["TEST-PACK-2", 4]]);
  assert.equal(packing.qrBundles.find(row => row.bundleCode === "TEST-PACK-2").piecesCount, 5);
}
console.log("PASS: draft/create/edit/process/delete versions, processed SO counter write-through, bundle read, Monitor pagination, packing list (PRD-08)");
console.log("PASS: WP5/WP6 API and pure logic regression checks; browser NOT RUN (host sandbox blocks browser processes)");
