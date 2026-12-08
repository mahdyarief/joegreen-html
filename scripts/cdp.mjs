// Shared headless-Chrome driver over the DevTools Protocol (no npm dependencies).
// The same approach as scripts/smoke.mjs, reusable by checks that need page state between steps.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = process.env.CHROME_PATH ?? (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : "/usr/bin/google-chrome");
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function launch({ width = 1440, height = 900, base = process.env.JG_BASE_URL ?? "http://localhost:5599/" } = {}) {
  const profile = mkdtempSync(join(tmpdir(), "jg-chrome-"));
  const chrome = spawn(CHROME, [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
    "--no-first-run", "--no-default-browser-check", "--disable-gpu",
    `--window-size=${width},${height}`, "about:blank",
  ], { stdio: "ignore" });
  // Each run owns its Chrome process, port and profile.
  process.on("exit", () => {
    chrome.kill("SIGKILL");
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch {}
  });

  async function endpoint(targetId) {
    for (let i = 0; i < 50; i++) {
      try {
        const port = Number(readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]);
        const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
        const page = list.find((target) => target.type === "page" && (!targetId || target.id === targetId));
        if (page) return page.webSocketDebuggerUrl;
      } catch {}
      await sleep(200);
    }
    throw new Error("Chrome did not start");
  }

  let ws;
  let seq = 0;
  const pending = new Map(), logs = [], errors = [];
  const onMessage = (message) => {
    const msg = JSON.parse(message.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
      return;
    }
    if (msg.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(msg.params.type)) {
      logs.push(`${msg.params.type}: ${msg.params.args.map((arg) => arg.value ?? arg.description ?? arg.type).join(" ")}`);
    }
    if (msg.method === "Runtime.exceptionThrown") {
      const text = `${msg.params.exceptionDetails.text} ${msg.params.exceptionDetails.exception?.description ?? ""}`.trim();
      errors.push(text);
      logs.push(`exception: ${text}`);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    if (typeof expression === "function") expression = `(${expression.toString()})()`;
    if (typeof expression !== "string" || !expression) throw new Error(`Invalid page expression: ${expression}`);
    const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  };
  const q = (value) => JSON.stringify(value);
  const retry = async (action, timeout = 10000, interval = 200) => {
    const deadline = Date.now() + timeout;
    let lastError;
    while (Date.now() < deadline) {
      try { return await action(); } catch (error) { lastError = error; await sleep(interval); }
    }
    throw lastError;
  };
  const waitFor = async (expression, timeout = 15000, interval = 200) => {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      try { if (await evaluate(`Boolean(${expression})`)) return true; } catch {}
      await sleep(interval);
    }
    throw new Error(`Timed out waiting for ${expression}`);
  };
  const gotoUrl = async (url) => {
    const result = await send("Page.navigate", { url });
    if (result.errorText) throw new Error(result.errorText);
    await waitFor(`Boolean(document.body && location.origin === ${q(new URL(url).origin)})`);
    await sleep(1200);
  };

  const setViewport = () => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  async function attach(targetId) {
    ws = new WebSocket(await endpoint(targetId));
    ws.onmessage = onMessage;
    await new Promise((resolve, reject) => ((ws.onopen = resolve), (ws.onerror = reject)));
    await send("Page.enable");
    await send("Runtime.enable");
    await setViewport();
  }
  await attach();

  const page = {
    logs, errors, send, evaluate, waitFor,
    base,
    url: () => evaluate("location.href"),
    goto: (path) => gotoUrl(`${base}#${path}`),
    gotoUrl,
    reopenTab: async (path) => {
      const { targetInfo } = await send("Target.getTargetInfo");
      const { targetId } = await send("Target.createTarget", { url: "about:blank" });
      await send("Target.closeTarget", { targetId: targetInfo.targetId });
      ws.close();
      await attach(targetId);
      await gotoUrl(`${base}#${path}`);
    },
    reload: async () => { await send("Page.reload"); await sleep(1200); },
    waitForSelector: (selector, timeout) => waitFor(`!!document.querySelector(${q(selector)})`, timeout),
    exists: (selector) => evaluate(`!!document.querySelector(${q(selector)})`),
    count: (selector) => evaluate(`document.querySelectorAll(${q(selector)}).length`),
    text: (selector) => evaluate(`document.querySelector(${q(selector)})?.innerText ?? null`),
    value: (selector) => evaluate(`document.querySelector(${q(selector)})?.value ?? null`),
    disabled: (selector) => evaluate(`Boolean(document.querySelector(${q(selector)})?.disabled)`),
    click: (selector) => retry(() => evaluate(`(() => { const el = document.querySelector(${q(selector)}); if (!el) throw new Error("Missing ${selector.replaceAll('"', '\\"')}"); el.click(); return true; })()`)),
    clickText: (rootSelector, text, selector = "button") => retry(() => evaluate(`(() => {
      const root = document.querySelector(${q(rootSelector)});
      if (!root) throw new Error("Missing root " + ${q(rootSelector)});
      const wanted = ${q(text)};
      const el = [...root.querySelectorAll(${q(selector)})].find((node) => node.textContent.replace(/\\s+/g, " ").trim() === wanted);
      if (!el) throw new Error("Missing " + ${q(selector)} + " with text " + wanted);
      el.click(); return true;
    })()`)),
    fill: (selector, value) => retry(() => evaluate(`(() => {
      const el = document.querySelector(${q(selector)}); if (!el) throw new Error("Missing ${selector.replaceAll('"', '\\"')}");
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")?.set;
      if (setter) setter.call(el, ${q(String(value))}); else el.value = ${q(String(value))};
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`)),
    select: (selector, value) => retry(() => evaluate(`(() => {
      const el = document.querySelector(${q(selector)}); if (!el) throw new Error("Missing ${selector.replaceAll('"', '\\"')}");
      el.value = ${q(String(value))};
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`)),
    check: (selector) => retry(() => evaluate(`(() => { const el = document.querySelector(${q(selector)}); if (!el) throw new Error("Missing ${selector.replaceAll('"', '\\"')}"); el.checked = true; el.dispatchEvent(new Event("change", { bubbles: true })); return true; })()`)),
    uncheck: (selector) => retry(() => evaluate(`(() => { const el = document.querySelector(${q(selector)}); if (!el) throw new Error("Missing ${selector.replaceAll('"', '\\"')}"); el.checked = false; el.dispatchEvent(new Event("change", { bubbles: true })); return true; })()`)),
    setFiles: (selector, { name, mime, base64 }) => retry(() => evaluate(`(() => {
      const el = document.querySelector(${q(selector)}); if (!el) throw new Error("Missing ${selector.replaceAll('"', '\\"')}");
      const bytes = Uint8Array.from(atob(${q(base64)}), (char) => char.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], ${q(name)}, { type: ${q(mime)} }));
      Object.defineProperty(el, "files", { value: transfer.files, configurable: true });
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`)),
    setViewport: async (nextWidth, nextHeight) => {
      width = nextWidth;
      height = nextHeight;
      await setViewport();
      await sleep(200);
    },
    screenshot: async (file, { fullPage = true } = {}) => {
      const params = { format: "png" };
      if (fullPage) {
        const { contentSize } = await send("Page.getLayoutMetrics");
        params.captureBeyondViewport = true;
        params.clip = { x: 0, y: 0, width: Math.ceil(contentSize.width), height: Math.ceil(contentSize.height), scale: 1 };
      }
      const shot = await send("Page.captureScreenshot", params);
      writeFileSync(file, Buffer.from(shot.data, "base64"));
    },
    addScript: (source) => send("Page.addScriptToEvaluateOnNewDocument", { source }),
    login: async (email = "admin@joegreen.test") => {
      await gotoUrl(`${base}#/auth/login`);
      await waitFor(`!!document.querySelector("form [name=email]")`, 8000);
      await evaluate(`(() => {
        const form = document.querySelector("form");
        form.querySelector("[name=email]").value = ${q(email)};
        form.querySelector("[name=password]").value = "password";
        form.requestSubmit();
      })()`);
      await sleep(1200);
    },
    close: async () => { ws.close(); chrome.kill(); await sleep(100); },
  };
  return page;
}
