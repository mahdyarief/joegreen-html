// Sample Data: menu groups, and every Preview link opens its own web page. Run with the HTTP server on port 5599.
// Usage: node scripts/sample-data-check.mjs [screenshot-dir]
import assert from "node:assert/strict";
import { launch } from "./cdp.mjs";

const list = "/journeys?view=samples", shots = process.argv[2];
// These open a list or an empty form, so the record code is in the banner, not the page.
const NO_CODE = ["Replacement", "Bundles", "BC Integration"];

async function run(role) {
  const page = await launch();
  try {
    if (role === "admin") await page.login();
    await page.goto(list);
    await page.waitForSelector("#sample-data table");
    const groups = await page.evaluate(`[...document.querySelectorAll("#sample-data h2")].map(h => h.textContent.trim())`);
    assert.deepEqual(groups.slice(0, 3), ["Order Management", "Plan Management", "Inventory Management"]);
    if (shots && role === "guest") await page.screenshot(`${shots}/list.png`, { fullPage: false });
    const store = `JSON.stringify(Object.entries(localStorage).sort())`;
    const before = await page.evaluate(store);
    const links = await page.evaluate(`[...document.querySelectorAll("#sample-data a[aria-label^=Preview]")].map(a => a.getAttribute("href"))`);
    const bad = [], seen = new Set();
    for (const href of links) {
      const q = new URLSearchParams(href.split("?")[1]), code = q.get("code"), category = q.get("sample");
      const errors = page.errors.length;
      await page.evaluate(`location.hash = ${JSON.stringify(href)}`);
      try {
        await page.waitFor(`location.hash === ${JSON.stringify(href)} && document.querySelector("#outlet > section")?.innerText.includes(${JSON.stringify(code)}) && document.querySelector("[data-page-host] h1") && !document.querySelector("[data-page-host] [aria-busy=true], [data-page-host] .skeleton")`, 8000, 50);
        const text = await page.evaluate(`document.querySelector("[data-page-host]").textContent`);
        if (/not found|failed to load|something went wrong/i.test(text)) bad.push(`${href}: error page`);
        else if (!code.startsWith("SIM-") && !NO_CODE.includes(category) && !text.includes(code)) bad.push(`${href}: code not on page`);
        if (await page.exists("dialog[open]")) bad.push(`${href}: opened a dialog`);
      } catch (e) { bad.push(`${href}: ${await page.url()} ${(await page.text("#outlet") ?? "").slice(0, 120)}`); }
      if (page.errors.length > errors) bad.push(`${href}: ${page.errors.at(-1)}`);
      if (shots && role === "guest" && !seen.has(category)) await page.screenshot(`${shots}/${category.replaceAll(" ", "-").toLowerCase()}.png`, { fullPage: false });
      seen.add(category);
    }
    if (await page.evaluate(store) !== before) bad.push("localStorage changed");
    console.log(`${role}: ${links.length} previews, ${seen.size} menus, ${bad.length} problems`);
    bad.forEach(b => console.log("  " + b));
    return bad.length;
  } finally { await page.close(); }
}

const failed = await Promise.all(["guest", "admin"].map(run));
assert.deepEqual(failed, [0, 0]);
