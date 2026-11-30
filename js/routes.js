// Route table. `permission` may be a code or an array (any of). `page` lazy-loads a module whose default export is
//   async (el: HTMLElement, ctx: { params, query, navigate }) => (cleanup?: () => void)
// Add a real page here; menu paths without one fall back to the placeholder.
import { allMenuPaths } from "./menu.js";

const explicit = [
  { path: "/auth/login", layout: "auth", page: () => import("./pages/auth/login.js") },
  { path: "/auth/forgot-password", layout: "auth", page: () => import("./pages/auth/forgot-password.js") },
  { path: "/403", layout: "dashboard", page: () => import("./pages/403.js") },
  { path: "/notifications", layout: "dashboard", page: () => import("./pages/notifications.js") },
  { path: "/master-data/truck", layout: "dashboard", permission: "master_data.truck.read", page: () => import("./pages/master-data/truck-list.js") },
  { path: "/master-data/truck/:id", layout: "dashboard", permission: "master_data.truck.read", page: () => import("./pages/master-data/truck-detail.js") },
];

const placeholders = allMenuPaths
  .filter((p) => !explicit.some((r) => r.path === p))
  .map((path) => ({ path, layout: "dashboard", page: () => import("./pages/placeholder.js") }));

export const routes = [...explicit, ...placeholders];
