import { Transaction, UniqueConstraintError } from "sequelize";
import { v7 as uuidv7 } from "uuid";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { validationError } from "../../helpers/ErrorHelper";
import { langHelper } from "../../helpers/LangHelper";
import {
    CreateProductionPlanningSchema,
    PlanningProcessHeadersSchema,
} from "../../schemas/ProductionPlanningSchema";
import type { PlanningMutationResult } from "../../types/ProductionPlanningContracts";
import { PRODUCTION_PLANNING as P } from "../../constants/ProductionPlanningConstants";
import {
    requirePlanningInternalActor,
    PlanningReadActor,
} from "./PlanningReadAccess";
import { planningRequestHash } from "./PlanningCanonical";
import { planningHeaderNumbering } from "./PlanningSequence";
import { captureInventoryNumbering } from "./PlanningInventoryNumbering";
import {
    discoverPlanningParents,
    preparePlanningWrite,
} from "./PlanningWritePreparation";
import {
    persistPlanningWrite,
    replay,
    keyConflict,
} from "./PlanningWritePersistence";

export class CreateProductionPlanningUseCase {
    /**
     * Save a complete Draft or Process a new local planning atomically.
     * Resolve committed replay before current eligibility checks and again after a
     * losing transaction rolls back; a retry must not consume quantities or numbers twice.
     */
    async execute(input: {
        body: unknown;
        headers: unknown;
        actorId: string;
        actor: PlanningReadActor;
    }): Promise<PlanningMutationResult> {
        const body = validateAllOrThrow(
            CreateProductionPlanningSchema,
            input.body,
        );
        const headers = validateAllOrThrow(
            PlanningProcessHeadersSchema,
            input.headers,
        );
        requirePlanningInternalActor(input.actor);
        const process = body.status === P.STATUS.PROCESSED;
        if (process && !headers["idempotency-key"]) {
            const message = langHelper.t("PlanningProcessKeyRequired");
            throw validationError(message, [
                { path: "headers.idempotency-key", message },
            ]);
        }
        const key = process ? headers["idempotency-key"]!.toLowerCase() : null;
        const hash = process ? planningRequestHash(body) : null;
        // Step 1: check replay using submitted content before discovering mutable dependencies.
        if (key) {
            const result = await replay(key, hash!);
            if (result) return result;
        }
        try {
            const context = captureInventoryNumbering();
            // Step 2: discover bindings outside the transaction, then validate and persist under locks.
            const discovery = await discoverPlanningParents(body);
            const numbering = planningHeaderNumbering(context.instant);
            return await DB_PRIMARY.sequelize.transaction(
                async (transaction: Transaction) => {
                    const id = uuidv7();
                    const graph = await preparePlanningWrite(
                        body,
                        discovery,
                        id,
                        transaction,
                    );
                    return persistPlanningWrite(
                        body,
                        graph,
                        id,
                        transaction,
                        input.actor,
                        key,
                        hash,
                        numbering,
                        undefined,
                        undefined,
                        context,
                    );
                },
            );
        } catch (error) {
            // A concurrent winner may have committed before this attempt hit a current-data or unique-key failure.
            if (key) {
                const result = await replay(key, hash!);
                if (result) return result;
            }
            if (
                error instanceof UniqueConstraintError &&
                key &&
                error.errors.some((e) => e.path === "processIdempotencyKey")
            )
                throw keyConflict();
            throw error;
        }
    }
}
export const createProductionPlanningUseCase =
    new CreateProductionPlanningUseCase();
