export const BC_PRODUCTION_ENTRY_STATUS = {
  SUCCESS: "SUCCESS",
  FAILED: "FAILED",
  PROCESSING: "PROCESSING",
  PENDING: "PENDING",
  RETRY_SCHEDULED: "RETRY_SCHEDULED",
  CANCELLED: "CANCELLED",
} as const;

export const BC_PRODUCTION_ENTRY_STATUS_TOOLTIP = {
  [BC_PRODUCTION_ENTRY_STATUS.PENDING]:
    "Production output is waiting in the outbox.",
  [BC_PRODUCTION_ENTRY_STATUS.PROCESSING]:
    "Production output is being pushed to Business Central.",
  [BC_PRODUCTION_ENTRY_STATUS.SUCCESS]:
    "Production output has been posted to Business Central.",
  [BC_PRODUCTION_ENTRY_STATUS.FAILED]:
    "Production output failed and needs retry or manual review.",
  [BC_PRODUCTION_ENTRY_STATUS.RETRY_SCHEDULED]:
    "Production output will be retried by the worker.",
  [BC_PRODUCTION_ENTRY_STATUS.CANCELLED]:
    "Production output sync was cancelled and will not continue automatically.",
} as const;

export const BC_PRODUCTION_ENTRY_STATUS_CLASS = {
  [BC_PRODUCTION_ENTRY_STATUS.SUCCESS]: "border-green-300 bg-green-50 text-green-700",
  [BC_PRODUCTION_ENTRY_STATUS.FAILED]: "border-red-300 bg-red-50 text-red-700",
  [BC_PRODUCTION_ENTRY_STATUS.PROCESSING]: "border-blue-300 bg-blue-50 text-blue-700",
  [BC_PRODUCTION_ENTRY_STATUS.PENDING]: "border-orange-300 bg-orange-50 text-orange-700",
  [BC_PRODUCTION_ENTRY_STATUS.RETRY_SCHEDULED]:
    "border-orange-300 bg-orange-50 text-orange-700",
  [BC_PRODUCTION_ENTRY_STATUS.CANCELLED]:
    "border-neutral-30 bg-neutral-10 text-neutral-70",
} as const;

export const BC_PRODUCTION_ENTRY_MESSAGES = {
  retryQueuedTitle: "BC Sync Retry Queued",
  retryQueuedDescription: "Production Entry sync has been queued for retry.",
  retryQueueFailedTitle: "Failed to Retry BC Sync",
  retryQueueFailedDescription: "Unable to retry BC Production Entry sync.",
} as const;
