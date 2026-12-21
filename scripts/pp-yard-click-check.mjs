import { launch } from "./cdp.mjs";

const sleep = ms => new Promise(r => setTimeout(r, ms));
const viewports = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
  { name: "short", width: 1440, height: 600 },
];

let failures = 0;
const log = (name, ok, detail = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " :: " + detail : ""}`); if (!ok) failures++; };

for (const vp of viewports) {
  const page = await launch({ width: vp.width, height: vp.height, base: process.env.JG_BASE_URL ?? "http://127.0.0.1:5599/" });
  try {
    await page.login();
    await page.goto("/inventories/production-planning/add");
    await page.waitForSelector("#yard");
    await sleep(600);

    // Open Yard dropdown using real pointer on trigger.
    const trig = await page.evaluate(() => {
      const sel = document.querySelector("#yard");
      const root = sel.nextElementSibling;
      const t = root.querySelector('[role="combobox"]');
      const r = t.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
    await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: trig.x, y: trig.y, button: "left", clickCount: 1 });
    await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: trig.x, y: trig.y, button: "left", clickCount: 1 });
    await sleep(400);

    // Pick a yard different from the first option when possible.
    const opt = await page.evaluate(() => {
      const sel = document.querySelector("#yard");
      const root = sel.nextElementSibling;
      const panel = root.querySelector("[data-popover]");
      const opts = [...panel.querySelectorAll('[role="option"][data-value]:not([data-value=""])')];
      const target = opts.length > 1 ? opts[1] : opts[0];
      const r = target.getBoundingClientRect();
      return { value: target.dataset.value, text: target.textContent.trim(), x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });

    // Real pointer click on option.
    await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: opt.x, y: opt.y, button: "left", clickCount: 1 });
    await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: opt.x, y: opt.y, button: "left", clickCount: 1 });
    await sleep(400);

    const after = await page.evaluate(() => {
      const sel = document.querySelector("#yard");
      const root = sel.nextElementSibling;
      const trig = root.querySelector('[role="combobox"]');
      return { value: sel.value, text: root.querySelector("[data-selection]")?.textContent?.trim(), expanded: trig.getAttribute("aria-expanded") };
    });
    log(`${vp.name}: Yard value`, after.value === opt.value, after.value);
    log(`${vp.name}: Yard trigger text`, after.text === opt.text, after.text);
    log(`${vp.name}: dropdown closes`, after.expanded === "false", after.expanded);

    // SO picker should be enabled now and openable.
    const pickDisabled = await page.evaluate(() => !!document.querySelector('[data-picker="NORMAL"]')?.disabled);
    log(`${vp.name}: SO picker enabled after Yard`, pickDisabled === false, `disabled=${pickDisabled}`);

    // Try opening SO picker modal via real click.
    const pickBtn = await page.evaluate(() => {
      const b = document.querySelector('[data-picker="NORMAL"]');
      const r = b.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, disabled: b.disabled };
    });
    if (!pickBtn.disabled) {
      await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: pickBtn.x, y: pickBtn.y, button: "left", clickCount: 1 });
      await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: pickBtn.x, y: pickBtn.y, button: "left", clickCount: 1 });
      await sleep(600);
      const modalOpen = await page.evaluate(() => !!document.querySelector("dialog[open]"));
      log(`${vp.name}: SO picker opens`, modalOpen, `open=${modalOpen}`);
      if (modalOpen) {
        // close modal
        await page.evaluate(() => { const d = document.querySelector("dialog[open]"); const b = [...d.querySelectorAll("button")].find(x => /cancel/i.test(x.textContent)); b?.click(); });
        await sleep(300);
      }
    }

    await page.screenshot(`/home/dy/code/nusantech/joegreen/project-management/wbs/evidence/production-planning-dropdown/yard/regression-${vp.name}.png`);
  } catch (e) {
    console.log(`${vp.name} ERROR ${e.message}`);
    failures++;
  } finally {
    await page.close();
  }
}

console.log(`EXIT_CODE=${failures ? 1 : 0}`);
process.exit(failures ? 1 : 0);
