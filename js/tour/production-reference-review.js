import { bcProductionPlanCode } from "../mock/bc-production-order-sample.js";
import { production } from "../mock/staging-data.js";
import { formatLaneLabel } from "../lib/lane-label.js";
import { formatPlanningMeters } from "../pages/inventories/planning-shared.js";

const plan = production.plannings.find(row => row.code === bcProductionPlanCode);
const source = plan?.sources.find(row => row.itemCodeSnapshot.endsWith("T45") && row.lengthMm === 4600);
const t45Lanes = plan?.lanes.filter(lane => plan.poLines.some(line => line.ProductionPlanningLaneId === lane.id &&
  line.ProductionPlanningSourceId === source?.id));
export const productionReferenceReview = {
  id: "production-reference-t45", no: "1.27", title: "Review a multi-customer shift using BC Production items",
  persona: "Planner", role: "Admin", app: "Web",
  goal: "Trace the T45 order across the Production List, plan report, and bundle QR codes.",
  start: () => `/inventories/production-planning/${plan.id}`,
  steps: plan && source && t45Lanes.length > 1 ? [
    { target: "planning-cutting-list", text: "Open the Production List for this Production reference shift.",
      act: ["click"], done: { appear: "cutting-results" } },
    { target: "cutting-results", text: `Find the ${source.lengthMm} mm panels on lanes ${t45Lanes.map(lane => formatLaneLabel(lane.laneCode, plan.yardCode)).join(" and ")}. Together they account for ${source.plannedQty} pieces for ${source.Customer.company}.` },
    { target: "cutting-plan-report", text: "Open Production Plan Report for the selected date, yard and shift.",
      act: ["click"], done: { appear: `plan-report-lane-${t45Lanes[0].laneCode}` } },
    { target: `plan-report-lane-${t45Lanes[0].laneCode}`,
      text: `The shift has ${formatPlanningMeters(plan.totalPanelLengthMm)} m planned. Open the first T45 lane to see its Sales Order and allocation.`,
      act: ["click"], done: { appear: "plan-report-lane-close" } },
    { target: "plan-report-lane-close", text: "Close the lane after checking its Sales Order, pieces and metres.",
      act: ["click"], done: { event: "plan-report:lane-closed" } },
    { target: `plan-report-plan-${plan.id}-${t45Lanes[0].laneCode}`, text: "Open the processed plan for the first T45 lane.",
      act: ["click"], done: { appear: "planning-detail-tab-bundles" } },
    { target: "planning-detail-tab-bundles", text: "Open Bundles to trace the allocation to its QR codes.",
      act: ["click"], done: { appear: "planning-bundle-results" } },
    { target: "planning-bundle-results",
      text: `Verify the bundle codes and Sales Order for item ${source.itemCodeSnapshot}, including its lane and pieces.` },
  ] : [],
};
