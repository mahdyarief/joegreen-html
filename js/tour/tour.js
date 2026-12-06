// Guided-journey engine: start a chapter, wait for the user's real action, draw the overlay, end card.
// Plan: docs/plan/guided-journey/engine.md. Web and mobile share this module.
import { journeys } from "./journeys.js";
import { on } from "./events.js";
import { api } from "../api.js";
import { auth } from "../auth.js";
import { resetLayout } from "../router.js";

const MODE_KEY = "jg-mode";
const allChapters = () => journeys.flatMap(journey => journey.chapters.map(chapter => ({ ...chapter, journey: journey.no })));

export const findChapter = (id) => allChapters().find(chapter => chapter.id === id);

// Entry page Start: a full page load with ?scenario=<id>, so the mock starts from the seed again.
export const scenarioUrl = (id) => {
  const url = new URL(location.href);
  url.search = `?scenario=${encodeURIComponent(id)}`;
  url.hash = "";
  return url.href;
};

// Before the router starts: journey mode, sign in as the chapter's role, land on the first step's screen.
export async function bootScenario(id) {
  const chapter = findChapter(id);
  if (!chapter?.steps?.length) return null;
  sessionStorage.setItem(MODE_KEY, "journey");
  const roles = await api.auth.roles();
  const role = roles.find(r => r.name.toLowerCase() === String(chapter.role).toLowerCase()) ?? roles[0];
  auth.save(await api.auth.demoUser(role.id));
  resetLayout();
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
  const state = { index: 0, stopStep: null, currentTarget: null, ended: false, frame: 0 };

  const host = document.createElement("div");
  host.dataset.tourHost = "";
  host.style.cssText = "position:fixed;inset:0;z-index:2147483000;pointer-events:none;";
  const spot = document.createElement("div");
  spot.style.cssText = "position:fixed;display:none;pointer-events:none;border-radius:10px;box-shadow:0 0 0 9999px rgba(15,23,42,.55),0 0 0 2px var(--primary);transition:left .15s ease,top .15s ease,width .15s ease,height .15s ease;";
  const card = document.createElement("div");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-live", "polite");
  card.setAttribute("aria-label", `Guided journey: ${chapter.title}`);
  card.tabIndex = -1;
  card.style.cssText = "position:fixed;z-index:2;width:min(360px,calc(100vw - 24px));background:var(--background);color:var(--foreground);border:1px solid var(--border);border-radius:12px;box-shadow:0 18px 40px rgba(15,23,42,.28);padding:16px;pointer-events:auto;";
  host.append(spot, card);
  document.body.append(host);

  // A native <dialog> lives in the top layer, above the overlay. When the step's target is inside a modal, the
  // overlay moves into that dialog so the cut-out and card stay visible.
  function ensureMount(target) {
    const mount = target?.closest?.("dialog[open]") ?? document.querySelector("dialog[open]") ?? document.body;
    if (host.parentElement !== mount) mount.append(host);
  }

  function placeCard(target) {
    ensureMount(target);
    const margin = 12, width = card.offsetWidth, height = card.offsetHeight;
    if (!target) {
      spot.style.display = "none";
      card.style.left = `${Math.max(margin, (innerWidth - width) / 2)}px`;
      card.style.top = `${Math.max(margin, (innerHeight - height) / 2)}px`;
      return;
    }
    const rect = target.getBoundingClientRect();
    spot.style.display = "block";
    spot.style.left = `${Math.max(0, rect.left - 3)}px`;
    spot.style.top = `${Math.max(0, rect.top - 3)}px`;
    spot.style.width = `${Math.min(innerWidth, rect.width + 6)}px`;
    spot.style.height = `${Math.min(innerHeight, rect.height + 6)}px`;
    let top = rect.bottom + margin;
    if (top + height > innerHeight - margin) top = rect.top - height - margin;
    if (top < margin) top = Math.min(innerHeight - height - margin, Math.max(margin, rect.top + 8));
    const left = Math.min(Math.max(margin, rect.left + rect.width / 2 - width / 2), innerWidth - width - margin);
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
  }

  function reposition() {
    if (state.ended) return;
    const target = targetFor(steps[state.index]?.target);
    state.currentTarget = target;
    placeCard(target);
  }

  function drawStep() {
    const step = steps[state.index];
    card.innerHTML = `<p style="margin:0 0 6px;font-size:12px;color:var(--muted-foreground)">Chapter ${chapter.no} · Step ${state.index + 1} of ${steps.length}</p>
      <h2 style="margin:0 0 6px;font-size:16px;font-weight:700">${chapter.title}</h2>
      <p style="margin:0 0 14px;font-size:14px;line-height:1.45">${step.text}</p>
      <div style="display:flex;justify-content:flex-end;gap:8px"><button class="btn" data-variant="outline" data-size="sm" type="button" data-tour-skip>Skip step</button><button class="btn" data-variant="ghost" data-size="sm" type="button" data-tour-exit>Exit</button></div>`;
    card.querySelector("[data-tour-skip]").onclick = () => advance();
    card.querySelector("[data-tour-exit]").onclick = () => exit();
    state.stopStep?.();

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
    if (step.done?.event) stops.push(on(step.done.event, () => advance()));
    if (step.done?.route) {
      const listener = () => { if (routeMatches(step.done.route)) advance(); };
      addEventListener("hashchange", listener);
      stops.push(() => removeEventListener("hashchange", listener));
    }
    state.stopStep = () => { observer?.disconnect(); clearTimeout(fallback); stops.forEach(stop => stop()); };
    placeCard(state.currentTarget);
    card.focus({ preventScroll: true });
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
    card.innerHTML = `<p style="margin:0 0 6px;font-size:12px;color:var(--muted-foreground)">Chapter ${chapter.no} · complete</p>
      <h2 style="margin:0 0 6px;font-size:16px;font-weight:700">${chapter.title}</h2>
      <p style="margin:0 0 14px;font-size:14px;line-height:1.45">That is the whole chapter. You can go back to the journey list or continue with the next chapter.</p>
      <div style="display:flex;justify-content:flex-end;gap:8px">${next ? `<button class="btn" data-size="sm" type="button" data-tour-next>Next chapter</button>` : ""}<button class="btn" data-variant="outline" data-size="sm" type="button" data-tour-journeys>Back to journeys</button></div>`;
    card.querySelector("[data-tour-journeys]").onclick = () => exit();
    card.querySelector("[data-tour-next]")?.addEventListener("click", () => {
      if (next.app.toLowerCase().includes("mobile")) {
        const base = new URL(".", location.href);
        location.href = `${base.href}mobile/?scenario=${encodeURIComponent(next.id)}`;
      } else location.href = scenarioUrl(next.id);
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
  function exit() {
    teardown();
    sessionStorage.removeItem(MODE_KEY);
    location.hash = "#/journeys";
  }
  function onKey(e) { if (e.key === "Escape") exit(); }

  addEventListener("scroll", reposition, true);
  addEventListener("resize", reposition);
  addEventListener("keydown", onKey);
  drawStep();
  return teardown;
}
