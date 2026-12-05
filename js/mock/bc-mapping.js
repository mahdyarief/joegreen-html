// BC item mapping rules (MD-01). Seed = the values hard-coded in backend-feat-166 today (decided 2026-12-06: they
// become the seeder's initial data), one source per group.
export const bcMapping = {
  // R1 `BC_PANEL_PREFIX_TO_TYPE`, src/usecases/bcIntegration/item/SearchBcItemsUseCase.ts
  prefixes: {
    PC: "XS", PS: "XS", PW: "XS_WATERPROOF", PL: "XS_L_SHAPE", PT: "XS_T_SHAPE",
    ZC: "X3", ZS: "X3", ZW: "X3_WATERPROOF", ZL: "X3_L_SHAPE", ZT: "X3_T_SHAPE",
    YC: "X2", YS: "X2", YW: "X2_WATERPROOF", YL: "X2_L_SHAPE", YT: "X2_T_SHAPE",
    XC: "X1", XS: "X1", XW: "X1_WATERPROOF", XL: "X1_L_SHAPE", XT: "X1_T_SHAPE",
    UC: "UL", US: "UL", UW: "UL_WATERPROOF", UL: "UL_L_SHAPE", UT: "UL_T_SHAPE",
  },
  // R2 `BC_PANEL_PATTERN_WIRE_PREFIX_TO_TYPE` (letter + 2-digit code), same file
  wireLetters: { W: "WIRED", V: "V_SHAPE", T: "TWELVE", F: "REAR" },
  // R2 fixed tails in `resolvePanelWire`, same file (checked in this order)
  wireTails: { N0V: "NON_WIRE_V_GROOVE", N00: "NON_WIRE", NV: "NON_WIRE_V" },
  // R3 `PANEL_WIRE_THICKNESS_CODES`, src/helpers/ProductWireHelper.ts:23
  thicknessCodes: ["30", "45", "54", "60"],
  // R4 `BC_ACCESSORY_ITEM_NO_PATTERN`, SearchBcItemsUseCase.ts
  accessoryPattern: "^2[0-9]{7}$",
  // R6 `ITEM.PX_STANDARD_LENGTHS`, src/constants/AppConstants.ts:459
  standardLengths: [3000, 3300, 5200, 6000],
};
