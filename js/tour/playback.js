export const playbackDelays = { min: 0.5, max: 30, step: 0.5, default: 2 };
const DELAY_KEY = "jg-journey-delay";

export function stepAction(step, target) {
  if (!step.act) return null;
  const [kind, arg] = step.act;
  const element = kind !== "type" && arg ? target?.querySelector(arg) : target;
  const selector = kind === "type" ? "input, select, textarea" : kind === "check" ? "input" : null;
  const control = selector && !element?.matches(selector) ? element?.querySelector(selector) : element;
  if (!control?.isConnected || control.matches(':disabled, [readonly], [aria-disabled="true"]') ||
      control.closest('[inert], [aria-hidden="true"]')) return null;
  // A searchable select keeps its real form control hidden behind its visible trigger.
  if (!control.getClientRects().length && !(kind === "type" && control.matches("select[hidden]"))) return null;

  return {
    waitMs: step.done ? step.waitMs ?? 10000 : 0,
    perform() {
      if (kind !== "type") return control.click();
      if (step.value) control.value = step.value();
      else if (arg !== undefined) control.value = typeof arg === "object" ? control.getAttribute(arg.from) ?? "" : arg;
      control.dispatchEvent(new Event("input", { bubbles: true }));
      control.dispatchEvent(new Event("change", { bubbles: true }));
    },
  };
}

const validDelay = value => value >= playbackDelays.min && value <= playbackDelays.max && value % playbackDelays.step === 0;

export function createPlayback({ autoplay, getAction, update }) {
  const savedDelay = Number(sessionStorage.getItem(DELAY_KEY));
  let delay = validDelay(savedDelay) ? savedDelay : playbackDelays.default;
  let auto = Boolean(autoplay), waiting = false, message = "", autoTimer, finishTimer;

  function cancelAutoTimer() {
    clearTimeout(autoTimer);
    autoTimer = undefined;
  }

  function reset() {
    cancelAutoTimer();
    clearTimeout(finishTimer);
    waiting = false;
    message = "";
  }

  function sync() {
    const ready = !waiting && Boolean(getAction());
    update({ auto, ready, message: message || (waiting ? "Waiting for this step to finish…" : auto && !ready ? "Waiting for the highlighted control…" : "") });
    if (!auto || !ready) cancelAutoTimer();
    else if (autoTimer === undefined) autoTimer = setTimeout(run, delay * 1000);
  }

  function fail() {
    reset();
    auto = false;
    message = "This step hasn’t completed. Check the highlighted control or try Next again.";
    sync();
  }

  function run() {
    cancelAutoTimer();
    if (waiting) return;
    const action = getAction();
    if (!action) return sync();
    message = "";
    if (action.waitMs) {
      waiting = true;
      finishTimer = setTimeout(fail, action.waitMs);
      sync();
    }
    try { action.perform(); }
    catch (error) { console.error("Journey action failed", error); fail(); }
  }

  return {
    get auto() { return auto; },
    get delay() { return delay; },
    setDelay(value) {
      if (!validDelay(value) || value === delay) return;
      delay = value;
      sessionStorage.setItem(DELAY_KEY, String(delay));
      cancelAutoTimer();
      sync();
    },
    toggle() { auto = !auto; message = ""; sync(); },
    reset,
    run,
    sync,
  };
}
