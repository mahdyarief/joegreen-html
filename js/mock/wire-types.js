// Wire types (MD-11). Seed = the list hard-coded before MD-11: values and labels from `wireOptions`, code-carrying types
// from `isPatternWireType`, tails from `wireTail()` (js/pages/master-data/product-logic.js), which mirror backend-feat-166
// `BC_PANEL_PATTERN_WIRE_PREFIX_TO_TYPE` and `resolvePanelWire` (SearchBcItemsUseCase.ts).
// usesWireCode: the product tail is `tail` + the 2-digit wire code (W30); otherwise `tail` is the whole tail (N00).
export const wireTypes = [
  { code: "WIRED", label: "Wired", usesWireCode: true, tail: "W" },
  { code: "V_SHAPE", label: "V Shape", usesWireCode: true, tail: "V" },
  { code: "TWELVE", label: "Twelve", usesWireCode: true, tail: "T" },
  { code: "REAR", label: "Rear", usesWireCode: true, tail: "F" },
  { code: "NON_WIRE", label: "Non Wire", usesWireCode: false, tail: "N00" },
  { code: "NON_WIRE_V", label: "Non Wire - V Edge", usesWireCode: false, tail: "NV" },
  { code: "NON_WIRE_V_GROOVE", label: "Non Wire - V Groove", usesWireCode: false, tail: "N0V" },
].map(row => ({ ...row, active: true }));

export const seededWireTypeCodes = new Set(wireTypes.map(row => row.code));
