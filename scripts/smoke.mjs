// Browser smoke test via Chrome DevTools Protocol (no npm deps).
// Usage: node scripts/smoke.mjs <hashPath> [--login=admin] [--click=selector] [--width=390]
// Starts Chrome headless, logs in through the real form, visits the path, prints console errors and page text.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = process.env.CHROME_PATH ?? (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : "/usr/bin/google-chrome");
const args = process.argv.slice(2);
const BASE = new URL(args.includes("--mobile") ? "/mobile/" : "/", process.env.JG_BASE_URL ?? "http://localhost:5599/").href;
// Pass paths without a leading slash on Git Bash (MSYS rewrites leading-slash args into Windows paths).
const path = "/" + (args.find((a) => !a.startsWith("--")) ?? "master-data/truck").replace(/^\/+/, "");
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split("=").slice(1).join("=") ?? d;
const login = opt("login", "admin");
const width = Number(opt("width", 1440));
const height = Number(opt("height", 900));
const click = opt("click", "");
const evalJs = opt("eval", "");
const query = opt("query", "");
const shot = opt("shot", "");
const after = opt("after", ""); // evaluated after --eval once the page has settled, e.g. after a reload it caused

const profile = mkdtempSync(join(tmpdir(), "jg-chrome-"));
const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-gpu",
    `--window-size=${width},${height}`,
    "about:blank",
  ],
  { stdio: "ignore" },
);
// Each run owns its Chrome process, port and profile.
process.on("exit", () => {
  chrome.kill("SIGKILL");
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch {} // Chrome may still be flushing
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function endpoint() {
  for (let i = 0; i < 50; i++) {
    try {
      const port = Number(readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]);
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((t) => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(200);
  }
  throw new Error("Chrome did not start");
}

const ws = new WebSocket(await endpoint());
await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)));

let seq = 0;
const pending = new Map();
const logs = [];
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    return;
  }
  if (msg.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(msg.params.type)) {
    logs.push(`${msg.params.type}: ${msg.params.args.map((a) => a.value ?? a.description ?? a.type).join(" ")}`);
  }
  if (msg.method === "Runtime.exceptionThrown") logs.push(`exception: ${msg.params.exceptionDetails.text} ${msg.params.exceptionDetails.exception?.description ?? ""}`);
};

const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params: { ...params, ...(id ? {} : {}) } }));
  });

const evaluate = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
};

await send("Page.enable");
await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 600 });

const goto = async (url) => {
  const result = await send("Page.navigate", { url });
  if (result.errorText) throw new Error(result.errorText);
  for (let attempt = 0; attempt < 75; attempt++) {
    try {
      const ready = await evaluate(`Boolean(document.body && location.origin === ${JSON.stringify(new URL(url).origin)})`);
      if (ready) break;
    } catch (error) {
      if (attempt === 74) throw error;
    }
    if (attempt === 74) throw new Error(`No document body at ${url}`);
    await sleep(200);
  }
  await sleep(1200);
};

// Log in through the real form so the session is genuine (skip with --login=none).
if (login !== "none") {
await goto(`${BASE}#/auth/login`);
// Wait for the lazy page module before filling the form.
for (let i = 0; i < 25; i++) {
  if (await evaluate("!!document.querySelector('form [name=email]')")) break;
  await sleep(200);
}
await evaluate(`(() => {
  const f = document.querySelector('form'); if (!f) return 'no form';
  f.querySelector('[name=email]').value = '${login === "admin" ? "admin@joegreen.test" : "customer@joegreen.test"}';
  f.querySelector('[name=password]').value = 'password';
  f.requestSubmit();
  return 'submitted';
})()`);
await sleep(1200);
}

await goto(`${BASE}${query ? `?${query}` : ""}#${path}`);
await sleep(1200);

const result = {};
result.url = await evaluate("location.hash");
result.title = await evaluate("document.title");
result.text = await evaluate("document.body.innerText.slice(0, 4000)");
result.horizontalScroll = await evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth");
result.dark = await evaluate("document.documentElement.classList.contains('dark')");

if (click) {
  result.click = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(click)}); if (!el) return 'not found'; el.click(); return 'clicked'; })()`);
  await sleep(700);
  result.dialogText = await evaluate("[...document.querySelectorAll('dialog[open]')].map(d => d.innerText).join('\\n---\\n')");
}
if (evalJs) result.custom = await evaluate(evalJs);
if (after) { await sleep(2500); result.after = await evaluate(after); }
if (shot) writeFileSync(shot, Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"));

result.logs = logs;
console.log(JSON.stringify(result, null, 2));

ws.close();
chrome.kill();
