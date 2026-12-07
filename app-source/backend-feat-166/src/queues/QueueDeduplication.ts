// BullMQ deduplication keys only prevent duplicate waiting jobs in Redis.
export const QUEUE_DEDUPLICATION_PREFIX = {
    QR_BATCH_EXPORT: 'qr-batch-export',
    BC_PULL_SYNC: 'bc-pull-sync',
    BC_CUSTOMER_IMPORT: 'bc-customer-import',
    BC_ITEM_IMPORT: 'bc-item-import',
    BC_PROJECT_IMPORT: 'bc-project-import',
    BC_PUSH_OUTBOX: 'bc-push-outbox',
} as const

export const buildQrBatchExportDeduplicationId = (qrBatchId: string) =>
    `${QUEUE_DEDUPLICATION_PREFIX.QR_BATCH_EXPORT}:${qrBatchId}`

// BC pull sync domains for MVP. Location is intentionally deferred.
export const BC_PULL_SYNC_DOMAIN = {
    CUSTOMER: 'CUSTOMER',
    ITEM: 'ITEM',
    BLANKET_SALES_ORDER: 'BLANKET_SALES_ORDER',
    RELEASED_PROD_ORDER: 'RELEASED_PROD_ORDER',
    RESOURCE: 'RESOURCE',
} as const

export type TypeBcPullSyncDomain =
    typeof BC_PULL_SYNC_DOMAIN[keyof typeof BC_PULL_SYNC_DOMAIN]

export const BC_PULL_SYNC_TRIGGER_TYPE = {
    MANUAL: 'MANUAL',
    SCHEDULED: 'SCHEDULED',
} as const

export type TypeBcPullSyncTriggerType =
    typeof BC_PULL_SYNC_TRIGGER_TYPE[keyof typeof BC_PULL_SYNC_TRIGGER_TYPE]

// Dedup per domain, so CUSTOMER/ITEM can still run in parallel.
export const buildBcPullSyncDeduplicationId = (domain: TypeBcPullSyncDomain) =>
    `${QUEUE_DEDUPLICATION_PREFIX.BC_PULL_SYNC}:${domain}`

export const buildBcCustomerImportDeduplicationId = (customerNos: string[]) =>
    `${QUEUE_DEDUPLICATION_PREFIX.BC_CUSTOMER_IMPORT}:${customerNos.join(',')}`

export const buildBcItemImportDeduplicationId = (itemNos: string[]) =>
    `${QUEUE_DEDUPLICATION_PREFIX.BC_ITEM_IMPORT}:${itemNos.join(',')}`

export const buildBcProjectImportDeduplicationId = (bsoNos: string[]) =>
    `${QUEUE_DEDUPLICATION_PREFIX.BC_PROJECT_IMPORT}:${bsoNos.join(',')}`

// Outbox DB remains the source of truth; this only prevents duplicate queue jobs.
export const buildBcPushOutboxDeduplicationId = (outboxId: string) =>
    `${QUEUE_DEDUPLICATION_PREFIX.BC_PUSH_OUTBOX}:${outboxId}`

// Ready-to-pass opts for QueueManager.addJobToQueue.
export const buildBcPullSyncDeduplicationOptions = (domain: TypeBcPullSyncDomain) => ({
    deduplication: {
        id: buildBcPullSyncDeduplicationId(domain),
    },
})

// Ready-to-pass opts for QueueManager.addJobToQueue.
export const buildBcCustomerImportDeduplicationOptions = (customerNos: string[]) => ({
    deduplication: {
        id: buildBcCustomerImportDeduplicationId(customerNos),
    },
    removeOnComplete: {
        age: 300,
        count: 1000,
    },
})

// Ready-to-pass opts for QueueManager.addJobToQueue.
export const buildBcItemImportDeduplicationOptions = (itemNos: string[]) => ({
    deduplication: {
        id: buildBcItemImportDeduplicationId(itemNos),
    },
    removeOnComplete: {
        age: 300,
        count: 1000,
    },
})

// Ready-to-pass opts for QueueManager.addJobToQueue.
export const buildBcProjectImportDeduplicationOptions = (bsoNos: string[]) => ({
    deduplication: {
        id: buildBcProjectImportDeduplicationId(bsoNos),
    },
    removeOnComplete: {
        age: 300,
        count: 1000,
    },
})

// Ready-to-pass opts for QueueManager.addJobToQueue.
export const buildBcPushOutboxDeduplicationOptions = (outboxId: string) => ({
    deduplication: {
        id: buildBcPushOutboxDeduplicationId(outboxId),
    },
})
