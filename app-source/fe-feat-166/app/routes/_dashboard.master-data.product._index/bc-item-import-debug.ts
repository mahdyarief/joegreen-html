import type {
  V1BcItemsImportJobIdStatusGet200ResponseData,
  V1BcItemsImportPost202ResponseData,
  V1BcItemsImportPostRequest,
  V1BcItemsSearchGet200ResponseData,
  V1BcItemsSearchGet200ResponseDataItemsInner,
} from "~/sdk";

export const BC_ITEM_IMPORT_DEBUG_ENABLED =
  import.meta.env.VITE_BC_ITEM_IMPORT_DEBUG_ENABLED === "true";

export const BC_ITEM_IMPORT_DEBUG_SCENARIOS = [
  "success",
  "slow-success",
  "partial-success",
  "conflict",
  "failed",
  "timeout",
  "empty-result",
] as const;

export type BcItemImportDebugScenario =
  (typeof BC_ITEM_IMPORT_DEBUG_SCENARIOS)[number];

export const BC_ITEM_IMPORT_DEBUG_SCENARIO_LABEL: Record<
  BcItemImportDebugScenario,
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
  itemNos: string[];
  createdAt: number;
  scenario: BcItemImportDebugScenario;
};

type DebugBcItemSearchRow = V1BcItemsSearchGet200ResponseDataItemsInner & {
  normalizedProductCode?: string | null;
  normalizedItemCode?: string | null;
  hasDimensionMismatch?: boolean;
};

const debugJobs = new Map<string, DebugJob>();

const createProgress = (percentage: number) => ({ percentage });

const item = (
  no: string,
  description: string,
  options: Partial<DebugBcItemSearchRow> = {},
): DebugBcItemSearchRow => ({
  no,
  description,
  description2: "Debug BC item",
  baseUOM: "PC",
  uom2nd: "M2",
  thickness: 70,
  hollow: 8,
  diameter: 40,
  width: 600,
  length: 100,
  wiredNonWired: "Non-Wired",
  kgPerM2: 137.3,
  panel: "DEBUG",
  remarks: "Debug data only",
  localStatus: {
    status: "NEW",
    productMasterId: null,
    itemId: null,
    deletedAt: null,
  },
  ...options,
});

const DEBUG_ITEMS: DebugBcItemSearchRow[] = [
  item("DBG-PC07040086000100N00", "Debug New Panel"),
  item("DBG-PC07040086000200N00", "Debug Imported Panel", {
    localStatus: {
      status: "IMPORTED",
      productMasterId: "debug-product-master-002",
      itemId: "debug-item-002",
      deletedAt: null,
    },
  }),
  item(
    "DBG-PC20064083006500W60",
    "Debug Imported Panel With BC Dimension Override",
    {
      description2: "BC fields resolve to solid 200 x 600 x 6500 W60",
      thickness: 200,
      hollow: 0,
      diameter: 0,
      width: 600,
      length: 6500,
      wiredNonWired: "Wired",
      normalizedProductCode: "PX2000000600XXXXW60",
      normalizedItemCode: "PC20000006006500W60",
      hasDimensionMismatch: true,
      localStatus: {
        status: "IMPORTED",
        productMasterId: "debug-product-master-200",
        itemId: "debug-item-6500",
        deletedAt: null,
      },
    },
  ),
  item("DBG-PC07040086000300N00", "Debug Conflict Panel", {
    localStatus: {
      status: "CONFLICT",
      productMasterId: "debug-product-master-003",
      itemId: null,
      deletedAt: null,
    },
  }),
  item("DBG-PC07040086000400N00", "Debug Skipped Panel", {
    localStatus: {
      status: "SKIPPED",
      productMasterId: "debug-product-master-004",
      itemId: null,
      deletedAt: new Date().toISOString(),
    },
  }),
  item("20000015", "Debug New Accessory", {
    baseUOM: "PCS",
    uom2nd: null,
    thickness: null,
    hollow: null,
    diameter: null,
    width: null,
    length: null,
    wiredNonWired: null,
    kgPerM2: null,
  }),
  item("DBG-PC07040086000500N00", "Debug Partial/Missing Panel"),
];

const wait = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

export const searchDebugBcItems = async (
  scenario: BcItemImportDebugScenario,
  limit = 50,
): Promise<V1BcItemsSearchGet200ResponseData> => {
  await wait(300);

  const items =
    scenario === "empty-result"
      ? []
      : DEBUG_ITEMS.slice(0, Math.min(limit, DEBUG_ITEMS.length));

  return {
    count: items.length,
    hasMore: false,
    limit,
    items,
  };
};

export const importDebugBcItems = async (
  payload: V1BcItemsImportPostRequest,
  scenario: BcItemImportDebugScenario,
): Promise<V1BcItemsImportPost202ResponseData> => {
  await wait(300);

  const itemNos = payload.itemNos ?? [];
  const jobId = `debug-bc-item-import-${Date.now()}`;
  debugJobs.set(jobId, {
    itemNos,
    createdAt: Date.now(),
    scenario,
  });

  return {
    queueName: "BC_ITEM_IMPORT",
    jobId,
    triggerType: "MANUAL",
    itemNos,
    deduplicationId: `debug:${[...itemNos].sort().join("|")}`,
  };
};

const createResult = (job: DebugJob) => {
  const missingItemNos =
    job.scenario === "partial-success" ? job.itemNos.slice(-1) : [];
  const foundItemNos = job.itemNos.filter(
    (no) => !missingItemNos.includes(no),
  );

  if (job.scenario === "partial-success") {
    return {
      summary: {
        foundItemNos,
        missingItemNos,
        synced: Math.max(foundItemNos.length - 1, 0),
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
        foundItemNos,
        missingItemNos,
        synced: 0,
        merged: 0,
        conflicted: foundItemNos.length || 1,
        skipped: 0,
        failed: 0,
      },
    };
  }

  return {
    summary: {
      foundItemNos,
      missingItemNos,
      synced: foundItemNos.length,
      merged: 0,
      conflicted: 0,
      skipped: 0,
      failed: 0,
    },
  };
};

export const getDebugBcItemImportStatus = async (
  jobId: string,
): Promise<V1BcItemsImportJobIdStatusGet200ResponseData> => {
  await wait(200);

  const job = debugJobs.get(jobId);
  if (!job) {
    return {
      queueName: "BC_ITEM_IMPORT",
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
      queueName: "BC_ITEM_IMPORT",
      jobId,
      state: "failed",
      isProcessing: false,
      isFinished: true,
      progress: createProgress(100),
      result: null,
      failedReason: "Debug scenario forced this import to fail.",
    };
  }

  if (elapsedMs < finishAfterMs) {
    return {
      queueName: "BC_ITEM_IMPORT",
      jobId,
      state: elapsedMs < 1_000 ? "waiting" : "active",
      isProcessing: true,
      isFinished: false,
      progress: createProgress(
        Math.min(Math.round((elapsedMs / finishAfterMs) * 100), 99),
      ),
      result: null,
      failedReason: null,
    };
  }

  return {
    queueName: "BC_ITEM_IMPORT",
    jobId,
    state: "completed",
    isProcessing: false,
    isFinished: true,
    progress: createProgress(100),
    result: createResult(job),
    failedReason: null,
  };
};
