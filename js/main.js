import { start } from "./router.js";
import { bootScenario, startChapter } from "./tour/tour.js";
import { restoreState, onQuotaError } from "./mock/persist.js";
import { toast } from "./lib/dom.js";
import { scanDraft } from "./lib/scan-draft.js";
import { auth } from "./auth.js";
import { rolePermissions } from "./api/auth.js";

onQuotaError((msg) => toast("error", msg));
restoreState();

// ?scenario=<chapter id> opens the prototype on a guided chapter (the entry page's Start builds it).
const scenario = new URLSearchParams(location.search).get("scenario");
// The session keeps a copy of the role's permissions from sign-in. A journey signs in as its own role instead.
const permissions = scenario ? null : rolePermissions(auth.user?.RoleId);
if (permissions) auth.save({ ...auth.user, permissions }, auth.activeProjectId);
const chapter = scenario ? await bootScenario(scenario, { clear: () => scanDraft.clearAll() }) : null;
start();
if (chapter) startChapter(chapter);
