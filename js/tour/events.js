// App events a guided-journey step can wait for. Emitted after the action succeeded, so a step never advances on a
// failed or cancelled action. Listeners are global and only alive while a tour step watches them.
const listeners = new Map();

export function on(name, listener) {
  if (!listeners.has(name)) listeners.set(name, new Set());
  listeners.get(name).add(listener);
  return () => listeners.get(name)?.delete(listener);
}

export function emit(name, detail) {
  for (const listener of [...(listeners.get(name) ?? [])]) {
    try { listener(detail); } catch (err) { console.error(`Tour event "${name}" failed`, err); }
  }
}
