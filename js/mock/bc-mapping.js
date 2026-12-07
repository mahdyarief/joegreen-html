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
    PG: "G2R1", // fallback when BC sends no panel code; staging tb_bc_items PG items carry G2R1 or G8T10
  },
  // R1a (MD-01): BC panel code → panel type and groove count; wins over the prefix. Staging tb_bc_items.panel, with the
  // groove count read from its description ("2/3/4 Groove Hollow", "Lintel and Stiffener" = 0). V45E4 is covered by tail N0V.
  panelCodes: {
    G2R1: { panelType: "G2R1", grooveCount: 0 },
    G8T10: { panelType: "G8T10", grooveCount: 0 },
    U2002: { grooveCount: 2 },
    U8003: { grooveCount: 3 },
    U8004: { grooveCount: 4 },
    U3004: { grooveCount: 4 },
  },
  // R2 `BC_PANEL_PATTERN_WIRE_PREFIX_TO_TYPE` (letter + 2-digit code), same file
  wireLetters: { W: "WIRED", V: "V_SHAPE", T: "TWELVE", F: "REAR" },
  // R2 literal tails (longest match first). N0V, N00, NV: `resolvePanelWire`, same file. The rest: UNKNOWN_WIRE_TAIL
  // rows in staging tb_bc_sync_logs and tb_bc_items; the Product Master tail is the BC tail, so N0B stays N0B.
  // Wired tails (W/R + digit + variant): the digit follows the wire code, 3 = 30 and 4 = 45; description2 says "W-…".
  wireTails: {
    N0V: { wireType: "NON_WIRE_V_GROOVE" }, N00: { wireType: "NON_WIRE" }, NV: { wireType: "NON_WIRE_V" },
    N0A: { wireType: "NON_WIRE" }, N0B: { wireType: "NON_WIRE" }, N0C: { wireType: "NON_WIRE" },
    N45: { wireType: "NON_WIRE" }, NW00: { wireType: "NON_WIRE" },
    W3A: { wireType: "WIRED", wiredCode: "30" }, W4A: { wireType: "WIRED", wiredCode: "45" },
    W3D: { wireType: "WIRED", wiredCode: "30" }, W4D: { wireType: "WIRED", wiredCode: "45" },
    R3B: { wireType: "WIRED", wiredCode: "30" }, R4B: { wireType: "WIRED", wiredCode: "45" },
    R3C: { wireType: "WIRED", wiredCode: "30" }, R4C: { wireType: "WIRED", wiredCode: "45" },
  },
  // R3 `PANEL_WIRE_THICKNESS_CODES`, src/helpers/ProductWireHelper.ts:23
  thicknessCodes: ["30", "45", "54", "60"],
  // R4 `BC_ACCESSORY_ITEM_NO_PATTERN`, SearchBcItemsUseCase.ts
  accessoryPattern: "^2[0-9]{7}$",
  // R6 `ITEM.PX_STANDARD_LENGTHS`, src/constants/AppConstants.ts:459
  standardLengths: [3000, 3300, 5200, 6000],
};
