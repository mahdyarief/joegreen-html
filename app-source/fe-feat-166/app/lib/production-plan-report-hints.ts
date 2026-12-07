/** Shared user-facing explanations for Report List, Overview and Lane details. */
export const reportHints = {
  soCount: "Number of Sales Orders included in this plan. Each Sales Order is counted once.",
  planned: "Total bundles originally planned, including Extra. This total stays the same after Lane validation.",
  stockIn: "Bundles stocked in at least once. Stocking a bundle out does not reduce this count, and stocking it in again does not add another count.",
  gap: "Planned bundles that have not been stocked in. This gap stays visible after Lane validation.",
  percentage: "Stock-In Bundles divided by Planned Bundles, shown as a percentage. This measures progress, not current stock.",
  closedLanes: "Lanes where all bundles have reached Stock In, or the remaining gap has been validated, out of all Lanes in this plan. Validation blocks further Stock In; completed Lanes may still receive re-IN after Stock Out.",
  status: "On Checking: one or more Lanes are still open. Full Stock-In: every Lane is fully stocked in. Partial Stock-In: all Lanes are closed, with a recorded gap in at least one Lane.",
  laneStatus: "On Checking: this Lane is still open. Completed: all planned bundles have been stocked in. Not Completed: the remaining gap has been validated and the Lane is closed.",
  returned: "PCS released back to the Sales Order for planning again after Lane validation. A dash means this has not been validated or the source has no Sales Order.",
  validate: "Close this Lane with its remaining gap. Any gap assigned to a Sales Order becomes available for planning again.",
  noStockIn: "Stock in at least one bundle before validating this Lane.",
};
