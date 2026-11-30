import { permissions } from "./permissions.js";
const internal = permissions.filter(p => p.audience !== "EXTERNAL").map(p => p.id);
const external = permissions.filter(p => p.audience !== "INTERNAL").map(p => p.id);
export const roles = [
  { id: "019bc01c-0bcc-744f-83e0-5643f68d4380", name: "Admin", roleType: "INTERNAL", PermissionIds: internal },
  { id: "019bc01c-0bd3-734b-954f-ea56329f51aa", name: "Sales", roleType: "INTERNAL", PermissionIds: internal.filter(p => /order|customer|project/.test(p)) },
  { id: "019bc01c-0bd3-734b-954f-ec5eb62c1d44", name: "Warehouse", roleType: "INTERNAL", PermissionIds: internal.filter(p => p.startsWith("inventory.")) },
  { id: "019bc01c-0bd3-734b-954f-f1c82c5b73bf", name: "Customer Creator", roleType: "EXTERNAL", PermissionIds: external },
  { id: "019bc01c-0bd4-744f-8a5f-51ff05f533c3", name: "Customer Approver", roleType: "EXTERNAL", PermissionIds: external.filter(p => /read|approve/.test(p)) },
  ...Array.from({ length: 8 }, (_, i) => ({ id: `role-extra-${i + 1}`, name: ["Production Team", "Loading Team", "Customer Admin", "Finance", "Support", "Auditor", "Customer Viewer", "Operations"][i], roleType: [2, 6].includes(i) ? "EXTERNAL" : "INTERNAL", PermissionIds: ["settings.user_guide.read"] })),
].map((r, i) => ({ ...r, createdAt: `2026-11-${String(20 - i).padStart(2, "0")}T08:00:00.000Z`, updatedAt: null, deletedAt: null }));
