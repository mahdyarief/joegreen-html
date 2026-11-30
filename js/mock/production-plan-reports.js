import { plannings, salesOrders, laneLifecycleDemo } from "./production-plannings.js";
export const validations = new Map();
const plan = plannings.find((p, i) => p.status === "PROCESSED" && i % 3 === 1);
if (plan) validations.set(`${plan.id}:${plan.lanes[0].id}`, { note: "Remaining production cancelled after review.", validatedAt: new Date().toISOString(), validatedBy: { id: 1, fullName: "Admin Joe Green" } });
// Seeded closed lanes release the same SO quantities as a newly validated lane.
if (plan) for (const source of plan.sources.filter(s => s.sourceType === "SO")) {
  const allocated = plan.poLines.filter(l => l.ProductionPlanningSourceId === source.id);
  const stocked = plan.bundles.filter(b => allocated.some(l => l.id === b.ProductionPlanningPoLineId) && ["IN_STOCK", "STOCK_OUT"].includes(b.status)).reduce((n,b) => n + b.piecesCount, 0);
  const gap = source.plannedQty - stocked, line = salesOrders.flatMap(o => o.lines).find(l => l.id === source.OrderItemId);
  if (line) { line.qtyRemainingToPlan += gap; line.qtyProductionPlanned -= gap; }
  plan.bundles.forEach(b => { b.validationLocked = true; if (!["IN_STOCK", "STOCK_OUT"].includes(b.status)) b.status = "INVALID"; });
}

const closedDemoLane = laneLifecycleDemo.lanes.find(lane => lane.laneCode === "L05");
validations.set(`${laneLifecycleDemo.id}:${closedDemoLane.id}`, {
  note: "Remaining non-Sales Order bundle cancelled after review.",
  validatedAt: laneLifecycleDemo.createdAt,
  validatedBy: { id: 1, fullName: "Admin Joe Green" },
});
