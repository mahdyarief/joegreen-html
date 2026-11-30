// Horizontal stepper (AntD Steps). steps({ items: [{ title, description }], current: 0 })
import { html } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

export function steps({ items, current = 0, className = "" }) {
  return html`
    <ol class="flex w-full items-start gap-2 overflow-x-auto ${className}" aria-label="Progress">
      ${items.map((s, i) => {
        const done = i < current;
        const active = i === current;
        return html`
          <li class="flex min-w-0 flex-1 items-start gap-2" aria-current="${active ? "step" : "false"}">
            <div class="flex min-w-0 flex-col items-center gap-1 text-center">
              <span class="flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold
                ${done ? "border-primary bg-primary text-primary-foreground" : active ? "border-primary text-primary" : "text-muted-foreground"}">
                ${done ? icon("check") : i + 1}
              </span>
              <span class="text-xs font-medium ${active || done ? "" : "text-muted-foreground"}">${s.title}</span>
              ${s.description ? html`<span class="hidden text-[11px] text-muted-foreground sm:block">${s.description}</span>` : ""}
            </div>
            ${i < items.length - 1 ? html`<span class="mt-4 h-px flex-1 bg-border"></span>` : ""}
          </li>`;
      })}
    </ol>`;
}
