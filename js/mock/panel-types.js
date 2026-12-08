// Product prefixes: backend-feat-166 src/constants/AppConstants.ts:180-201 (docs/plan/master-data/product.md).
// Initial labels: formatPanelTypeLabel in js/pages/master-data/product-logic.js before MD-09.
// Item prefixes: PREFIXES and FIXED in js/pages/inventories/item-code-logic.js before MD-09.
// G2R1: tb_bc_items.panel of the PG lintel/stiffener items in the staging dump (joe-green-staging-2687dump_07-12-2026).
// Dry Weight (kg/m²): first representative product row per panel type in staging tb_product_master (joe-green-staging-2687dump_07-12-2026); G2R1 from BC staging catalog kgPerM2.
export const panelTypes = [
  // Source: staging tb_product_master.name, family text shared by the corresponding variants.
  { code: "XS", label: "XS", productPrefix: "PX", standardPrefix: "PS", customPrefix: "PC", description: "Joe Green Wall Panel" , dryWeightPerM2: 146.38},
  { code: "XS_WATERPROOF", label: "XS Waterproof", productPrefix: "PW", description: "Joe Green Wall Panel - Water Proofing" , dryWeightPerM2: 233.49},
  // Source: staging tb_product_master.name and tb_bc_items.description for PL.
  { code: "XS_L_SHAPE", label: "XS L Shape", productPrefix: "PL", description: "Joe Green Wall Panel - L Joint (NW)" , dryWeightPerM2: 132.95},
  // Source: staging tb_product_master.name, family text shared by T Joint and T Solid.
  { code: "XS_T_SHAPE", label: "XS T Shape", productPrefix: "PT", description: "Joe Green Wall Panel - T" , dryWeightPerM2: 132.95},
  // Source: staging tb_product_master.name, family text used for X3.
  { code: "X3", label: "X3", productPrefix: "ZX", standardPrefix: "ZS", customPrefix: "ZC", description: "Joe Green Wall Panel X3" , dryWeightPerM2: 117.63},
  // Sample descriptions: staging tb_product_master.name for the X3 family, XS variant terminology and the T Shape label.
  { code: "X3_WATERPROOF", label: "X3 Waterproof", productPrefix: "ZW", description: "Joe Green Wall Panel X3 - Water Proofing" , dryWeightPerM2: 117.63},
  { code: "X3_L_SHAPE", label: "X3 L Shape", productPrefix: "ZL", description: "Joe Green Wall Panel X3 - L Joint" , dryWeightPerM2: 117.63},
  { code: "X3_T_SHAPE", label: "X3 T Shape", productPrefix: "ZT", description: "Joe Green Wall Panel X3 - T Shape" , dryWeightPerM2: 117.63},
  // Source: staging tb_product_master.name, X2 family text before the variant or wire suffix.
  { code: "X2", label: "X2", productPrefix: "YX", standardPrefix: "YS", customPrefix: "YC", description: "Joe Green Wall Panel X2" , dryWeightPerM2: 250.14},
  { code: "X2_WATERPROOF", label: "X2 Waterproof", productPrefix: "YW", description: "Joe Green Wall Panel X2 - Water Proofing Hollow" , dryWeightPerM2: 87.63},
  // Sample descriptions: staging tb_product_master.name for the X2 family and XS L Joint, plus the T Shape label.
  { code: "X2_L_SHAPE", label: "X2 L Shape", productPrefix: "YL", description: "Joe Green Wall Panel X2 - L Joint" , dryWeightPerM2: 250.14},
  { code: "X2_T_SHAPE", label: "X2 T Shape", productPrefix: "YT", description: "Joe Green Wall Panel X2 - T Shape" , dryWeightPerM2: 250.14},
  // Source: staging tb_product_master.name, X1 family text used for the named X1 variants.
  { code: "X1", label: "X1", productPrefix: "XX", standardPrefix: "XS", customPrefix: "XC", description: "Joe Green Wall Panel X1" , dryWeightPerM2: 98.52},
  // Sample descriptions: staging tb_product_master.name for the X1 family, XS variant terminology and the T Shape label.
  { code: "X1_WATERPROOF", label: "X1 Waterproof", productPrefix: "XW", description: "Joe Green Wall Panel X1 - Water Proofing" , dryWeightPerM2: 98.52},
  { code: "X1_L_SHAPE", label: "X1 L Shape", productPrefix: "XL", description: "Joe Green Wall Panel X1 - L Joint" , dryWeightPerM2: 98.52},
  { code: "X1_T_SHAPE", label: "X1 T Shape", productPrefix: "XT", description: "Joe Green Wall Panel X1 - T Shape" , dryWeightPerM2: 98.52},
  // Source: staging tb_product_master.name and tb_bc_items.description for UC.
  { code: "UL", label: "UL", productPrefix: "UX", standardPrefix: "US", customPrefix: "UC", description: "Joe Green Wall Panel UL - Custom Hollow (N)" , dryWeightPerM2: 60.99},
  // Sample descriptions: staging tb_product_master.name for the UL family, XS variant terminology and the T Shape label.
  { code: "UL_WATERPROOF", label: "UL Waterproof", productPrefix: "UW", description: "Joe Green Wall Panel UL - Water Proofing" , dryWeightPerM2: 60.99},
  { code: "UL_L_SHAPE", label: "UL L Shape", productPrefix: "UL", description: "Joe Green Wall Panel UL - L Joint" , dryWeightPerM2: 60.99},
  { code: "UL_T_SHAPE", label: "UL T Shape", productPrefix: "UT", description: "Joe Green Wall Panel UL - T Shape" , dryWeightPerM2: 60.99},
  // Source: staging tb_bc_items.description for PG.
  { code: "G2R1", label: "G2R1 Lintel & Stiffener", productPrefix: "PG", description: "Joe Green Wall Panel - Lintel and Stiffener" , dryWeightPerM2: 156.82},
].map(row => ({ ...row, active: true }));

export const seededPanelTypeCodes = new Set(panelTypes.map(row => row.code));
