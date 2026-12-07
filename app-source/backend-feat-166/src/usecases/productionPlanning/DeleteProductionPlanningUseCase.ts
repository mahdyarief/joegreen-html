import { Transaction } from "sequelize";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import {
    conflictErrorWithParams,
    entityNotFound,
} from "../../helpers/ErrorHelper";
import {
    PlanningParamsSchema,
    DeleteProductionPlanningQuerySchema,
} from "../../schemas/ProductionPlanningSchema";
import { PLANNING_ERROR_CODE } from "../../constants/ProductionPlanningErrorConstants";
import {
    requirePlanningInternalActor,
    PlanningReadActor,
} from "./PlanningReadAccess";
import {
    readPlanningChildIds,
    deletePlanningChildren,
} from "./PlanningWriteGraph";

export class DeleteProductionPlanningUseCase {
    /** Delete only the expected Draft revision under its header lock, removing owned children first. */
    async execute(
        params: unknown,
        query: unknown,
        actor?: PlanningReadActor,
    ): Promise<void> {
        const { id } = validateAllOrThrow(PlanningParamsSchema, params);
        const { version } = validateAllOrThrow(
            DeleteProductionPlanningQuerySchema,
            query,
        );
        requirePlanningInternalActor(actor);
        await DB_PRIMARY.sequelize.transaction(
            async (transaction: Transaction) => {
                const header = await DB_PRIMARY.ProductionPlanning.findByPk(
                    id,
                    {
                        attributes: ["id", "version", "status"],
                        transaction,
                        lock: transaction.LOCK.UPDATE,
                    },
                );
                if (!header) throw entityNotFound("ProductionPlanning");
                if (header.version !== version || header.status !== "DRAFT") {
                    throw {
                        ...conflictErrorWithParams(
                            header.status === "DRAFT"
                                ? "PlanningChanged"
                                : "PlanningNotDraft",
                            {},
                        ),
                        code:
                            header.status === "DRAFT"
                                ? PLANNING_ERROR_CODE.CHANGED
                                : PLANNING_ERROR_CODE.NOT_DRAFT,
                    };
                }
                const owned = await readPlanningChildIds(id, transaction);
                await deletePlanningChildren(id, owned, transaction);
                await header.destroy({ transaction });
            },
        );
    }
}
export const deleteProductionPlanningUseCase =
    new DeleteProductionPlanningUseCase();
