// Shape follows GET /v1/notifications/me (sdk/model/v1-notifications-me-get200-response-data-records-inner.ts).
const seed = [
  ["Order SO-1024 delivered", "Your order has been delivered to site and is waiting for confirmation.", "ORDER", "SO-1024", "ord-1024", false, "2026-11-29T09:12:00+07:00"],
  ["Production plan approved", "Plan PP-0087 is ready for production.", "PRODUCTION_PLAN", "PP-0087", "pp-87", false, "2026-11-28T15:40:00+07:00"],
  ["Replacement claim reviewed", "Claim RC-0012 has been approved by the admin team.", "REPLACEMENT", "RC-0012", "rc-12", true, "2026-11-25T11:05:00+07:00"],
  ["New order incoming", "Customer PT Bangun Hijau submitted order SO-1031 for approval.", "ORDER", "SO-1031", "ord-1031", false, "2026-11-27T08:30:00+07:00"],
  ["Stock below minimum", "Product PNL-120 has fallen below the minimum stock level.", "STOCK", "PNL-120", "itm-120", false, "2026-11-26T14:20:00+07:00"],
  ["Adjustment submitted", "Adjustment ADJ-0042 needs your review.", "ADJUSTMENT", "ADJ-0042", "adj-42", true, "2026-11-24T10:10:00+07:00"],
  ["Truck load tolerance updated", "Medium truck tolerance was changed by an administrator.", "MASTER_DATA", "Truck Medium", "trk-2", true, "2026-11-23T16:45:00+07:00"],
  ["Broken product reported", "Three panels were reported broken on order SO-1019.", "BROKEN_PRODUCT", "SO-1019", "ord-1019", false, "2026-11-23T09:05:00+07:00"],
  ["BC integration succeeded", "12 sales orders were synced from Business Central.", "INTEGRATION", "Batch 2211", "bc-2211", true, "2026-11-22T22:00:00+07:00"],
  ["BC integration failed", "Customer sync failed for 2 records. Open the logs for details.", "INTEGRATION", "Batch 2210", "bc-2210", false, "2026-11-22T21:00:00+07:00"],
  ["Order rejected", "Order SO-1015 was rejected by the customer approver.", "ORDER", "SO-1015", "ord-1015", true, "2026-11-21T13:35:00+07:00"],
  ["Production plan completed", "Plan PP-0081 finished all planned bundles.", "PRODUCTION_PLAN", "PP-0081", "pp-81", true, "2026-11-21T08:00:00+07:00"],
  ["New user added", "Account for Siti Rahma was created with the Customer Creator role.", "ACCOUNT", "Siti Rahma", "acc-9", true, "2026-11-20T11:15:00+07:00"],
  ["Role updated", "Role Customer Approver now includes order print access.", "ROLE", "Customer Approver", "role-3", true, "2026-11-20T09:20:00+07:00"],
  ["Delivery date blocked", "3 December 2026 is now a delivery blackout date.", "CALENDAR", "3 Dec 2026", "cal-3", true, "2026-11-19T17:10:00+07:00"],
  ["Order on delivery", "Order SO-1009 left the yard and is on delivery.", "ORDER", "SO-1009", "ord-1009", true, "2026-11-19T07:45:00+07:00"],
  ["Stock movement recorded", "Repacking moved 40 m² from lane A2 to A3.", "STOCK", "Lane A3", "itm-77", true, "2026-11-18T15:00:00+07:00"],
  ["Replacement claim submitted", "Customer submitted claim RC-0015 for order SO-1002.", "REPLACEMENT", "RC-0015", "rc-15", false, "2026-11-18T10:25:00+07:00"],
  ["Project assigned", "You were assigned to Green Residence Tower A.", "PROJECT", "Green Residence Tower A", "prj-1", true, "2026-11-17T09:00:00+07:00"],
  ["Password changed", "Your account password was updated successfully.", "SECURITY", "Account", "acc-1", true, "2026-11-16T19:40:00+07:00"],
  ["Order confirmed", "Order SO-1004 has been confirmed and queued for planning.", "ORDER", "SO-1004", "ord-1004", true, "2026-11-16T09:10:00+07:00"],
  ["Production plan revised", "Plan PP-0079 was revised after a stock adjustment.", "PRODUCTION_PLAN", "PP-0079", "pp-79", true, "2026-11-15T14:30:00+07:00"],
  ["Customer updated", "PT Bangun Hijau billing address was updated.", "CUSTOMER", "PT Bangun Hijau", "cus-1", true, "2026-11-14T11:00:00+07:00"],
  ["Item code generated", "20 new item codes were generated for the adjustment.", "STOCK", "ADJ-0038", "adj-38", true, "2026-11-13T16:15:00+07:00"],
  ["Welcome to JOE Green", "Your demo account is ready. Explore the sample data.", "ACCOUNT", "Account", "acc-1", true, "2026-11-12T08:00:00+07:00"],
];

export const notifications = seed
  .map(([title, message, type, ref, RefId, isRead, createdAt], i) => ({
    id: i + 1,
    title,
    message,
    UserId: "acc-admin",
    ProjectId: null,
    type,
    ref,
    RefId,
    isRead,
    createdAt,
    updatedAt: null,
  }))
  .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
