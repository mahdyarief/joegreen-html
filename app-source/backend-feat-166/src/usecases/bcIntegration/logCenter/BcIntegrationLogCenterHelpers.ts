import { QueryTypes } from "sequelize";

import { BC_INTEGRATION_RUN } from "../../../constants/AppConstants";
import { BcIntegrationLogListQueryDto } from "../../../schemas/BcIntegrationSchema";

export const BC_LOG_CENTER_STALE_PENDING_MINUTES = 60;
export const BC_LOG_CENTER_DETAIL_LIMIT = 200;

export type BcIntegrationRunRow = {
    id: number;
    direction: string;
    domain: string;
    action: string;
    triggerType: string;
    status: string;
    sourceType: string | null;
    sourceId: string | null;
    referenceType: string | null;
    referenceId: string | null;
    queueName: string | null;
    queueJobId: string | null;
    startedAt: Date | null;
    finishedAt: Date | null;
    totalCount: number;
    successCount: number;
    failedCount: number;
    skippedCount: number;
    retryable: boolean;
    retryCount: number;
    lastErrorCode: string | null;
    lastErrorMessage: string | null;
    context: Record<string, unknown> | null;
    createdBy: string | null;
    createdAt: Date;
    updatedAt: Date;
};

export type BcIntegrationLogDisplayStatus =
    | "PENDING"
    | "PROCESSING"
    | "SUCCESS"
    | "PARTIAL_SUCCESS"
    | "FAILED"
    | "RETRY_SCHEDULED"
    | "CANCELLED"
    | "STALE";

export type BcIntegrationLogActionAvailability = {
    canRetry: boolean;
    retryDisabledReason: string | null;
};

export type BcIntegrationLogListItem = {
    id: string;
    direction: string;
    directionLabel: string;
    domain: string;
    domainLabel: string;
    action: string;
    actionLabel: string;
    activityLabel: string;
    triggerType: string;
    triggerTypeLabel: string;
    status: string;
    statusLabel: string;
    displayStatus: BcIntegrationLogDisplayStatus;
    displayStatusLabel: string;
    sourceType: string | null;
    sourceId: string | null;
    referenceType: string | null;
    referenceId: string | null;
    queueName: string | null;
    queueJobId: string | null;
    totalCount: number;
    successCount: number;
    failedCount: number;
    skippedCount: number;
    retryable: boolean;
    retryCount: number;
    lastErrorCode: string | null;
    lastErrorMessage: string | null;
    startedAt: Date | null;
    finishedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    actions: BcIntegrationLogActionAvailability;
};

export type BcIntegrationLogWhereBuildResult = {
    whereSql: string;
    replacements: Record<string, unknown>;
};

const DIRECTION_LABELS: Record<string, string> = {
    [BC_INTEGRATION_RUN.DIRECTION.BC_TO_EORDERING]: "BC to E-Ordering",
    [BC_INTEGRATION_RUN.DIRECTION.EORDERING_TO_BC]: "E-Ordering to BC",
};

const DOMAIN_LABELS: Record<string, string> = {
    [BC_INTEGRATION_RUN.DOMAIN.CUSTOMER]: "Customer",
    [BC_INTEGRATION_RUN.DOMAIN.ITEM]: "Product",
    [BC_INTEGRATION_RUN.DOMAIN.BLANKET_SALES_ORDER]: "Blanket Sales Order",
    [BC_INTEGRATION_RUN.DOMAIN.PRODUCTION_ORDER]: "Production Order",
    [BC_INTEGRATION_RUN.DOMAIN.RESOURCE]: "Resource",
    [BC_INTEGRATION_RUN.DOMAIN.INVENTORY_BALANCE]: "Inventory Balance",
    [BC_INTEGRATION_RUN.DOMAIN.SO_STAGING]: "Sales Order",
    [BC_INTEGRATION_RUN.DOMAIN.PRODUCTION_ENTRY]: "Production Output",
    [BC_INTEGRATION_RUN.DOMAIN.SYSTEM]: "System",
};

const ACTION_LABELS: Record<string, string> = {
    [BC_INTEGRATION_RUN.ACTION.PULL]: "Pull",
    [BC_INTEGRATION_RUN.ACTION.IMPORT]: "Import",
    [BC_INTEGRATION_RUN.ACTION.PUSH]: "Push",
};

