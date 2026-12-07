import { roles as rows } from "../mock/roles.js";
import { permissions } from "../mock/permissions.js";
import { accounts } from "../mock/accounts.js";
import { delay, fail, paginate } from "./_util.js";
import { collectImpliedPermissionCodes } from "../pages/master-data/role-permission-logic.js";
function save(id, body) {
  const row = rows.find(r => r.id === id), type = row?.roleType ?? body.roleType;
  if (!body.name?.trim()) return fail("Role name cannot be empty");
  if (rows.some(r => r.id !== id && r.name.toLowerCase() === body.name.trim().toLowerCase())) return fail(`name '${body.name.trim()}' already exists`);
  const legacy = (row?.PermissionIds ?? []).filter(id => !permissions.some(p => p.id === id));
  if (!body.PermissionIds.every(id => legacy.includes(id) || permissions.some(p => p.id === id && (p.audience === type || p.audience === "BOTH")))) return fail("One or more permissions are not allowed for the selected role type");
  const PermissionIds = collectImpliedPermissionCodes([...body.PermissionIds, ...legacy], permissions);
  if (row) Object.assign(row, { name: body.name.trim(), PermissionIds, updatedAt: new Date().toISOString() });
  else rows.unshift({ id: crypto.randomUUID(), name: body.name.trim(), roleType: type, PermissionIds, createdAt: new Date().toISOString(), updatedAt: null, deletedAt: null });
  return delay(row ?? rows[0]);
}
export const roles = {
  list: (f = {}) => delay(paginate(rows.filter(r => (!f.roleType || f.roleType === "ALL" || r.roleType === f.roleType) && (!f.search || r.name.toLowerCase().includes(f.search.toLowerCase()))).sort((a,b) => b.createdAt.localeCompare(a.createdAt)), f)),
  get(id) { const row = rows.find(r => r.id === id); return row ? delay({ ...row, permissions: permissions.filter(p => row.PermissionIds.includes(p.id)).sort((a,b) => a.code.localeCompare(b.code)) }) : fail("Role not found"); },
  create: body => save(null, body), update: (id, body) => rows.some(r => r.id === id) ? save(id, body) : fail("Role not found"),
  remove(id) { if (id === "019bc01c-0bcc-744f-83e0-5643f68d4380") return fail("This role is protected and cannot be deleted."); if (accounts.some(a => a.RoleId === id)) return fail("This role is still assigned to account(s) and cannot be deleted."); const i = rows.findIndex(r => r.id === id); if (i < 0) return fail("Role not found"); rows.splice(i,1); return delay({ ok: true }); },
  dropdown: async (f = {}) => (await roles.list({ ...f, page: 1, pageSize: 100 })).data.filter(r => !f.permissionCode || r.PermissionIds.includes(f.permissionCode)),
};
