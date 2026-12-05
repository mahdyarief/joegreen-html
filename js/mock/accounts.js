import { roles } from "./roles.js";
export const accounts = Array.from({ length: 17 }, (_, i) => {
  const role = i < 14 ? roles[0] : roles[1 + i % 2]; // internal → Admin (the only seeded internal role); customers alternate Creator / Approver
  return { id: i === 0 ? "1" : `account-${i + 1}`, fullName: i === 0 ? "Admin Joe Green" : `User ${i + 1}`, email: i === 0 ? "admin@joegreen.test" : `user${i + 1}@joegreen.test`, RoleId: role.id, Role: { id: role.id, name: role.name }, CustomerId: i < 14 ? null : 1, Customer: i < 14 ? null : { id: 1, company: "PT Bangun Hijau", registrationNumber: "C-00001" }, ProjectIds: i < 14 ? [] : [1, 2], status: i % 4 ? "ACTIVE" : "INACTIVE", protected: i === 0, createdAt: `2026-11-${String(25 - i).padStart(2, "0")}T08:00:00.000Z`, updatedAt: null, deletedAt: null };
});
