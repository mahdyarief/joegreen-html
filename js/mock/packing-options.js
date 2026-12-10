// Packing options for special bundle packing (client list via user, 2026-12-10, workflow/feedback/wa-feedback#2.md).
// Production Planning offers the active ones; every plan line takes one (no Standard).
export const packingOptions = ["2+2 per bundle", "2pcs per bundle", "3+3 per bundle", "4+4 per bundle"]
  .map((label, index) => ({ id: index + 1, label, active: true }));
