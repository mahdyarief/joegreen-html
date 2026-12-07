import type {
  V1BcCustomersImportJobIdStatusGet200ResponseData,
  V1BcCustomersImportPostRequest,
  V1BcCustomersImportPost202ResponseData,
  V1BcCustomersSearchGet200ResponseData,
  V1BcCustomersSearchGet200ResponseDataItemsInner,
} from "~/sdk";

export const BC_CUSTOMER_IMPORT_DEBUG_ENABLED =
  import.meta.env.VITE_BC_CUSTOMER_IMPORT_DEBUG_ENABLED === "true";

export const BC_CUSTOMER_IMPORT_DEBUG_SCENARIOS = [
  "success",
  "slow-success",
  "partial-success",
  "conflict",
  "failed",
  "timeout",
  "empty-result",
] as const;

export type BcCustomerImportDebugScenario =
  (typeof BC_CUSTOMER_IMPORT_DEBUG_SCENARIOS)[number];

export const BC_CUSTOMER_IMPORT_DEBUG_SCENARIO_LABEL: Record<
  BcCustomerImportDebugScenario,
  string
> = {
  success: "Success",
  "slow-success": "Slow Success 20s",
  "partial-success": "Partial Success",
  conflict: "Conflict",
  failed: "Failed",
  timeout: "Timeout",
  "empty-result": "Empty Result",
};

type DebugJob = {
  customerNos: string[];
  createdAt: number;
  scenario: BcCustomerImportDebugScenario;
};

const debugJobs = new Map<string, DebugJob>();

const customer = (
  no: string,
  name: string,
  options: Partial<V1BcCustomersSearchGet200ResponseDataItemsInner> = {},
): V1BcCustomersSearchGet200ResponseDataItemsInner => ({
  no,
  name,
  businessRegistrationNumber: `BR-${no.replace(/\D/g, "").padStart(5, "0")}`,
  address: "Jl. Debug Customer",
  address2: "Testing Area",
  postCode: "10110",
  phoneNo: "021-555-0101",
  email: `${no.toLowerCase()}@debug.example`,
  localStatus: {
    isImported: false,
    customerId: null,
    externalKey: null,
    deletedAt: null,
  },
  ...options,
});

const DEBUG_CUSTOMERS: V1BcCustomersSearchGet200ResponseDataItemsInner[] = [
  customer("DBG-001", "Debug Success Customer"),
  customer("DBG-002", "Debug Imported Customer", {
    localStatus: {
      isImported: true,
      customerId: "debug-local-customer-002",
      externalKey: "DBG-002",
      deletedAt: null,
    },
  }),
  customer("DBG-003", "Debug Conflict Customer"),
  customer("DBG-004", "Debug Slow Customer"),
  customer("DBG-005", "Debug Partial Customer"),
  customer("DBG-006", "Debug Missing Customer"),
];

const wait = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

export const searchDebugBcCustomers = async (
  scenario: BcCustomerImportDebugScenario,
  limit = 50,
): Promise<V1BcCustomersSearchGet200ResponseData> => {
  await wait(300);

  const items =
    scenario === "empty-result"
      ? []
      : DEBUG_CUSTOMERS.slice(0, Math.min(limit, DEBUG_CUSTOMERS.length));

  return {
    count: items.length,
    hasMore: false,
    limit,
    items,
  };
};

export const importDebugBcCustomers = async (
  payload: V1BcCustomersImportPostRequest,
  scenario: BcCustomerImportDebugScenario,
): Promise<V1BcCustomersImportPost202ResponseData> => {
  await wait(300);

  const customerNos = payload.customerNos ?? [];
  const jobId = `debug-bc-customer-import-${Date.now()}`;
  debugJobs.set(jobId, {
    customerNos,
    createdAt: Date.now(),
    scenario,
  });

  return {
    queueName: "BC_CUSTOMER_IMPORT",
    jobId,
    triggerType: "MANUAL",
    customerNos,
    deduplicationId: `debug:${[...customerNos].sort().join("|")}`,
  };
};

const createResult = (job: DebugJob) => {
  const missingCustomerNos =
    job.scenario === "partial-success"
      ? job.customerNos.slice(-1)
      : [];
  const foundCustomerNos = job.customerNos.filter(
    (no) => !missingCustomerNos.includes(no),
  );

  if (job.scenario === "partial-success") {
    return {
      summary: {
        foundCustomerNos,
        missingCustomerNos,
        synced: Math.max(foundCustomerNos.length - 1, 0),
        merged: 0,
        conflicted: 0,
        skipped: 1,
        failed: 0,
      },
    };
  }

  if (job.scenario === "conflict") {
    return {
      summary: {
        foundCustomerNos,
        missingCustomerNos,
        synced: 0,
        merged: 0,
        conflicted: foundCustomerNos.length || 1,
        skipped: 0,
        failed: 0,
      },
    };
  }

  return {
    summary: {
      foundCustomerNos,
      missingCustomerNos,
      synced: foundCustomerNos.length,
      merged: 0,
      conflicted: 0,
      skipped: 0,
      failed: 0,
    },
  };
};

export const getDebugBcCustomerImportStatus = async (
  jobId: string,
): Promise<V1BcCustomersImportJobIdStatusGet200ResponseData> => {
  await wait(200);

  const job = debugJobs.get(jobId);
  if (!job) {
    return {
      queueName: "BC_CUSTOMER_IMPORT",
      jobId,
      state: "unknown",
      isProcessing: false,
      isFinished: true,
      progress: null,
      result: null,
      failedReason: "Debug import job was not found.",
    };
  }

  const elapsedMs = Date.now() - job.createdAt;
  const finishAfterMs =
    job.scenario === "slow-success"
      ? 20_000
      : job.scenario === "timeout"
        ? 90_000
        : 5_000;

  if (job.scenario === "failed" && elapsedMs >= 5_000) {
    return {
      queueName: "BC_CUSTOMER_IMPORT",
      jobId,
      state: "failed",
      isProcessing: false,
      isFinished: true,
      progress: 100,
      result: null,
      failedReason: "Debug scenario forced this import to fail.",
    };
  }

  if (elapsedMs < finishAfterMs) {
    return {
      queueName: "BC_CUSTOMER_IMPORT",
      jobId,
      state: elapsedMs < 1_000 ? "waiting" : "active",
      isProcessing: true,
      isFinished: false,
      progress: Math.min(Math.round((elapsedMs / finishAfterMs) * 100), 99),
      result: null,
      failedReason: null,
    };
  }

  return {
    queueName: "BC_CUSTOMER_IMPORT",
    jobId,
    state: "completed",
    isProcessing: false,
    isFinished: true,
    progress: 100,
    result: createResult(job),
    failedReason: null,
  };
};
