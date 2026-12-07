import { badRequest } from '../../../helpers/ErrorHelper'

/** Trusted Project header reused by create/update; never supplied as a user-selected BSO. */
export type OrderProjectBsoHeaderSnapshot = {
    id: string
    bcBlanketOrderNo: string | null
    BcBlanketSalesOrderId: string | null
}

/**
 * Validate the already-loaded Project header without querying or selecting BSO lines.
 * Item-level mappings are resolved from current synchronized data at admin confirm.
 *
 * @param projectId Project scope established by the caller's access checks.
 * @param project Trusted database row returned by project validation, not request data.
 * @returns Required BSO references for the order header only.
 * @throws HTTP 400 when the Project identity or either BSO reference is invalid.
 */
export function resolveOrderProjectBsoHeader(
    projectId: string,
    project: OrderProjectBsoHeaderSnapshot
): { BcBlanketSalesOrderId: string; bcBlanketOrderNo: string } {
    if (project.id.toLowerCase() !== projectId.toLowerCase() || !project.BcBlanketSalesOrderId || !project.bcBlanketOrderNo) {
        throw badRequest('OrderProjectBsoRequired')
    }

    return {
        BcBlanketSalesOrderId: project.BcBlanketSalesOrderId,
        bcBlanketOrderNo: project.bcBlanketOrderNo,
    }
}
