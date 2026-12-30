// Deterministic in-memory checks for WP5/WP6; no browser or real backend writes.
import assert from "node:assert/strict";
import { stock } from "../js/api/stock.js";
import { adjustments } from "../js/api/adjustments.js";
import { brokenProduct } from "../js/api/broken-product.js";
import { buildCuttingList, buildPackingList, productionPlannings } from "../js/api/production-plannings.js";
import { salesOrderPlanningMonitors } from "../js/api/sales-order-planning-monitors.js";
import { deriveReport, productionPlanReports } from "../js/api/production-plan-reports.js";
import { items,bundles } from "../js/mock/stock.js";
import { plannings,salesOrders,products } from "../js/mock/production-plannings.js";
import { generateItemCode } from "../js/pages/inventories/item-code-logic.js";
import { normalizeCode,getStockReportPeriodError,summarize } from "../js/pages/inventories/stock-logic.js";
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
assert.equal((await stock.items({page:2,pageSize:10})).data.length,10);
assert((await stock.items({lowStockOnly:true,pageSize:100})).data.every(item=>item.stockPcs<10));
const stagedPlan = plannings[0];
const report = await productionPlanReports.get(stagedPlan.id);
assert.equal(report.lanes[0].laneStatus,"NOT_COMPLETED");
assert.equal(report.lanes[0].canValidate,false);
assert.equal(report.lanes[0].stockInBundles,1);
const stocked=bundles.find(b=>b.status==="IN_STOCK"), stockedItem=items.find(i=>i.id===stocked.Item.id), initialStock=stockedItem.stockPcs;
assert.equal((await stock.inventoryMovements({itemId:stockedItem.id})).count,1);
await assert.rejects(stock.submitMovement("IN",[stocked.id,stocked.id]),/unique/);
assert.equal((await stock.submitMovement("OUT",[stocked.id])).successCount,1);
assert.equal(stockedItem.stockPcs,initialStock-stocked.piecesCount);
assert.equal((await stock.submitMovement("IN",[stocked.id])).failedCount,1, "the staged lane was already validated");
stocked.status = "IN_STOCK";
stockedItem.stockPcs = initialStock;
assert.equal((await brokenProduct.list({pageSize:100})).data.length,0);
await assert.rejects(brokenProduct.create({bundleCode:stocked.bundleCode,brokenQuantity:stocked.piecesCount+1,reason:"CRACK_BROKEN_PANEL"}),/between/);
await assert.rejects(brokenProduct.create({bundleCode:stocked.bundleCode,brokenQuantity:1,reason:"TOO_COARSE"}),/Please select reason/);
await brokenProduct.create({bundleCode:stocked.bundleCode,brokenQuantity:1,reason:"CRACK_BROKEN_PANEL",remarks:"QA"});
assert.equal((await brokenProduct.list({status:"Reported",pageSize:100})).data.length,1);
assert.equal(stockedItem.stockPcs,initialStock-1,"INV-04.2: one broken piece deducts one from stock");
stockedItem.stockPcs=initialStock;

assert.equal((await adjustments.list({pageSize:100})).data.length,0);
const adjustment=await adjustments.create({groups:[{ProductMasterId:stocked.ProductMaster.id,sourceLengthMm:stocked.Item.lengthMm,sourceBundleIds:[stocked.id],reason:"Replacement at loading — damaged edge",results:[{lengthMm:stocked.ProductMaster.minLengthMm,bundles:[{qty:1,piecesCount:stocked.piecesCount}]}]}]}); // PM-INV-07: was 1500 mm, below this product's minimum
const detail=await adjustments.get(adjustment.id);
assert.equal(detail.generatedBundles.length,1);
assert.equal(detail.groups[0].summary.offcutLengthMm,stocked.piecesCount*(stocked.Item.lengthMm-stocked.ProductMaster.minLengthMm));
assert.equal(stocked.status,"INVALID");
assert.equal((await adjustments.list({searchReason:"Replacement",pageSize:100})).data.length,1,"INV-04.6: searching by reason finds replacement adjustment");
assert.equal((await adjustments.list({searchReason:"Unrelated",pageSize:100})).data.length,0);
await assert.rejects(adjustments.create({groups:[{ProductMasterId:stocked.ProductMaster.id,sourceLengthMm:stocked.Item.lengthMm,sourceBundleIds:[stocked.id],results:[]}]}),/Expected status: IN STOCK/);
console.log("PASS: staged stock, closed-lane validation, empty broken/repacking history, and local scan/repacking actions");

