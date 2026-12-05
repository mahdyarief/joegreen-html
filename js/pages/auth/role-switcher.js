// Mock only: sign in as any role set in Role Management and preview the sidebar that role gets.
// Menu rules live in menu.js and the demo user in api/auth.js, so this file only renders.
import { html, toast } from "../../lib/dom.js";
import { api } from "../../api.js";
import { menus } from "../../menu.js";

// Preview the customer menu as on an orderable project (Create Order hides on other projects).
const ORDERABLE = { bsoStatus: "IN_PROGRESS" };

const preview = (groups) =>
  groups.length
    ? html`<ul class="grid gap-2 text-sm">${groups.map((g) => html`<li><strong>${g.label}</strong>${g.children
        ? html`<span class="text-muted-foreground">: ${g.children.map((c) => c.label).join(", ")}</span>` : ""}</li>`)}</ul>`
    : html`<p class="text-sm text-muted-foreground">No web menu for this role (mobile app only, or no permissions).</p>`;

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
        <button type="button" class="btn" data-variant="outline">Sign in as this role</button>
      </section>
    </section>`;

  const select = el.querySelector("select"), box = el.querySelector("[data-preview]"), button = el.querySelector("button");
  let user = null;
  async function show() {
    user = null;
    button.disabled = true;
    try {
      user = await api.auth.demoUser(select.value);
      box.innerHTML = preview(menus(ORDERABLE, user));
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
