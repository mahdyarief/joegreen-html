// Full-width shell without sidebar or the sign-in picture: the guided-journey list, reachable signed in or out.
import { html } from "../lib/dom.js";

export default function mount(root) {
  root.innerHTML = html`
    <div class="min-h-svh bg-background">
      <header class="flex h-14 items-center border-b px-6"><a href="#/journeys"><img src="assets/logo.png" alt="JOE Green" class="h-8 w-auto"></a></header>
      <main id="outlet" class="min-w-0"></main>
    </div>`;
  return { outlet: root.querySelector("#outlet") };
}
