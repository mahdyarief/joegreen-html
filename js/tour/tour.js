// Guided-journey engine: start a chapter, wait for the user's real action, draw the overlay, end card.
// Plan: docs/plan/guided-journey/engine.md. Web and mobile share this module.
import { journeys } from "./journeys.js";
import { on } from "./events.js";
import { api } from "../api.js";
import { auth } from "../auth.js";
import { resetLayout } from "../router.js";

const MODE_KEY = "jg-mode";
const allChapters = () => journeys.flatMap(journey => journey.chapters.map(chapter => ({ ...chapter, journey: journey.no })));
const isMobileShell = () => Boolean(typeof document !== "undefined" && document.getElementById("frame"));
const webBaseUrl = () => new URL(isMobileShell() ? "../" : ".", location.href);

export const findChapter = (id) => allChapters().find(chapter => chapter.id === id);

// Entry page Start: a full page load with ?scenario=<id>, so the mock starts from the seed again.
export const scenarioUrl = (id) => {
  const chapter = findChapter(id);
  const mobile = chapter?.app?.toLowerCase().includes("mobile") && !chapter?.app?.toLowerCase().includes("web →");
  const url = mobile ? new URL("mobile/", webBaseUrl()) : webBaseUrl();
  url.search = `?scenario=${encodeURIComponent(id)}`;
  url.hash = "";
  return url.href;
};

// Journey list without ?scenario: a full load from here starts the mock from the seed again.
export const journeysUrl = () => new URL("#/journeys", webBaseUrl()).href;

// Before the router starts: journey mode, sign in as the chapter's role, land on the first step's screen.
export async function bootScenario(id, { signIn, clear } = {}) {
  const chapter = findChapter(id);
  if (!chapter?.steps?.length) return null;
  sessionStorage.setItem(MODE_KEY, "journey");
  clear?.();
  const roles = await api.auth.roles();
  const role = roles.find(r => r.name.toLowerCase() === String(chapter.role).toLowerCase()) ?? roles[0];
  const user = await api.auth.demoUser(role.id);
  if (signIn) signIn(user, chapter);
  else {
    auth.save(user);
    resetLayout();
  }
  await chapter.setup?.({ api });
  location.hash = `#${chapter.steps[0].route}`;
  return chapter;
}

const routeMatches = (match) => {
  const full = location.hash.slice(1) || "/";
  if (match instanceof RegExp) return match.test(full);
  if (String(match).includes("?")) return full === match;
  return full.split("?")[0] === match;
};

const targetFor = (name) => name ? document.querySelector(`[data-tour="${CSS.escape(name)}"]`) : null;