const TRIGGER_TYPE_LABELS: Record<string, string> = {
    [BC_INTEGRATION_RUN.TRIGGER_TYPE.MANUAL]: "Manual",
    [BC_INTEGRATION_RUN.TRIGGER_TYPE.SCHEDULED]: "Scheduled",
    [BC_INTEGRATION_RUN.TRIGGER_TYPE.EVENT]: "System Event",
    [BC_INTEGRATION_RUN.TRIGGER_TYPE.RETRY]: "Retry",
};

const STATUS_LABELS: Record<string, string> = {
    [BC_INTEGRATION_RUN.STATUS.PENDING]: "Waiting",
    [BC_INTEGRATION_RUN.STATUS.PROCESSING]: "Processing",
    [BC_INTEGRATION_RUN.STATUS.SUCCESS]: "Success",
    [BC_INTEGRATION_RUN.STATUS.PARTIAL_SUCCESS]: "Partially Successful",
    [BC_INTEGRATION_RUN.STATUS.FAILED]: "Failed",
    [BC_INTEGRATION_RUN.STATUS.RETRY_SCHEDULED]: "Retry Scheduled",
    [BC_INTEGRATION_RUN.STATUS.CANCELLED]: "Skipped",
    STALE: "Needs Attention",
};

/**
 * Build a parameterized WHERE clause shared by list and summary endpoints.
 *
 * Keeping this in one helper prevents filter drift between the table and the
 * summary cards while still letting each use case run its own lightweight query.
 */
export function buildBcIntegrationLogWhere(
    dto: BcIntegrationLogListQueryDto,
    alias = "r",
): BcIntegrationLogWhereBuildResult {
    const clauses: string[] = [];
    const replacements: Record<string, unknown> = {};

    if (dto.direction) {
        clauses.push(`${alias}.direction = :direction`);
        replacements.direction = dto.direction;
    }
    if (dto.domain) {
        clauses.push(`${alias}.domain = :domain`);
        replacements.domain = dto.domain;
    }
    if (dto.action) {
        clauses.push(`${alias}.action = :action`);
        replacements.action = dto.action;
    }
    if (dto.status) {
        clauses.push(`${alias}.status = :status`);
        replacements.status = dto.status;
    }
    if (dto.triggerType) {
        clauses.push(`${alias}.triggerType = :triggerType`);
        replacements.triggerType = dto.triggerType;
    }
    if (dto.retryable !== undefined) {
        clauses.push(`${alias}.retryable = :retryable`);
        replacements.retryable = dto.retryable;
    }
    if (dto.createdFrom) {
        clauses.push(`${alias}.createdAt >= :createdFrom`);
        replacements.createdFrom = dto.createdFrom;
    }
    if (dto.createdTo) {
        clauses.push(`${alias}.createdAt <= :createdTo`);
        replacements.createdTo = dto.createdTo;
    }
    if (dto.search) {
        const searchField =
            dto.searchField || BC_INTEGRATION_RUN.SEARCH_FIELD.ALL;

        switch (searchField) {
            case BC_INTEGRATION_RUN.SEARCH_FIELD.RUN_ID:
                if (/^\d+$/.test(dto.search)) {
                    clauses.push(`${alias}.id = :searchExact`);
                    replacements.searchExact = dto.search;
                } else {
                    clauses.push("1 = 0");
                }
                break;
            case BC_INTEGRATION_RUN.SEARCH_FIELD.SOURCE_ID:
                clauses.push(`${alias}.sourceId LIKE :searchPrefix`);
                replacements.searchPrefix = `${dto.search}%`;
                break;
            case BC_INTEGRATION_RUN.SEARCH_FIELD.REFERENCE_ID:
                clauses.push(`${alias}.referenceId LIKE :searchPrefix`);
                replacements.searchPrefix = `${dto.search}%`;
                break;
            case BC_INTEGRATION_RUN.SEARCH_FIELD.QUEUE_JOB_ID:
                clauses.push(`${alias}.queueJobId LIKE :searchContains`);
                replacements.searchContains = `%${dto.search}%`;
                break;
            case BC_INTEGRATION_RUN.SEARCH_FIELD.ERROR:
                clauses.push(`(
                    ${alias}.lastErrorCode LIKE :searchContains
                    OR ${alias}.lastErrorMessage LIKE :searchContains
                )`);
                replacements.searchContains = `%${dto.search}%`;
                break;
            case BC_INTEGRATION_RUN.SEARCH_FIELD.ALL:
            default:
                // Keep broad search backward compatible for existing bookmarks and clients.
                clauses.push(`(
                    CAST(${alias}.id AS CHAR) = :searchExact
                    OR ${alias}.sourceId LIKE :searchContains
                    OR ${alias}.referenceId LIKE :searchContains
                    OR ${alias}.queueJobId LIKE :searchContains
                    OR ${alias}.lastErrorCode LIKE :searchContains
                    OR ${alias}.lastErrorMessage LIKE :searchContains
                )`);
                replacements.searchExact = dto.search;
                replacements.searchContains = `%${dto.search}%`;
        }
    }

    return {
        whereSql: clauses.length
            ? `WHERE ${clauses.join("\n          AND ")}`
            : "",
        replacements,
    };
}

