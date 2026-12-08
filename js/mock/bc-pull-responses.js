// Mock only: a walkthrough can stage upstream data for one ordinary BC pull.
export const stagedBcPulls = new Map();

// Mock only: staging tb_bc_items.PC20040042000700F45, used as the new arrival in Journey 0.8.
export const rearRecoveryItem = {
  no: "PC20040042000700F45", description: "Joe Green Wall Panel - Custom Hollow (W)",
  description2: "200mm x 40mm (Dia) x 04 x 200mm x 0700mm x F", baseUOM: "M2",
  thickness: 200, diameter: 40, hollow: 4, width: 200, length: 700, wiredNonWired: "Wired", kgPerM2: 409.17405,
  panel: null, localStatus: { status: "NEW", productMasterId: null, itemId: null },
};
