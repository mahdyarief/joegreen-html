import { permissions } from "./permissions.js";
const internal = permissions.filter(p => p.audience !== "EXTERNAL").map(p => p.id);
// Real roles only. A fresh backend seeds Admin and the 2 customer roles (backend-feat-166
// seeders/20260115000001-seed-roles.js). Admin: every INTERNAL/BOTH permission (SyncPermissionsUseCase). Customer
// roles: the seeded mapping in tests/fixtures/rbac.ts (SEEDED_ROLE_PERMISSION_CODE_MAP).
// Warehouse: id = ROLE_ID.WAREHOUSE (backend AppConstants.ts, not seeded yet: backend B16); permissions = the codes the
// scanner app checks (inventory-scanner src/constants/permissions.ts) minus qr_batch.create (app create is admin-only,
// user decision 2026-12-05, requirement INV-06 / SYNC-01). Sales stays a bare ROLE_ID constant (no permissions).
export const ROLE_ID = {
  ADMIN: "019bc01c-0bcc-744f-83e0-5643f68d4380",
  WAREHOUSE: "019bc01c-0bd3-734b-954f-ec5eb62c1d44",
  CUSTOMER_CREATOR: "019bc01c-0bd3-734b-954f-f1c82c5b73bf",
  CUSTOMER_APPROVER: "019bc01c-0bd4-744f-8a5f-51ff05f533c3",
};
export const roles = [
  { id: ROLE_ID.ADMIN, name: "Admin", roleType: "INTERNAL", PermissionIds: internal },
  { id: ROLE_ID.WAREHOUSE, name: "Warehouse", roleType: "INTERNAL", PermissionIds: [
    "inventory.qr_batch.read", "inventory.qr_batch.print", "inventory.qr_batch.download",
    "inventory.stock_movement.stock_in", "inventory.stock_movement.stock_out",
    "inventory.repacking.read", "inventory.repacking.create",
  ] },
  { id: ROLE_ID.CUSTOMER_CREATOR, name: "Customer Creator", roleType: "EXTERNAL", PermissionIds: [
    "order.order.create", "order.order.read_active_project", "order.order.update_own", "order.order.update_shipping",
    "order.order.print_detail", "order.replacement_claim.create", "order.replacement_claim.read_active_project",
  ] },
  { id: ROLE_ID.CUSTOMER_APPROVER, name: "Customer Approver", roleType: "EXTERNAL", PermissionIds: [
    "order.order.read_active_project", "order.order.approve_customer", "order.order.print_detail",
    "order.replacement_claim.read_active_project",
  ] },
].map((r, i) => ({ ...r, createdAt: `2026-11-${String(20 - i).padStart(2, "0")}T08:00:00.000Z`, updatedAt: null, deletedAt: null }));
