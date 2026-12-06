import { start } from "./router.js";
import { bootScenario, startChapter } from "./tour/tour.js";
import { restoreState, onQuotaError } from "./mock/persist.js";
import { toast } from "./lib/dom.js";

onQuotaError((msg) => toast("error", msg));
restoreState();

// ?scenario=<chapter id> opens the prototype on a guided chapter (the entry page's Start builds it).
const scenario = new URLSearchParams(location.search).get("scenario");
const chapter = scenario ? await bootScenario(scenario) : null;
start();
if (chapter) startChapter(chapter);
