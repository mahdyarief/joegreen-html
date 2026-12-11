import { html } from "../lib/dom.js";

// Status is always variant + label (+ icon for positive states), never color alone.
// Keys are the API enums; add new ones here instead of forking this component.
// One badge vocabulary app-wide: soft tint + tone dot + label (styles in index.html `.status-badge`).
const tone = name => html`class="badge status-badge" data-tone="${name}" style="--tone: var(--${name})"`;
const GREEN = tone("chart-2");
const RED = tone("destructive");
const AMBER = tone("chart-3");
const BLUE = tone("chart-4");
const PURPLE = tone("chart-5");
const LIME = tone("status-lime");
const GREY = tone("muted-foreground");

const MAP = {
  // generic
  ACTIVE: GREEN,
  INACTIVE: GREY,
  // orders (display-order-status.tsx)
  order_created: GREEN,
  order_sent: AMBER,
  order_confirmed: BLUE,
  order_closed: GREY,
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
  PUBLISHED: GREEN,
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
  WARNING: AMBER,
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
  return html`<span ${variant}>${label ?? (status === "order_closed" ? "Closed" : labelize(status) || "-")}</span>`;
};
