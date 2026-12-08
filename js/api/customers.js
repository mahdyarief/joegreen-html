import { customers as rows, bcCustomers } from "../mock/customers.js";
import { projects } from "../mock/projects.js";
import { accounts as accountRows } from "../mock/accounts.js";
import { accounts } from "./accounts.js";
import { delay, fail, paginate, nextId } from "./_util.js";
import { emit } from "../tour/events.js";
import { bcPull } from "./bc-pull.js";
const jobs = new Map();
function syncCustomer(r) {
  const existing = rows.find(c => c.registrationNumber === r.no);
  const details = { businessRegistrationNumber: r.businessRegistrationNumber, company: r.name, name: r.name,
    phone: r.phoneNo === undefined ? existing?.phone ?? null : r.phoneNo,
    fullAddress: r.address === undefined ? existing?.fullAddress ?? null : r.address,
    postalCode: r.postCode?.trim() || existing?.postalCode || null,
    email: r.email === undefined ? existing?.email ?? null : r.email };
  const now = new Date().toISOString();
  if (existing) { Object.assign(existing, details, { updatedAt: now }); return existing; }
  const customer = { ...details, id: nextId(rows), registrationNumber: r.no, otherDetails: "", status: "ACTIVE", source: "BC",
    externalKey: r.no, createdAt: now, updatedAt: null };
  rows.push(customer);
  return customer;
}
const pull = bcPull("CUSTOMER", "BC_MASTER_PULL_SYNC", () => bcCustomers.map(r => ({
  externalNo: r.no, localEntityId: syncCustomer(r).id, status: "SYNCED", message: "Customer synchronized",
})));
export const customers = {
  list: (f = {}) => delay(paginate(rows.filter(r => (!f.status || f.status === "ALL" || r.status === f.status) && (!f.search || `${r.registrationNumber} ${r.name} ${r.company} ${r.email}`.toLowerCase().includes(f.search.toLowerCase()))), f)),
  get(id) { const r = rows.find(r => String(r.id) === String(id)); const mine = projects.filter(p => String(p.customerId) === String(id)); return r ? delay({ ...r, projectCount: mine.length, accountCount: accountRows.filter(a => String(a.CustomerId) === String(id)).length, Projects: mine }) : fail("Customer not found"); },
  update(id, body) { const r = rows.find(r => String(r.id) === String(id)); if (!r) return fail("Customer not found"); Object.assign(r, { otherDetails: body.otherDetails ?? "", status: body.status, updatedAt: new Date().toISOString() }); return delay(r); },
  dropdown: ({ search = "" } = {}) => delay(rows.filter(r => r.status === "ACTIVE" && r.company.toLowerCase().includes(search.toLowerCase())).map(({ id, company, name, registrationNumber }) => ({ id, company, name, registrationNumber }))),
  listUsers: (id, f = {}) => accounts.list({ ...f, CustomerId: id, RoleId: f.roleId }), getUser: id => accounts.get(id),
  createUser: body => accounts.create(body), updateUser: (id, body) => accounts.update(id, body), removeUser: id => accounts.remove(id),
  syncStatus: pull.status,
  syncFromBc: pull.enqueue,
  bcSearch(f) { const items = bcCustomers.filter(r => (!f.customerNo || r.no.toLowerCase().startsWith(f.customerNo.toLowerCase())) && (!f.customerName || r.name.toLowerCase().includes(f.customerName.toLowerCase())) && (!f.businessRegistrationNumber || r.businessRegistrationNumber.toLowerCase().includes(f.businessRegistrationNumber.toLowerCase()))).slice(0, f.limit ?? 50).map(r => ({ ...r, localStatus: { isImported: rows.some(c => c.registrationNumber === r.no), customerId: rows.find(c => c.registrationNumber === r.no)?.id ?? null } })); return delay({ items, count: items.length, hasMore: false, limit: f.limit ?? 50 }); },
  bcImport({ customerNos }) { const found=bcCustomers.filter(r=>customerNos.includes(r.no)),selected = found.filter(r => !rows.some(c => c.registrationNumber === r.no)); for (const r of selected) syncCustomer(r); const jobId = crypto.randomUUID(); jobs.set(jobId, { foundCustomerNos: found.map(r => r.no), synced: selected.length, merged: 0, missingCustomerNos: customerNos.filter(no=>!found.some(r=>r.no===no)), conflicted: 0, skipped: found.length-selected.length, failed: 0 }); emit("customer:imported", { customerNos: selected.map(r => r.no) }); return delay({ queueName: "BC_CUSTOMER_IMPORT", jobId, triggerType: "MANUAL", customerNos }); },
  bcImportStatus: jobId => delay({ jobId, state: "completed", isFinished: true, result: { summary: jobs.get(jobId) } }),
};
