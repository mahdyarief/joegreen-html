// Stand-in for menu pages not ported yet. Replace by adding the real page in routes.js.
import { html } from "../lib/dom.js";
import { menuLabel } from "../menu.js";
import { pageTitle } from "../components/page-title.js";

export default function PlaceholderPage(el, { path }) {
  const title = menuLabel(path) ?? path;
  document.title = `${title} | JOE Green`;
  el.innerHTML = html`
    ${pageTitle({ title })}
    <div class="p-4 lg:px-12">
      <div class="empty">
        <img src="assets/empty.svg" alt="" class="h-32">
        <h2 class="text-lg font-semibold">Not ported yet</h2>
        <p class="text-muted-foreground">Source: <code>fe-feat-166/app/routes/_dashboard${path.replaceAll("/", ".")}</code></p>
      </div>
    </div>`;
}
