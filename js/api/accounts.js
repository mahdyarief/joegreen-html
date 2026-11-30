import { accounts as rows } from "../mock/accounts.js";
import { roles } from "../mock/roles.js";
import { projects } from "../mock/projects.js";
import { auth } from "../auth.js";
import { delay, fail, paginate } from "./_util.js";
const view = row => ({ ...row, Role: roles.find(r => r.id === row.RoleId) ?? row.Role, Projects: projects.filter(p => row.ProjectIds?.map(String).includes(String(p.id))).map(p => ({ id: p.id, code: p.code, name: p.name })) });
function save(id, body) {
  if (rows.some(r => r.id !== id && r.email.toLowerCase() === body.email?.toLowerCase())) return fail(`email '${body.email}' already exists`);
  const { password, confirmPassword, ...safe } = body;
  const row = rows.find(r => r.id === id);
  if (row) Object.assign(row, safe, { updatedAt: new Date().toISOString() });
  else rows.unshift({ ...safe, id: crypto.randomUUID(), CustomerId: safe.CustomerId ?? null, ProjectIds: safe.ProjectIds ?? [], createdAt: new Date().toISOString(), updatedAt: null, deletedAt: null });
  const saved = row ?? rows[0];
  if (Object.hasOwn(body, "ProjectIds")) for (const project of projects) {
    project.accountIds ??= [];
    if (saved.ProjectIds.map(String).includes(String(project.id))) project.accountIds = [...new Set([...project.accountIds, saved.id])];
    else project.accountIds = project.accountIds.filter(id => id !== saved.id);
  }
  return delay(view(saved));
}
export const accounts = {
  list(f = {}) { return delay(paginate(rows.filter(r => (!f.accountType || (f.accountType === "INTERNAL" ? r.CustomerId == null : r.CustomerId != null)) && (!f.CustomerId || String(r.CustomerId) === String(f.CustomerId)) && (!f.status || f.status === "ALL" || r.status === f.status) && (!(f.RoleId || f.roleId) || r.RoleId === (f.RoleId || f.roleId)) && (!f.search || `${r.fullName} ${r.email}`.toLowerCase().includes(f.search.toLowerCase()))).sort((a,b) => b.createdAt.localeCompare(a.createdAt)).map(view), f)); },
  get(id) { const row = rows.find(r => String(r.id) === String(id)); return row ? delay(view(row)) : fail("User not found"); },
  create: body => save(null, body), update: (id, body) => rows.some(r => String(r.id) === String(id)) ? save(String(id), body) : fail("User not found"),
  remove(id) { const row = rows.find(r => String(r.id) === String(id)); if (!row) return fail("User not found"); if (String(auth.user?.id) === String(id)) return fail("You cannot delete your own account."); if (row.protected) return fail("This account is protected and cannot be deleted."); rows.splice(rows.indexOf(row), 1); projects.forEach(p => { p.accountIds = (p.accountIds ?? []).filter(a => a !== row.id); }); return delay({ ok: true }); },
};
