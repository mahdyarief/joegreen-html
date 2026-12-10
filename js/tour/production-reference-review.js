import { bcProductionPlanCode } from "../mock/bc-production-order-sample.js";
import { production } from "../mock/staging-data.js";
import { formatLaneLabel } from "../lib/lane-label.js";
import { formatPlanningMeters } from "../pages/inventories/planning-shared.js";

const plan = production.plannings.find(row => row.code === bcProductionPlanCode);
const source = plan?.sources.find(row => row.itemCodeSnapshot.endsWith("T45") && row.lengthMm === 4600);
const t45Lanes = plan?.lanes.filter(lane => plan.poLines.some(line => line.ProductionPlanningLaneId === lane.id &&
  line.ProductionPlanningSourceId === source?.id));
let packingIndex;

export const productionReferenceReview = {
  id: "production-reference-t45", no: "1.27", title: "Review a multi-customer shift using BC Production items",
  persona: "Planner", role: "Admin", app: "Web",
  goal: "Trace the T45 order split across two lanes and compare the shift's usage, metres and Packing List with the same plan.",
  start: () => `/inventories/production-planning/${plan.id}`,
  async setup({ api }) {
    const packing = await api.productionPlannings.packingList({
      date: plan.productionDueDate, shift: plan.shift, yardId: plan.YardConfigurationId,
    });
    packingIndex = packing.rows.findIndex(row => row.itemCode === source.itemCodeSnapshot && row.laneCode === t45Lanes[0].laneCode);
    if (packingIndex < 0) throw new Error("The Production reference T45 item is missing from the Packing List.");
  },
  steps: plan && source && t45Lanes.length > 1 ? [
    { target: "planning-cutting-list", text: "Open the Production List for this Production reference shift.",
      act: ["click"], done: { appear: "cutting-results" } },
    { target: "cutting-results", text: `Find ${source.itemCodeSnapshot} at ${source.lengthMm} mm on lanes ${t45Lanes.map(lane => formatLaneLabel(lane.laneCode, plan.yardCode)).join(" and ")}. Together they account for ${source.plannedQty} pieces for ${source.Customer.company}.` },
    { target: "cutting-plan-report", text: "Open Production Plan Report for the selected date, yard and shift.",
      act: ["click"], done: { appear: `plan-report-lane-${t45Lanes[0].laneCode}` } },
    { target: `plan-report-lane-${t45Lanes[0].laneCode}`,
      text: `The shift has ${formatPlanningMeters(plan.totalPanelLengthMm)} m planned. Open the first T45 lane to see its Sales Order and allocation.`,
      act: ["click"], done: { appear: "plan-report-lane-close" } },
    { target: "plan-report-lane-close", text: "Close the lane after checking its Sales Order, pieces and metres.",
      act: ["click"], done: { event: "plan-report:lane-closed" } },
    { target: "plan-report-cutting-list", text: "Return to the same Production List slot.",
      act: ["click"], done: { appear: "cutting-results" } },
    { target: "planning-view-packing", text: "Open Packing List to trace the allocation to its bundle QR codes.",
      act: ["click"], done: { appear: "packing-results" } },
    { target: () => `packing-view-bundles-${packingIndex}`,
      text: "Expand the 4,600 mm T45 row for the first lane and verify the bundle codes, customer and Sales Order.",
      act: ["click"], done: { event: "packing:bundles-expanded" } },
  ] : [],
};