const order=salesOrders[0],planLine=order.lines[0],product=products.find(p=>p.id===planLine.ProductMasterId),sourceId=crypto.randomUUID(),planned=planLine.qtyRemainingToPlan;
const inputSource={id:sourceId,sourceType:"SO",OrderId:order.id,OrderItemId:planLine.id,ProductMasterId:product.id,itemCodeSnapshot:planLine.itemCode,productNameSnapshot:product.name,lengthMm:planLine.lengthMm,plannedQty:planned,thicknessMm:product.thicknessMm,diameterMm:product.diameterMm,widthMm:product.widthMm,dryWeightPerM2:product.dryWeightPerM2,densityUsedKgPerM3:2400,minPcsPerBundle:4,maxPcsPerBundle:6,orderCode:order.orderCode,Project:order.Project,Customer:order.Project.Customer};
const planningSlot = { productionDueDate: new Date().toISOString().slice(0, 10), shift: "NIGHT" };
const laneOptions = await productionPlannings.yardLanes(stagedPlan.YardConfigurationId, planningSlot);
const auto = processAutoBundles([{ ...inputSource, quantity: planned }]);
const lanes = allocateLanes(auto, laneOptions.lanes.filter(lane => lane.ready)).lanes.filter(lane => lane.bundles.length);
const laneNote = "Mark end A & keep face clear";
const initialRemaining=planLine.qtyRemainingToPlan,inputPlan={status:"DRAFT",...planningSlot,YardConfigurationId:stagedPlan.YardConfigurationId,sources:[inputSource],
  lanes: lanes.map((lane, index) => index === 0 ? { ...lane, customisation: `  ${laneNote}  `, cementType: "OPC", packingInstruction: "2+2 per bundle" } : lane)};
