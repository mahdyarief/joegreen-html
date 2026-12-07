export function processAutoBundles(lines) {
  if (!lines.length) throw new Error("Select at least one planning source.");
  const groups = []; let totalPcs = 0, totalBundles = 0;
  for (const line of lines) {
    const min = line.minPcsPerBundle, max = line.maxPcsPerBundle;
    if (!Number.isSafeInteger(line.quantity) || line.quantity <= 0) throw new Error("Quantity must be a positive whole number of PCS.");
    if (!Number.isSafeInteger(line.lengthMm) || line.lengthMm <= 0) throw new Error("Panel length is missing or invalid.");
    if (!(min > 0 && max >= min)) throw new Error("Bundle range is unavailable for this panel thickness.");
    const count = Math.ceil(line.quantity / max), add = (pcsPerBundle, bundleCount) => { if (bundleCount > 0) groups.push({ id: `${line.id}:${pcsPerBundle}`, line, pcsPerBundle, bundleCount }); };
    if (min <= line.quantity / count) { const extra = line.quantity - count * min, spread = max - min, full = spread === 0 ? count : Math.floor(extra / spread), remainder = spread === 0 ? 0 : extra % spread; add(max, full); if (remainder > 0) add(min + remainder, 1); add(min, count - full - (remainder > 0 ? 1 : 0)); }
    else { add(max, count - 1); add(line.quantity - (count - 1) * max, 1); }
    totalPcs += line.quantity; totalBundles += count;
  }
  if (totalBundles > 1000) throw new Error("Planning limit: 1,000 bundles");
  return { groups, totalPcs, totalBundles };
}
// PRD-03 / PRD-04 (workflow/requirement.md): a lane holds one Product ID; lanes fill in the order given (the planner's
// selection order); bundles go product by product, longest first, so a lane's contents are length-descending.
export const productKeyOf = line => line.ProductMasterId ?? line.productId ?? line.itemCode ?? line.id;
export function allocateLanes(bundleResult, lanes) {
  const states = lanes.map(({ thicknessMm, diameterMm, ...lane }) => ({
    ...lane, usedMm: 0, balanceMm: Math.max(0, lane.capacityMm - (lane.otherUsedMm ?? 0)), bundles: [], productKey: lane.productKey ?? null,
  }));
  const productOrder = [...new Set(bundleResult.groups.map(g => productKeyOf(g.line)))];
  const bundles = bundleResult.groups
    .flatMap(g => Array.from({ length: g.bundleCount }, (_, i) => ({ ...g, id: `${g.id}:${i}`, usedMm: g.pcsPerBundle * g.line.lengthMm })))
    .sort((a, b) => productOrder.indexOf(productKeyOf(a.line)) - productOrder.indexOf(productKeyOf(b.line))
      || b.line.lengthMm - a.line.lengthMm || b.usedMm - a.usedMm || a.id.localeCompare(b.id));
  const unallocated = [];
  for (const b of bundles) {
    const key = productKeyOf(b.line);
    const lane = states.find(l => l.ready !== false && (l.productKey === null || l.productKey === key) && l.balanceMm >= b.usedMm);
    if (!lane) { unallocated.push(b); continue; }
    if (!lane.bundles.length) Object.assign(lane, { productKey: key, thicknessMm: b.line.thicknessMm, diameterMm: b.line.diameterMm });
    lane.usedMm += b.usedMm; lane.balanceMm -= b.usedMm; lane.bundles.push(b);
  }
  return { lanes: states, unallocated };
}
export function getPanelLengthError(product, length) {
  if (length == null || length === "") return "Please enter length";
  if (!Number.isInteger(length) || length < 1 || length > 9999) return "Enter a whole number from 1 to 9999 mm";
  const min = product.minLengthMm, max = product.maxLengthMm, step = product.lengthStepMm;
  if (!Number.isInteger(min) || min <= 0 || !Number.isInteger(max) || max < min || !Number.isInteger(step) || step <= 0 || min > 9999) return "Panel length configuration is unavailable. Please contact an administrator.";
  if (length < min || length > Math.min(max, 9999)) return `Length must be between ${min} and ${Math.min(max, 9999)} mm`;
  if ((length - min) % step !== 0) return `Length must increase by ${step} mm from ${min} mm`;
  return "";
}
export function hydratePlanningCalculations(detail, sources, laneOptions) {
  const toLine = source => ({ ...source, quantity: source.plannedQty, itemCode: source.itemCodeSnapshot, kind: source.sourceType });
  const regular = sources.filter(source => source.sourceType !== "EXTRA" && source.checked !== false);
  const bundleResult = processAutoBundles(regular.map(toLine));
  const lanes = detail.lanes.map(saved => {
    const current = laneOptions.find(lane => lane.BcResourceId === saved.BcResourceId || lane.id === saved.id) ?? saved;
    const bundles = detail.poLines.filter(line => line.ProductionPlanningLaneId === saved.id).flatMap(line => {
      const source = sources.find(s => s.id === line.ProductionPlanningSourceId); if (!source) return [];
      const savedBundles = detail.bundles.filter(bundle => bundle.ProductionPlanningPoLineId === line.id);
      return savedBundles.map(bundle => ({ id: bundle.id, line: toLine(source), pcsPerBundle: bundle.piecesCount, bundleCount: 1, usedMm: bundle.piecesCount * source.lengthMm }));
    });
    const usedMm = bundles.reduce((sum, bundle) => sum + bundle.usedMm, 0);
    const first = bundles[0]?.line;
    return { ...saved, ...current, bundles, usedMm, balanceMm: current.capacityMm - (current.otherUsedMm ?? 0) - usedMm,
      productKey: first ? productKeyOf(first) : saved.productKey,
      thicknessMm: first?.thicknessMm, diameterMm: first?.diameterMm };
  });
  for (const source of sources.filter(s => s.sourceType === "EXTRA")) {
    const lane = lanes.find(lane => lane.bundles.some(bundle => bundle.line.id === source.id));
    if (lane) source.laneId = lane.id;
  }
  bundleResult.totalPcs += sources.filter(s => s.sourceType === "EXTRA").reduce((sum, source) => sum + source.plannedQty, 0);
  bundleResult.totalBundles += lanes.flatMap(lane => lane.bundles).filter(bundle => bundle.line.sourceType === "EXTRA").length;
  const allocatedPcs = lanes.flatMap(lane => lane.bundles).reduce((sum, bundle) => sum + bundle.pcsPerBundle, 0);
  return { bundleResult, allocation: { lanes, unallocated: allocatedPcs === sources.reduce((sum, source) => sum + source.plannedQty, 0) ? [] : [{ reason: "Saved bundle allocations are incomplete." }] },
    laneAssignments: new Map(lanes.filter(lane => lane.productKey != null).map(lane => [lane.id, lane.productKey])) };
}
