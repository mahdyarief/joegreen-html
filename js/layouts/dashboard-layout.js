// Sidebar + header shell. Mirrors fe-feat-166/app/routes/_dashboard/{route,sidebar,header}.tsx.
import { html, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { auth } from "../auth.js";
import { api } from "../api.js";
import { activeMenuPath, menus } from "../menu.js";
import { emit } from "../tour/events.js";
import { journeysUrl } from "../tour/tour.js";
import { confirm } from "../components/confirm.js";
import { resetAllData } from "../mock/persist.js";

const sidebarItem = (m) =>
  m.children
    ? html`<li>
        <details data-path="${m.path}">
          <summary data-tour="nav-group-${m.path.slice(1)}" class="min-h-10 gap-3 px-4 text-sm font-semibold" aria-controls="sub-${m.path.slice(1)}">${icon(m.icon, 'class="size-5 shrink-0"')}<span>${m.label}</span></summary>
          <ul id="sub-${m.path.slice(1)}">${m.children.map(sidebarLink)}</ul>
        </details>
      </li>`
    : sidebarLink(m);
const sidebarLink = (m) => html`<li><a href="#${m.path}" data-path="${m.path}" data-tour="nav${m.path.replaceAll("/", "-")}" class="relative min-h-9 gap-2.5 whitespace-normal px-3 py-1.5 text-sm font-medium [&>span]:whitespace-normal before:absolute before:inset-y-0 before:left-0 before:w-1.5 before:rounded-r-[10px] before:bg-primary before:opacity-0 aria-[current=page]:before:opacity-100">${icon(m.icon, 'class="size-4 shrink-0"')}<span>${m.label}</span></a></li>`;

const PREVIEW_SIZE = 5;

function notificationPopover() {
  return html`
    <div id="notif" class="popover">
      <button type="button" id="notif-trigger" class="btn relative size-9" data-variant="outline" data-size="icon-lg" aria-label="Notifications" aria-expanded="false" aria-controls="notif-popover">
        ${icon("bell")}<span id="notif-dot" class="absolute right-2 top-2 hidden size-2 rounded-full bg-destructive"></span>
      </button>
      <div id="notif-popover" data-popover aria-hidden="true" data-side="bottom" data-align="end" class="w-96 min-w-0 max-w-[calc(100vw-6rem)]">
        <div class="mb-2 flex items-center justify-between gap-2 px-2 py-1">
          <h2 class="text-sm font-semibold">Notifications</h2>
          <span id="notif-count" class="text-xs font-medium text-muted-foreground"></span>
        </div>
        <ul id="notif-list" class="scrollbar scrollbar-thin my-1 max-h-[min(28rem,calc(100dvh-12rem))] divide-y overflow-y-auto"></ul>
        <a href="#/notifications" id="notif-all" class="btn h-9 w-full" data-variant="outline">View all notifications ${icon("arrowRight")}</a>
      </div>
    </div>`;
}

function userMenu(user) {
  return html`
    <div class="dropdown-menu">
      <button type="button" id="user-trigger" class="btn h-auto gap-2.5 px-2" data-variant="ghost" aria-haspopup="menu" aria-controls="user-menu" aria-expanded="false">
        <img src="${user.avatar}" alt="" class="avatar size-8 rounded-full object-cover">
        <span class="hidden min-w-0 max-w-44 flex-col text-left lg:flex">
          <span class="truncate text-base font-semibold">${user.fullName}</span>
          <span class="truncate text-xs text-muted-foreground">${user.roleName}</span>
        </span>
      </button>
      <div id="user-popover" data-popover aria-hidden="true" data-align="end" class="min-w-48">
        <div role="menu" id="user-menu" aria-labelledby="user-trigger">
          <div role="menuitem" data-action="theme">${icon("moon", 'class="dark:hidden"')}${icon("sun", 'class="hidden dark:block"')}Toggle theme</div>
          <div role="menuitem" data-action="reset">${icon("history")}Reset data</div>
          <hr role="separator">
          <div role="menuitem" data-action="logout" data-variant="destructive">${icon("logout")}Log Out</div>
        </div>
      </div>
    </div>`;
}

function projectPicker(projects, active) {
  if (!active) return "";
  if (projects.length < 2)
    return html`<span class="badge max-w-60 truncate" data-variant="secondary" title="${active.name}">${active.name}</span>`;
  return html`<select id="active-project" class="select h-9 max-w-28 sm:max-w-44 lg:max-w-60" aria-label="Active project" title="${active.name}">
    ${projects.map(p => html`<option value="${p.id}" ${p.id === active.id ? "selected" : ""}>${p.name}</option>`)}
  </select>`;
}

async function loadNotifications(root) {
  const { data, meta } = await api.notifications.page({ status: "unread", pageSize: PREVIEW_SIZE });
  if (!root.querySelector("#notif")) return;
  root.querySelector("#notif-dot").classList.toggle("hidden", !meta.total);
  root.querySelector("#notif-count").textContent = `${meta.total} unread`;
  root.querySelector("#notif-list").innerHTML = data.length
    ? html`${data.map(n => html`
        <li><a href="#/notifications" data-notif-id="${n.id}" class="block rounded-md p-2 hover:bg-accent">
          <span class="flex items-center gap-2 text-sm font-semibold"><span class="size-2 shrink-0 rounded-full bg-primary"></span>${n.title}</span>
          <p class="ml-4 line-clamp-2 text-xs text-muted-foreground" title="${n.message}">${n.message}</p>
          <time class="ml-4 block text-xs text-muted-foreground" datetime="${n.createdAt}">${new Date(n.createdAt).toLocaleString()}</time>
        </a></li>`)}`
    : html`<li class="p-4 text-center text-sm text-muted-foreground">No new notifications</li>`;
}

export default async function mount(root) {
  const user = auth.user;
  const isExternal = user.permissionType === "EXTERNAL";
  let projects = [];
  let active = null;
  if (isExternal) {
    projects = await api.projects.listMine(user);
    active = projects.find((p) => p.id === auth.activeProjectId) ?? projects[0] ?? null;
    if (active && active.id !== auth.activeProjectId) auth.setProject(active.id);
  }

  root.innerHTML = html`
    <aside class="sidebar border-0 bg-background p-2" data-side="left" data-breakpoint="768" data-initial-open="true" data-initial-mobile-open="false">
      <nav aria-label="Sidebar navigation" class="h-full bg-sidebar text-sidebar-foreground">
        <header class="flex justify-center py-6"><a href="#/"><img src="assets/logo.png" alt="JOE Green" class="h-10 w-auto"></a></header>
        <section class="scrollbar scrollbar-thin">
          <div role="group"><ul>${menus(active).map(sidebarItem)}</ul></div>
        </section>
      </nav>
    </aside>
    <div class="flex min-h-svh min-w-0 flex-col">
      <header class="sticky top-0 z-10 flex h-14 items-center justify-between gap-2 border-b bg-background px-2 sm:px-6 lg:px-6">
        <button type="button" id="sidebar-toggle" class="btn" data-variant="ghost" data-size="icon-lg" aria-label="Toggle sidebar">${icon("menu", 'class="size-6"')}</button>
        <div class="flex min-w-0 items-center justify-end gap-2 sm:gap-4">
          ${isExternal && user.company ? html`<span class="badge hidden max-w-60 truncate xl:inline-flex" data-variant="outline">${user.company}</span>` : ""}
          ${isExternal ? projectPicker(projects, active) : ""}
          ${/* Mock only: guided journeys from any page; leaving a running chapter resets the mock like Exit. */ ""}
          <a href="${journeysUrl()}" class="btn" data-variant="outline" data-size="icon-lg" aria-label="Guided journeys" title="Guided journeys" data-journeys-trigger>${icon("map")}</a>
          ${notificationPopover()}
          ${userMenu(user)}
        </div>
      </header>
      <main id="outlet" class="min-w-0 flex-1"></main>
    </div>`;

  const activeProject = root.querySelector("#active-project");
  const onProjectChange = async () => {
    auth.setProject(Number(activeProject.value));
    const { resetLayout, refresh } = await import("../router.js");
    resetLayout();
    return refresh();
  };
  activeProject?.addEventListener("change", onProjectChange);

  const onClick = async (e) => {
    const t = e.target.closest("[data-action],#sidebar-toggle,#notif-all,[data-notif-id]");
    if (!t) return;
    if (t.id === "sidebar-toggle") return root.querySelector(".sidebar").toggle?.();
    if (t.closest("#notif")) {
      const alreadyOpen = location.hash === t.hash;
      const trigger = root.querySelector("#notif-trigger");
      if (trigger.getAttribute("aria-expanded") === "true") trigger.click();
      if (t.id === "notif-all") {
        const visible = root.querySelectorAll("#notif-list [data-notif-id]");
        await Promise.all([...visible].map(link => api.notifications.markRead(link.dataset.notifId)));
        if (root.querySelector("#notif-trigger") !== trigger) return;
        if (alreadyOpen && location.hash === t.hash) {
          const { refresh } = await import("../router.js");
          refresh();
        }
        await loadNotifications(root);
      }
      return;
    }
    if (t.dataset.action === "theme") return window.basecoat?.theme.toggle();
    if (t.dataset.action === "reset") {
      if (!await confirm({ title: "Reset prototype data?", description: "All free-use changes (orders, plans, stock, master data and mobile scan drafts) will return to the original seed.", action: "Reset data", destructive: true })) return;
      resetAllData();
      return location.reload();
    }
    if (t.dataset.action === "logout") {
      auth.signout();
      const { resetLayout, navigate } = await import("../router.js");
      resetLayout();
      navigate("/auth/login");
      toast("success", "You have been logged out", "You can now safely close this window");
    }
  };
  root.addEventListener("click", onClick);
  const refreshNotifications = () => loadNotifications(root);
  window.addEventListener("notifications-changed", refreshNotifications);
  refreshNotifications();

  root.querySelectorAll(".sidebar details").forEach(group => group.addEventListener("toggle", () => {
    if (group.open) emit("nav:group-opened", { path: group.dataset.path });
  }));
  const links = [...root.querySelectorAll(".sidebar a[data-path]")];
  return {
    outlet: root.querySelector("#outlet"),
    destroy() {
      window.removeEventListener("notifications-changed", refreshNotifications);
      activeProject?.removeEventListener("change", onProjectChange);
      root.removeEventListener("click", onClick);
    },
    // Highlight the longest menu path that prefixes the current path, open its group.
    update(pathname) {
      const menuPath = activeMenuPath(pathname, user);
      const best = links.filter((a) => menuPath === a.dataset.path || menuPath.startsWith(`${a.dataset.path}/`))
        .sort((a, b) => b.dataset.path.length - a.dataset.path.length)[0];
      links.forEach((a) => (a === best ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
      const group = best?.closest("details");
      if (group) group.open = true;
    },
  };
}