const draft2=await productionPlannings.create(inputPlan);await productionPlannings.remove(draft2.id,draft2.version);await assert.rejects(productionPlannings.get(draft2.id),/not found/);
const draft=await productionPlannings.create(inputPlan);assert.equal(planLine.qtyRemainingToPlan,initialRemaining);assert.equal((await productionPlannings.editData(draft.id)).draft.status,"DRAFT");
assert.equal((await productionPlannings.editData(draft.id)).draft.lanes[0].customisation, laneNote);
assert.equal((await productionPlannings.editData(draft.id)).draft.lanes[0].cementType, "OPC");
const reportSlot = { productionDueDate: inputPlan.productionDueDate, shift: inputPlan.shift, yardId: inputPlan.YardConfigurationId };
const draftLaneUsage = (await productionPlanReports.laneUsage(reportSlot)).find(lane => lane.plans.some(plan => plan.id === draft.id));
const draftUsage = draftLaneUsage.plans.find(plan => plan.id === draft.id);
assert.equal(draftUsage.status, "DRAFT");
assert.equal(draftUsage.plannedMm, planned * inputSource.lengthMm);
assert.equal(draftUsage.items[0].pcs, planned);
assert.equal(draftLaneUsage.plannedMm, 0, "draft allocation does not consume processed length");
assert((await productionPlannings.yardLanes(reportSlot.yardId, { ...reportSlot, includeDraft: false })).lanes.find(lane => lane.BcResourceId === draftLaneUsage.BcResourceId).ready);
await assert.rejects(productionPlannings.update(draft.id,{...inputPlan,status:"PROCESSED",version:99}),/changed/);
await productionPlannings.update(draft.id,{...inputPlan,status:"PROCESSED",version:draft.version});assert.equal(planLine.qtyRemainingToPlan,initialRemaining-planned);
const processedUsage = (await productionPlanReports.laneUsage(reportSlot)).find(lane => lane.BcResourceId === draftLaneUsage.BcResourceId);
assert.equal(processedUsage.plans.find(plan => plan.id === draft.id).status, "PROCESSED");
assert.equal(processedUsage.plannedMm, draftUsage.plannedMm);
const cutWithCustomisation = await productionPlannings.cuttingList({ date: reportSlot.productionDueDate, shift: reportSlot.shift, yardId: reportSlot.yardId });
assert.equal(cutWithCustomisation.rows.find(row => row.laneCode === lanes[0].laneCode)?.customisation, laneNote);
assert.equal(cutWithCustomisation.rows.find(row => row.laneCode === lanes[0].laneCode)?.cementType, "OPC");
{ // SYNC-10 mock: each Production Order of a processed plan is logged as an E-Ordering → BC push, then settles.
  const { bcIntegrationLogs } = await import("../js/mock/settings.js");
  const pos = (await productionPlannings.get(draft.id)).pos, runs = bcIntegrationLogs.filter(r => r.domain === "PRODUCTION_ORDER" && r.sourceId === String(draft.id));
  assert.ok(pos.length > 0); assert.equal(runs.length, pos.length);
  assert.ok(runs.every(r => r.direction === "EORDERING_TO_BC" && r.activityLabel === "Create Production Order"));
  await new Promise(done => setTimeout(done, 1000));
  assert.ok(runs.every(r => r.status === "SUCCESS"), "runs settle");
  assert.ok((await productionPlannings.get(draft.id)).pos.every(po => po.bcProductionOrderCreateStatus === 3), "plan POs settle");
}
await assert.rejects(async () => productionPlannings.create({...inputPlan,status:"PROCESSED"}), /Sales Order quantities are unavailable/);
const processed = await productionPlannings.get(draft.id);
assert.equal((await stock.lookupBundle(processed.bundles[0].bundleCode)).packingInstruction, "2+2 per bundle");
assert.equal(processed.sources[0].densityUsedKgPerM3, concreteDensity.byPanelType.XS);
assert.equal(processed.concreteVolumeM3, summarizeConcreteVolume([planningVolumeLine({ ...inputSource, densityUsedKgPerM3: concreteDensity.byPanelType.XS })], true).totalM3);
await assert.rejects(productionPlannings.editData(draft.id),/already processed/);assert((await productionPlannings.bundles(draft.id,{pageSize:100})).data.length>0);
const qrPreviews = (await productionPlannings.bundles(stagedPlan.id, { pageSize: 100 })).data;
assert.ok((await productionPlannings.bundles(processed.id, { pageSize: 100 })).data.some(bundle => bundle.qrGenerated && bundle.qrPreviewUrl?.startsWith("data:image/svg+xml")));
assert.ok(qrPreviews.some(bundle => bundle.status === "INVALID" && bundle.qrPreviewUrl === null));
const stockSource={...inputSource,sourceType:"WITHOUT_SO",OrderId:null,OrderItemId:null};
const extraSource={...stockSource,id:crypto.randomUUID(),sourceType:"EXTRA",OrderId:null,OrderItemId:null,plannedQty:2};
const mixedLane={...lanes[0],bundles:[...lanes[0].bundles.map(bundle=>({...bundle,line:{...bundle.line,...stockSource}})),{id:crypto.randomUUID(),line:{...extraSource,quantity:2},pcsPerBundle:2,usedMm:extraSource.lengthMm*2}]};
const mixedDraft=await productionPlannings.create({...inputPlan,productionDueDate:new Date(Date.now()+86400000).toISOString().slice(0,10),sources:[stockSource,extraSource],lanes:[mixedLane]});const mixedDetail=await productionPlannings.get(mixedDraft.id);assert.equal(mixedDetail.pos.filter(po=>po.poType==="REGULAR").length,1);assert.equal(mixedDetail.pos.filter(po=>po.poType==="EXTRA").length,1);const extraPo=mixedDetail.pos.find(po=>po.poType==="EXTRA");assert.equal(mixedDetail.poLines.find(line=>line.ProductionPlanningSourceId===extraSource.id).ProductionPlanningPoId,extraPo.id);
await productionPlannings.remove(mixedDraft.id,mixedDraft.version);
assert.equal((await salesOrderPlanningMonitors.lines(order.id,{page:1,pageSize:10})).data.length,order.lines.length);
// PRD-08 packing list: same slot as the cutting list, bundle counts agree, "n × pcs" breakdown adds up, QR list matches.
{const slot={date:inputPlan.productionDueDate,yardId:stagedPlan.YardConfigurationId,shift:inputPlan.shift},pk=await productionPlannings.packingList(slot),ct=await productionPlannings.cuttingList(slot);
assert(pk.totalBundles>0);assert.equal(pk.totalBundles,ct.totalBundles,"packing and cutting list count the same bundles");
assert.ok(Math.abs(ct.volumeByPanelType.reduce((total, group) => total + group.volumeM3, 0) - ct.totalM3) < 1e-9);
assert(pk.rows.every(row => row.bundleSizes.reduce((sum, size) => sum + size.count * size.pieces, 0) === row.pcs), "packing sizes add up to PCS");
assert(pk.rows.every(row => row.bundleDetails.length === row.bundles), "each planned bundle appears in the details");
assert.equal(pk.qrBundles.length,pk.totalQrReady);assert.equal(pk.totalQrReady,pk.rows.reduce((sum,r)=>sum+r.qrReady,0));}

