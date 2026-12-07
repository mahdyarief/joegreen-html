import { createPlanningReadGraph } from "./productionPlanning";
import { QueryTypes } from "sequelize";

/** Reader-only operational fixture. This does not execute Process, move stock or publish artifacts. */
export async function createPlanningInventoryReadGraph(input: {
    yardId: string;
    actorId: string;
    productId: string;
    resourceId: string;
    ItemId: string;
    bundleCounterStart?: number;
}) {
    const graph = await createPlanningReadGraph(
        input.yardId,
        input.actorId,
        input.productId,
        input.resourceId,
        "PROCESSED",
    );
    await graph.source.update({ ItemId: input.ItemId });
    await graph.header.update({ reportStatus: "ON_CHECKING" });
    await graph.lane.update({
        plannedBundles: 2,
        plannedPcs: 8,
        reportStatus: "ON_CHECKING",
        exportStatus: "PENDING",
    });
    await graph.line.update({ plannedBundles: 2 });
    const replacements: Record<string, string | string[]> = {
        ids: graph.bundles.map((bundle) => bundle.id),
    };
    const cases = graph.bundles.map((bundle, i) => {
        const code = `${graph.source.itemCodeSnapshot}-${(input.bundleCounterStart ?? 1000) + i}-261125`;
        replacements["id" + i] = bundle.id;
        replacements["code" + i] = code;
        bundle.setDataValue("bundleCode", code);
        bundle.setDataValue("status", "QR_GENERATED");
        return `WHEN :id${i} THEN :code${i}`;
    });
    await DB_PRIMARY.sequelize.query(
        `UPDATE tb_production_planning_bundle SET bundleCode = CASE id ${cases.join(" ")} END, status = 'QR_GENERATED' WHERE id IN (:ids)`,
        { replacements, type: QueryTypes.UPDATE },
    );
    return graph;
}
