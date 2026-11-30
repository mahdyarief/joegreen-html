// Mock API entry. One module per domain in js/api/, data in js/mock/.
// Every call is async so a page can later switch to fetch() without changing callers.
// To add a domain: create js/api/<domain>.js + js/mock/<domain>.js, then add ONE import + ONE key here.
import { auth } from "./api/auth.js";
import { projects } from "./api/projects.js";
import { notifications } from "./api/notifications.js";
import { trucks } from "./api/trucks.js";

export const api = {
  auth,
  projects,
  notifications,
  trucks,
};
