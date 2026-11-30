// REFERENCE PAGE: detail pattern. Mirrors _dashboard.master-data.truck.$id._index/route.tsx
import { html, capitalize } from "../../lib/dom.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { statusBadge } from "../../components/status-badge.js";

const row = (label, value) => html`<div class="flex flex-col gap-1"><dt class="text-sm text-muted-foreground">${label}</dt><dd class="font-medium">${value}</dd></div>`;

export default async function TruckDetailPage(el, { params }) {
  const t = await api.trucks.get(params.id);
  document.title = `Truck ${capitalize(t.size)} | JOE Green`;
  el.innerHTML = html`
    ${pageTitle({ title: "Truck Detail", backUrl: "/master-data/truck", backLabel: "Back to Truck" })}
    <div class="p-4 lg:px-12">
      <div class="card">
        <section class="flex flex-col gap-6 md:flex-row">
          <img src="${t.imageUrl}" alt="" class="size-40 rounded-md border object-contain">
          <dl class="grid flex-1 gap-4 sm:grid-cols-2">
            ${row("Size", capitalize(t.size))}
            ${row("Status", statusBadge(t.status))}
            ${row("Maximum Load (Ton)", t.maxLoadTon)}
            ${row("Below Tolerance (Ton)", t.belowToleranceTon)}
            ${row("Above Tolerance (Ton)", t.aboveToleranceTon)}
          </dl>
        </section>
      </div>
    </div>`;
}
