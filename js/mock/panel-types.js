// Product prefixes: backend-feat-166 src/constants/AppConstants.ts:180-201 (docs/plan/master-data/product.md).
// Initial labels: formatPanelTypeLabel in js/pages/master-data/product-logic.js before MD-09.
// Item prefixes: PREFIXES and FIXED in js/pages/inventories/item-code-logic.js before MD-09.
// G2R1, G8T10: tb_bc_items.panel of the PG lintel/stiffener items in the staging dump (joe-green-staging-2687dump_07-12-2026).
export const panelTypes = [
  { code: "XS", label: "XS", productPrefix: "PX", standardPrefix: "PS", customPrefix: "PC" },
  { code: "XS_WATERPROOF", label: "XS Waterproof", productPrefix: "PW" },
  { code: "XS_L_SHAPE", label: "XS L Shape", productPrefix: "PL" },
  { code: "XS_T_SHAPE", label: "XS T Shape", productPrefix: "PT" },
  { code: "X3", label: "X3", productPrefix: "ZX", standardPrefix: "ZS", customPrefix: "ZC" },
  { code: "X3_WATERPROOF", label: "X3 Waterproof", productPrefix: "ZW" },
  { code: "X3_L_SHAPE", label: "X3 L Shape", productPrefix: "ZL" },
  { code: "X3_T_SHAPE", label: "X3 T Shape", productPrefix: "ZT" },
  { code: "X2", label: "X2", productPrefix: "YX", standardPrefix: "YS", customPrefix: "YC" },
  { code: "X2_WATERPROOF", label: "X2 Waterproof", productPrefix: "YW" },
  { code: "X2_L_SHAPE", label: "X2 L Shape", productPrefix: "YL" },
  { code: "X2_T_SHAPE", label: "X2 T Shape", productPrefix: "YT" },
  { code: "X1", label: "X1", productPrefix: "XX", standardPrefix: "XS", customPrefix: "XC" },
  { code: "X1_WATERPROOF", label: "X1 Waterproof", productPrefix: "XW" },
  { code: "X1_L_SHAPE", label: "X1 L Shape", productPrefix: "XL" },
  { code: "X1_T_SHAPE", label: "X1 T Shape", productPrefix: "XT" },
  { code: "UL", label: "UL", productPrefix: "UX", standardPrefix: "US", customPrefix: "UC" },
  { code: "UL_WATERPROOF", label: "UL Waterproof", productPrefix: "UW" },
  { code: "UL_L_SHAPE", label: "UL L Shape", productPrefix: "UL" },
  { code: "UL_T_SHAPE", label: "UL T Shape", productPrefix: "UT" },
  { code: "G2R1", label: "G2R1 Lintel & Stiffener", productPrefix: "PG" },
  { code: "G8T10", label: "G8T10 Lintel & Stiffener", productPrefix: "PG" },
].map(row => ({ ...row, active: true }));
