import { permissions as all } from "../mock/permissions.js";
import { delay } from "./_util.js";
import { buildPermissionTree } from "../pages/master-data/role-permission-logic.js";
export const permissions = {
  list({ roleType, view = "both" } = {}) {
    const rows = all.filter(p => !roleType || p.audience === "BOTH" || p.audience === roleType).sort((a,b) => a.code.localeCompare(b.code));
    return delay({ roleType, ...(view !== "tree" ? { permissionsFlat: rows } : {}), ...(view !== "flat" ? { permissionsTree: buildPermissionTree(rows) } : {}) });
  },
};
