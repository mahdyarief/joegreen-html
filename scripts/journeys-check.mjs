// Guided journeys check (plan G-3, docs/plan/guided-journey/README.md).
// 1. filterChapters (the /journeys search) on the real chapter list.
// 2. Every chapter with steps is walked in headless Chrome through scripts/smoke.mjs, doing each step's real action
//    (no Skip). Fails when a target is missing, a step never advances, or the chapter does not reach its end card.
// Needs the server on 5599. Usage: node scripts/journeys-check.mjs [--skip] [chapterId ...]
//    Actions come from each step's `act` in js/tour/journeys.js; --skip presses Skip step instead (it runs `act`).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { journeys } from "../js/tour/journeys.js";
import { filterChapters } from "../js/tour/filter-chapters.js";

const ids = (list) => list.flatMap((j) => j.chapters.map((c) => c.id));
const all = ids(journeys);
assert.deepEqual(ids(filterChapters(journeys)), all, "no filter keeps every chapter");
assert.deepEqual(ids(filterChapters(journeys, { search: "c-00015" })), ["customer-sync", "project-setup"], "search reads step text, any case");
assert.deepEqual(ids(filterChapters(journeys, { search: "qx" })), ["bc-mapping", "product-sync", "project-setup", "product-lifecycle"], "QX finds all relevant chapters");
assert.deepEqual(ids(filterChapters(journeys, { search: "qx publish" })), ["product-sync", "product-lifecycle"], "every word must match");
assert.deepEqual(ids(filterChapters(journeys, { journey: "0" })), journeys[0].chapters.map((c) => c.id), "journey filter");
assert.ok(ids(filterChapters(journeys, { app: "Mobile" })).every((id) => /mobile/i.test(journeys.flatMap((j) => j.chapters).find((c) => c.id === id).app)), "app filter");
const ready = ids(filterChapters(journeys, { status: "READY" })), planned = ids(filterChapters(journeys, { status: "PLANNED" }));
assert.equal(ready.length + planned.length, all.length, "ready + planned = all");
assert.equal(filterChapters(journeys, { search: "no such chapter zzz" }).length, 0, "no match → empty");
console.log(`PASS filterChapters (${all.length} chapters, ${ready.length} ready)`);

// skip: press Skip step on every step instead of acting, to prove the page follows the card.
const walk = (plan, skip) => `(async()=>{
  const plan=${JSON.stringify(plan)}, skip=${skip};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const q=t=>document.querySelector('[data-tour="'+t+'"]');
  const label=()=>(document.querySelector("[data-tour-host]")?.innerText.match(/Step \\d+ of \\d+|complete/)||["no card"])[0];
  for(const [i,[t,act,arg]] of plan.entries()){
    for(let n=0;n<40&&!q(t);n++) await sleep(200);
    const el=q(t); if(!el) return "step "+(i+1)+": target "+t+" missing at "+location.hash+" "+document.querySelector("main")?.innerText.slice(-550);
    if(label()!=="Step "+(i+1)+" of "+plan.length) return "step "+(i+1)+": card shows "+label();
    await sleep(400);
    const f=arg&&act!=="type"?el.querySelector(arg):el;
    if(!act) return "step "+(i+1)+": no act in journeys.js";
    if(!f) return "step "+(i+1)+": "+arg+" not found in "+t;
    for(let n=0;n<40&&f.disabled;n++) await sleep(200); // e.g. Close stays disabled while the import status is polled
    if(skip){document.querySelector("[data-tour-skip]").click();}
    else if(act==="type"){const c=f.matches("input,select,textarea")?f:f.querySelector("input,select,textarea");c.focus();if(arg!==undefined)c.value=typeof arg==="object"?c.getAttribute(arg.from)??"":arg;c.dispatchEvent(new Event("input",{bubbles:true}));c.dispatchEvent(new Event("change",{bubbles:true}));}
    else (act==="check"&&!f.matches("input")?f.querySelector("input"):f).click();
    for(let n=0;n<40&&label()==="Step "+(i+1)+" of "+plan.length;n++) await sleep(200);
  }
  return label()==="complete"?"complete":"ended on "+label();
})()`;

const args = process.argv.slice(2), skipMode = args.includes("--skip"), only = args.filter((a) => !a.startsWith("--")), failures = [];
for (const c of journeys.flatMap((j) => j.chapters).filter((c) => c.steps?.length && (!only.length || only.includes(c.id)))) {
  const plan = c.steps.map((step) => [step.target, ...(step.act ?? [])]);
  if (c.app.toLowerCase().includes("mobile")) { console.log(`SKIP ${c.no} ${c.id}: mobile chapters are not walked yet`); continue; }
  const out = execFileSync("node", ["scripts/smoke.mjs", c.steps[0].route, "--login=none", `--query=scenario=${c.id}`, `--eval=${walk(plan, skipMode)}`], { cwd: new URL("..", import.meta.url), encoding: "utf8", timeout: 180000 });
  const result = JSON.parse(out.slice(out.indexOf("{"))).custom;
  if (result === "complete") console.log(`PASS ${c.no} ${c.title}${skipMode ? " (Skip step on every step)" : ""}`); else failures.push(`${c.no} ${c.id}: ${result}`);
}
if (failures.length) { console.error(`FAIL\n${failures.join("\n")}`); process.exit(1); }
