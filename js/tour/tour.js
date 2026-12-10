// Guided-journey engine: start a chapter, wait for the user's real action, draw the overlay, end card.
// Plan: docs/plan/guided-journey/engine.md. Web and mobile share this module.
import { journeys } from "./journeys.js";
import { on } from "./events.js";
import { api } from "../api.js";
import { auth } from "../auth.js";
import { icon } from "../lib/icons.js";
import { resetLayout } from "../router.js";
import { compactSnapshot, restoreMockSnapshot } from "../mock/persist.js";
import { createPlayback, playbackDelays, stepAction } from "./playback.js";

const MODE_KEY = "jg-mode";
const HANDOFF_KEY = "jg-journey-handoff-staging";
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
  const role = roles.find(r => r.name.toLowerCase() === String(chapter.role).toLowerCase());
  if (!role) return null;
  const user = await api.auth.demoUser(role.id);
  if (signIn) signIn(user, chapter);
  else {
    auth.save(user, user.projectIds?.[0] ?? null);
    resetLayout();
  }
  const saved = sessionStorage.getItem(HANDOFF_KEY);
  sessionStorage.removeItem(HANDOFF_KEY);
  const continuation = saved ? JSON.parse(saved) : null;
  const handoff = continuation?.chapter === id ? continuation : null;
  if (handoff?.snapshot) restoreMockSnapshot(handoff.snapshot);
  await chapter.setup?.({ api, user, handoff: handoff?.context ?? null, signIn });
  location.hash = `#${chapter.start?.() ?? chapter.steps[0].route}`;
  return { ...chapter, autoplay: handoff?.autoplay };
}

const routeMatches = (match) => {
  const full = location.hash.slice(1) || "/";
  if (match instanceof RegExp) return match.test(full);
  if (String(match).includes("?")) return full === match;
  return full.split("?")[0] === match;
};

const resolveTarget = target => typeof target === "function" ? target() : target;
const targetFor = (target) => {
  const name = resolveTarget(target);
  return name ? document.querySelector(`[data-tour="${CSS.escape(name)}"]`) : null;
};
const visibleTargetFor = target => {
  const element = targetFor(target);
  return element?.getClientRects().length && !element.closest('[hidden], [aria-hidden="true"]') ? element : null;
};
const targetName = step => resolveTarget(step?.target);

