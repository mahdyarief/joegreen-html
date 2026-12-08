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
