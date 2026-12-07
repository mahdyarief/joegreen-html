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

function notificationPopover() {
  return html`
    <div id="notif" class="popover">
      <button type="button" id="notif-trigger" class="btn relative size-9" data-variant="outline" data-size="icon-lg" aria-label="Notifications" aria-expanded="false" aria-controls="notif-popover">
        ${icon("bell")}<span id="notif-dot" class="absolute right-2 top-2 hidden size-2 rounded-full bg-destructive"></span>
      </button>
      <div id="notif-popover" data-popover aria-hidden="true" data-side="bottom" data-align="end" class="w-80 max-w-[calc(100vw-2rem)]">
        <header><h2>Notifications</h2></header>
        <ul id="notif-list" class="scrollbar scrollbar-thin flex max-h-80 flex-col gap-1 overflow-y-auto"></ul>
        <a href="#/notifications" id="notif-all" class="btn w-full" data-variant="outline">View All</a>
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

function projectMenu(projects, active) {
  if (!active) return "";
  if (projects.length < 2)
    return html`<span class="badge max-w-60 truncate" data-variant="secondary" title="${active.name}">${active.name}</span>`;
  return html`
    <div class="dropdown-menu">
      <button type="button" id="project-trigger" class="btn max-w-28 sm:max-w-44 lg:max-w-60" data-variant="secondary" data-size="sm" aria-haspopup="menu" aria-controls="project-menu" aria-expanded="false" title="${active.name}">
        <span class="truncate">${active.name}</span>${icon("chevronDown", 'data-icon="inline-end"')}
      </button>
      <div id="project-popover" data-popover aria-hidden="true" data-align="end" class="min-w-60">
        <div role="menu" id="project-menu" aria-labelledby="project-trigger">
          <div role="heading">Select project</div>
          ${projects.map((p) => html`<div role="menuitem" data-project="${p.id}" aria-checked="${p.id === active.id}">${p.id === active.id ? icon("check") : ""}${p.name}</div>`)}
        </div>
      </div>
    </div>`;
}

async function loadNotifications(root) {
  const [list, unread] = await Promise.all([api.notifications.list(), api.notifications.unreadCount()]);
  root.querySelector("#notif-dot").classList.toggle("hidden", unread.count === 0);
  root.querySelector("#notif-list").innerHTML = list.length
    ? html`${list.slice(0, 20).map((n) => html`
        <li><a href="#/notifications" class="block rounded-md p-2 hover:bg-accent ${n.isRead ? "" : "bg-muted"}">
          <b class="text-sm">${n.title}</b>
          <p class="text-xs text-muted-foreground">${n.message}</p>
          <p class="text-[10px] text-muted-foreground">${new Date(n.createdAt).toLocaleString()}</p>
        </a></li>`)}`
    : html`<li class="p-4 text-center text-sm text-muted-foreground">No notifications</li>`;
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
      <nav aria-label="Sidebar navigation" class="h-full rounded-xl bg-sidebar text-sidebar-foreground">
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
          ${isExternal ? projectMenu(projects, active) : ""}
          ${/* Mock only: guided journeys from any page; leaving a running chapter resets the mock like Exit. */ ""}
          <a href="${journeysUrl()}" class="btn" data-variant="outline" data-size="icon-lg" aria-label="Guided journeys" title="Guided journeys" data-journeys-trigger>${icon("map")}</a>
          ${notificationPopover()}
          ${userMenu(user)}
        </div>
      </header>
      <main id="outlet" class="min-w-0 flex-1"></main>
    </div>`;

  const onClick = async (e) => {
    const t = e.target.closest("[data-action],[data-project],#sidebar-toggle,#notif-all");
    if (!t) return;
    if (t.id === "sidebar-toggle") return root.querySelector(".sidebar").toggle?.();
    if (t.id === "notif-all") return api.notifications.markAllRead().then(() => loadNotifications(root));
    if (t.dataset.project) {
      auth.setProject(Number(t.dataset.project));
      const { resetLayout, refresh } = await import("../router.js");
      resetLayout();
      return refresh();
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
  loadNotifications(root);

  root.querySelectorAll(".sidebar details").forEach(group => group.addEventListener("toggle", () => {
    if (group.open) emit("nav:group-opened", { path: group.dataset.path });
  }));
  const links = [...root.querySelectorAll(".sidebar a[data-path]")];
  return {
    outlet: root.querySelector("#outlet"),
    destroy: () => root.removeEventListener("click", onClick),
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
