// Fit the dropdown above or below its trigger without clipping it at viewport edges.
export function trackPopoverViewport(trigger, panel) {
  const viewport = trigger.ownerDocument?.defaultView;
  function positionPanel() {
    if (!viewport) return;
    const rect = trigger.getBoundingClientRect();
    const visual = viewport.visualViewport;
    const top = visual?.offsetTop ?? 0;
    const bottom = top + (visual?.height ?? viewport.innerHeight);
    const gap = 4, margin = 8;
    const below = bottom - rect.bottom - gap - margin;
    const above = rect.top - top - gap - margin;
    const openAbove = below < 340 && above > below;
    const available = Math.max(0, openAbove ? above : below);
    const native = panel.hasAttribute("popover") && typeof panel.showPopover === "function";
    const style = (property, val) => panel.style.setProperty(property, val, "important");
    style("margin", "0");
    style("min-width", "0");
    style("max-height", `${available}px`);
    style("overflow-y", "auto");
    if (native) {
      const viewportLeft = visual?.offsetLeft ?? 0;
      const width = Math.max(0, Math.min(rect.width, (visual?.width ?? viewport.innerWidth) - 2 * margin));
      const viewportRight = viewportLeft + (visual?.width ?? viewport.innerWidth);
      const left = Math.min(Math.max(rect.left, viewportLeft + margin), viewportRight - width - margin);
      style("position", "fixed");
      style("position-area", "none");
      style("position-try-fallbacks", "none");
      style("left", `${left}px`);
      style("right", "auto");
      style("width", `${width}px`);
      style("top", openAbove ? "auto" : `${rect.bottom + gap}px`);
      style("bottom", openAbove ? `${viewport.innerHeight - rect.top + gap}px` : "auto");
    } else {
      style("top", openAbove ? "auto" : "calc(100% + 4px)");
      style("bottom", openAbove ? "calc(100% + 4px)" : "auto");
    }
  }

  function watchPosition(active) {
    const method = active ? "addEventListener" : "removeEventListener";
    viewport?.[method]("resize", positionPanel);
    viewport?.[method]("scroll", positionPanel, { capture: true });
    viewport?.visualViewport?.[method]("resize", positionPanel);
    viewport?.visualViewport?.[method]("scroll", positionPanel);
  }
  return {
    start() { positionPanel(); watchPosition(true); },
    stop() { watchPosition(false); },
  };
}

// Basecoat owns opening and closing for these controls. Observe its ARIA state.
export function observePopoverViewport(trigger, panel, onOpen) {
  const viewport = trackPopoverViewport(trigger, panel);
  const observer = new MutationObserver(() => {
    if (trigger.getAttribute("aria-expanded") === "true") {
      viewport.start();
      onOpen?.();
    } else viewport.stop();
  });
  observer.observe(trigger, { attributes: true, attributeFilter: ["aria-expanded"] });
  return () => { observer.disconnect(); viewport.stop(); };
}
