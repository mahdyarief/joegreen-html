// app/(tabs)/profile.tsx: ID card, system information, Sign Out.
import { html, icon, button, dialog } from "../ui.js";
import { session, environments, APP_VERSION } from "../data.js";
import { resetAllData } from "../../js/mock/persist.js";

export default function Profile(ctx) {
  const u = ctx.user, env = environments.find(e => e.id === u.env) ?? environments[0];
  const hasDrafts = ["stock-in", "stock-out", "adjustment"].some(f => ctx.drafts.get(f).length);
  const row = (iconName, labelText, value) => html`<div class="flex items-center gap-3 border-b border-neutral-20 p-4 last:border-0">${icon(iconName, "text-xl text-neutral-60")}<span class="flex-1">${labelText}</span><span class="text-right">${value}</span></div>`;
  return {
    tab: true,
    body: html`<div class="flex min-h-full flex-col gap-6 px-6 pb-6 pt-8">
      <section class="flex flex-col items-center gap-2 rounded-2xl border border-neutral-20 p-8 text-center"><p class="text-2xl font-bold">${u.fullName || "Operator"}</p>
        <span class="rounded-full bg-green-100 px-3 py-1 text-sm font-bold uppercase text-green-700">${u.role || "Staff"}</span><p class="text-neutral-50">${u.email || "No email attached"}</p></section>
      <section><p class="mb-2 text-sm font-bold uppercase text-neutral-50">System Information</p><div class="rounded-2xl border border-neutral-20">
        ${row("earth-outline", "Server Region", env.name)}${row("shield-checkmark-outline", "Account Status", html`<span class="font-bold text-green-600">Active</span>`)}${row("information-circle-outline", "App Version", `v${APP_VERSION}`)}</div></section>
      <div class="mt-auto space-y-3"><div data-reset>${button("Reset Data", { variant: "outline" })}</div><div data-signout>${button("Sign Out", { variant: "danger" })}</div></div></div>`,
    mount(root) {
      root.querySelector("[data-reset]").onclick = async () => {
        if (await dialog("Reset Data?", "All prototype data (orders, plans, stock, adjustments, master data and scan drafts) will return to the original seed.", [{ label: "Cancel", value: false }, { label: "Reset", value: true, destructive: true }])) {
          resetAllData();
          location.reload();
        }
      };
      root.querySelector("[data-signout]").onclick = async () => {
        if (hasDrafts && !(await dialog("Logout and Delete Local Scan Drafts?", "Logging out will permanently delete all local scan drafts from this device. Submitted stock data will not be affected.", [{ label: "Cancel", value: false }, { label: "Logout", value: true, destructive: true }]))) return;
        session.logout(); ctx.go("/login", { replace: true });
      };
    },
  };
}
