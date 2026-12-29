// INV-04.5: show the operation recorded by the result configuration, including crushing-only groups.
export function resultAdjustmentType(result, sourceLengthMm) {
  if (result.classification === "REPACKING") return "Repacking";
  if (result.classification === "RECUTTING") return "Recutting";
  return result.lengthMm === sourceLengthMm ? "Repacking" : "Recutting";
}

export function groupAdjustmentTypes(group) {
  const results = group.resultConfigs ?? [];
  return results.length ? [...new Set(results.map(result => resultAdjustmentType(result, group.sourceItem.lengthMm)))] : ["Crushing"];
}

export function adjustmentTypes(record) {
  return [...new Set(record.groups.flatMap(groupAdjustmentTypes))];
}

// PM-INV-06: a result label prints its adjustment type where a planning label prints the lane.
export function adjustmentLabels(record) {
  const types = new Map(record.groups.flatMap(group => group.resultConfigs.flatMap(result =>
    (result.bundles ?? []).map(bundle => [bundle.id, resultAdjustmentType(result, group.sourceItem.lengthMm).toUpperCase()]))));
  return (record.generatedBundles ?? []).filter(bundle => !["INVALID", "CANCELLED"].includes(bundle.status)).map(bundle => ({
    bundleCode: bundle.bundleCode, piecesCount: bundle.piecesCount, itemCode: bundle.Item?.itemCode, laneCode: types.get(bundle.id),
  }));
}