export function startChapter(chapter) {
  if (!chapter?.steps?.length || document.querySelector("[data-tour-host]")) return () => {};
  const steps = chapter.steps;
  const frameEl = document.getElementById("frame");
  const state = { index: 0, stopStep: null, currentTarget: null, ended: false, frame: 0 };

  // The overlay moves into open dialogs on web, and into #frame on mobile so the card stays inside the phone frame.
  // Basecoat styles a <dialog>'s children as its panel (white box, 28rem, transform): all:unset drops that.
  const host = document.createElement("jg-tour");
  host.dataset.tourHost = "";
  host.style.cssText = `all:unset;display:block;position:${frameEl ? "absolute" : "fixed"};inset:0;z-index:2147483000;pointer-events:none;`;
  const spot = document.createElement("div");
  spot.style.cssText = `position:${frameEl ? "absolute" : "fixed"};display:none;pointer-events:none;border-radius:10px;box-shadow:0 0 0 9999px rgba(15,23,42,.55),0 0 0 2px var(--primary,#35a042);transition:left .15s ease,top .15s ease,width .15s ease,height .15s ease;`;
  const card = document.createElement("div");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-live", "polite");
  card.setAttribute("aria-label", `Guided journey: ${chapter.title}`);
  card.tabIndex = -1;
  card.style.cssText = `position:${frameEl ? "absolute" : "fixed"};z-index:2;width:${frameEl ? "calc(100% - 24px)" : "min(360px,calc(100vw - 24px))"};max-width:360px;background:var(--background,#ffffff);color:var(--foreground,#0c0c26);border:1px solid var(--border,#ebebeb);border-radius:12px;box-shadow:0 18px 40px rgba(15,23,42,.28);padding:16px;pointer-events:auto;`;
  host.append(spot, card);
  (frameEl ?? document.body).append(host);

  const btnStyle = (variant = "primary") => !frameEl ? "" : variant === "outline"
    ? ' style="border:1px solid #d3d3d9;background:#fff;color:#27273e;border-radius:8px;padding:6px 12px;font-size:13px;font-weight:600;cursor:pointer;"'
    : variant === "ghost"
      ? ' style="border:0;background:transparent;color:#5f5f70;border-radius:8px;padding:6px 12px;font-size:13px;font-weight:600;cursor:pointer;"'
      : ' style="border:0;background:#35a042;color:#fff;border-radius:8px;padding:6px 12px;font-size:13px;font-weight:600;cursor:pointer;"';

  // A native <dialog> lives in the top layer, above the overlay. When the step's target is inside a modal, the
  // overlay moves into that dialog so the cut-out and card stay visible. On mobile, keep it last inside #frame.
  function ensureMount(target) {
    const mount = frameEl ?? target?.closest?.("dialog[open]") ?? document.querySelector("dialog[open]") ?? document.body;
    if (host.parentElement !== mount || (frameEl && mount.lastElementChild !== host)) mount.append(host);
  }

  function placeCard(target) {
    ensureMount(target);
    const margin = 12, width = card.offsetWidth, height = card.offsetHeight;
    const bounds = frameEl ? frameEl.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
    const vw = bounds.width, vh = bounds.height;
    // Inside a dialog or #frame, coordinates resolve against the host box: offset by the host's origin.
    const origin = host.getBoundingClientRect(), x = v => `${v - origin.left}px`, y = v => `${v - origin.top}px`;
    if (!target) {
      spot.style.display = "none";
      card.style.left = x(bounds.left + Math.max(margin, (vw - width) / 2));
      card.style.top = y(bounds.top + Math.max(margin, (vh - height) / 2));
      return;
    }
    const rect = target.getBoundingClientRect();
    spot.style.display = "block";
    spot.style.left = x(Math.max(bounds.left, rect.left - 3));
    spot.style.top = y(Math.max(bounds.top, rect.top - 3));
    spot.style.width = `${Math.min(vw, rect.width + 6)}px`;
    spot.style.height = `${Math.min(vh, rect.height + 6)}px`;
    let top = rect.bottom + margin;
    if (top + height > bounds.top + vh - margin) top = rect.top - height - margin;
    if (top < bounds.top + margin) top = Math.min(bounds.top + vh - height - margin, Math.max(bounds.top + margin, rect.top + 8));
    const left = Math.min(Math.max(bounds.left + margin, rect.left + rect.width / 2 - width / 2), bounds.left + vw - width - margin);
    card.style.left = x(left);
    card.style.top = y(top);
  }

  function reposition() {
    if (state.ended) return;
    const target = targetFor(steps[state.index]?.target);
    state.currentTarget = target;
    placeCard(target);
  }

  function drawStep() {
    const step = steps[state.index];
    state.stopStep?.();
    const stopPreparation = step.prepare?.();
    card.innerHTML = `<p style="margin:0 0 6px;font-size:12px;color:var(--muted-foreground,#777682)">Chapter ${chapter.no} · Step ${state.index + 1} of ${steps.length}${chapter.next ? ` · next: chapter ${allChapters().find(c => c.id === chapter.next)?.no ?? ""}` : ""}</p>
      <h2 style="margin:0 0 6px;font-size:16px;font-weight:700">${chapter.title}</h2>
      <p style="margin:0 0 14px;font-size:14px;line-height:1.45">${step.text}</p>
      <div style="display:flex;justify-content:flex-end;gap:8px"><button class="btn" data-variant="outline" data-size="sm" type="button" data-tour-skip${btnStyle("outline")}>Skip step</button><button class="btn" data-variant="ghost" data-size="sm" type="button" data-tour-exit${btnStyle("ghost")}>Exit</button></div>
      <p style="margin:8px 0 0;font-size:11px;line-height:1.4;color:var(--muted-foreground,#777682)">Do what the step says and the tour moves on by itself. Skip step does it for you.</p>`;
    card.querySelector("[data-tour-skip]").onclick = () => skip();
    card.querySelector("[data-tour-exit]").onclick = () => exit();
    let observer, fallback;
    const attach = (target) => {
      if (!target) return;
      observer?.disconnect();
      clearTimeout(fallback);
      state.currentTarget = target;
      target.scrollIntoView({ block: "center", behavior: "smooth" });
      placeCard(target);
    };
    if (step.target) {
      const existing = targetFor(step.target);
      if (existing) attach(existing);
      else {
        placeCard(null);
        observer = new MutationObserver(() => attach(targetFor(step.target)));
        observer.observe(document.body, { childList: true, subtree: true });
        fallback = setTimeout(() => { if (!state.currentTarget) placeCard(null); }, 3000);
      }
    } else placeCard(null);

    const stops = [];
    if (step.done?.event) stops.push(on(step.done.event, (detail) => {
      if (Object.entries(step.done.match ?? {}).every(([k, v]) => detail?.[k] === v)) advance();
    }));
    if (step.done?.route) {
      const listener = () => { if (routeMatches(step.done.route)) advance(); };
      addEventListener("hashchange", listener);
      stops.push(() => removeEventListener("hashchange", listener));
    }
    const inTarget = (e) => targetFor(step.target)?.contains(e.target);
    const listen = (types, fn) => {
      types.forEach(t => addEventListener(t, fn, true));
      stops.push(() => types.forEach(t => removeEventListener(t, fn, true)));
    };
    // done.input: a field inside the target was filled. A string waits until exactly that value is typed or picked;
    // true waits for a committed (change) non-empty value; a checkbox or switch advances on any toggle.
    if (step.done?.input) listen(["input", "change"], (e) => {
      if (!inTarget(e)) return;
      const el = e.target, want = step.done.input;
      if (el.type === "checkbox" || el.type === "radio") { if (e.type === "change") advance(); return; }
      const value = String(el.value ?? "").trim();
      if (want === true ? e.type === "change" && value : e.type === "input" && value.toUpperCase() === String(want).toUpperCase()) advance();
    });
    state.stopStep = () => { observer?.disconnect(); clearTimeout(fallback); stops.forEach(stop => stop()); stopPreparation?.(); };
    placeCard(state.currentTarget);
    card.focus({ preventScroll: true });
  }

  // Skip step = do the step's action for the user (`act`), so the page moves with the card; the step then completes
  // through its own `done`. No act or target, or no progress within 4 s: only the card moves on.
  async function skip() {
    const step = steps[state.index], index = state.index, [kind, arg] = step.act ?? [];
    const el = targetFor(step.target), f = el && kind && (kind !== "type" && arg ? el.querySelector(arg) : el);
    if (!f) return advance();
    for (let n = 0; n < 20 && f.disabled; n++) await new Promise(r => setTimeout(r, 200)); // e.g. Close while an import is polled
    if (kind === "type") {
      const field = f.matches("input,select,textarea") ? f : f.querySelector("input,select,textarea");
      if (arg !== undefined) field.value = typeof arg === "object" ? field.getAttribute(arg.from) ?? "" : arg;
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new Event("change", { bubbles: true }));
    } else (kind === "check" && !f.matches("input") ? f.querySelector("input") : f).click();
    setTimeout(() => { if (state.index === index && !state.ended) advance(); }, 4000);
  }

  function advance() {
    if (state.index >= steps.length - 1) return end();
    state.index += 1;
    state.currentTarget = null;
    spot.style.display = "none";
    drawStep();
  }

  function end() {
    state.ended = true;
    state.stopStep?.();
    state.stopStep = null;
    state.currentTarget = null;
    spot.style.display = "none";
    const next = chapter.next ? findChapter(chapter.next) : null;
    card.innerHTML = `<p style="margin:0 0 6px;font-size:12px;color:var(--muted-foreground,#777682)">Chapter ${chapter.no} · complete</p>
      <h2 style="margin:0 0 6px;font-size:16px;font-weight:700">${chapter.title}</h2>
      <p style="margin:0 0 14px;font-size:14px;line-height:1.45">That is the whole chapter. You can go back to the journey list or continue with the next chapter.</p>
      <div style="display:flex;justify-content:flex-end;gap:8px">${next ? `<button class="btn" data-size="sm" type="button" data-tour-next${btnStyle("primary")}>Next chapter</button>` : ""}<button class="btn" data-variant="outline" data-size="sm" type="button" data-tour-journeys${btnStyle("outline")}>Back to journeys</button></div>`;
    card.querySelector("[data-tour-journeys]").onclick = () => backToJourneys();
    card.querySelector("[data-tour-next]")?.addEventListener("click", () => {
      location.href = scenarioUrl(next.id);
    });
    placeCard(null);
    card.focus({ preventScroll: true });
  }

  let stopped = false;
  function teardown() {
    if (stopped) return;
    stopped = true;
    state.stopStep?.();
    cancelAnimationFrame(state.frame);
    removeEventListener("scroll", reposition, true);
    removeEventListener("resize", reposition);
    removeEventListener("keydown", onKey);
    host.remove();
  }
  // Web Exit: stay on this screen as it is (free use from here). Mobile Exit: return to web #/journeys (E-4).
  function exit() {
    if (frameEl) return backToJourneys();
    teardown();
    sessionStorage.removeItem(MODE_KEY);
    history.replaceState(null, "", `${location.pathname}${location.hash}`);
  }
  // End card "Back to journeys" (and mobile Exit): the list on a fresh mock (seed state), via a full navigation.
  function backToJourneys() {
    teardown();
    sessionStorage.removeItem(MODE_KEY);
    location.href = journeysUrl();
  }
  function onKey(e) { if (e.key === "Escape") exit(); }

  addEventListener("scroll", reposition, true);
  addEventListener("resize", reposition);
  addEventListener("keydown", onKey);
  // Layout shifts after render (async data, sidebar, wrapping toolbar) fire no scroll/resize: follow the target each frame.
  const follow = () => { reposition(); state.frame = requestAnimationFrame(follow); };
  state.frame = requestAnimationFrame(follow);
  drawStep();
  return teardown;
}
