import assert from "node:assert/strict";
const session={user:{id:99,permissions:["*"]}};
globalThis.localStorage={getItem:()=>JSON.stringify(session)};
const {api}=await import("../js/api.js");
const {master, orderData}=await import("../js/mock/staging-data.js");
const {nodeState,leafIds,buildPermissionTree}=await import("../js/pages/master-data/role-permission-logic.js");
const {generatePanelCode}=await import("../js/pages/master-data/product-logic.js");
const {validCapacity,laneTotals}=await import("../js/pages/master-data/yard-logic.js");
const {createRequestGuard}=await import("../js/pages/master-data/md-ui.js");
const {getImportResultSummary}=await import("../js/pages/master-data/bc-import.js");
const {wireTruckForm}=await import("../js/pages/master-data/truck-form.js");
const {mapBcItemToProduct}=await import("../js/pages/master-data/product-logic.js");
// Read-only Truck details must disable the uploader and remove buttons too.
const readonlyControls=Array.from({length:5},()=>({disabled:false}));
wireTruckForm({querySelector:()=>({querySelectorAll:selector=>selector==="[data-upload]"?[]:readonlyControls,addEventListener(){}})},{disabled:true});
assert(readonlyControls.every(control=>control.disabled));
// Resolve Yard B before stale Yard A: only B may publish lanes/name/version.
const requests=createRequestGuard(),isA=requests.begin(),isB=requests.begin();let selectedYard;
await Promise.all([new Promise(resolve=>setTimeout(()=>{if(isA())selectedYard="A";resolve();},20)),new Promise(resolve=>setTimeout(()=>{if(isB())selectedYard="B";resolve();},1))]);assert.equal(selectedYard,"B");requests.invalidate();assert.equal(isB(),false);
for(const domain of ["products","customers","projects"]){const key={products:"missingItemNos",customers:"missingCustomerNos",projects:"missingBsoNos"}[domain];const summary=getImportResultSummary({summary:{[key]:["missing"],synced:0}},domain);assert.equal(summary.hasWarning,true);assert(summary.description.includes("missing 1"));}
const mappedBc=mapBcItemToProduct({no:"PC07064075503000N00",description:"Actual BC fields",panel:"XS",normalizedProductCode:"PX0706407550XXXXN00",thickness:90,diameter:50,hollow:6,width:650,length:3100,kgPerM2:125,baseUOM:"PCS",remarks:"Actual BC remarks"});
assert.deepEqual([mappedBc.thicknessMm,mappedBc.diameterMm,mappedBc.hollowCount,mappedBc.widthMm,mappedBc.wireType,mappedBc.wiredCode,mappedBc.unitOfMeasure,mappedBc.dryWeightPerM2,mappedBc.notes],[90,50,6,650,"NON_WIRE","00","PCS",125,"Actual BC remarks"]);assert.equal(mappedBc.code,"PX0905006650XXXXN00");assert.equal(mappedBc.ImageUpload,null);
assert.equal(mapBcItemToProduct({no:"20000001",description:"BC Accessory",baseUOM:"BOX",unitWeightKg:8}).category,"ACCESSORY");
const trucks=await api.trucks.list();assert.equal(trucks.meta.total,master.trucks.length);assert(trucks.data.every((r,i,a)=>!i||a[i-1].maxLoadTon<=r.maxLoadTon));await assert.rejects(api.trucks.create({size:trucks.data[0].size,maxLoadTon:trucks.data[0].maxLoadTon,belowToleranceTon:0}),/truck_size_maxload_unique/);await assert.rejects(api.trucks.create({size:"STANDARD",maxLoadTon:2,belowToleranceTon:3}),/Below tolerance/);const truck=await api.trucks.create({size:"STANDARD",maxLoadTon:3.2,belowToleranceTon:0.2,aboveToleranceTon:0.2,status:"ACTIVE"});await api.trucks.update(truck.id,{...truck,maxLoadTon:3.3});await api.trucks.remove(truck.id);
const internal=await api.permissions.list({roleType:"INTERNAL"}),external=await api.permissions.list({roleType:"EXTERNAL"});
assert(internal.permissionsFlat.length>external.permissionsFlat.length);assert.equal(internal.permissionsTree.length,5);
const node={permissions:[{id:"a"},{id:"b"}]};assert.equal(nodeState(node,new Set(["a"])),"indeterminate");assert.equal(nodeState(node,new Set(["a","b"])),"checked");
const role=await api.roles.create({name:"QA Transport",roleType:"INTERNAL",PermissionIds:["master_data.truck.create"]});assert(role.PermissionIds.includes("master_data.truck.read"));
await assert.rejects(api.roles.create({name:"QA Transport",roleType:"INTERNAL",PermissionIds:[]}),/already exists/);
await assert.rejects(api.roles.create({name:"QA External",roleType:"EXTERNAL",PermissionIds:["master_data.truck.read"]}),/not allowed/);
await assert.rejects(api.roles.remove("019bc01c-0bcc-744f-83e0-5643f68d4380"),/protected/);
const protectedRole=await api.roles.get("019bc01c-0bcc-744f-83e0-5643f68d4380");await api.roles.update(protectedRole.id,{name:"Renamed Admin",PermissionIds:protectedRole.PermissionIds});await assert.rejects(api.roles.remove(protectedRole.id),/protected/);const unprotectedAdmin=await api.roles.create({name:"Admin",roleType:"INTERNAL",PermissionIds:[]});await api.roles.remove(unprotectedAdmin.id);await api.roles.update(protectedRole.id,{name:"Admin",PermissionIds:protectedRole.PermissionIds});
await api.roles.remove(role.id);
const users=await api.accounts.list({accountType:"INTERNAL",page:2,pageSize:10});assert.equal(users.meta.total,master.accounts.length);assert(users.data.every(r=>r.CustomerId==null));
const actor=users.data[0];session.user.id=actor.id;await assert.rejects(api.accounts.remove(actor.id),/own account/);session.user.id=99;
const account=await api.accounts.create({fullName:"QA Account",email:"qa@joegreen.test",RoleId:actor.RoleId,status:"ACTIVE",password:"Secret123!",confirmPassword:"Secret123!"});assert(!("password"in account));await assert.rejects(api.accounts.create({email:account.email,fullName:"Duplicate"}),/already exists/);await api.accounts.update(account.id,{fullName:"Updated QA",email:account.email,RoleId:actor.RoleId,status:"ACTIVE"});await api.accounts.remove(account.id);
assert.equal(generatePanelCode({panelType:"XS",thicknessMm:100,diameterMm:64,hollowCount:7,widthMm:600,wireType:"WIRED",wiredCode:"30"}),"PX1006407600XXXXW30");
const products=await api.products.list({page:1,pageSize:100});assert.equal(products.meta.total,master.products.length);
const [bcs, searched] = await Promise.all([
  api.products.list({ category: "ACCESSORY", status: "PUBLISHED", pageSize: 100 }),
  api.products.list({ search: "  XS Panel 2  " }),
]);
assert.equal(bcs.meta.total, master.products.filter(row => row.category === "ACCESSORY").length);
assert.equal(searched.meta.total, 0);
assert.equal(products.data[0].panelType, "XS");
const productPrefixMatches = (await api.products.bcSearch({ no: " px " })).items;
assert.deepEqual(new Set(productPrefixMatches.slice(0, 10).map(row => row.no.slice(0, 2))), new Set(["PS", "PC"]));
assert(productPrefixMatches.every(row => /^(PS|PC)/.test(row.no)));
const rawPrefixMatches = (await api.products.bcSearch({ no: "PS" })).items;
assert(rawPrefixMatches.length && rawPrefixMatches.every(row => row.no.startsWith("PS")));
assert.deepEqual(bcs.data.map(row => row.code), bcs.data.map(row => row.code).sort().reverse());
const [accessory] = (await api.products.bcSearch({ no: "20000001" })).items;
const accessoryMaster = await api.products.get(accessory.localStatus.productMasterId);
assert.deepEqual([accessory.localStatus.status, accessory.localStatus.itemId, accessoryMaster.code, accessoryMaster.unitWeightKg, accessoryMaster.unitOfMeasure],
  ["IMPORTED", null, "20000001", 40, "BAG"]);
