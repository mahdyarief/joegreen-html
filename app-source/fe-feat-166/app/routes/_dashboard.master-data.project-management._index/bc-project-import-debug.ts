import type {
  V1BcProjectsImportJobIdStatusGet200ResponseData,
  V1BcProjectsImportPost202ResponseData,
  V1BcProjectsImportPostRequest,
  V1BcProjectsSearchGet200ResponseData,
  V1BcProjectsSearchGet200ResponseDataItemsInner,
} from "~/sdk";

export const BC_PROJECT_IMPORT_DEBUG_ENABLED =
  import.meta.env.VITE_BC_PROJECT_IMPORT_DEBUG_ENABLED === "true";

export const BC_PROJECT_IMPORT_DEBUG_SCENARIOS = [
  "success",
  "failed",
  "timeout",
  "imported",
  "mixed",
] as const;

export type BcProjectImportDebugScenario =
  (typeof BC_PROJECT_IMPORT_DEBUG_SCENARIOS)[number];

export const BC_PROJECT_IMPORT_DEBUG_SCENARIO_LABEL: Record<
  BcProjectImportDebugScenario,
  string
> = {
  success: "Success",
  failed: "Failed",
  timeout: "Timeout",
  imported: "Imported",
  mixed: "Mixed",
};

type DebugJob = {
  bsoNos: string[];
  createdAt: number;
  scenario: BcProjectImportDebugScenario;
};

const debugJobs = new Map<string, DebugJob>();

const project = (
  no: string,
  projectCode: string,
  projectName: string,
  sellToCustomerNo: string,
  options: Partial<V1BcProjectsSearchGet200ResponseDataItemsInner> = {},
): V1BcProjectsSearchGet200ResponseDataItemsInner => ({
  no,
  projectCode,
  projectName,
  displayName: projectName || projectCode || no,
  sellToCustomerNo,
  status: "Open",
  bsoStatus: "IN_PROGRESS",
  localStatus: {
    isImported: false,
    projectId: null,
    externalKey: null,
    status: null,
    deletedAt: null,
  },
  ...options,
});

const importedProject = (
  no: string,
  projectCode: string,
  projectName: string,
  sellToCustomerNo: string,
) =>
  project(no, projectCode, projectName, sellToCustomerNo, {
    localStatus: {
      isImported: true,
      projectId: `debug-local-project-${no.toLowerCase()}`,
      externalKey: `BC:BSO:${no}`,
      status: "ACTIVE",
      deletedAt: null,
    },
});

/** Creates a local-only BC Project row for import modal status checks. */
const completedProject = (
  no: string,
  projectCode: string,
  projectName: string,
  sellToCustomerNo: string,
) =>
  project(no, projectCode, projectName, sellToCustomerNo, {
    bsoStatus: "COMPLETED",
  });

const DEBUG_PROJECTS: V1BcProjectsSearchGet200ResponseDataItemsInner[] = [
  project("DBG-BSO-001", "DBG/PRJ/001", "Debug Success Project", "C-DBG001"),
  importedProject(
    "DBG-BSO-002",
    "DBG/PRJ/002",
    "Debug Imported Project",
    "C-DBG002",
  ),
  project(
    "DBG-BSO-003",
    "DBG/PRJ/003",
    'Debug Quote "HAMPTON COURT"',
    "C-DBG003",
  ),
  project(
    "DBG-BSO-004",
    "DBG/PRJ/004",
    "Debug Very Long Project Name For Multi Tower Residential Development Phase 2 Block A And B",
    "C-DBG004",
  ),
  project("DBG-BSO-005", "DBG/PRJ/005", "Debug Timeout Project", "C-DBG005"),
  project(
    "DBG-BSO-006",
    "DBG/PRJ/006",
    "Debug Missing Customer Project",
    "C-DBG006",
  ),
  completedProject(
    "DBG-BSO-007",
    "DBG/PRJ/007",
    "Debug Completed BSO Project",
    "C-DBG007",
  ),
  project(
    "DBG-BSO-008",
    "DBG/PRJ/008",
    "Debug Unknown BSO Status",
    "C-DBG008",
    {
      bsoStatus: null,
    },
  ),
];

const wait = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

