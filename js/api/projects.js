import { projects as rows, bcProjects } from "../mock/projects.js";
import { delay, fail, paginate, nextId } from "./_util.js";
import { customers } from "../mock/customers.js";
import { accounts } from "../mock/accounts.js";
import { roles } from "../mock/roles.js";
import { products } from "../mock/products.js";
import { emit } from "../tour/events.js";
import { bcPull } from "./bc-pull.js";
import { auth } from "../auth.js";

export function selfCollectionMode(project) {
  if (project.selfCollectionMode != null) return project.selfCollectionMode;
  const allowed = new Set(project.allowedProducts.filter(entry => entry.selfCollectionEnabled).map(entry => entry.ProductMasterId));
  const categories = new Set(products.filter(product => product.status === "PUBLISHED" && allowed.has(product.id)).map(product => product.category));
  if (categories.has("PANEL") && categories.has("ACCESSORY")) return "BOTH";
  if (categories.has("PANEL")) return "PANEL_ONLY";
  return categories.has("ACCESSORY") ? "ACCESSORY_ONLY" : "NONE";
}

const view = r => ({ ...r, selfCollectionMode: selfCollectionMode(r), Customer: customers.find(c => String(c.id) === String(r.customerId)), Accounts: accounts.filter(a => r.accountIds?.includes(a.id)).map(a => ({ ...a, Role: roles.find(role => role.id === a.RoleId) })), accountCount: r.accountIds?.length ?? 0, allowedProductCount: r.allowedProducts?.length ?? 0 });
const jobs = new Map();
const bcCustomer = r => customers.find(c => c.registrationNumber === r.sellToCustomerNo);
const existingProject = r => rows.find(p => p.externalKey === r.no || p.bcBlanketOrderNo === r.no || p.id === r.linkedProjectId);
const preview = r => {
  const project = existingProject(r);
  return { ...r, projectName: r.displayName, localStatus: { isImported: !!project, projectId: project?.id, customerMissing: !bcCustomer(r) } };
};
function allowedFromBso(project, bso) {
  const entries = new Map();
  for (const line of bso.lines) {
    const product = products.find(p => !p.deletedAt && (p.externalKey === line.bcItemNo || p.id === line.ProductMasterId));
    if (!product) continue;
    if (!entries.has(product.id)) entries.set(product.id, {
      ProductMasterId: product.id, selfCollectionEnabled: project.allowedProducts.find(p => p.ProductMasterId === product.id)?.selfCollectionEnabled ?? false,
      bsoLineSummary: [],
    });
    entries.get(product.id).bsoLineSummary.push({ ...line, bsoNo: bso.no });
  }
  return [...entries.values()];
}
function syncProject(bso, existing) {
  const customer = bcCustomer(bso), now = new Date().toISOString();
  const project = existing ?? { id: nextId(rows), status: bso.status, siteAddress: bso.shipToAddress,
    postalCode: bso.shipToPostCode, shipToContact: bso.shipToContact, selfCollectionMode: bso.selfCollectionMode,
    notes: "", accountIds: [], allowedProducts: [], createdAt: now };
  Object.assign(project, { code: bso.projectCode, name: bso.displayName, bsoStatus: bso.bsoStatus, externalKey: bso.no,
    bcBlanketOrderNo: bso.no, customerId: customer.id, CustomerId: customer.id, updatedAt: now });
  project.allowedProducts = allowedFromBso(project, bso);
  if (!existing) rows.push(project);
  return project;
}
const pull = bcPull("BLANKET_SALES_ORDER", "BC_BSO_PULL_SYNC", ({ customerId } = {}) =>
  bcProjects.filter(bso => !customerId || String(bcCustomer(bso)?.id) === String(customerId)).map(bso => {
    const existing = existingProject(bso);
    if (!bcCustomer(bso) || bso.linkedProjectId || !bso.bsoStatus || (!existing && bso.bsoStatus !== "IN_PROGRESS")) {
      return { externalNo: bso.no, status: "SKIPPED", message: !bcCustomer(bso) ? "Import the BC customer first" : "BSO is linked, completed or unsupported" };
    }
    const project = syncProject(bso, existing);
    return { externalNo: bso.no, localEntityId: project.id, status: existing ? "MERGED" : "SYNCED", message: "Project and BSO lines synchronized" };
  }));
