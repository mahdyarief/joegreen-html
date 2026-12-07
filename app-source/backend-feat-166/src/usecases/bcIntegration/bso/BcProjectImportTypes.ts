export const BC_PROJECT_IMPORT_TRIGGER_TYPE = {
    MANUAL: 'MANUAL',
} as const

export type TypeBcProjectImportTriggerType =
    typeof BC_PROJECT_IMPORT_TRIGGER_TYPE[keyof typeof BC_PROJECT_IMPORT_TRIGGER_TYPE]

export const BC_PROJECT_IMPORT_JOB_STATE = {
    WAITING: 'waiting',
    ACTIVE: 'active',
    DELAYED: 'delayed',
    COMPLETED: 'completed',
    FAILED: 'failed',
    UNKNOWN: 'unknown',
} as const

export type TypeBcProjectImportJobState =
    typeof BC_PROJECT_IMPORT_JOB_STATE[keyof typeof BC_PROJECT_IMPORT_JOB_STATE]

export type BcProjectImportJobPayload = {
    /** Log Center run created before enqueueing. */
    runId?: string
    /** Selected BC BSO Nos; worker refetches BSO + lines from BC by these keys. */
    bsoNos: string[]
    triggerType: typeof BC_PROJECT_IMPORT_TRIGGER_TYPE.MANUAL
    triggeredByAccountId: string
}