const accessoryImport = await api.products.bcImport({ itemNos: [accessory.no] });
assert.equal((await api.products.bcImportStatus(accessoryImport.jobId)).result.summary.synced, 0);

const variantNos = ["PC0800000802520N00", "PC0800000801000N00"];
const [beforeVariant] = (await api.products.bcSearch({ no: variantNos[0] })).items;
assert.equal(beforeVariant.localStatus.status, "NEW");
const existingPanel = master.products.find(row => row.code === beforeVariant.normalizedProductCode);
const lengths = [existingPanel.minLengthMm, existingPanel.maxLengthMm];
const variantImport = await api.products.bcImport({ itemNos: variantNos });
const variantSummary = (await api.products.bcImportStatus(variantImport.jobId)).result.summary;
assert.deepEqual([variantSummary.synced, variantSummary.merged], [0, 2]);
assert.equal(master.products.length, products.meta.total);
const { runId } = await api.products.bcSync({ itemNos: [accessory.no, ...variantNos] });
for (let attempt = 0; attempt < 8 && (await api.products.bcSyncStatus()).isQueuedOrRunning; attempt++) {}
const { details } = await api.settings.bcLogDetail(runId);
assert.deepEqual(details.syncLogs.map(row => row.status), ["MERGED", "MERGED", "MERGED"]);
assert.deepEqual([existingPanel.minLengthMm, existingPanel.maxLengthMm], lengths);
for (const no of variantNos) {
  const [variant] = (await api.products.bcSearch({ no })).items;
  assert.deepEqual([variant.localStatus.status, variant.localStatus.productMasterId], ["IMPORTED", existingPanel.id]);
}
const published=products.data.find(r=>r.category==="PANEL"&&r.everPublished);
const hollow = await api.products.get(master.products.find(row => row.code === "PX1006407600XXXXV30").id);
assert.deepEqual([hollow.code, hollow.name, hollow.bcProductName, hollow.dryWeightPerM2, hollow.minLengthMm, hollow.maxLengthMm, hollow.lengthStepMm],
  ["PX1006407600XXXXV30", "Joe Green Wall Panel", "Joe Green Wall Panel - Custom Hollow (V)", 149.08, 100, 7700, 50]);
