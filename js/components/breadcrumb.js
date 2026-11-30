// AntD Breadcrumb replacement: MASTER DATA / TRUCK / ADD NEW TRUCK.
// breadcrumb([{ label, href? }, ...]) — the last item is the current page (not a link).
import { html } from "../lib/dom.js";

export const breadcrumb = (items) => html`
  <nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
    ${items.map(
      (it, i) => html`${i ? html`<span aria-hidden="true">/</span>` : ""}
        ${it.href && i < items.length - 1
          ? html`<a class="hover:text-foreground" href="#${it.href}">${it.label}</a>`
          : html`<span class="${i === items.length - 1 ? "text-foreground" : ""}">${it.label}</span>`}`,
    )}
  </nav>`;
