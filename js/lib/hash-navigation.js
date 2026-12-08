const routeIndex = "jgRouteIndex";

// Hash changes arrive after the browser moves its history cursor. Keep the
// rendered entry until the page allows the move, then render or restore it.
export function createHashNavigation(render) {
  const pendingUrls = new Map();
  let current, destination, guard, decision, replacement, restoring = false;

  function readEntry(fallbackIndex) {
    const knownIndex = history.state?.[routeIndex];
    const index = knownIndex ?? fallbackIndex;
    const updatedUrl = pendingUrls.get(index);
    if (knownIndex === undefined) {
      history.replaceState({ ...history.state, [routeIndex]: index }, "");
    } else if (updatedUrl?.from === location.href) {
      history.replaceState(history.state, "", updatedUrl.to);
    }
    pendingUrls.delete(index);
    return { index, url: location.href, state: history.state };
  }

  async function onHashChange(event) {
    if (event.newURL !== location.href) return;
    destination = readEntry(replacement === event.newURL ? destination.index : destination.index + 1);
    replacement = null;
    if (restoring && destination.index === current.index) {
      restoring = false;
      history.replaceState(current.state, "", current.url);
      destination = current;
      return;
    }
    if (decision) return;
    if (guard) {
      decision = Promise.resolve().then(guard);
      const allowed = await decision;
      decision = null;
      if (!allowed) {
        const offset = current.index - destination.index;
        if (offset) {
          restoring = true;
          history.go(offset);
        } else {
          history.replaceState(current.state, "", current.url);
          destination = current;
        }
        return;
      }
    }
    current = destination;
    render();
  }

  return {
    start() {
      current = destination = readEntry(0);
      addEventListener("hashchange", onHashChange);
      render();
    },
    navigate(path, { replace = false } = {}) {
      const hash = "#" + path;
      if (location.hash === hash) return;
      if (replace) {
        replacement = new URL(hash, location.href).href;
        location.replace(hash);
      } else location.hash = hash;
    },
    replaceCurrentUrl(path) {
      const from = current.url;
      const onCurrentEntry = destination === current && location.href === from;
      current.url = new URL("#" + path, from).href;
      if (onCurrentEntry) history.replaceState(current.state, "", current.url);
      // A first draft save can finish after Back has already moved the cursor.
      else if (from !== current.url) pendingUrls.set(current.index, { from, to: current.url });
    },
    beforeLeave(check) {
      guard = check;
      return () => { if (guard === check) guard = null; };
    },
  };
}