const canEditProject = () => auth.has("master_data.project.update") && auth.user?.permissionType !== "EXTERNAL";

export const projects = {
  listMine: (user) => delay(rows.filter((p) => user?.projectIds?.includes(p.id))),
  list(f = {}) { return delay(paginate(rows.filter(r => (!f.status || f.status === "ALL" || r.status === f.status) && (!f.bsoStatus || r.bsoStatus === f.bsoStatus) && (!f.customerId || String(r.customerId) === String(f.customerId)) && (!(f.search || f.keyword) || `${r.name} ${r.code}`.toLowerCase().includes((f.search || f.keyword).toLowerCase()))).sort((a,b) => b.updatedAt.localeCompare(a.updatedAt)).map(view), f)); },
  listByCustomer: (customerId, f = {}) => projects.list({ ...f, customerId }),
  dropdown: async (f = {}) => (await projects.list({ ...f, status: "ACTIVE", page: 1, pageSize: 100 })).data,
  get(id) { const r = rows.find(r => String(r.id) === String(id)); return r ? delay(view(r)) : fail("Project not found"); },
  update(id, body) { const r = rows.find(r => String(r.id) === String(id)); if (!r) return fail("Project not found"); if ("maxLoadsPerOrder" in body && !canEditProject()) return fail("You do not have permission to change the project load cap"); if ("maxLoadsPerOrder" in body && body.maxLoadsPerOrder !== "" && body.maxLoadsPerOrder != null && (!Number.isInteger(Number(body.maxLoadsPerOrder)) || Number(body.maxLoadsPerOrder) < 1)) return fail("Max Loads per Order must be a whole number of at least 1"); for (const key of ["status", "siteAddress", "notes", "postalCode", "shipToContact"]) if (key in body) r[key] = key === "postalCode" ? body[key]?.trim() || null : body[key]; if ("maxLoadsPerOrder" in body) r.maxLoadsPerOrder = body.maxLoadsPerOrder === "" || body.maxLoadsPerOrder == null ? null : Number(body.maxLoadsPerOrder); r.updatedAt = new Date().toISOString(); emit("project:saved", { projectId: r.id }); return delay(view(r)); },
  assignAccounts(id, { AccountIds }) { const r = rows.find(r => String(r.id) === String(id)); if (!r) return fail("Project not found"); if (!AccountIds.length || AccountIds.some(id => !accounts.some(a => a.id === id && String(a.CustomerId) === String(r.customerId) && a.status === "ACTIVE"))) return fail("Select active users of this project's customer"); r.accountIds = [...new Set([...r.accountIds, ...AccountIds])]; accounts.filter(a => AccountIds.includes(a.id)).forEach(a => { a.ProjectIds = [...new Set([...a.ProjectIds, r.id])]; }); emit("project:user-assigned", { projectId: r.id }); return delay({ ok: true }); },
  unassignAccounts(id, { AccountIds }) { const r = rows.find(r => String(r.id) === String(id)); if (!r) return fail("Project not found"); r.accountIds = r.accountIds.filter(id => !AccountIds.includes(id)); accounts.filter(a => AccountIds.includes(a.id)).forEach(a => { a.ProjectIds = a.ProjectIds.filter(id => String(id) !== String(r.id)); }); return delay({ ok: true }); },
  listAllowedProducts(id, f = {}) { const r = rows.find(r => String(r.id) === String(id)); if (!r) return fail("Project not found"); const joined = products.map(p => { const a = r.allowedProducts.find(a => a.ProductMasterId === p.id); return { ...p, ProductMasterId: p.id, isAllowed: Boolean(a), selfCollectionEnabled: a?.selfCollectionEnabled ?? false, bsoLineSummary: a?.bsoLineSummary ?? [], bsoLineCount: a?.bsoLineSummary?.length ?? 0 }; }).filter(p => (f.isAllowed !== "true" || p.isAllowed) && (!f.category || p.category === f.category) && (!f.search || `${p.code} ${p.name}`.toLowerCase().includes(f.search.toLowerCase()))); return delay(paginate(joined, { page: f.page ?? 1, pageSize: f.pageSize ?? 20 })); },
  updateAllowedProducts(id, { add = [], remove = [] }) { const r = rows.find(r => String(r.id) === String(id)); if (!r) return fail("Project not found"); if (r.externalKey) return fail("Allowed products are generated from the linked BC Blanket Sales Order."); r.allowedProducts = r.allowedProducts.filter(p => !remove.includes(p.ProductMasterId)); for (const item of add) { const pid = typeof item === "string" ? item : item.ProductMasterId; if (!r.allowedProducts.some(p => p.ProductMasterId === pid)) r.allowedProducts.push({ ProductMasterId: pid, selfCollectionEnabled: false, bsoLineSummary: [] }); } return delay({ ok: true }); },
  updateSelfCollection(id, { items }) { const r = rows.find(r => String(r.id) === String(id)); if (!r) return fail("Project not found"); for (const item of items) { const p = r.allowedProducts.find(p => p.ProductMasterId === item.ProductMasterId); if (p) p.selfCollectionEnabled = item.selfCollectionEnabled; } return delay({ ok: true }); },
  bcSyncStatus: pull.status,
  bcSync: pull.enqueue,
  bcSearch(f = {}, { customerNo } = {}) {
    return delay({ items: bcProjects.filter(r => (!customerNo || r.sellToCustomerNo === customerNo)
      && (!f.codePrefix || r.projectCode.toLowerCase().startsWith(f.codePrefix.toLowerCase()))
      && (!f.bsoNoPrefix || r.no.toLowerCase().startsWith(f.bsoNoPrefix.toLowerCase()))
      && (!f.projectName || r.displayName.toLowerCase().includes(f.projectName.toLowerCase()))
      && (!f.customerNoPrefix || r.sellToCustomerNo.toLowerCase().startsWith(f.customerNoPrefix.toLowerCase()))).map(preview).slice(0, 50) });
  },
  bcImport({ bsoNos }, { customerNo } = {}) {
    const found = bcProjects.filter(r => bsoNos.includes(r.no) && (!customerNo || r.sellToCustomerNo === customerNo)).map(preview);
    const selected = found.filter(r => !r.localStatus.isImported && !r.localStatus.customerMissing && r.bsoStatus === "IN_PROGRESS");
    const alreadyImported = found.filter(r => r.localStatus.isImported).length;
    for (const r of selected) syncProject(r);
    if (selected.length) emit("project:imported", { bsoNo: selected[0].no });
    const jobId=crypto.randomUUID(),completed=found.filter(r=>r.bsoStatus==="COMPLETED").length,unsupported=found.filter(r=>!r.bsoStatus||!["IN_PROGRESS","COMPLETED"].includes(r.bsoStatus)).length;
    jobs.set(jobId,{polls:0,summary:{selectedBsoNos:[...bsoNos],foundBsoNos:found.map(r=>r.no),missingBsoNos:bsoNos.filter(no=>!found.some(r=>r.no===no)),imported:selected.length,synced:selected.length,alreadyImported,merged:alreadyImported,conflicted:0,skipped:completed+unsupported+found.filter(r=>r.localStatus.customerMissing && r.bsoStatus==="IN_PROGRESS").length,skippedCompletedBsos:completed,skippedUnsupportedStatusBsos:unsupported,failed:0}});
    return delay({jobId,bsoNos,queueName:"BC_PROJECT_IMPORT",triggerType:"MANUAL"});
  },
  bcImportStatus(jobId) { const job = jobs.get(jobId); if (!job) return delay({ jobId, state: "unknown", isFinished: true }); const done = ++job.polls > 1; return delay({ jobId, state: done ? "completed" : "active", isFinished: done, result: { summary: job.summary }, failedReason: null }); },
};
