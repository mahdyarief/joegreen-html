import { reportOrders, reportCustomers, reportProducts } from "../mock/reports.js";
import { replacementClaimReasonOptions } from "../pages/orders/replacement-claim-reasons.js";
import { delay, paginate } from "./_util.js";
import { todayInput } from "../lib/format.js";
import { complaintRecords, complaintStatusKeys } from "./complaint-records.js";

export function bucket(value, granularity = "daily") {
  const d = new Date(typeof value === "string" && value.length === 10 ? `${value}T00:00:00` : value);
  if (granularity === "monthly") return todayInput(d).slice(0, 7);
  if (granularity === "weekly") d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  return todayInput(d);
}
const round = value => Number(value.toFixed(2));
const inDates = (value, f) => { const date = todayInput(new Date(value)); return (!f.dateFrom || date >= f.dateFrom) && (!f.dateTo || date <= f.dateTo); };
function orders(f = {}) {
  return reportOrders.filter(r => inDates(r.orderDate, f) && (!(f.customer ?? f.customerId) || r.customer.id === String(f.customer ?? f.customerId)) && (!(f.product ?? f.productMasterId) || r.productIds.includes(String(f.product ?? f.productMasterId))) && (!f.status || r.status === f.status));
}
const sum = (rows, key) => round(rows.reduce((total, row) => total + Number(row[key] ?? 0), 0));
function series(f, value) {
  const grouped = new Map();
  if (/^\d{4}-\d{2}-\d{2}$/.test(f.dateFrom ?? "") && /^\d{4}-\d{2}-\d{2}$/.test(f.dateTo ?? "")) {
    const first = bucket(f.dateFrom, f.granularity);
    const cursor = new Date(`${first.length === 7 ? `${first}-01` : first}T12:00:00`), end = new Date(`${f.dateTo}T12:00:00`);
    while (cursor <= end) {
      grouped.set(bucket(cursor, f.granularity), 0);
      if (f.granularity === "monthly") cursor.setMonth(cursor.getMonth() + 1);
      else cursor.setDate(cursor.getDate() + (f.granularity === "weekly" ? 7 : 1));
    }
  }
  orders(f).forEach(r => { const key = bucket(r.orderDate, f.granularity); grouped.set(key, (grouped.get(key) ?? 0) + value(r)); });
  return [...grouped].sort(([a], [b]) => a.localeCompare(b)).map(([period, value]) => ({ period, value: round(value) }));
}
function products(f) {
  const grouped = new Map();
  for (const order of orders(f)) for (const line of order.lines) {
    const p = grouped.get(line.productId) ?? { id: line.productId, productCode: line.itemCode, itemCode: line.itemCode, productName: line.productName, orderIds: new Set(), totalM2: 0, totalPieces: 0 };
    p.orderIds.add(order.id); p.totalM2 += line.m2; p.totalPieces += line.pieces; grouped.set(line.productId, p);
  }
  const key = f.metric === "pieces" ? "totalPieces" : "totalM2", rows = [...grouped.values()].sort((a, b) => b[key] - a[key]), total = sum(rows, key);
  return rows.map(p => ({ id: p.id, itemCode: p.itemCode, productCode: p.productCode, productName: p.productName, totalOrders: p.orderIds.size, totalM2: round(p.totalM2), totalPieces: p.totalPieces, value: round(p[key]), percentage: total ? p[key] / total * 100 : 0, contributionPercentage: total ? p[key] / total * 100 : 0 }));
}
function customers(f) {
  const grouped = new Map();
  orders(f).forEach(order => {
    const c = grouped.get(order.customer.id) ?? { ...order.customer, totalOrders: 0, totalM2: 0, totalPieces: 0, lastOrderDate: null };
    c.totalOrders++; c.totalM2 += order.totalM2; c.totalPieces += order.totalPieces;
    if (!c.lastOrderDate || order.orderDate > c.lastOrderDate) c.lastOrderDate = order.orderDate;
    grouped.set(c.id, c);
  });
  return [...grouped.values()].map(c => ({ ...c, totalM2: round(c.totalM2), activityStatus: Date.now() - new Date(c.lastOrderDate).getTime() > 30 * 86400000 ? "AT_RISK" : "ACTIVE" }));
}
function complaintRows(f, reason = false) {
  return complaintRecords().filter(r => inDates(r.createdAt, f) && r.category === (f.category ?? "PANEL") && (!reason || !f.reasonCode || r.reasonCode === f.reasonCode));
}
export const reports = {
  customerOptions: ({ search = "" } = {}) => delay(reportCustomers.filter(c => `${c.name} ${c.company}`.toLowerCase().includes(search.toLowerCase()))),
  productOptions: ({ search = "", category } = {}) => delay(reportProducts.filter(p => (!category || p.category === category) && `${p.code} ${p.name}`.toLowerCase().includes(search.toLowerCase()))),
  orderTrendSummary(f = {}) { const rows = orders(f); const days = f.dateFrom && f.dateTo ? Math.round((new Date(`${f.dateTo}T00:00:00Z`) - new Date(`${f.dateFrom}T00:00:00Z`)) / 86400000) + 1 : 1; return delay({ totalOrders: rows.length, totalM2: sum(rows, "totalM2"), totalPieces: sum(rows, "totalPieces"), avgOrdersPerDay: rows.length / Math.max(1, days) }); },
  orderTrendSeries: (f = {}) => delay(series(f, () => 1)),
  volumeTrendSeries: (f = {}) => delay(series(f, r => f.metric === "pieces" ? r.totalPieces : r.totalM2)),
  orderHistory: (f = {}) => delay(paginate(orders(f).sort((a,b) => b.orderDate.localeCompare(a.orderDate)), f)),
  productContributionSummary(f = {}) { const rows = products(f); return delay({ totalProductsOrdered: rows.length, topProductByM2: [...rows].sort((a,b) => b.totalM2 - a.totalM2)[0] ?? null, topProductByPieces: [...rows].sort((a,b) => b.totalPieces - a.totalPieces)[0] ?? null }); },
  productContributionTop: (f = {}) => delay({ items: products(f).slice(0, f.limit ?? 10), others: null }),
  productContributionList: (f = {}) => delay(paginate(products(f), f)),
  customerActivitySummary(f = {}) { const rows = customers(f); return delay({ totalActiveCustomers: rows.filter(r => r.activityStatus === "ACTIVE").length, topCustomerByM2: [...rows].sort((a,b) => b.totalM2 - a.totalM2)[0] ?? null, avgOrdersPerCustomer: rows.length ? sum(rows, "totalOrders") / rows.length : 0 }); },
  customerActivityList: (f = {}) => delay(paginate(customers(f), f)),
  customerActivityTop: (f = {}) => delay(customers(f).sort((a,b) => b[f.metric === "pieces" ? "totalPieces" : "totalM2"] - a[f.metric === "pieces" ? "totalPieces" : "totalM2"]).slice(0, f.limit ?? 10).map(c => ({ ...c, value: c[f.metric === "pieces" ? "totalPieces" : "totalM2"] }))),
  customerActivityTrend: (f = {}) => delay(series({ ...f, granularity: "monthly" }, () => 1).map(r => ({ year: Number(r.period.slice(0, 4)), month: Number(r.period.slice(5, 7)), value: r.value }))),
  complaintSummary(f = {}) {
    const rows = complaintRows(f), statusCounts = { underReview: 0, approved: 0, rejected: 0, cancelled: 0 };
    rows.forEach(r => statusCounts[complaintStatusKeys[r.status]]++);
    return delay({ totalComplaints: rows.length, statusCounts, reasonDistribution: replacementClaimReasonOptions[f.category ?? "PANEL"].map(o => { const count = rows.filter(r => r.reasonCode === o.value).length; return { reasonCode: o.value, label: o.label, count, percentage: rows.length ? round(count / rows.length * 100) : 0 }; }) });
  },
  complaintTrend(f = {}) {
    const grouped = new Map(), cursor = new Date(`${f.dateFrom}T12:00:00`), end = new Date(`${f.dateTo}T12:00:00`);
    for (let i = 0; cursor <= end && i < 190; i++, cursor.setDate(cursor.getDate() + 1)) { const period = bucket(cursor, f.granularity); grouped.set(period, { period, complaintsReceived: 0, approvedReplacementClaims: 0 }); }
    complaintRows(f).forEach(r => { const period = bucket(r.createdAt, f.granularity), row = grouped.get(period); if (row) { row.complaintsReceived++; if (r.status === "APPROVED") row.approvedReplacementClaims++; } });
    return delay([...grouped.values()]);
  },
  complaintTopProducts(f = {}) {
    const grouped = new Map();
    complaintRows(f, true).forEach(r => { const p = grouped.get(r.productKey) ?? { productKey: r.productKey, ProductMasterId: r.ProductMasterId, ItemId: r.ItemId, category: r.category, productName: r.productName, productCode: r.productCode, uom: r.uom, totalQuantity: 0, complaintCount: 0 }; p.totalQuantity += r.quantity; p.complaintCount++; grouped.set(r.productKey, p); });
    return delay([...grouped.values()].sort((a,b) => b.totalQuantity - a.totalQuantity || (a.productCode ?? "~").localeCompare(b.productCode ?? "~") || a.productKey.localeCompare(b.productKey)).slice(0, 10).map((r, i) => ({ ...r, rank: i + 1 })));
  },
  complaintDetails(f = {}) { const rows = complaintRows(f, true).sort((a,b) => b.createdAt.localeCompare(a.createdAt) || String(b.id).localeCompare(String(a.id), undefined, { numeric: true })), page = f.page ?? 1; return delay({ count: rows.length, records: rows.slice((page - 1) * 10, page * 10), page, pageSize: 10, pageNum: Math.ceil(rows.length / 10) }); },
};
