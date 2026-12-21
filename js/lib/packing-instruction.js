import { packingOptions } from "../mock/packing-options.js";
// An explicit empty lane value means None. Only legacy lanes inherit a source note.
export const packingForLane = (lane, source) => (lane?.packingInstruction ?? source?.packingInstruction ?? "").trim();

export const formatPackingInstruction = note => note?.trim() || "—";

// Active Packing Options (Product Settings) offered in Production Planning.
export const activePackingOptions = () => packingOptions.filter(row => row.active).map(row => row.label);

// Default for a line without an option: the largest option whose pieces ("3+3" = 6, "2pcs" = 2) fit the product's
// max pcs per bundle, else the smallest. The planner can change it.
const pieces = label => (label.match(/\d+/g) ?? []).reduce((sum, value) => sum + Number(value), 0);
export function defaultPackingOption(maxPcsPerBundle, options = activePackingOptions()) {
  const sorted = [...options].sort((a, b) => pieces(a) - pieces(b));
  return sorted.filter(label => pieces(label) <= maxPcsPerBundle).at(-1) ?? sorted[0] ?? "";
}

// Mock only: older plans were saved before options existed; give their lines the default option.
export function applyDefaultPacking(plannings) {
  for (const plan of plannings) for (const source of plan.sources ?? []) {
    if (!source.packingInstruction?.trim()) source.packingInstruction = defaultPackingOption(source.maxPcsPerBundle);
  }
}
