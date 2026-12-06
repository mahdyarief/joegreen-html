export const projects = [
  { id: 1, name: "Green Residence Tower A", bsoStatus: "IN_PROGRESS" },
  { id: 2, name: "Sunrise Warehouse Extension", bsoStatus: "COMPLETED" },
];

// Preserve foundation project IDs and names for the customer header/session.
projects.forEach((p,i) => Object.assign(p, { code: `PRJ-000${i+1}`, status: "ACTIVE", customerId: 1, CustomerId: 1, bcBlanketOrderNo: `BSO-2400${i+1}`, externalKey: `BSO-2400${i+1}`, siteAddress: "Jl. Industri Hijau No. 8, Jakarta", postalCode: "12950", shipToContact: "Budi Santoso", notes: "", selfCollectionMode: "BOTH", accountIds: ["account-15", "account-16"], allowedProducts: Array.from({ length: 6 }, (_, j) => ({ ProductMasterId: `product-${j+1}`, selfCollectionEnabled: true, bsoLineSummary: [{ bsoNo: `BSO-2400${i+1}`, bsoLineNo: (j+1)*10000, bcItemNo: `BC-${j+1}`, lengthMm: 3000, status: "ACTIVE" }] })), createdAt: "2026-11-01T08:00:00Z", updatedAt: "2026-11-20T08:00:00Z" }));
// ORD-03 cap: requirement milestone G2 "Admin sets the project cap to 30"; other projects have none (form falls back to 20).
projects[0].maxLoadsPerOrder = 30;
projects.push(...Array.from({ length: 22 }, (_, i) => ({ id: i+3, code: `PRJ-${String(i+3).padStart(4,"0")}`, name: `Green Development ${i+3}`, status: i%4 ? "ACTIVE" : "INACTIVE", bsoStatus: i%4 ? "IN_PROGRESS" : "COMPLETED", customerId: i%4+1, CustomerId: i%4+1, bcBlanketOrderNo: i%2 ? `BSO-${24003+i}` : null, externalKey: i%2 ? `BSO-${24003+i}` : null, siteAddress: "Jl. Pembangunan No. 12, Jakarta", postalCode: "12950", shipToContact: "Site Manager", notes: "", selfCollectionMode: "BOTH", accountIds: [], allowedProducts: [], createdAt: "2026-11-01T08:00:00Z", updatedAt: "2026-11-20T08:00:00Z" })));
// Keep the customer wizard realistic: both product categories and a distinct second project catalog.
const publishedProductIds = [2,3,4,5,6,9,21,23,24,26,27,28];
projects[0].allowedProducts = publishedProductIds.map((id,index)=>({ ProductMasterId:`product-${id}`,selfCollectionEnabled:index!==1&&index!==7,bsoLineSummary:[{bsoNo:"BSO-24001",bsoLineNo:(index+1)*10000,bcItemNo:`BC-${id}`,lengthMm:id<=20?3000:null,status:"ACTIVE"}] }));
projects[1].allowedProducts = [10,11,12,14,16,17,21,23].map((id,index)=>({ProductMasterId:`product-${id}`,selfCollectionEnabled:index%2===0,bsoLineSummary:[{bsoNo:"BSO-24002",bsoLineNo:(index+1)*10000,bcItemNo:`BC-${id}`,lengthMm:id<=20?3000:null,status:"ACTIVE"}]}));

// Existing BC import candidate series from the Project Management mock. For Journey 0, the second
// candidate uses the C-00015 customer fixture and the MD-01 QX item fixture (workflow/requirement.md).
export const bcProjects = Array.from({ length: 10 }, (_, i) => ({
  no: `BSO-${25001+i}`, projectCode: `BC-PRJ-${i+1}`, displayName: `BC Development ${i+1}`,
  sellToCustomerNo: i === 1 ? "C-00015" : "C-00001", status: "ACTIVE",
  bsoStatus: i === 8 ? "COMPLETED" : i === 9 ? null : "IN_PROGRESS",
  shipToAddress: projects[0].siteAddress, shipToPostCode: projects[0].postalCode, shipToContact: projects[0].shipToContact,
  linkedProjectId: i === 7 ? 1 : null, selfCollectionMode: projects[0].selfCollectionMode,
  lines: i === 1
    ? [{ ...projects[0].allowedProducts[0].bsoLineSummary[0], bcItemNo: "QX07064076003000W30" }]
    : projects[0].allowedProducts.flatMap(product => product.bsoLineSummary.map(line => ({ ...line, ProductMasterId: product.ProductMasterId }))),
}));
