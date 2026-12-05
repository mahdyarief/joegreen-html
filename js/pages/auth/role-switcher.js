// Mock only: sign in as any role set in Role Management and preview the sidebar that role gets.
// Menu rules live in menu.js and the demo user in api/auth.js, so this file only renders.
import { html, toast } from "../../lib/dom.js";
import { api } from "../../api.js";
import { menus, mobileMenusFor } from "../../menu.js";

// Preview the customer menu as on an orderable project (Create Order hides on other projects).
const ORDERABLE = { bsoStatus: "IN_PROGRESS" };

const preview = (groups) =>
  groups.length
    ? html`<ul class="grid gap-2 text-sm">${groups.map((g) => html`<li><strong>${g.label}</strong>${g.children
        ? html`<span class="text-muted-foreground">: ${g.children.map((c) => c.label).join(", ")}</span>` : ""}</li>`)}</ul>`
    : html`<p class="text-sm text-muted-foreground">No web menu for this role (mobile app only, or no permissions).</p>`;
const mobilePreview = (items) => html`<p class="text-sm"><strong>Mobile scanner</strong><span class="text-muted-foreground">: ${items.length ? items.map((m) => m.label).join(", ") : "no access"}</span></p>`;

export async function mountRoleSwitcher(el, { onSignIn }) {
  const roles = await api.auth.roles();
  const group = (type, label) => html`<optgroup label="${label}">${roles.filter((r) => r.roleType === type)
    .map((r) => html`<option value="${r.id}">${r.name}</option>`)}</optgroup>`;
  el.innerHTML = html`
    <section class="card max-w-lg w-full" aria-labelledby="role-switch-title">
      <header><h2 id="role-switch-title">Demo: sign in as a role</h2>
        <p>Roles and permissions as set in Role Management.</p></header>
      <section class="flex flex-col gap-4">
        <select class="select w-full" aria-label="Role">${group("INTERNAL", "Internal")}${group("EXTERNAL", "External (customer)")}</select>
        <div data-preview aria-live="polite"></div>
        <div class="grid gap-2 sm:grid-cols-2"><button type="button" class="btn" data-variant="outline" data-web>Sign in as this role</button>
          <a class="btn" data-variant="outline" data-mobile aria-disabled="true">Open mobile scanner</a></div>
      </section>
    </section>`;

  const select = el.querySelector("select"), box = el.querySelector("[data-preview]"), button = el.querySelector("[data-web]"), mobile = el.querySelector("[data-mobile]");
  // The mobile app signs itself in with the same demo user (mobile/screens/login.js reads ?role=).
  const setMobile = (enabled) => { mobile.setAttribute("aria-disabled", String(!enabled)); mobile.classList.toggle("pointer-events-none", !enabled); mobile.classList.toggle("opacity-50", !enabled); if (enabled) mobile.href = `mobile/#/login?role=${encodeURIComponent(select.value)}`; else mobile.removeAttribute("href"); };
  let user = null;
  async function show() {
    user = null;
    button.disabled = true;
    setMobile(false);
    try {
      user = await api.auth.demoUser(select.value);
      const mobileItems = mobileMenusFor(user);
      box.innerHTML = html`${preview(menus(ORDERABLE, user))}<div class="mt-3 border-t pt-3">${mobilePreview(mobileItems)}</div>`;
      setMobile(mobileItems.length > 0);
      button.disabled = false;
    } catch (err) {
      box.innerHTML = html`<p class="text-sm text-destructive">${err.message}</p>`;
    }
  }
  select.onchange = show;
  button.onclick = () => user && onSignIn(user);
  if (roles.length) await show();
  else toast("error", "No roles", "Add a role in Role Management first.");
}
