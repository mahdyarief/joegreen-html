import { html, capitalize } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

// Status shown as variant + icon + label, never color alone.
const MAP = {
  ACTIVE: html`class="badge border-chart-2/50 bg-chart-2/10 *:text-chart-2" data-variant="outline"`,
  INACTIVE: html`class="badge" data-variant="secondary"`,
};

export const statusBadge = (status) =>
  html`<span ${MAP[status] ?? MAP.INACTIVE}>${status === "ACTIVE" ? icon("check") : ""}${capitalize(status)}</span>`;
