// Date/number formatting shared by every page. Mirrors the dayjs formats used in fe-feat-166:
// "DD MMM YYYY" -> "30 Nov 2026", "DD MMM YYYY HH:mm" -> "30 Nov 2026 14:05".
const pad = (n) => String(n).padStart(2, "0");
const DATE = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const NUMBER = new Intl.NumberFormat("en-US");

const asDate = (v) => {
  if (v == null || v === "") return null;
  // Calendar dates have no timezone. Parsing them as UTC shifts the displayed
  // day for users west of UTC, unlike the source dayjs date-only behavior.
  const d = v instanceof Date ? v : new Date(typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T00:00:00` : v);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const formatDate = (v) => {
  const d = asDate(v);
  return d ? DATE.format(d) : "-";
};

export const formatDateTime = (v) => {
  const d = asDate(v);
  return d ? `${DATE.format(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}` : "-";
};

export const formatTime = (v) => {
  const d = asDate(v);
  return d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : "-";
};

export const formatNumber = (v, options = {}) =>
  v == null || v === "" || Number.isNaN(Number(v)) ? "-" : new Intl.NumberFormat("en-US", options).format(Number(v));

export const formatTon = (v) => `${formatNumber(v, { maximumFractionDigits: 2 })} Ton`;
export const formatArea = (v) => `${formatNumber(v, { maximumFractionDigits: 2 })} m²`;
export const formatCurrency = (v) =>
  v == null || v === "" ? "-" : new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(v));

// today's date as yyyy-mm-dd for <input type=date> defaults
export const todayInput = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
