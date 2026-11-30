import { html } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

// Status is always variant + label (+ icon for positive states), never color alone.
// Keys are the API enums; add new ones here instead of forking this component.
const GREEN = html`class="badge border-chart-2/50 bg-chart-2/10 text-chart-2" data-variant="outline"`;
const RED = html`class="badge border-destructive/40 bg-destructive/10 text-destructive" data-variant="outline"`;
const AMBER = html`class="badge border-chart-3/50 bg-chart-3/10 text-chart-3" data-variant="outline"`;
const BLUE = html`class="badge border-chart-4/50 bg-chart-4/10 text-chart-4" data-variant="outline"`;
const PURPLE = html`class="badge border-chart-5/50 bg-chart-5/10 text-chart-5" data-variant="outline"`;
const LIME = html`class="badge border-status-lime/50 bg-status-lime/10 text-status-lime" data-variant="outline"`;
const GREY = html`class="badge" data-variant="secondary"`;

const MAP = {
  // generic
  ACTIVE: GREEN,
  INACTIVE: GREY,
  // orders (display-order-status.tsx)
  order_created: GREEN,
  order_sent: AMBER,
  order_confirmed: BLUE,
  order_rejected_by_admin: RED,
  order_rejected_by_customer: RED,
  order_cancelled: RED,
  on_delivery: LIME,
  delivered: GREEN,
  // replacement claims (display-replacement-order-status.tsx)
  SUBMITTED: LIME,
  UNDER_REVIEW: PURPLE,
  APPROVED: GREEN,
  REJECTED: RED,
  CANCELLED: RED,
  // products / stock moves
  PANEL: BLUE,
  ACCESSORY: GREY,
  IN: GREEN,
  OUT: BLUE,
  // planning
  GENERATED: GREEN,
  NOT_GENERATED: GREY,
  QR_NOT_GENERATED: GREY,
  QR_GENERATED: BLUE,
  QR_PRINTED: PURPLE,
  IN_STOCK: GREEN,
  STOCK_OUT: AMBER,
  INVALID: RED,
  DRAFT: AMBER,
  PROCESSED: GREEN,
  SALES_ORDER_ONLY: BLUE,
  SALES_ORDER_CUSTOM: PURPLE,
  WITHOUT_SALES_ORDER: GREEN,
  ON_CHECKING: AMBER,
  FULL_STOCK_IN: GREEN,
  PARTIAL_STOCK_IN: BLUE,
  COMPLETED: GREEN,
  NOT_COMPLETED: BLUE,
  FULL: GREEN,
  PARTIAL: AMBER,
  NOT_PLANNED: GREY,
  SO: BLUE,
  WITHOUT_SO: PURPLE,
  EXTRA: AMBER,
  REGULAR: BLUE,
  // BC integration logs
  SUCCESS: GREEN,
  PARTIAL_SUCCESS: AMBER,
  RETRY_SCHEDULED: AMBER,
  BC_PENDING: GREY,
  AT_RISK: AMBER,
  FAILED: RED,
  SKIPPED: GREY,
  STALE: AMBER,
  PROCESSING: BLUE,
  PENDING: AMBER,
};

const ICONS = {
  ACTIVE: "check",
  AT_RISK: "alert",
  APPROVED: "check",
  delivered: "check",
  SUCCESS: "check",
  IN_STOCK: "check",
};

// capitalize("order_created") -> "Order Created" (same as fe-feat-166/app/lib/utils.ts)
export const labelize = (s) =>
  String(s ?? "")
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");

// options.inactive: "secondary" (truck, default) | "destructive" (user list)
export const statusBadge = (status, { inactive = "secondary", label } = {}) => {
  const variant = status === "INACTIVE" && inactive === "destructive" ? RED : MAP[status] ?? GREY;
  return html`<span ${variant}>${ICONS[status] ? icon(ICONS[status]) : ""}${label ?? (labelize(status) || "-")}</span>`;
};
