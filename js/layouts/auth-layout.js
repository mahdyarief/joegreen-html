import { html } from "../lib/dom.js";

export default function mount(root) {
  root.innerHTML = html`
    <div class="min-h-svh bg-muted">
      <div class="mx-auto grid min-h-svh max-w-[90rem] gap-4 bg-background p-3 lg:grid-cols-2">
        <div class="mx-auto flex w-full max-w-xl flex-col gap-24 px-6 py-10 lg:px-16">
          <a href="#/auth/login" class="inline-block"><img src="assets/logo.png" alt="JOE Green" class="h-16 w-auto"></a>
          <main id="outlet"></main>
        </div>
        <div class="hidden overflow-hidden rounded-xl lg:block">
          <img src="assets/auth.jpeg" alt="" class="size-full object-cover">
        </div>
      </div>
    </div>`;
  return { outlet: root.querySelector("#outlet") };
}
