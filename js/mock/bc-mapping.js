// BC compatibility rules used after looking up the Panel Types and Wire Types catalogs.
export const bcItemRules = {
  // R1a (MD-01): BC panel code → panel type and groove count; wins over the prefix. Staging tb_bc_items.panel, with the
  // groove count read from its description ("2/3/4 Groove Hollow", "Lintel and Stiffener" = 0). V45E4 is covered by tail N0V.
  panelCodes: {
    G2R1: { panelType: "G2R1", grooveCount: 0 },
    U2002: { grooveCount: 2 },
    U8003: { grooveCount: 3 },
    U8004: { grooveCount: 4 },
    U3004: { grooveCount: 4 },
  },
  // R2 literal tails (longest match first). N0V, N00, NV: `resolvePanelWire`, same file. The rest: UNKNOWN_WIRE_TAIL
  // rows in staging tb_bc_sync_logs and tb_bc_items; the Product Master tail is the BC tail, so N0B stays N0B.
  // Wired tails (W/R + digit + variant): the digit follows the wire code, 3 = 30 and 4 = 45; description2 says "W-…".
  wireTails: {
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
};

// R6 ITEM.PX_STANDARD_LENGTHS, backend-feat-166 src/constants/AppConstants.ts:459.
export const itemLengthSettings = { standardLengths: [3000, 3300, 5200, 6000] };
