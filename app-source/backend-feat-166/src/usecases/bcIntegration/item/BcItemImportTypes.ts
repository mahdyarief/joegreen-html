export const BC_ITEM_IMPORT_TRIGGER_TYPE = {
    MANUAL: 'MANUAL',
} as const

export type TypeBcItemImportTriggerType =
    typeof BC_ITEM_IMPORT_TRIGGER_TYPE[keyof typeof BC_ITEM_IMPORT_TRIGGER_TYPE]

export const BC_ITEM_IMPORT_JOB_STATE = {
    WAITING: 'waiting',
    ACTIVE: 'active',
    DELAYED: 'delayed',
    COMPLETED: 'completed',
    FAILED: 'failed',
    UNKNOWN: 'unknown',
} as const

export type TypeBcItemImportJobState =
    typeof BC_ITEM_IMPORT_JOB_STATE[keyof typeof BC_ITEM_IMPORT_JOB_STATE]

export type BcItemImportJobPayload = {
    /** Optional Log Center run created before enqueueing. */
    runId?: string
    /** Selected BC Item Nos; worker refetches data from BC by these keys. */
    itemNos: string[]
    triggerType: typeof BC_ITEM_IMPORT_TRIGGER_TYPE.MANUAL
    triggeredByAccountId: string
}
