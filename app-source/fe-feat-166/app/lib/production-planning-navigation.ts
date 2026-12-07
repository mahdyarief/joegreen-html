/** Restore list query state without accepting a different destination path. */
export function planningListBackUrl(state: unknown) {
  const base = "/inventories/production-planning";
  if (!state || typeof state !== "object" || !("planningListSearch" in state)) return base;
  const search = state.planningListSearch;
  return typeof search === "string" && search.startsWith("?") ? `${base}${search}` : base;
}

export function monitorListBackUrl(state: unknown) {
  const base = "/inventories/sales-order-planning-monitor";
  if (!state || typeof state !== "object" || !("monitorSearch" in state)) return base;
  const search = state.monitorSearch;
  return typeof search === "string" && search.startsWith("?") ? `${base}${search}` : base;
}

/** Only build a local Monitor route; never accept an arbitrary return destination. */
export function planningMonitorReturn(state: unknown) {
  if (!state || typeof state !== "object" || !("monitorOrderId" in state)) return;
  const id = state.monitorOrderId;
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id < 1) return;
  const search = "monitorDetailSearch" in state && typeof state.monitorDetailSearch === "string"
    && state.monitorDetailSearch.startsWith("?") ? state.monitorDetailSearch : "";
  const listSearch = "monitorSearch" in state && typeof state.monitorSearch === "string" ? state.monitorSearch : "";
  return { to: `/inventories/sales-order-planning-monitor/${id}${search}`, state: { monitorSearch: listSearch } };
}
