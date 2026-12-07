import { Transaction } from "sequelize";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { notFound } from "../../helpers/ErrorHelper";
import {
    PlanningParamsSchema,
    PlanningUpdateSubmissionSchema,
} from "../../schemas/ProductionPlanningSchema";
import {
    requirePlanningInternalActor,
    PlanningReadActor,
} from "./PlanningReadAccess";
import { planningRequestHash } from "./PlanningCanonical";
import {
    discoverPlanningParents,
    preparePlanningWrite,
} from "./PlanningWritePreparation";
import { persistPlanningWrite, replay } from "./PlanningWritePersistence";
import { readSavedPlanningGraph } from "./PlanningWriteGraph";
import { captureInventoryNumbering } from "./PlanningInventoryNumbering";
import {
    planningChanged,
    planningNotDraft,
    inconsistentPlanning,
} from "./PlanningSavedRead";

export class UpdateProductionPlanningUseCase {
    /**
     * Replace a Draft form or Process it using the expected revision and one transaction.
     * Preserve header identity/creator and equivalent children. Process replay precedes
     * stale/non-Draft checks so a completed retry returns its original result.
     */
    async execute(input: {
        params: unknown;
        body: unknown;
        headers: unknown;
        actor: PlanningReadActor;
    }) {
        const params = validateAllOrThrow(PlanningParamsSchema, input.params);
        const id = params.id.toLowerCase();
        const { body, headers } = validateAllOrThrow(
            PlanningUpdateSubmissionSchema,
            input,
        );
        requirePlanningInternalActor(input.actor);
        const key =
            body.status === "PROCESSED"
                ? headers["idempotency-key"]!.toLowerCase()
                : null;
        const hash = key ? planningRequestHash(body, id) : null;
        if (key) {
            const found = await replay(key, hash!);
            if (found) return found;
        }
        try {
            const context = captureInventoryNumbering();
            // Resolve input bindings before taking locks, but report target state before reference business errors.
            const discovery = await discoverPlanningParents(body).then(
                (value) => ({ value, error: null }),
                (error: unknown) => {
                    const failure = error as {
                        isApiError?: boolean;
                        num?: number;
                    } | null;
                    if (
                        !failure?.isApiError ||
                        (failure.num !== 400 && failure.num !== 404)
                    )
                        throw error;
                    return { value: null, error };
                },
            );
            return await DB_PRIMARY.sequelize.transaction(
                async (transaction: Transaction) => {
                    // Step 1: serialize Draft mutations and reject stale or immutable targets.
                    const header = await DB_PRIMARY.ProductionPlanning.findByPk(
                        id,
                        { transaction, lock: transaction.LOCK.UPDATE },
                    );
                    if (!header) throw notFound();
                    if (header.status !== "DRAFT") throw planningNotDraft();
                    if (header.version !== body.version)
                        throw planningChanged();
                    if (header.version >= 4294967295)
                        throw inconsistentPlanning();
                    if (!discovery.value) throw discovery.error;
                    // Header ownership makes these child reads stable. They never replace current master validation.
                    const saved = await readSavedPlanningGraph(id, transaction);
                    const oldYard = await DB_PRIMARY.YardConfiguration.findByPk(
                        header.YardConfigurationId,
                        {
                            attributes: ["YardCandidateId"],
                            transaction,
                        },
                    );
                    if (!oldYard) throw inconsistentPlanning();
                    // Step 2: lock old/new dependencies before any child replacement or number reservation.
                    const graph = await preparePlanningWrite(
                        body,
                        discovery.value,
                        id,
                        transaction,
                        {
                            saved,
                            yardId: header.YardConfigurationId,
                            candidateId: oldYard.YardCandidateId,
                        },
                    );
                    // Step 3: persist the graph, revision and SO increments; the enclosing transaction commits them.
                    return persistPlanningWrite(
                        body,
                        graph,
                        id,
                        transaction,
                        input.actor,
                        key,
                        hash,
                        undefined,
                        header,
                        saved,
                        context,
                    );
                },
            );
        } catch (error) {
            // The winner may have changed version/status/remaining before a duplicate attempt acquires locks.
            if (key) {
                const found = await replay(key, hash!);
                if (found) return found;
            }
            throw error;
        }
    }
}
export const updateProductionPlanningUseCase =
    new UpdateProductionPlanningUseCase();
