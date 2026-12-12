// app/(tabs)/profile.tsx: ID card, system information, Sign Out.
import { html, sectionHeader, icon, button, dialog } from "../ui.js";
import { session, environments, APP_VERSION } from "../data.js";
import { resetAllData } from "../../js/mock/persist.js";

export default function Profile(ctx) {
  const u = ctx.user, env = environments.find(e => e.id === u.env) ?? environments[0];
  const hasDrafts = ["stock-in", "stock-out", "adjustment"].some(f => ctx.drafts.get(f).length);
  const row = (iconName, labelText, value) => html`<div class="flex items-center gap-3 border-b border-neutral-20 px-4 min-h-[53px] last:border-0">${icon(iconName, "text-xl text-neutral-60")}<span class="flex-1">${labelText}</span><span class="text-right">${value}</span></div>`;
  return {
    tab: true,
    sectionHeader: sectionHeader("Profile"),
    body: html`<div class="flex min-h-full flex-col gap-4 px-5 pb-5">
      <section class="panel flex items-center gap-3.5 p-4">
        <span class="grid size-14 shrink-0 place-items-center rounded-full bg-neutral-90 text-[22px] font-bold text-white">${(u.fullName || "Operator")[0]}</span>
        <div class="min-w-0 flex-1"><h2 class="text-xl font-bold">${u.fullName || "Operator"}</h2><p class="text-[13px] text-neutral-60 wrap-anywhere">${u.email || "No email attached"}</p></div>
        <span class="pill uppercase">${u.role || "Staff"}</span></section>
      <section><p class="caption mb-2">System Information</p><div class="panel">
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
