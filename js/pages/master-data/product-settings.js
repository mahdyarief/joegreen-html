import { breadcrumb } from "../../components/breadcrumb.js";
import { pageTitle } from "../../components/page-title.js";
import { html } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { visibleProductSettingsLinks } from "../../menu.js";

export default function ProductSettings(el) {
  document.title = "Product Settings | JOE Green";
  el.innerHTML = html`${pageTitle({ title: "Product Settings" })}
    <div class="flex flex-col gap-4 p-4 lg:px-6">
      ${breadcrumb([{ label: "Master Data" }, { label: "Product Settings" }])}
      <nav aria-label="Product settings" class="max-w-3xl">
        <ul class="divide-y overflow-hidden rounded-lg border bg-card">
          ${visibleProductSettingsLinks().map(({ slug, label, description, path }) => html`
            <li><a class="flex items-center justify-between gap-4 px-4 py-2 hover:bg-muted"
              href="#${path}" data-tour="product-setting-${slug}">
              <span class="flex flex-col gap-1">
                <span class="text-sm font-semibold text-primary underline underline-offset-3">${label}</span>
                <span class="text-xs text-muted-foreground">${description}</span>
              </span>
              ${icon("arrowRight", 'class="size-4 shrink-0 text-muted-foreground"')}
            </a></li>`)}
        </ul>
      </nav>
    </div>`;
}
