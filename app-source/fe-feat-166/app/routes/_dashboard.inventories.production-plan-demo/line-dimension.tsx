import { isPositiveInteger, type PlanningLine } from "~/lib/production-plan-demo-bundles";
import { formatPlanningCount as formatNumber } from "~/lib/production-planning-format";
import InfoHint from "./info-hint";

/** Keep saved dimensions separate from the current master values used for bundling. */
export default function LineDimension({ line }: {
  line: Pick<PlanningLine, "snapDisplaySpecification" | "thicknessMm" | "minPcsPerBundle" | "maxPcsPerBundle">;
}) {
  const validRange = isPositiveInteger(line.minPcsPerBundle)
    && isPositiveInteger(line.maxPcsPerBundle)
    && line.minPcsPerBundle <= line.maxPcsPerBundle;

  return <div className="ppd-line-dimension">
    <div>{line.snapDisplaySpecification?.trim() || "Unavailable"}</div>
    <dl className="ppd-line-metadata">
      <div><dt><InfoHint label="Current Thickness" title="Current Product Master thickness used for auto bundling and lane allocation.">Current Thickness</InfoHint></dt><dd>{isPositiveInteger(line.thicknessMm) ? `${formatNumber(line.thicknessMm)} mm` : "Unavailable"}</dd></div>
      <div><dt><InfoHint label="Bundle Range" title="Target minimum and maximum PCS per bundle. A smaller remainder is allowed.">Bundle Range</InfoHint></dt><dd>{validRange ? `${formatNumber(line.minPcsPerBundle)} - ${formatNumber(line.maxPcsPerBundle)} PCS` : "Unavailable"}</dd></div>
    </dl>
  </div>;
}