/** Load one run header by id without joining detail tables. */
export async function loadBcIntegrationRunById(
    runId: number,
): Promise<BcIntegrationRunRow | null> {
    const { sequelize } = DB_PRIMARY;
    const rows = await sequelize.query<BcIntegrationRunRow>(
        `
        SELECT *
        FROM tb_bc_integration_runs
        WHERE id = :runId
        LIMIT 1
        `,
        {
            replacements: { runId },
            type: QueryTypes.SELECT,
        },
    );

    return rows[0] || null;
}

/**
 * Derive the admin display status.
 *
 * STALE is not persisted; it flags old pending/processing runs that may have
 * been orphaned by worker downtime or a crashed queue process.
 */
export function getDisplayStatus(
    row: BcIntegrationRunRow,
): BcIntegrationLogDisplayStatus {
    const activeStatuses = [
        BC_INTEGRATION_RUN.STATUS.PENDING,
        BC_INTEGRATION_RUN.STATUS.PROCESSING,
    ];
    if (!activeStatuses.includes(row.status as any)) {
        return row.status as BcIntegrationLogDisplayStatus;
    }

    const ageMs =
        Date.now() - new Date(row.updatedAt || row.createdAt).getTime();
    const staleMs = BC_LOG_CENTER_STALE_PENDING_MINUTES * 60 * 1000;
    return ageMs >= staleMs
        ? "STALE"
        : (row.status as BcIntegrationLogDisplayStatus);
}

/**
 * Decide whether Log Center can expose a retry action for this run.
 */