{
  const plan = structuredClone(processed);
  const [source] = plan.sources;
  const [line] = plan.poLines;
  const [bundle] = plan.bundles;
  const lane = plan.lanes.find(l => l.id === line.ProductionPlanningLaneId);
  delete lane.packingInstruction; // legacy source note
  source.packingInstruction = "3 + 3 per bundle";
  bundle.piecesCount = 6;
  bundle.plannedPiecesCount = 6;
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

  const standard = { ...source, id: "test-standard-source", packingInstruction: "" };
  plan.sources.push(standard);
  plan.poLines.push({ ...line, id: "test-standard-line", ProductionPlanningSourceId: standard.id, allocatedQty: 6 });
  const cutting = buildCuttingList([plan], plan.YardConfigurationId, plan.productionDueDate, plan.shift);
  const cuttingRow = cutting.rows.find(row => row.itemCode === source.itemCodeSnapshot);
  assert.equal(cutting.rows.length, 2, "the same lane, item and length stay together");
  assert.equal(cuttingRow.standardPackingPcs, 6);
  assert.deepEqual(cuttingRow.packingNotes.map(({ instruction, pcs }) => [instruction, pcs]), [[source.packingInstruction, line.allocatedQty]]);
  assert.equal(cuttingRow.pcs, line.allocatedQty + 6);
  assert.equal(cutting.volumeByPanelType[0].label, "XS");
  for (const instruction of ["2+2 per bundle", ""]) {
    lane.packingInstruction = instruction;
    const slot = [[plan], plan.YardConfigurationId, plan.productionDueDate, plan.shift];
    assert(buildPackingList(...slot).rows.every(row => row.instruction === instruction));
    const notes = buildCuttingList(...slot).rows.flatMap(row => row.packingNotes);
    assert.deepEqual([...new Set(notes.map(note => note.instruction))], instruction ? [instruction] : []);
  }
}
console.log("PASS: draft/create/edit/process/delete versions, processed SO counter write-through, bundle read, Monitor pagination, packing list (PRD-08)");
{ // PM-INV-01: Stock In Summary groups by item + planning; bundles without a planning keep item + BC order + line.
  const b = (planning, bc, line, packing) => ({ Item: { id: "item" }, ProductionPlanning: planning ? { id: planning, code: planning } : undefined, bcProdOrderNo: bc, bcProdOrderLineNo: line, piecesCount: 6, packingInstruction: packing });
  const rows = summarize([b("P1", "BC-1", null, "2+2"), b("P1", "BC-2", null, "3+3"), b("P2", "BC-3")], "IN");
  assert.deepEqual(rows.map(r => [r.ProductionPlanning.code, r.totalBundles, r.totalPcs, [...r.packings]]), [["P1", 2, 12, ["2+2", "3+3"]], ["P2", 1, 6, []]]);
  assert.deepEqual(summarize([b(null, "BC-1", "10000"), b(null, "BC-1", "10000"), b(null, "BC-1", "20000"), b(null, "BC-2", "10000")], "IN").map(r => r.totalBundles), [2, 1, 1]);
}
{ // PM-INV-02: the product maximum (6) does not apply to an Extra bundle; SO and Without SO bundles keep it.
  const product = products.find(row => row.id === stockSource.ProductMasterId), originalMaximum = product.maxPcsPerBundle;
  product.maxPcsPerBundle = 6;
  const twin = { ...extraSource, id: crypto.randomUUID() };
  const extras = [extraSource, twin].map(source => ({ ...source, plannedQty: 9 }));
  const laneBundles = [mixedLane.bundles[0], ...extras.map(line => ({ id: crypto.randomUUID(), line: { ...line, quantity: 9 }, pcsPerBundle: 9, usedMm: line.lengthMm * 9 }))];
  const { id } = await productionPlannings.create({ ...inputPlan, status: "PROCESSED", productionDueDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10), sources: [{ ...stockSource, plannedQty: laneBundles[0].pcsPerBundle }, ...extras], lanes: [{ ...lanes[0], bundles: laneBundles }] });
  const plan = plannings.find(row => row.id === id);
  await productionPlanReports.markQrPrinted(id, plan.bundles.map(row => row.id));
  const [regular, down, up] = plan.bundles;
  assert.deepEqual([down.piecesCount, up.piecesCount, plan.bundles.length], [9, 9, 3], "an Extra source above the maximum is one bundle");
  const stockIn = async (bundle, piecesCount, reason, actor) => (await stock.submitMovement("IN", [bundle.id], actor, { [bundle.id]: { piecesCount, reason } })).results[0];
  assert.equal((await stock.lookupBundle(down.bundleCode)).maxPackedPieces, null);
  assert.equal((await stock.lookupBundle(regular.bundleCode)).maxPackedPieces, 6);
  for (const [pcs, reason, message] of [[8, " ", /reason/], [10, "", /reason/], [0, "Count", /whole number/], [8.5, "Count", /whole number/]]) {
    const result = await stockIn(down, pcs, reason);
    assert.equal(result.status, "FAILED"); assert.match(result.reasonMessage, message);
  }
  assert.match((await stockIn(down, 8, "Count", { id: 2, permissions: ["inventory.stock_movement.stock_in"] })).reasonMessage, /authorised/);
  assert.match((await stockIn(regular, 7, "Count")).reasonMessage, /1 to 6/);
  const planSource = plan.sources[0];
  product.maxPcsPerBundle = planSource.maxPcsPerBundle = null;
  assert.match((await stockIn(regular, 3, "Count")).reasonMessage, /unavailable/, "a missing maximum stays an error for non-Extra");
  product.maxPcsPerBundle = planSource.maxPcsPerBundle = 6;
  const item = items.find(row => row.id === down.Item.id), opening = item.stockPcs;
  for (const [bundle, pcs] of [[down, 8], [up, 10]]) {
    const result = await stockIn(bundle, pcs, "Counted at packing");
    assert.deepEqual([result.status, result.quantityChange?.actual, result.quantityChange?.returnedPcs, bundle.piecesCount], ["SUCCESS", pcs, 0, pcs]);
  }
  assert.equal(item.stockPcs - opening, 18);
  { // PM-INV-08: a result bundle follows the product maximum (6) unless every source bundle of the group is Extra.
    const { adjustments } = await import("../js/api/adjustments.js");
    const { adjustments: records } = await import("../js/mock/adjustments.js");
    const { groupMaxPieces, bundlePiecesError } = await import("../js/pages/inventories/adjustment-logic.js");
    const rows = await Promise.all([down, up, regular].map(bundle => stock.lookupBundle(bundle.bundleCode)));
    assert.deepEqual(rows.map(row => row.maxResultPieces), [null, null, 6]);
    assert.deepEqual([groupMaxPieces(rows.slice(0, 2)), groupMaxPieces(rows), bundlePiecesError(6, 6), bundlePiecesError(null, 99)], [null, 6, "", ""]);
    const repack = (sources, sizes) => adjustments.create({ groups: [{ ProductMasterId: product.id, sourceLengthMm: down.Item.lengthMm,
      sourceBundleIds: sources.map(row => row.id), results: [{ lengthMm: down.Item.lengthMm, bundles: sizes.map(piecesCount => ({ qty: 1, piecesCount })) }] }] });
    // Owner decision 2026-12-30: an Adjustment starts In Stock only, so the regular bundle is received first.
    await assert.rejects(repack([down, regular], [6, 6, regular.piecesCount]), /This bundle is not in stock yet\. Stock In it first\./);
    assert.equal((await stock.submitMovement("IN", [regular.id])).successCount, 1);
    const before = [records.length, down.status, regular.status];
    await assert.rejects(repack([down, regular], [8, regular.piecesCount]), /A bundle of this product holds at most 6 pieces/, "Extra mixed with another source keeps the maximum");
    assert.deepEqual([records.length, down.status, regular.status], before, "rejection writes nothing");
    await repack([down, up], [18]);
    assert.deepEqual([records.length, down.status, up.status], [before[0] + 1, "INVALID", "INVALID"], "all-Extra sources may exceed the maximum");
    // Amended 2026-12-30: incomplete product data blocks a result bundle (backend e5de0c0, web form), never Full Crushing.
    const L = down.Item.lengthMm, settings = { minLengthMm: product.minLengthMm, maxLengthMm: product.maxLengthMm, lengthStepMm: product.lengthStepMm };
    const group = results => ({ groups: [{ ProductMasterId: product.id, sourceLengthMm: L, sourceBundleIds: [regular.id], results, reason: "Damaged" }] });
    const whole = [{ lengthMm: L, bundles: [{ qty: 1, piecesCount: regular.piecesCount }] }], unchanged = [records.length, regular.status];
    product.maxPcsPerBundle = planSource.maxPcsPerBundle = null;
    const unknown = await stock.lookupBundle(regular.bundleCode);
    assert.deepEqual([unknown.maxResultPieces, unknown.isExtraOnly, groupMaxPieces([unknown]), bundlePiecesError(undefined, 1)], [null, false, undefined, "Product PCS maximum unavailable"]);
    assert.deepEqual([groupMaxPieces([rows[0], { ...rows[1], maxResultPieces: null }]), groupMaxPieces([rows[0], unknown])], [null, undefined], "only an all-Extra group goes without a maximum");
    await assert.rejects(adjustments.create(group(whole)), /Product PCS maximum unavailable/);
    product.maxPcsPerBundle = planSource.maxPcsPerBundle = 6;
    for (const key of Object.keys(settings)) {
      product[key] = null;
      await assert.rejects(adjustments.create(group(whole)), /Product length constraints unavailable/, `${key} missing blocks a repack`);
      product[key] = settings[key];
    }
    assert.deepEqual([records.length, regular.status], unchanged, "rejections write nothing");
    product.maxPcsPerBundle = planSource.maxPcsPerBundle = product.minLengthMm = null;
    await adjustments.create(group([]));
    assert.deepEqual([records.length, regular.status], [unchanged[0] + 1, "INVALID"], "Full Crushing has no result bundle, so it is not blocked");
    Object.assign(product, settings);
    product.maxPcsPerBundle = planSource.maxPcsPerBundle = 6;
  }
  product.maxPcsPerBundle = originalMaximum;
}
{ // PM-INV-07, amended 2026-12-30: every result length follows the product range and step, measured from the minimum, also a repack.
  const { resultLengthError, adjustmentGroupErrors } = await import("../js/pages/inventories/adjustment-logic.js");
  const rule = { minLengthMm: 110, maxLengthMm: 2000, lengthStepMm: 50 }, message = /^Length must be 110 - 2000 mm, in steps of 50 mm from 110 mm$/;
  for (const lengthMm of [100, 2500, 150, 135, 3025]) assert.match(resultLengthError(rule, lengthMm), message, `${lengthMm} mm rejected`);
  for (const lengthMm of [110, 160, 1910, 1960]) assert.equal(resultLengthError(rule, lengthMm), "", `${lengthMm} mm accepted`);
  for (const broken of [undefined, { ...rule, minLengthMm: null }, { ...rule, maxLengthMm: null }, { ...rule, lengthStepMm: null }, { ...rule, lengthStepMm: 0 }, { ...rule, maxLengthMm: 100 }, { ...rule, minLengthMm: 110.5 }]) {
    assert.equal(resultLengthError(broken, 160), "Product length constraints unavailable", "missing or invalid length settings block a result");
  }
  const group = lengthMm => ({ ProductMaster: rule, sourceLengthMm: 3025, sourceBundles: [{ piecesCount: 6, maxResultPieces: 6 }], results: [{ lengthMm, bundles: [{ qty: 1, piecesCount: 6 }] }] });
  assert.match(adjustmentGroupErrors(group(3025))[0], message, "same-length repack of an off-range source is blocked");
  assert.deepEqual(adjustmentGroupErrors({ ...group(3025), results: [] }), [], "Full Crushing of that source is not blocked");
  assert.deepEqual(adjustmentGroupErrors({ ...group(160), sourceBundles: [{ piecesCount: 6, maxResultPieces: null }] }), ["Product PCS maximum unavailable"], "no known maximum blocks a result");
  assert.deepEqual(adjustmentGroupErrors({ ...group(160), sourceBundles: [{ piecesCount: 6, maxResultPieces: null, isExtraOnly: true }] }), [], "all-Extra sources need no maximum");
  assert.deepEqual(adjustmentGroupErrors({ ...group(160), ProductMaster: {}, sourceBundles: [{ piecesCount: 6, isExtraOnly: true }] }), ["Product length constraints unavailable"], "all-Extra sources still need length settings");
  assert.match(adjustmentGroupErrors(group(150))[0], message, "the form blocks an off-step recut");
  const sized = (...sizes) => adjustmentGroupErrors({ ProductMaster: rule, sourceLengthMm: 3025, sourceBundles: [{ piecesCount: 6, maxResultPieces: 6 }, { piecesCount: 6, maxResultPieces: 6 }],
    results: sizes.map(([qty, piecesCount]) => ({ lengthMm: 1960, bundles: [{ qty, piecesCount }] })) });
  assert.match(sized([1, 8], [1, 4])[0], /at most 6 pieces/, "8 + 4 at maximum 6 is blocked");
  assert.deepEqual([sized([2, 6]), sized([3, 4])], [[], []], "6 + 6 and 3 x 4 are accepted");
}
console.log("PASS: result length range and step, also for a repack (PM-INV-07), maximum pieces per result bundle (PM-INV-08), incomplete product data blocks a result but not Full Crushing");
console.log("PASS: Stock In Summary grouping (PM-INV-01), Extra quantity without a maximum (PM-INV-02)");
console.log("PASS: WP5/WP6 API and pure logic regression checks");
