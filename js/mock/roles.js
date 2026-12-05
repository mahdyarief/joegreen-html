import { permissions } from "./permissions.js";
const internal = permissions.filter(p => p.audience !== "EXTERNAL").map(p => p.id);
// Real roles only. A fresh backend seeds these 3 (backend-feat-166 seeders/20260115000001-seed-roles.js).
// Admin: every INTERNAL/BOTH permission (SyncPermissionsUseCase). Customer roles: the seeded mapping in
// tests/fixtures/rbac.ts (SEEDED_ROLE_PERMISSION_CODE_MAP). Sales / Warehouse exist only as ROLE_ID constants (never
// seeded, no permissions), so they are not here. Add a role in Role Management to try others.
export const ROLE_ID = {
  ADMIN: "019bc01c-0bcc-744f-83e0-5643f68d4380",
  CUSTOMER_CREATOR: "019bc01c-0bd3-734b-954f-f1c82c5b73bf",
  CUSTOMER_APPROVER: "019bc01c-0bd4-744f-8a5f-51ff05f533c3",
};
export const roles = [
  { id: ROLE_ID.ADMIN, name: "Admin", roleType: "INTERNAL", PermissionIds: internal },
  { id: ROLE_ID.CUSTOMER_CREATOR, name: "Customer Creator", roleType: "EXTERNAL", PermissionIds: [
    "order.order.create", "order.order.read_active_project", "order.order.update_own", "order.order.update_shipping",
    "order.order.print_detail", "order.replacement_claim.create", "order.replacement_claim.read_active_project",
  ] },
  { id: ROLE_ID.CUSTOMER_APPROVER, name: "Customer Approver", roleType: "EXTERNAL", PermissionIds: [
    "order.order.read_active_project", "order.order.approve_customer", "order.order.print_detail",
    "order.replacement_claim.read_active_project",
  ] },
].map((r, i) => ({ ...r, createdAt: `2026-11-${String(20 - i).padStart(2, "0")}T08:00:00.000Z`, updatedAt: null, deletedAt: null }));