export function getRetryAvailability(
    row: BcIntegrationRunRow,
): BcIntegrationLogActionAvailability {
    const retryableStatuses = [
        BC_INTEGRATION_RUN.STATUS.FAILED,
        BC_INTEGRATION_RUN.STATUS.RETRY_SCHEDULED,
    ];

    if (!retryableStatuses.includes(row.status as any)) {
        return {
            canRetry: false,
            retryDisabledReason:
                "Retry is available only for failed or retry-scheduled events.",
        };
    }

    if (!row.retryable) {
        return {
            canRetry: false,
            retryDisabledReason: "This event is not retryable.",
        };
    }

    if (
        row.action === BC_INTEGRATION_RUN.ACTION.PULL &&
        row.domain === BC_INTEGRATION_RUN.DOMAIN.PRODUCTION_ORDER
    ) {
        return {
            canRetry: false,
            retryDisabledReason: "Full Production Order pull is disabled.",
        };
    }

    if (row.status === BC_INTEGRATION_RUN.STATUS.PARTIAL_SUCCESS) {
        return {
            canRetry: false,
            retryDisabledReason:
                "Partial success retry is not supported in the MVP.",
        };
    }

    if (
        row.action === BC_INTEGRATION_RUN.ACTION.IMPORT &&
        row.domain === BC_INTEGRATION_RUN.DOMAIN.CUSTOMER &&
        !Array.isArray(row.context?.customerNos)
    ) {
        return {
            canRetry: false,
            retryDisabledReason:
                "Selected customer numbers are not available for retry.",
        };
    }

    if (
        row.action === BC_INTEGRATION_RUN.ACTION.IMPORT &&
        row.domain === BC_INTEGRATION_RUN.DOMAIN.ITEM &&
        !Array.isArray(row.context?.itemNos)
    ) {
        return {
            canRetry: false,
            retryDisabledReason:
                "Selected item numbers are not available for retry.",
        };
    }

    if (
        row.action === BC_INTEGRATION_RUN.ACTION.PUSH &&
        row.domain === BC_INTEGRATION_RUN.DOMAIN.SO_STAGING &&
        !row.sourceId
    ) {
        return {
            canRetry: false,
            retryDisabledReason: "Order reference is not available for retry.",
        };
    }

    if (
        row.action === BC_INTEGRATION_RUN.ACTION.PUSH &&
        row.domain === BC_INTEGRATION_RUN.DOMAIN.PRODUCTION_ENTRY &&
        !row.sourceId
    ) {
        return {
            canRetry: false,
            retryDisabledReason:
                "Stock movement reference is not available for retry.",
        };
    }

    const supported =
        (row.action === BC_INTEGRATION_RUN.ACTION.PULL &&
            [
                BC_INTEGRATION_RUN.DOMAIN.CUSTOMER,
                BC_INTEGRATION_RUN.DOMAIN.ITEM,
                BC_INTEGRATION_RUN.DOMAIN.BLANKET_SALES_ORDER,
                BC_INTEGRATION_RUN.DOMAIN.RESOURCE,
            ].includes(row.domain as any)) ||
        (row.action === BC_INTEGRATION_RUN.ACTION.IMPORT &&
            [
                BC_INTEGRATION_RUN.DOMAIN.CUSTOMER,
                BC_INTEGRATION_RUN.DOMAIN.ITEM,
            ].includes(row.domain as any)) ||
        (row.action === BC_INTEGRATION_RUN.ACTION.PUSH &&
            row.domain === BC_INTEGRATION_RUN.DOMAIN.SO_STAGING) ||
        (row.action === BC_INTEGRATION_RUN.ACTION.PUSH &&
            row.domain === BC_INTEGRATION_RUN.DOMAIN.PRODUCTION_ENTRY);

    return {
        canRetry: supported,
        retryDisabledReason: supported
            ? null
            : "Retry is not supported for this event type.",
    };
}

/**
 * Map the database run row into the compact, admin-friendly API shape.
 */
export function mapBcIntegrationRunToListItem(
    row: BcIntegrationRunRow,
): BcIntegrationLogListItem {
    const displayStatus = getDisplayStatus(row);
    const domainLabel = DOMAIN_LABELS[row.domain] || row.domain;
    const actionLabel = ACTION_LABELS[row.action] || row.action;
    const activityLabel =
        row.action === BC_INTEGRATION_RUN.ACTION.PUSH &&
        row.domain === BC_INTEGRATION_RUN.DOMAIN.PRODUCTION_ORDER
            ? "Create Production Order"
            : `${actionLabel} ${domainLabel}`;

    return {
        id: String(row.id),
        direction: row.direction,
        directionLabel: DIRECTION_LABELS[row.direction] || row.direction,
        domain: row.domain,
        domainLabel,
        action: row.action,
        actionLabel,
        activityLabel,
        triggerType: row.triggerType,
        triggerTypeLabel:
            TRIGGER_TYPE_LABELS[row.triggerType] || row.triggerType,
        status: row.status,
        statusLabel: STATUS_LABELS[row.status] || row.status,
        displayStatus,
        displayStatusLabel: STATUS_LABELS[displayStatus] || displayStatus,
        sourceType: row.sourceType,
        sourceId: row.sourceId,
        referenceType: row.referenceType,
        referenceId: row.referenceId,
        queueName: row.queueName,
        queueJobId: row.queueJobId,
        totalCount: Number(row.totalCount || 0),
        successCount: Number(row.successCount || 0),
        failedCount: Number(row.failedCount || 0),
        skippedCount: Number(row.skippedCount || 0),
        retryable: Boolean(row.retryable),
        retryCount: Number(row.retryCount || 0),
        lastErrorCode: row.lastErrorCode,
        lastErrorMessage: row.lastErrorMessage,
        startedAt: row.startedAt,
        finishedAt: row.finishedAt,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        actions: getRetryAvailability(row),
    };
}
