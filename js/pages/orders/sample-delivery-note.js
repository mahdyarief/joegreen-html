import { html } from "../../lib/dom.js";

// Mock only: DO information from the Stock Out sample in ORD-09.
export const deliveredQuantities = line => html`<dl class="flex flex-wrap gap-x-5 gap-y-1 tabular-nums">
  ${[["Ordered", line.orderedPcs], ["Shipped", line.shippedPcs], ["Short", line.shortPcs]].map(([label, quantity]) => html`
    <div><dt class="text-xs text-muted-foreground">${label}</dt><dd class="font-semibold">${quantity} pcs</dd></div>`)}</dl>`;

export function sampleDeliveryProof(line) {
  return html`<section class="rounded-lg border p-3 mb-4" aria-label="Sample Delivery Note">
    <h3 class="font-semibold">Sample Delivery Note</h3>
    <p class="text-sm text-muted-foreground mb-3">${line.salesOrderNo} · ${line.planCode}</p>
    ${deliveredQuantities(line)}
  </section>`;
}
