// Page header bar. Mirrors fe-feat-166/app/components/page-title.tsx.
import { html } from "../lib/dom.js";
import { icon } from "../lib/icons.js";

export const pageTitle = ({ title, description, action = "", backUrl, backLabel = "Back" }) => html`
  <div class="flex flex-col gap-3 border-b bg-background px-4 py-3 md:flex-row md:items-center md:justify-between md:gap-10 lg:px-12">
    <div class="flex items-center gap-5">
      ${backUrl ? html`<a href="#${backUrl}" class="btn" data-variant="secondary" data-size="icon" aria-label="${backLabel}" title="${backLabel}">${icon("arrowLeft")}</a>` : ""}
      <div>
        <h1 class="text-[1.75rem] leading-[1.5] font-bold">${title}</h1>
        ${description ? html`<p class="text-sm text-muted-foreground">${description}</p>` : ""}
      </div>
    </div>
    ${action ? html`<div class="flex items-center gap-2">${action}</div>` : ""}
  </div>`;
