import { BC_INTEGRATION_RUN } from "../../../constants/AppConstants";
import { badRequest, notFound } from "../../../helpers/ErrorHelper";
import { validate } from "../../../helpers/ZodHelper";
import {
    BcIntegrationLogParamsDto,
    BcIntegrationLogParamsSchema,
} from "../../../schemas/BcIntegrationSchema";
import { retryBcSoStagingUseCase } from "../../order";
import { retryBcProductionEntryUseCase } from "../../stockMovement";
import { enqueueBcBsoPullSyncUseCase } from "../bso/EnqueueBcBsoPullSyncUseCase";
import { enqueueBcCustomerImportUseCase } from "../customer/EnqueueBcCustomerImportUseCase";
import { enqueueBcCustomerPullSyncUseCase } from "../customer/EnqueueBcCustomerPullSyncUseCase";
import { enqueueBcItemImportUseCase } from "../item/EnqueueBcItemImportUseCase";
import { enqueueBcItemPullSyncUseCase } from "../item/EnqueueBcItemPullSyncUseCase";
import { enqueueBcResourceSyncUseCase } from "../resource/EnqueueBcResourceSyncUseCase";
import {
    getRetryAvailability,
    loadBcIntegrationRunById,
} from "./BcIntegrationLogCenterHelpers";

export type RetryBcIntegrationLogResult = {
    originalRunId: string;
    retry: unknown;
};

/**
 * Read a retry context array from the original run.
 *
 * Manual import retry needs the original selected Customer/Item Nos; if that
 * context is missing, retrying would silently run the wrong scope.
 */
function assertStringArray(value: unknown, errorKey: string): string[] {
    if (
        !Array.isArray(value) ||
        value.some((item) => typeof item !== "string" || !item.trim())
    ) {
        throw badRequest(errorKey);
    }

    return value.map((item) => item.trim()).filter(Boolean);
}

export class RetryBcIntegrationLogUseCase {
    /**
     * Retry a supported failed Log Center run by routing it back to its source flow.
     */
    async execute(params: {
        routeParams: unknown;
        triggeredByAccountId: string;
    }): Promise<RetryBcIntegrationLogResult> {
        // Step 1: load the original run and re-check retry eligibility server-side.
        const dto = validate(
            BcIntegrationLogParamsSchema,
            params.routeParams,
        ) as BcIntegrationLogParamsDto;
        const run = await loadBcIntegrationRunById(dto.runId);
        if (!run) {
            throw notFound("BcIntegrationRunNotFound");
        }

        const availability = getRetryAvailability(run);
        if (!availability.canRetry) {
            throw badRequest("BcIntegrationRunRetryNotAvailable");
        }

        // Step 2: Delegate the pull retry to its domain and return its queue operation
        // alongside the original failed run ID.
        if (run.action === BC_INTEGRATION_RUN.ACTION.PULL) {
            if (run.domain === BC_INTEGRATION_RUN.DOMAIN.CUSTOMER) {
                return {
                    originalRunId: String(run.id),
                    retry: await enqueueBcCustomerPullSyncUseCase.execute({
                        triggeredByAccountId: params.triggeredByAccountId,
                    }),
                };
            }

            if (run.domain === BC_INTEGRATION_RUN.DOMAIN.ITEM) {
                return {
                    originalRunId: String(run.id),
                    retry: await enqueueBcItemPullSyncUseCase.execute({
                        triggeredByAccountId: params.triggeredByAccountId,
                    }),
                };
            }

            if (run.domain === BC_INTEGRATION_RUN.DOMAIN.BLANKET_SALES_ORDER) {
                return {
                    originalRunId: String(run.id),
                    retry: await enqueueBcBsoPullSyncUseCase.execute({
                        triggeredByAccountId: params.triggeredByAccountId,
                    }),
                };
            }

            if (run.domain === BC_INTEGRATION_RUN.DOMAIN.PRODUCTION_ORDER) {
                throw badRequest("BcProdOrderPullDisabled");
            }

            // Resource retries can reuse an active operation. New runs record the original run ID.
            if (run.domain === BC_INTEGRATION_RUN.DOMAIN.RESOURCE) {
                return {
                    originalRunId: String(run.id),
                    retry: await enqueueBcResourceSyncUseCase.execute({
                        triggeredByAccountId: params.triggeredByAccountId,
                        triggerType: "RETRY",
                        retryOfRunId: String(run.id),
                    }),
                };
            }
        }

        // Step 3: manual import retry must preserve the original selected records.
        if (
            run.action === BC_INTEGRATION_RUN.ACTION.IMPORT &&
            run.domain === BC_INTEGRATION_RUN.DOMAIN.CUSTOMER
        ) {
            const customerNos = assertStringArray(
                run.context?.customerNos,
                "BcIntegrationRunRetryContextMissing",
            );
            return {
                originalRunId: String(run.id),
                retry: await enqueueBcCustomerImportUseCase.execute({
                    data: { customerNos },
                    triggeredByAccountId: params.triggeredByAccountId,
                }),
            };
        }

        if (
            run.action === BC_INTEGRATION_RUN.ACTION.IMPORT &&
            run.domain === BC_INTEGRATION_RUN.DOMAIN.ITEM
        ) {
            const itemNos = assertStringArray(
                run.context?.itemNos,
                "BcIntegrationRunRetryContextMissing",
            );
            return {
                originalRunId: String(run.id),
                retry: await enqueueBcItemImportUseCase.execute({
                    data: { itemNos },
                    triggeredByAccountId: params.triggeredByAccountId,
                }),
            };
        }

        // Step 4: SO staging retry delegates to the order outbox retry use case,
        // which resets retryable state and enqueues the push job.
        if (
            run.action === BC_INTEGRATION_RUN.ACTION.PUSH &&
            run.domain === BC_INTEGRATION_RUN.DOMAIN.SO_STAGING
        ) {
            if (!run.sourceId) {
                throw badRequest("BcIntegrationRunRetryContextMissing");
            }

            return {
                originalRunId: String(run.id),
                retry: await retryBcSoStagingUseCase.execute({
                    orderId: run.sourceId,
                }),
            };
        }

        if (
            run.action === BC_INTEGRATION_RUN.ACTION.PUSH &&
            run.domain === BC_INTEGRATION_RUN.DOMAIN.PRODUCTION_ENTRY
        ) {
            if (!run.sourceId) {
                throw badRequest("BcIntegrationRunRetryContextMissing");
            }

            return {
                originalRunId: String(run.id),
                retry: await retryBcProductionEntryUseCase.execute({
                    stockMovementId: run.sourceId,
                }),
            };
        }

        throw badRequest("BcIntegrationRunRetryNotAvailable");
    }
}

export const retryBcIntegrationLogUseCase = new RetryBcIntegrationLogUseCase();