const hollowVariants = (await api.products.bcSearch({ no: "PC100640760005" })).items.filter(row=>[500,550].includes(row.length));
assert.deepEqual(hollowVariants.map(item => [item.length, item.localStatus.productMasterId]).sort((a,b)=>a[0]-b[0]), [[500, hollow.id], [550, hollow.id]]);
await assert.rejects(api.products.update(published.id,{name:"blocked"}),/Business Central|locked/);
await assert.rejects(api.products.update(published.id,{widthMm:600}),/Business Central/);
assert.equal(api.products.create, undefined); // every product comes from BC (2026-12-07)
const found = await api.products.bcSearch({ no: "PW1006407600" });
found.items = found.items.filter(item => item.no.endsWith("W30"));
assert([3000, 3300, 5200].every(length => found.items.some(item=>item.length===length)));
assert.ok(found.items.every(item => item.localStatus.status === "IMPORTED" && item.pieceUom === "PC" && item.baseUOM === "M2"));
assert.equal(new Set(found.items.map(item => item.localStatus.productMasterId)).size, 1);
const stagedProduct = await api.products.get(found.items[0].localStatus.productMasterId);
assert.deepEqual([stagedProduct.code, stagedProduct.widthMm, stagedProduct.maxLengthMm, stagedProduct.unitOfMeasure],
  ["PW1006407600XXXXW30", 600, 5400, "PC"]);
