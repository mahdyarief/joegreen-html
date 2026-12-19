// Preview persistence: normal data survives Preview, pending saves flush, Preview never writes localStorage.
// Run with the HTTP server on port 5599. node scripts/preview-persist-check.mjs
import { launch } from "./cdp.mjs";
const page = await launch({ width: 1440, height: 900 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const edit = (i, v) => page.evaluate(`(async()=>{const {api}=await import("/js/api.js");const {projects}=await import("/js/mock/projects.js");await api.projects.update(projects[${i}].id,{notes:"${v}"});return projects[${i}].id})()`);
const notes = () => page.evaluate(`(async()=>{const {projects}=await import("/js/mock/projects.js");return [projects[0].notes,projects[1].notes,projects[2]?.notes ?? null]})()`);
const reload = async () => { await page.evaluate(() => { window.__old = 1; location.reload(); }); await page.waitFor("!window.__old && document.querySelector(\"#outlet, main, h1\")"); await wait(1500); };
const storeSnapshot = () => page.evaluate(`JSON.stringify(Object.entries(localStorage).sort())`);

let failed = false;
function fail(message) { console.log("FAIL " + message); failed = true; }

try {
  // Scenario A: saved normal data survives a direct Preview open.
  await page.login();
  await page.goto("/master-data/project-management");
  await wait(800);
  await edit(0, "KEEP-ME");
  await wait(900);
  await reload();
  console.log("A1 saved", JSON.stringify(await notes()));
  if ((await notes())[0] !== "KEEP-ME") fail("KEEP-ME missing after first save");

  const storeBeforePreview = await storeSnapshot();
  await page.goto("/journeys?view=samples");
  await page.waitForSelector("#sample-data a[aria-label^=Preview]");
  const href = await page.evaluate(() => document.querySelector("#sample-data a[aria-label^=Preview]").getAttribute("href"));
  await page.evaluate(`location.hash=${JSON.stringify(href)}`);
  await wait(1000);
  await reload(); // direct open of a ?sample= URL
  console.log("A2 preview opened directly", JSON.stringify(await notes()));
  const storeAfterPreviewReload = await storeSnapshot();
  if (storeBeforePreview !== storeAfterPreviewReload) fail("localStorage changed while in Preview");

  await page.evaluate(() => { location.hash = "#/master-data/project-management"; });
  await wait(1500);
  console.log("A3 back on normal page", JSON.stringify(await notes()));
  if ((await notes())[0] !== "KEEP-ME") fail("KEEP-ME lost after returning from Preview");

  await edit(1, "SECOND");
  await wait(900);
  await reload();
  console.log("A4 after another edit and reload", JSON.stringify(await notes()));
  const finalNotes = await notes();
  if (finalNotes[0] !== "KEEP-ME" || finalNotes[1] !== "SECOND") {
    fail(`expected KEEP-ME/SECOND, got ${JSON.stringify(finalNotes)}`);
  }

  // Scenario B: a pending (not yet saved) edit flushes when entering Preview.
  await page.goto("/master-data/project-management");
  await wait(800);
  await edit(2, "PENDING-VALUE");
  // No wait: enter Preview immediately while the 300 ms save timer is pending.
  await page.goto("/journeys?view=samples");
  await page.waitForSelector("#sample-data a[aria-label^=Preview]");
  const href2 = await page.evaluate(() => document.querySelector("#sample-data a[aria-label^=Preview]").getAttribute("href"));
  await page.evaluate(`location.hash=${JSON.stringify(href2)}`);
  await wait(1000);
  await page.evaluate(() => { location.hash = "#/master-data/project-management"; });
  await wait(1500);
  await reload();
  console.log("B1 pending after preview", JSON.stringify(await notes()));
  if ((await notes())[2] !== "PENDING-VALUE") fail("pending edit lost across Preview");
} catch (e) {
  console.log("ERROR", e?.stack || e);
  failed = true;
}

await page.close();
if (failed) process.exit(1);
console.log("PASS preview persistence: KEEP-ME and SECOND retained; pending edit flushed; Preview did not change storage");
process.exit(0);
