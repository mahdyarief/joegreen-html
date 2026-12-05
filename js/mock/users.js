import { roles } from "./roles.js";

export const users = [
  {
    id: 1, email: "admin@joegreen.test", password: "password", fullName: "Admin Joe Green",
    roleName: "Admin", permissionType: "INTERNAL", avatar: "assets/default-avatar.png",
    company: "JOE Green", phone: "6221 5550 100", address: "Jl. Industri Hijau No. 8, Jakarta", postalCode: "13920", landmark: "Gate 2",
    permissions: roles.find((r) => r.name === "Admin").PermissionIds, // every INTERNAL/BOTH code, see mock/roles.js
  },
  {
    id: 2, email: "customer@joegreen.test", password: "password", fullName: "Budi Santoso",
    roleName: "Customer Creator", permissionType: "EXTERNAL", avatar: "assets/default-avatar.png",
    company: "PT Bangun Hijau", phone: "0812 3456 7890", address: "Jl. Sudirman Kav. 21, Jakarta", postalCode: "10220", landmark: "Tower B, Lt. 12",
    permissions: roles.find((r) => r.name === "Customer Creator").PermissionIds, // seeded mapping, see mock/roles.js
    projectIds: [1, 2],
  },
  // Scanner app user (packer / picker / repacking team), Warehouse role: see mock/roles.js.
  {
    id: 3, email: "warehouse@joegreen.test", password: "password", fullName: "Warehouse Joe Green",
    roleName: "Warehouse", permissionType: "INTERNAL", avatar: "assets/default-avatar.png",
    company: "JOE Green", phone: "6221 5550 100", address: "Jl. Industri Hijau No. 8, Jakarta", postalCode: "13920", landmark: "Gate 2",
    permissions: roles.find((r) => r.name === "Warehouse").PermissionIds,
  },
];
