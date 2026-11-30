// Mirrors fe-feat-166/app/routes/_dashboard.settings.profile/{route,profile-card}.tsx
// Owner decision 2026-11-30: values come from the logged-in mock user (api.profile), not a hard-coded contactInfo.
import { html, toast } from "../../lib/dom.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";

const DETAILS = [
  ["NAME", "fullName"],
  ["COMPANY", "company"],
  ["PHONE", "phone"],
  ["EMAIL", "email"],
  ["ADDRESS", "address"],
  ["POSTAL CODE", "postalCode"],
  ["OTHER DETAILS (E.G BLOCK / UNIT NO., LANDMARKS)", "landmark"],
];

export default async function ProfilePage(el) {
  document.title = "My Profile | JOE Green";
  el.innerHTML = html`
    ${pageTitle({ title: "My Profile", description: "Manage your personal details and keep your information up to date." })}
    <div class="flex justify-center px-4 py-8 lg:px-12">
      <div class="w-full max-w-3xl">
        <div class="card animate-pulse p-8" id="profile">
          <div class="mx-auto flex flex-col items-center gap-3">
            <div class="skeleton size-[100px] rounded-full"></div>
            <div class="skeleton h-6 w-48"></div>
            <div class="skeleton h-4 w-64"></div>
          </div>
        </div>
      </div>
    </div>`;

  const box = el.querySelector("#profile");
  try {
    const p = await api.profile.get();
    box.classList.remove("animate-pulse");
    box.innerHTML = html`
      <div class="flex flex-col items-center gap-1 p-8 text-center">
        <img src="${p.avatar ?? "assets/default-avatar.png"}" alt="" class="size-[100px] rounded-full border-2 border-primary object-cover p-[3px]">
        <h2 class="mt-3 text-3xl font-bold">${p.fullName}</h2>
        <p class="text-lg text-muted-foreground">${p.email}</p>
      </div>
      <hr class="border-t">
      <div class="grid gap-x-8 gap-y-6 p-8 sm:grid-cols-2">
        ${DETAILS.map(
          ([label, key]) => html`
            <div class="border-b pb-2">
              <p class="text-sm text-muted-foreground">${label}</p>
              <p class="mt-1 text-lg font-semibold ${key === "email" ? "break-all" : ""}">${p[key] || "-"}</p>
            </div>`,
        )}
      </div>`;
  } catch (err) {
    box.classList.remove("animate-pulse");
    box.innerHTML = html`<div class="empty"><p>Unable to load your profile.</p></div>`;
    toast("error", "Unable to Load Profile", err.message);
  }
}
