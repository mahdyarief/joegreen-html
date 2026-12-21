import { resolve } from "node:path";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { launch } from "./cdp.mjs";
const runStamp = new Date()
  .toISOString()
  .replaceAll(":", "-")
  .replaceAll(".", "-");
const out = resolve(
  process.env.JG_EVIDENCE_DIR ??
    "../project-management/wbs/evidence/production-planning-lane-fields/tests",
  `run-${runStamp}`,
);
console.log(out);
mkdirSync(out, { recursive: true });
const lines = [];
const record = (vp, n, ok, d = "") =>
  lines.push(`${ok ? "PASS" : "FAIL"} ${vp} ${n}${d ? ` :: ${d}` : ""}`);
const views = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
].flatMap((v) => [
  { ...v, scenario: "A", capacity: 14, laneCount: 2 },
  { ...v, scenario: "B", capacity: 20, laneCount: 1 },
]);
for (const vp of views) {
  const page = await launch({
    width: vp.width,
    height: vp.height,
    base: process.env.JG_BASE_URL ?? "http://127.0.0.1:5599/",
  });
  try {
    await page.login();
    const modules = await page.evaluate(
      () =>
        new URL(".", document.querySelector('script[src$="/main.js"]').src)
          .href,
    );
    const sample = await page.evaluate(
      `(async()=>{const fixtureCapacity=${vp.capacity},fixtureLaneCount=${vp.laneCount};const {api}=await import("${modules}api.js");const {yards}=await import("${modules}mock/yards.js");const {delivery,deliveryExample,deliveryPanelLines,setupDelivery}=await import("${modules}tour/order-to-delivery-setup.js");await setupDelivery("released")({api,user:(await import("${modules}auth.js")).auth.user});const yard=yards.find(y=>y.id===deliveryExample.yardId);const base=yard.lanes.find(l=>l.BcResourceId===deliveryExample.laneCode)||yard.lanes[0];const used=new Set(yard.lanes.map(l=>l.no));let no="A1-90";while(used.has(no))no="A1-"+(Number(no.split("-")[1])+1);const clone={...base,BcResourceId:"local-test-"+Date.now(),no,laneStatus:"CONFIGURED",capacityMeters:fixtureCapacity};base.laneStatus="CONFIGURED";base.capacityMeters=fixtureCapacity;if(fixtureLaneCount===2)yard.lanes.push(clone);const eligibility=await api.productionPlannings.yardLanes(yard.id,{productionDueDate:delivery.date,shift:"NIGHT"});return {...delivery,yardId:yard.id,laneCode:deliveryExample.laneCode,line:deliveryPanelLines.find(l=>l.lengthMm===deliveryExample.length),fixtureLane:clone.no,eligible:eligibility.lanes.map(x=>x.laneCode)} })()`,
    );
    await page.goto("/inventories/production-planning/add");
    await page.waitForSelector("#selection-date");
    await page.fill("#selection-date", sample.date);
    await page.select("#planning-shift", "NIGHT");
    await page.select("#yard", sample.yardId);
    await page.click('[data-tour="planning-pick-so"]');
    await page.fill('[data-tour="planning-so-search"]', sample.so);
    await page.waitForSelector(
      `[data-tour="planning-so-pick-${sample.orderId}"]`,
    );
    await page.check(`[data-tour="planning-so-pick-${sample.orderId}"]`);
    await page.click('[data-tour="planning-so-add"]');
    await page.waitFor('document.querySelectorAll("[data-qty]").length>=2');
    await page.click("#next");
    await page.click("#auto-bundle");
    await page.click("#next");
    await page.waitForSelector('[data-tour="planning-select-lanes"]:enabled');
    await new Promise((r) => setTimeout(r, 800));
    const selectBtn = await page.evaluate(() => {
      const b = document.querySelector('[data-tour="planning-select-lanes"]');
      return { exists: !!b, disabled: b?.disabled, html: b?.outerHTML };
    });
    record(
      vp.name,
      "Select Lanes enabled after render",
      selectBtn.exists && !selectBtn.disabled,
      JSON.stringify(selectBtn),
    );
    await page.click('[data-tour="planning-select-lanes"]');
    await new Promise((r) => setTimeout(r, 500));
    if (!(await page.exists("dialog[open]"))) {
      writeFileSync(
        `${out}/${vp.name}-${vp.scenario}-after-select-click.html`,
        await page.evaluate(() => document.documentElement.outerHTML),
      );
      record(
        vp.name,
        "Select Lanes dialog opens",
        false,
        `errors=${JSON.stringify(page.errors)}`,
      );
      throw new Error("Select Lanes click did not open a document dialog");
    }
    const candidates = await page.evaluate(() =>
      [...document.querySelectorAll("[data-pending-lane]")].map((e) => ({
        id: e.dataset.pendingLane,
        code: e.getAttribute("data-tour")?.replace("planning-lane-", ""),
        disabled: e.disabled,
      })),
    );
    const avail = candidates.filter((x) => !x.disabled);
    assert(
      avail.length >= vp.laneCount,
      `${vp.scenario} needs ${vp.laneCount} eligible lanes; got ${avail.length}; fixture=${sample.fixtureLane}, API=${sample.eligible}`,
    );
    for (const lane of avail.slice(0, vp.laneCount))
      await page.check(`[data-tour="planning-lane-${lane.code}"]`);
    await page.click('[data-tour="planning-apply-lanes"]');
    await page.click("#auto-lane");
    const inspect = () =>
      page.evaluate(() => {
        const heading = [
          ...document.querySelectorAll("#planning-body h3"),
        ].find((h) => h.textContent.trim() === "Lane Configuration");
        const section = heading?.parentElement;
        const cfg = section?.querySelector("table");
        return {
          dom: document.querySelector("#planning-body")?.outerHTML,
          headers: cfg
            ? [...cfg.querySelectorAll("thead th")].map((x) =>
                x.textContent.trim(),
              )
            : [],
          rows: cfg
            ? [...cfg.querySelectorAll("tbody tr")].map((r) =>
                [...r.cells].map((c) => c.innerText.trim()),
              )
            : [],
          fields: [
            ...document.querySelectorAll(
              "[data-lane-cement-type],[data-lane-customisation],[data-lane-packing-instruction]",
            ),
          ].map((e) => ({
            id:
              e.dataset.laneCementType ??
              e.dataset.laneCustomisation ??
              e.dataset.lanePackingInstruction,
            kind: e.tagName,
            value: e.value,
          })),
          errors: document.querySelector("#planning-error")?.textContent,
        };
      });
    let x = await inspect();
    writeFileSync(
      `${out}/${vp.name}-${vp.scenario}-allocated-dom.html`,
      x.dom ?? "",
    );
    for (const label of [
      "Cement Type *",
      "Customization",
      "Packing Instruction",
    ])
      record(
        vp.name,
        `${label} column in Lane Configuration`,
        x.headers.includes(label),
        `headers=${x.headers.join("|")}`,
      );
    record(
      vp.name,
      "all three fields scoped per selected lane",
      x.fields.length === vp.laneCount * 3,
      `${x.fields.length} inputs/${vp.laneCount} lanes`,
    );
    const bundleCol = x.headers.indexOf("Bundles");
    const bundleCounts = x.rows.map((row) => Number(row[bundleCol]));
    if (vp.scenario === "A") {
      record(
        vp.name,
        "scenario A allocation is [1,1]",
        JSON.stringify(bundleCounts) === "[1,1]",
        JSON.stringify({ bundleCounts, rows: x.rows }),
      );
    } else {
      record(
        vp.name,
        "scenario B includes several bundles in the one lane",
        JSON.stringify(bundleCounts) === "[2]",
        JSON.stringify({ bundleCounts, rows: x.rows }),
      );
    }
    const packingOptions = await page.evaluate(
      (id) =>
        [
          ...document.querySelector("[data-lane-packing-instruction]").options,
        ].map((o) => o.value),
      avail[0].id,
    );
    assert(
      packingOptions.length >= 3,
      "expected None and 2+2 / 3+3 packing choices",
    );
    for (const [i, l] of avail.slice(0, vp.laneCount).entries()) {
      await page.select(
        `[data-lane-cement-type="${l.id}"]`,
        i % 2 ? "GGBS" : "OPC",
      );
      await page.fill(`[data-lane-customisation="${l.id}"]`, `custom-${i}`);
      await page.select(
        `[data-lane-packing-instruction="${l.id}"]`,
        vp.scenario === "A" && i === 1 ? "3+3 per bundle" : "2+2 per bundle",
      );
    }
    const expectedSettings = await page.evaluate(() =>
      Object.fromEntries(
        [...document.querySelectorAll("[data-lane-cement-type]")].map((c) => {
          const id = c.dataset.laneCementType;
          return [
            id,
            {
              cementType: c.value,
              customisation: document.querySelector(
                `[data-lane-customisation="${id}"]`,
              )?.value,
              packingInstruction: document.querySelector(
                `[data-lane-packing-instruction="${id}"]`,
              )?.value,
            },
          ];
        }),
      ),
    );
    await page.select(`[data-lane-cement-type="${avail[0].id}"]`, "");
    const peerId = Object.keys(expectedSettings).find(
      (id) => id !== avail[0].id,
    );
    const allAfterEdit = await page.evaluate(() =>
      Object.fromEntries(
        [...document.querySelectorAll("[data-lane-cement-type]")].map((c) => {
          const id = c.dataset.laneCementType;
          return [
            id,
            {
              cementType: c.value,
              customisation: document.querySelector(
                `[data-lane-customisation="${id}"]`,
              )?.value,
              packingInstruction: document.querySelector(
                `[data-lane-packing-instruction="${id}"]`,
              )?.value,
            },
          ];
        }),
      ),
    );
    if (vp.scenario === "A")
      record(
        vp.name,
        "changing one lane did not affect other lane",
        JSON.stringify(allAfterEdit[peerId]) ===
          JSON.stringify(expectedSettings[peerId]),
        JSON.stringify({
          peerId,
          before: expectedSettings[peerId],
          after: allAfterEdit[peerId],
          allAfterEdit,
        }),
      );
    await page.click("#next");
    let validation = await page.text("#planning-error");
    record(
      vp.name,
      "Cement Type required before next step",
      /OPC|GGBS|cement/i.test(validation),
      /cement|lane|OPC|GGBS/i.test(validation)
        ? validation
        : "empty validation message",
    );
    await page.select(`[data-lane-cement-type="${avail[0].id}"]`, "OPC");
    await page.click("#save-draft");
    await page.waitFor(
      'document.querySelector("#draft-status")?.textContent.toLowerCase().includes("saved")',
      12000,
    );
    const id = (await page.url()).match(
      /production-planning\/([^/]+)\/edit/,
    )?.[1];
    record(vp.name, "draft saved", !!id, id ?? "");
    if (id) {
      let detail = null,
        detailError = "";
      try {
        detail = await page.evaluate(
          `(async()=>{const {api}=await import("${modules}api.js");const p=await api.productionPlannings.get(${JSON.stringify(id)});return p.lanes.map(l=>({id:l.id,cementType:l.cementType,customisation:l.customisation,packingInstruction:l.packingInstruction}))})()`,
        );
      } catch (e) {
        detailError = e.message;
      }
      record(
        vp.name,
        "saved detail retains lane values",
        Boolean(
          detail &&
          detail.length === vp.laneCount &&
          detail.every(
            (l) =>
              JSON.stringify({
                cementType: l.cementType,
                customisation: l.customisation,
                packingInstruction: l.packingInstruction,
              }) === JSON.stringify(expectedSettings[l.id]),
          ),
        ),
        detailError || JSON.stringify(detail),
      );
      await page.reopenTab(`/inventories/production-planning/${id}/edit`);
      await page.waitForSelector("#selection-date");
      for (let step = 0; step < 3; step++) {
        await page.click("#next");
        await new Promise((r) => setTimeout(r, 500));
        if (await page.exists("[data-lane-cement-type]")) break;
      }
      x = await inspect();
      writeFileSync(
        `${out}/${vp.name}-${vp.scenario}-draft-dom.html`,
        x.dom ?? "",
      );
      const restored = await page.evaluate(() =>
        Object.fromEntries(
          [...document.querySelectorAll("[data-lane-cement-type]")].map((c) => {
            const id = c.dataset.laneCementType;
            return [
              id,
              {
                cementType: c.value,
                customisation: document.querySelector(
                  `[data-lane-customisation="${id}"]`,
                )?.value,
                packingInstruction: document.querySelector(
                  `[data-lane-packing-instruction="${id}"]`,
                )?.value,
              },
            ];
          }),
        ),
      );
      record(
        vp.name,
        "lane settings restored exactly per ID",
        JSON.stringify(restored) === JSON.stringify(expectedSettings),
        JSON.stringify({ expectedSettings, restored }),
      );
      await page.screenshot(`${out}/${vp.name}-${vp.scenario}-draft.png`);
      if (vp.scenario === "B") {
        await page.select(`[data-lane-packing-instruction="${avail[0].id}"]`, "");
        expectedSettings[avail[0].id].packingInstruction = "";
      }
      await page.click("#next");
      await page.waitForSelector("[data-summary-lane]");
      const summary = await page.evaluate(() => ({
        inputs: document.querySelectorAll("#planning-body :is(input,select,textarea,[contenteditable=true])").length,
        rows: [...document.querySelectorAll("[data-summary-lane]")].map(cell => [
          cell.dataset.summaryLane, cell.textContent.trim(),
        ]),
      }));
      record(vp.name, "Summary is read-only", summary.inputs === 0, JSON.stringify(summary));
      const expectedRows = Object.entries(expectedSettings).map(([id, settings]) => [
        id, settings.packingInstruction || "None",
      ]);
      assert.deepEqual(summary.rows.sort(), expectedRows.sort());
      record(vp.name, "Summary matches each lane", true, JSON.stringify(summary.rows));
      await page.screenshot(`${out}/${vp.name}-${vp.scenario}-summary.png`);

    }
  } catch (e) {
    record(vp.name, "scenario", false, e.stack ?? e.message);
    try {
      await page.screenshot(`${out}/${vp.name}-${vp.scenario}-failure.png`);
      writeFileSync(
        `${out}/${vp.name}-${vp.scenario}-failure-dom.html`,
        await page.evaluate(() => document.documentElement.outerHTML),
      );
    } catch {}
  } finally {
    await page.close();
  }
}
const exitCode = lines.some((x) => x.startsWith("FAIL")) ? 1 : 0;
const finalLog = lines.join("\n") + `\nEXIT_CODE=${exitCode}\n`;
writeFileSync(`${out}/tests.log`, finalLog);
console.log(finalLog);
process.exitCode = exitCode;
