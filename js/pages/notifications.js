import { html } from "../lib/dom.js";
import { api } from "../api.js";
import { pageTitle } from "../components/page-title.js";

export default async function NotificationsPage(el) {
  document.title = "Notifications | JOE Green";
  el.innerHTML = html`${pageTitle({ title: "Notifications" })}<div id="list" class="flex flex-col gap-3 p-4 lg:px-12"></div>`;
  const list = await api.notifications.list();
  el.querySelector("#list").innerHTML = list.length
    ? html`${list.map((n) => html`
        <div class="card">
          <section class="flex flex-col gap-1">
            <div class="flex items-center justify-between gap-2">
              <b>${n.title}</b>
              ${n.isRead ? "" : html`<span class="badge">New</span>`}
            </div>
            <p class="text-sm text-muted-foreground">${n.message}</p>
            <p class="text-xs text-muted-foreground">${new Date(n.createdAt).toLocaleString()}</p>
          </section>
        </div>`)}`
    : html`<p class="p-10 text-center text-muted-foreground">No notifications</p>`;
}