export const searchDebugBcProjects = async (
  scenario: BcProjectImportDebugScenario,
  limit = 50,
): Promise<V1BcProjectsSearchGet200ResponseData> => {
  await wait(300);

  const rows =
    scenario === "imported"
      ? DEBUG_PROJECTS.map((row) =>
          importedProject(
            row.no || "DBG-BSO-000",
            row.projectCode || "DBG/PRJ/000",
            row.displayName || row.projectName || row.no || "Debug Project",
            row.sellToCustomerNo || "C-DBG000",
          ),
        )
      : DEBUG_PROJECTS;

  const items = rows.slice(0, Math.min(limit, rows.length));

  return {
    count: items.length,
    hasMore: false,
    limit,
    items,
  };
};

export const importDebugBcProjects = async (
  payload: V1BcProjectsImportPostRequest,
  scenario: BcProjectImportDebugScenario,
): Promise<V1BcProjectsImportPost202ResponseData> => {
  await wait(300);

  const bsoNos = payload.bsoNos ?? [];
  const jobId = `debug-bc-project-import-${Date.now()}`;
  debugJobs.set(jobId, {
    bsoNos,
    createdAt: Date.now(),
    scenario,
  });

  return {
    queueName: "BC_PROJECT_IMPORT",
    jobId,
    triggerType: "MANUAL",
    bsoNos,
    deduplicationId: `debug:${[...bsoNos].sort().join("|")}`,
  };
};

const createResult = (job: DebugJob) => {
  const missingBsoNos = job.scenario === "mixed" ? job.bsoNos.slice(-1) : [];
  const foundBsoNos = job.bsoNos.filter((no) => !missingBsoNos.includes(no));
  const selectedRows = DEBUG_PROJECTS.filter((row) =>
    job.bsoNos.includes(row.no ?? ""),
  );
  const skippedCompletedBsos = selectedRows.filter(
    (row) => row.bsoStatus === "COMPLETED",
  ).length;
  const skippedUnsupportedStatusBsos = selectedRows.filter(
    (row) => row.bsoStatus !== "IN_PROGRESS" && row.bsoStatus !== "COMPLETED",
  ).length;

  if (job.scenario === "mixed") {
    return {
      summary: {
        selectedBsoNos: job.bsoNos,
        foundBsoNos,
        missingBsoNos,
        imported: Math.max(foundBsoNos.length - 1, 0),
        alreadyImported: foundBsoNos.length > 0 ? 1 : 0,
        conflicted: 0,
        skipped: missingBsoNos.length,
        skippedCompletedBsos,
        skippedUnsupportedStatusBsos,
        failed: 0,
      },
    };
  }

  return {
    summary: {
      selectedBsoNos: job.bsoNos,
      foundBsoNos,
      missingBsoNos,
      imported: foundBsoNos.length,
      alreadyImported: 0,
      conflicted: 0,
      skipped: 0,
      skippedCompletedBsos,
      skippedUnsupportedStatusBsos,
      failed: 0,
    },
  };
};

export const getDebugBcProjectImportStatus = async (
  jobId: string,
): Promise<V1BcProjectsImportJobIdStatusGet200ResponseData> => {
  await wait(200);

  const job = debugJobs.get(jobId);
  if (!job) {
    return {
      queueName: "BC_PROJECT_IMPORT",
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
  const finishAfterMs = job.scenario === "timeout" ? 90_000 : 5_000;

  if (job.scenario === "failed" && elapsedMs >= 5_000) {
    return {
      queueName: "BC_PROJECT_IMPORT",
      jobId,
      state: "failed",
      isProcessing: false,
      isFinished: true,
      progress: { percent: 100 },
      result: null,
      failedReason: "Debug scenario forced this import to fail.",
    };
  }

  if (elapsedMs < finishAfterMs) {
    return {
      queueName: "BC_PROJECT_IMPORT",
      jobId,
      state: elapsedMs < 1_000 ? "waiting" : "active",
      isProcessing: true,
      isFinished: false,
      progress: {
        percent: Math.min(Math.round((elapsedMs / finishAfterMs) * 100), 99),
      },
      result: null,
      failedReason: null,
    };
  }

  return {
    queueName: "BC_PROJECT_IMPORT",
    jobId,
    state: "completed",
    isProcessing: false,
    isFinished: true,
    progress: { percent: 100 },
    result: createResult(job),
    failedReason: null,
  };
};