const [mismatch] = (await api.products.bcSearch({ no: "PC08040082002160N00" })).items;
assert.deepEqual([mismatch.hollow, mismatch.hasDimensionMismatch, mismatch.normalizedItemCode], [2, true, "PC08040022002160N00"]);
{ const [item] = (await api.products.bcSearch({ no: "PC15000006000100W30" })).items;
  assert.deepEqual([item.localStatus.status, item.localStatus.skipRule], ["SKIPPED", "R5"]);
}
// Staging UNKNOWN_PANEL_PREFIX / UNKNOWN_WIRE_TAIL items map through panel codes and literal tails and keep the BC tail.
for (const [no, panelType, groove, tail, wireType, wiredCode] of [
  ["PG10064076003000N00", "G2R1", 0, "N00", "NON_WIRE", "00"],
  ["PC10040046000100N0B", "XS", 4, "N0B", "NON_WIRE", "00"],
]) {
  const [item] = (await api.products.bcSearch({ no })).items;
  assert.deepEqual([item.localStatus.status, item.panelType, item.grooveCount, item.wireTail, item.wireType, item.wiredCode],
    ["NEW", panelType, groove, tail, wireType, wiredCode]);
  assert.ok(item.normalizedProductCode.endsWith(tail), `${no} keeps its tail in ${item.normalizedProductCode}`);
}
const { Project } = orderData.orders[0];
const company = Project.Customer;
assert.equal((await api.customers.get(company.id)).company,company.company);
assert((await api.customers.bcSearch({customerNo:company.registrationNumber})).items.some(row=>row.localStatus.customerId===company.id));
const stagedCandidate=master.bcProjects.find(row=>!row.linkedProjectId&&row.bsoStatus==="IN_PROGRESS"&&master.customers.some(c=>c.registrationNumber===row.sellToCustomerNo));
const bcProjectRows=(await api.projects.bcSearch({bsoNoPrefix:stagedCandidate.no})).items;
const candidateProject=bcProjectRows.find(row=>!row.localStatus.isImported&&!row.localStatus.customerMissing&&row.bsoStatus==="IN_PROGRESS");
assert(candidateProject);
const bcProjectJob=await api.projects.bcImport({bsoNos:[candidateProject.no,"MISSING-PROJECT"]});assert.equal((await api.projects.bcImportStatus(bcProjectJob.jobId)).isFinished,false);const bcProjectResult=await api.projects.bcImportStatus(bcProjectJob.jobId);assert.equal(bcProjectResult.isFinished,true);assert.equal(bcProjectResult.result.summary.imported,1);assert.deepEqual(bcProjectResult.result.summary.missingBsoNos,["MISSING-PROJECT"]);assert(getImportResultSummary(bcProjectResult.result,"projects").hasWarning);
const project=await api.projects.get(Project.id);assert.equal(project.name,Project.name);assert.equal(project.selfCollectionMode,"NONE");assert.equal((await api.projects.listMine({projectIds:[project.id]})).length,1);
await assert.rejects(api.projects.updateAllowedProducts(project.id,{add:[products.data[0].id]}),/Blanket Sales Order/);
const allowed=project.allowedProducts[0];await api.projects.updateSelfCollection(project.id,{items:[{ProductMasterId:allowed.ProductMasterId,selfCollectionEnabled:true}]});assert((await api.projects.get(project.id)).allowedProducts.find(entry=>entry.ProductMasterId===allowed.ProductMasterId).selfCollectionEnabled);
const customerUser=await api.customers.createUser({CustomerId:company.id,fullName:"QA Customer User",email:"customer-qa@joegreen.test",RoleId:"019bc01c-0bd3-734b-954f-f1c82c5b73bf",ProjectIds:[],status:"ACTIVE"});await api.projects.assignAccounts(project.id,{AccountIds:[customerUser.id]});assert((await api.projects.get(project.id)).Accounts.some(a=>a.id===customerUser.id));await api.projects.unassignAccounts(project.id,{AccountIds:[customerUser.id]});await api.customers.removeUser(customerUser.id);
assert(validCapacity(0.001));assert(validCapacity(9999.999));assert(!validCapacity(10000));assert(!validCapacity(1.2345));
// MD-13: 0 m is a saved capacity. Blank, negative and sub-millimetre values are not.
assert(validCapacity(0)&&validCapacity("0"));for(const invalid of ["",null,undefined," ",-1,-0.001,0.0001])assert(!validCapacity(invalid),`${invalid} is rejected`);
{const {planningYards}=await import("../js/api/planning-master-data.js"),{allocateLanes,processAutoBundles}=await import("../js/pages/inventories/production-planning-logic.js");
 const id=(await api.yards.list({pageSize:100})).records.find(row=>row.code==="M3").id,before=await api.yards.get(id);
 const save=(row,first)=>api.yards.update(id,{membershipVersion:row.membershipVersion,version:row.version,name:row.name,status:row.status,lanes:row.lanes.filter(l=>l.laneStatus!=="MISSING_FROM_BC").map((l,i)=>({BcResourceId:l.BcResourceId,capacityMeters:i?l.capacityMeters:first}))});
 for(const invalid of [null,"",-1,0.0001])await assert.rejects(save(before,invalid),e=>e.code==="INVALID_CAPACITY");
 await save(before,0);const after=await api.yards.get(id);assert.deepEqual([after.lanes[0].laneStatus,after.lanes[0].capacityMeters],["CONFIGURED",0]);
 assert.equal(after.yardCapacityMeters,before.yardCapacityMeters-before.lanes[0].capacityMeters);
 const lane=planningYards().find(y=>y.id===id).lanes[0];assert.deepEqual([lane.ready,lane.capacityMm,lane.status],[false,0,"CONFIGURED"]);
 const auto=processAutoBundles([{id:"line",quantity:5,lengthMm:1000,minPcsPerBundle:1,maxPcsPerBundle:5}]);
 for(const ready of [false,true]){const result=allocateLanes(auto,[{...lane,ready}]);assert.equal(result.unallocated.length,1);assert.equal(result.lanes[0].balanceMm,0);}
 await save(after,before.lanes[0].capacityMeters);
}
// MD-12: a BC product accepts status and image; its other fields stay owned by BC.
{const {id,name,ImageUpload}=await api.products.get(products.data[0].id),image={id:"qa",originalName:"panel.png",url:"data:image/png;base64,AA=="};
 await api.products.update(id,{ImageUploadId:image.id,ImageUpload:image});assert.deepEqual((await api.products.get(id)).ImageUpload,image);
 await assert.rejects(api.products.update(id,{name:"Changed"}),/Only status and image/);assert.equal((await api.products.get(id)).name,name);
 await api.products.update(id,{ImageUploadId:null,ImageUpload:null});assert.equal((await api.products.get(id)).ImageUpload,null);assert.equal(ImageUpload,null);
}
// ORD-10: a blank project postal code is saved as null.
{const {id,postalCode,...row}=await api.projects.get(Project.id);assert.equal((await api.projects.update(id,{...row,postalCode:" "})).postalCode,null);await api.projects.update(id,{postalCode});}
assert.deepEqual(laneTotals([{BcResourceId:"a",laneStatus:"CONFIGURED"},{BcResourceId:"b",laneStatus:"CONFIGURED"},{BcResourceId:"c",laneStatus:"MISSING_FROM_BC"}],{a:0.1,b:0.2}),{available:2,valid:2,total:0.3,complete:true});
const candidates=await api.yards.candidates();
if(candidates.length){
 const candidate=await api.yards.candidateLanes(candidates[0].id);const payload={YardCandidateId:candidate.YardCandidateId,membershipVersion:candidate.membershipVersion,name:"QA Yard",status:"ACTIVE",lanes:candidate.lanes.map(l=>({BcResourceId:l.BcResourceId,capacityMeters:12.345}))};
 await assert.rejects(api.yards.create({...payload,membershipVersion:"stale"}),e=>e.status===409);const yard=await api.yards.create(payload);assert.equal((await api.yards.get(yard.id)).yardCapacityMeters,Math.round(candidate.lanes.length*12345)/1000);const yardRow=await api.yards.get(yard.id);await assert.rejects(api.yards.update(yard.id,{...payload,version:0}),e=>e.status===409);await api.yards.update(yard.id,{...payload,version:yardRow.version});
 assert(!(await api.yards.candidates()).some(c=>c.id===candidate.YardCandidateId));
}else{
 // Every seeded candidate already has a configuration, so exercise the update path instead.
 const seeded=(await api.yards.list({pageSize:100})).records.find(row=>row.code==="M1"),yardRow=await api.yards.get(seeded.id);
 const payload={membershipVersion:yardRow.membershipVersion,version:yardRow.version,name:yardRow.name,status:yardRow.status,lanes:yardRow.lanes.filter(l=>l.laneStatus!=="MISSING_FROM_BC").map(l=>({BcResourceId:l.BcResourceId,capacityMeters:12.345}))};
 await assert.rejects(api.yards.update(seeded.id,{...payload,version:0}),e=>e.status===409);await api.yards.update(seeded.id,payload);
 assert.equal((await api.yards.get(seeded.id)).yardCapacityMeters,Math.round(payload.lanes.length*12345)/1000);
}
// MD-01 BC mapping: the two catalogs resolve incoming codes and errors retain their rule.
{const {checkBcItem,evaluateBcMapping}=await import("../js/api/bc-mapping.js");
 const panel={no:"PC07064076003000W30",thickness:70,diameter:64,hollow:7,width:600,length:3000,localStatus:{status:"NEW"}};
 assert.deepEqual(checkBcItem(panel),{status:"NEW",category:"PANEL",panelType:"XS",wireType:"WIRED",wiredCode:"30",grooveCount:0,wireTail:"W30"});
 const t45Nos = ["PC20000006000550T45", "PC20000006002500T45", "PS20000006003000T45", "PS20000006003300T45"];
 const t45Code = "PX2000000600XXXXT45";
 const t45Items = await Promise.all(t45Nos.map(async no => (await api.products.bcSearch({ no })).items[0]));
 assert.deepEqual(t45Items.map(row => [row.length, row.uoms.find(uom => uom.code === "PC").qtyPerUOM]),
   [[550, 0.33], [2500, 1.5], [3000, 1.8], [3300, 1.98]]);
 for (const item of t45Items) {
   const preview = evaluateBcMapping(item);
   assert.deepEqual([preview.status, preview.panelType, preview.wireType, preview.wiredCode, preview.normalizedProductCode, preview.normalizedItemCode],
     ["NEW", "XS", "TWELVE", "45", t45Code, item.no]);
 }
 const t45Job = await api.products.bcImport({ itemNos: t45Nos });
 const t45Summary = (await api.products.bcImportStatus(t45Job.jobId)).result.summary;
 assert.deepEqual([t45Summary.synced, t45Summary.merged, t45Summary.skipped], [0, 4, 0]);
 const t45Products = await api.products.list({ search: t45Code });
 assert.equal(t45Products.meta.total, 1);
 const t45 = await api.products.get(t45Products.data[0].id);
 assert.deepEqual([t45.status, t45.thicknessMm, t45.widthMm, t45.dryWeightPerM2, t45.minLengthMm, t45.maxLengthMm],
   ["PUBLISHED", 200, 600, 470.4924, 4600, 5500]);
 for (const no of t45Nos) {
   assert.equal((await api.products.bcSearch({ no })).items[0].localStatus.productMasterId, t45.id);
 }
 assert.equal(checkBcItem({...panel,no:"PC07064076003000N0V"}).wireType,"NON_WIRE_V_GROOVE");
 const r1=checkBcItem({...panel,no:"QX07064076003000W30"});assert.equal(r1.reason,"R1: prefix QX is missing from Panel Types");assert.deepEqual(r1.fix,{group:"prefixes",key:"QX"});
 assert.equal(checkBcItem({...panel,no:"PC07064076003000K30"}).rule,"R2");assert.equal(checkBcItem({...panel,no:"PC07064076003000W99"}).rule,"R3");
 assert.equal(checkBcItem({...panel,thickness:0,no:"20000012"}).category,"ACCESSORY");assert.equal(checkBcItem({...panel,thickness:0,no:"XYZ"}).rule,"R4");
 assert.equal(checkBcItem({...panel,width:600.5}).rule,"R5");assert.equal(checkBcItem({...panel,localStatus:{deletedAt:"x"}}).rule,"R7");
 const [pgItem] = (await api.products.bcSearch({no:"PG10064076003000N00"})).items;
 assert.equal(pgItem.panelType, "G2R1");
 const pgVariant = checkBcItem({no:"PG20064146002800N0A",panel:"G8T10",thickness:200,diameter:64,hollow:14,width:600,length:2800});
 assert.deepEqual([pgVariant.status, pgVariant.panelType], ["NEW", "G2R1"]);
 assert.ok(!(await api.panelTypes.list()).some(row => row.code === "G8T10"));
}
const { routes } = await import("../js/routes.js");
const masterDataRoutes = routes.filter(route => route.path.startsWith("/master-data/"));
for (const route of masterDataRoutes) assert.equal(typeof (await route.page()).default, "function", route.path);
assert(masterDataRoutes.length >= 36);

const { activeMenuPath, menus, PRODUCT_SETTINGS_PATH, visibleProductSettingsLinks } = await import("../js/menu.js");
const settingsReader = { permissionType: "INTERNAL", permissions: ["settings.system_setting.read"] };
const productReader = { permissionType: "INTERNAL", permissions: ["master_data.product_master.read"] };
const settingsItems = user => menus(null, user).flatMap(item => item.children ?? []).map(item => item.path);
assert.ok(settingsItems(settingsReader).includes(PRODUCT_SETTINGS_PATH));
assert.ok(!settingsItems(productReader).includes(PRODUCT_SETTINGS_PATH));
assert.deepEqual(visibleProductSettingsLinks(settingsReader).map(link => link.slug), ["panel-types", "wire-types", "packing-options"]);
assert.equal(activeMenuPath("/master-data/product/panel-types", settingsReader), PRODUCT_SETTINGS_PATH);
assert.deepEqual(visibleProductSettingsLinks(productReader), []);
console.log("PASS master data: permissions, roles, accounts, Product Settings navigation, BC mapping and import, customer/project assignments, yards and 36 route imports.");
