import { html } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { auth } from "../../auth.js";
import { formatPlanningCount } from "./planning-shared.js";

export function renderPlanListCode(plan) {
  return html`<div class="flex items-center gap-1 whitespace-nowrap">
    ${plan.plannedProducts.length ? html`<button type="button" class="btn group p-1" data-variant="ghost"
      data-plan-products="${plan.id}" aria-controls="plan-products-${plan.id}" aria-expanded="true"
      aria-label="Toggle products for ${plan.code}">${icon("chevronDown", 'class="size-4 group-aria-expanded:rotate-180"')}</button>` : ""}
    ${auth.has("inventory.production_planning.read")
      ? html`<a class="text-primary underline underline-offset-4" href="#/inventories/production-planning/${plan.id}" title="${plan.code}">${plan.code}</a>`
      : html`<span title="${plan.code}">${plan.code}</span>`}
  </div>`;
}

export function mountPlanListProducts(target, plans) {
  const byId = new Map(plans.map(plan => [plan.id, plan]));
  target.querySelectorAll("[data-plan-products]").forEach(button => {
    const plan = byId.get(button.dataset.planProducts);
    const planRow = button.closest("tr");
    const detail = document.createElement("tr");
    detail.id = button.getAttribute("aria-controls");
    detail.innerHTML = html`<td colspan="${planRow.cells.length}" class="border-b bg-muted/50 px-4 py-2">
      <ul class="w-fit max-w-[calc(100vw-4rem)] list-disc space-y-1 pl-4 text-sm">
        ${plan.plannedProducts.map(product => html`<li>
          <span class="font-medium">${product.name ?? product.itemCode}</span>
          ${product.name && product.itemCode ? html`<span class="text-xs text-muted-foreground"> · ${product.itemCode}</span>` : ""}
          <span class="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
            · ${formatPlanningCount(product.lengthMm)} mm × ${formatPlanningCount(product.pcs)} pcs
          </span>
        </li>`)}
      </ul>
    </td>`;
    planRow.after(detail);
    button.onclick = () => {
      detail.hidden = !detail.hidden;
      button.setAttribute("aria-expanded", String(!detail.hidden));
    };
  });
}
