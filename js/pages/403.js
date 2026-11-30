import { html } from "../lib/dom.js";

export default function ForbiddenPage(el) {
  document.title = "403 | JOE Green";
  el.innerHTML = html`
    <div class="flex flex-col items-center gap-3 p-16 text-center">
      <h1 class="text-4xl font-black">403</h1>
      <p class="text-muted-foreground">You do not have permission to access this page.</p>
      <a href="#/" class="btn" data-variant="outline">Back to home</a>
    </div>`;
}
