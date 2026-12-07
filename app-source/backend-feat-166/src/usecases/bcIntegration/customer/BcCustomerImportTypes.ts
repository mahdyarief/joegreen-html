export const BC_CUSTOMER_IMPORT_TRIGGER_TYPE = {
    MANUAL: 'MANUAL',
} as const

export type TypeBcCustomerImportTriggerType =
    typeof BC_CUSTOMER_IMPORT_TRIGGER_TYPE[keyof typeof BC_CUSTOMER_IMPORT_TRIGGER_TYPE]

export const BC_CUSTOMER_IMPORT_JOB_STATE = {
    WAITING: 'waiting',
    ACTIVE: 'active',
    DELAYED: 'delayed',
    COMPLETED: 'completed',
    FAILED: 'failed',
    UNKNOWN: 'unknown',
} as const

export type TypeBcCustomerImportJobState =
    typeof BC_CUSTOMER_IMPORT_JOB_STATE[keyof typeof BC_CUSTOMER_IMPORT_JOB_STATE]

export type BcCustomerImportJobPayload = {
    /** Optional Log Center run created before enqueueing. */
    runId?: string
    /** Selected BC Customer Nos; worker refetches data from BC by these keys. */
    customerNos: string[]
    triggerType: typeof BC_CUSTOMER_IMPORT_TRIGGER_TYPE.MANUAL
    triggeredByAccountId: string
}