export function startChapter(chapter) {
  if (!chapter?.steps?.length || document.querySelector("[data-tour-host]")) return () => {};
  const steps = chapter.steps;
  const nextChapter = chapter.next ? findChapter(chapter.next) : null;
  const frameEl = document.getElementById("frame");
  const state = { index: 0, stopStep: null, currentTarget: null, ended: false, frame: 0 };

  // Basecoat styles a dialog's direct children as its panel. Reset those styles on the tour host.
  const host = document.createElement("jg-tour");
  host.dataset.tourHost = "";
  host.style.cssText = `all:unset;display:block;position:${frameEl ? "absolute" : "fixed"};inset:0;z-index:2147483000;pointer-events:none;`;
  const spot = document.createElement("div");
  spot.style.cssText = `position:${frameEl ? "absolute" : "fixed"};display:none;pointer-events:none;border-radius:10px;transition:left .15s ease,top .15s ease,width .15s ease,height .15s ease;`;
  const card = document.createElement("div");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-live", "polite");
  card.setAttribute("aria-label", `Guided journey: ${chapter.title}`);
  card.tabIndex = -1;
  // A Next click can open an app menu. Keep the original card click out of outside-click handlers.
  card.addEventListener("click", event => event.stopPropagation());
  // Compact spacing keeps the card short enough to sit between a table header and a bottom action bar.
  card.style.cssText = `position:${frameEl ? "absolute" : "fixed"};z-index:2;width:${frameEl ? "calc(100% - 24px)" : "min(360px,calc(100vw - 24px))"};max-width:360px;background:var(--background,#ffffff);color:var(--foreground,#0c0c26);border:1px solid var(--border,#ebebeb);border-radius:12px;box-shadow:0 18px 40px rgba(15,23,42,.28);padding:14px;pointer-events:auto;`;
  host.append(spot, card);
  (frameEl ?? document.body).append(host);

  const btnStyle = (variant = "primary") => !frameEl ? "" : variant === "outline"
    ? ' style="border:1px solid #d3d3d9;background:#fff;color:#27273e;border-radius:8px;padding:6px 12px;font-size:13px;font-weight:600;cursor:pointer;"'
    : variant === "ghost"
      ? ' style="border:0;background:transparent;color:#5f5f70;border-radius:8px;padding:6px 12px;font-size:13px;font-weight:600;cursor:pointer;"'
      : ' style="border:0;background:#35a042;color:#fff;border-radius:8px;padding:6px 12px;font-size:13px;font-weight:600;cursor:pointer;"';

  let playbackControls;
  const playback = createPlayback({
    autoplay: chapter.autoplay,
    getAction() {
      if (state.ended) return nextChapter && { perform: continueChapter };
      const step = steps[state.index];
      if (!step.act) return { perform: advance };
      const action = stepAction(step, targetFor(targetName(step)));
      if (!action || step.done) return action;
      return { perform() { action.perform(); advance(); } };
    },
    update({ auto, ready, message }) {
      if (!playbackControls) return;
      const { next, toggle, status } = playbackControls;
      const toggleText = auto ? "Pause" : "Auto";
      if (toggle.textContent !== toggleText) toggle.textContent = toggleText;
      if (next.disabled === ready) next.disabled = !ready;
      if (status.textContent !== message) status.textContent = message;
      if (status.hidden === Boolean(message)) status.hidden = !message;
    },
  });

  function playbackButtons(next, actions = "") {
    return `<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px">
      <div style="display:flex;align-items:center;gap:8px">
        <label style="display:flex;align-items:center;gap:6px;font-size:12px">Delay (s)
          <input data-tour-delay type="number" inputmode="decimal" min="${playbackDelays.min}" max="${playbackDelays.max}" step="${playbackDelays.step}" value="${playback.delay}"
            style="width:56px;height:32px;padding:0 5px;border:1px solid var(--border,#ebebeb);border-radius:6px;background:var(--background,#fff);color:inherit">
        </label>
        <button class="btn" data-variant="outline" data-size="sm" type="button" data-tour-auto${btnStyle("outline")}>Auto</button>
      </div>
      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px">${next}${actions}</div>
    </div>
    <p data-tour-status role="status" style="margin:8px 0 0;font-size:12px;color:var(--muted-foreground,#777682)" hidden></p>`;
  }

  function bindPlayback(next) {
    const toggle = card.querySelector("[data-tour-auto]"), delay = card.querySelector("[data-tour-delay]");
    playbackControls = { next: card.querySelector(next), toggle, status: card.querySelector("[data-tour-status]") };
    playbackControls.next.onclick = playback.run;
    toggle.onclick = playback.toggle;
    delay.oninput = () => playback.setDelay(delay.valueAsNumber);
    delay.onchange = () => { delay.value = playback.delay; };
    playback.sync();
  }

  function ensureMount(target) {
    if (frameEl) {
      if (frameEl.lastElementChild !== host) frameEl.append(host);
      return null;
    }
    const dropdown = target?.closest('[data-popover][aria-hidden="false"]');
    const dialog = target?.closest("dialog[open]") ?? [...document.querySelectorAll("dialog[open]")].at(-1);
    const mount = dropdown ?? dialog ?? document.body;
    if (host.parentElement !== mount) mount.append(host);
    if (dropdown && typeof host.showPopover === "function" && dropdown.matches(":popover-open")) {
      // Promote the guide above the dropdown's scroll container while keeping it inside the dropdown for pointer events.
      if (!host.matches(":popover-open")) {
        host.setAttribute("popover", "manual");
        host.showPopover();
      }
    } else if (host.hasAttribute("popover")) host.removeAttribute("popover");
    return dropdown ?? dialog?.firstElementChild;
  }

  function placeCard(target) {
    const surface = ensureMount(target);
    const outline = "0 0 0 2px var(--primary,#35a042)";
    spot.style.boxShadow = surface ? outline : `0 0 0 9999px rgba(15,23,42,.55), ${outline}`;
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
    // Keep the guide outside the dialog or dropdown whenever there is room.
    const surfaceRect = surface?.getBoundingClientRect() ?? rect;
    let top = surfaceRect.bottom + margin;
    if (top + height > bounds.top + vh - margin) top = surfaceRect.top - height - margin;
    if (top < bounds.top + margin) {
      top = rect.bottom + margin;
      if (top + height > bounds.top + vh - margin) top = rect.top - height - margin;
    }
    if (top < bounds.top + margin) top = rect.top + 8;
    top = Math.max(bounds.top + margin, Math.min(top, bounds.top + vh - height - margin));
    const left = Math.min(Math.max(bounds.left + margin, rect.left + rect.width / 2 - width / 2), bounds.left + vw - width - margin);
    // A card that cuts a table header in half reads as a broken layout: sit just below that header row when the
    // card still clears the target from there (a Confirm bar at the bottom of an order page, for example).
    if (!surface) {
      const header = [...document.querySelectorAll("thead")].map(thead => thead.getBoundingClientRect())
        .find(row => row.top < top + height && row.bottom > top && row.left < left + width && row.right > left);
      const below = header ? header.bottom + 8 : 0;
      if (header && below + height <= Math.min(rect.top, bounds.top + vh - margin) - 8) top = Math.max(bounds.top + margin, below);
    }
    card.style.left = x(left);
    card.style.top = y(top);
  }

  function reposition() {
    playback.sync();
    if (state.ended) return;
    const target = visibleTargetFor(targetName(steps[state.index]));
    state.currentTarget = target;
    placeCard(target);
  }

  function drawStep() {
    const step = steps[state.index];
    state.stopStep?.();
    const stopPreparation = step.prepare?.();
    const value = step.value?.();
    card.dataset.tourValue = value ?? "";
    card.dataset.tourTarget = targetName(step) ?? "";
    card.innerHTML = `<p style="margin:0 0 4px;font-size:12px;color:var(--muted-foreground,#777682)">Chapter ${chapter.no} · Step ${state.index + 1} of ${steps.length}${nextChapter ? ` · next: chapter ${nextChapter.no}` : ""}</p>
      <h2 style="margin:0 0 4px;font-size:16px;font-weight:700;line-height:1.25">${chapter.title}</h2>
      <p data-step-text style="margin:0 0 8px;font-size:14px;line-height:1.4"></p>
      ${playbackButtons(`<button class="btn" data-size="sm" type="button" data-tour-step-next${btnStyle()}>Next</button>`,
        `<button class="btn" data-variant="ghost" data-size="sm" type="button" data-tour-exit${btnStyle("ghost")}>Exit</button>`)}`;
    card.querySelector("[data-step-text]").textContent = step.text.replace("{value}", value ?? "");
    card.querySelector("[data-tour-exit]").onclick = () => exit();
    let observer, fallback;
    const attach = (target) => {
      if (!target) return;
      observer?.disconnect();
      clearTimeout(fallback);
      state.currentTarget = target;
      const inDropdown = target.closest('[data-popover][aria-hidden="false"]');
      target.scrollIntoView({ block: inDropdown ? "nearest" : "center", inline: "nearest", behavior: inDropdown ? "instant" : "smooth" });
      placeCard(target);
    };
    if (step.target) {
      const existing = visibleTargetFor(targetName(step));
      if (existing) attach(existing);
      else {
        placeCard(null);
        observer = new MutationObserver(() => attach(visibleTargetFor(targetName(step))));
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "aria-hidden", "open"] });
        fallback = setTimeout(() => { if (!state.currentTarget) placeCard(null); }, 3000);
      }
    } else placeCard(null);

    const stops = [];
    if (step.done?.appear) {
      const nextTarget = new MutationObserver(() => { if (visibleTargetFor(step.done.appear)) advance(); });
      nextTarget.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "aria-hidden", "open"] });
      stops.push(() => nextTarget.disconnect());
    }
    if (step.done?.event) stops.push(on(step.done.event, (detail) => {
      if (Object.entries(step.done.match ?? {}).every(([k, v]) => detail?.[k] === v)) advance();
    }));
    if (step.done?.route) {
      const listener = () => { if (routeMatches(step.done.route)) advance(); };
      addEventListener("hashchange", listener);
      stops.push(() => removeEventListener("hashchange", listener));
    }
    const inTarget = (e) => targetFor(targetName(step))?.contains(e.target);
    const listen = (types, fn) => {
      types.forEach(t => addEventListener(t, fn, true));
      stops.push(() => types.forEach(t => removeEventListener(t, fn, true)));
    };
    if (step.done?.toggle) listen(["toggle"], (e) => {
      const details = targetFor(targetName(step))?.closest("details");
      if (details && e.target === details && details.open === step.done.toggle.open) advance();
    });
    // done.input: a field inside the target was filled. A string waits until exactly that value is typed or picked;
    // true waits for a committed (change) non-empty value; a checkbox or switch advances on any toggle.
    if (step.done?.input) listen(["input", "change"], (e) => {
      if (!inTarget(e)) return;
      const el = e.target, want = step.value?.() ?? step.done.input;
      if (el.type === "checkbox" || el.type === "radio") { if (e.type === "change") advance(); return; }
      const value = String(el.value ?? "").trim();
      if (want === true ? e.type === "change" && value : e.type === "input" && value.toUpperCase() === String(want).toUpperCase()) advance();
    });
    state.stopStep = () => { observer?.disconnect(); clearTimeout(fallback); stops.forEach(stop => stop()); stopPreparation?.(); };
    bindPlayback("[data-tour-step-next]");
    placeCard(state.currentTarget);
    card.focus({ preventScroll: true });
  }

  function continueChapter() {
    const context = chapter.handoff || chapter.carryState
      ? { snapshot: compactSnapshot(), context: chapter.handoff?.() }
      : {};
    sessionStorage.setItem(HANDOFF_KEY, JSON.stringify({ chapter: nextChapter.id, autoplay: playback.auto, ...context }));
    location.href = scenarioUrl(nextChapter.id);
  }

  function advance() {
    playback.reset();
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
    delete card.dataset.tourTarget;
    const back = `<button class="btn" data-variant="outline" data-size="sm" type="button" data-tour-journeys${btnStyle("outline")}>Back to journeys</button>`;
    card.innerHTML = `<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:6px">
        <div>
          <p style="margin:0 0 6px;font-size:12px;color:var(--muted-foreground,#777682)">Chapter ${chapter.no} · complete</p>
          <h2 style="margin:0;font-size:16px;font-weight:700">${chapter.title}</h2>
        </div>
        <button class="btn" data-variant="ghost" data-size="icon-sm" type="button" data-tour-close
          aria-label="Close guide" title="Close guide"${btnStyle("ghost")}>${icon("circleX", 'width="18" height="18"')}</button>
      </div>
      ${nextChapter ? playbackButtons(`<button class="btn" data-size="sm" type="button" data-tour-next${btnStyle()}>Next chapter</button>`, back)
        : `<div style="display:flex;justify-content:flex-end">${back}</div>`}`;
    card.querySelector("[data-tour-close]").onclick = exit;
    card.querySelector("[data-tour-journeys]").onclick = () => backToJourneys();
    playbackControls = null;
    if (nextChapter) bindPlayback("[data-tour-next]");
    placeCard(null);
    card.focus({ preventScroll: true });
  }

  let stopped = false;
  function teardown() {
    if (stopped) return;
    stopped = true;
    playback.reset();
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
    const url = new URL(location.href);
    url.searchParams.delete("scenario");
    location.replace(url.href);
  }
  // The end card's Back to journeys action opens the list with a fresh mock.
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
