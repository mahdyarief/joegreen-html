// confirm({ title, description, action }) -> Promise<boolean>, using Basecoat alert-dialog.
import { html } from "../lib/dom.js";

// Defaults = fe-feat-166/app/components/confirm-action.tsx copy.
export function confirm({
  title = "Delete Confirmation",
  description = "Are you sure you want to delete this item? This action cannot be undone.",
  action = "Confirm",
  cancel = "Cancel",
  destructive = true,
  tourTarget,
} = {}) {
  const d = document.createElement("dialog");
  d.className = "alert-dialog max-h-[calc(100dvh-2rem)]! overflow-y-auto!";
  d.setAttribute("aria-labelledby", "confirm-title");
  d.innerHTML = html`
    <div class="flex! max-h-[calc(100dvh-2rem)]! flex-col overflow-hidden">
      <header class="min-h-0 overflow-y-auto"><h2 id="confirm-title">${title}</h2>${description ? html`<p>${description}</p>` : ""}</header>
      <footer class="shrink-0 flex-wrap">
        <button type="button" class="btn" data-variant="outline" value="no">${cancel}</button>
        <button type="button" class="btn" ${destructive ? html`data-variant="destructive"` : ""} ${tourTarget ? html`data-tour="${tourTarget}"` : ""} value="yes">${action}</button>
      </footer>
    </div>`;
  document.body.append(d);
  d.showModal();
  return new Promise((resolve) => {
    const done = (ok) => { d.close(); d.remove(); resolve(ok); };
    d.addEventListener("click", (e) => {
      const b = e.target.closest("button[value]");
      if (b) done(b.value === "yes");
    });
    d.addEventListener("cancel", (e) => {
      e.preventDefault();
      done(false);
    });
    d.addEventListener("cancel", (e) => { e.preventDefault(); done(false); });
  });
}
