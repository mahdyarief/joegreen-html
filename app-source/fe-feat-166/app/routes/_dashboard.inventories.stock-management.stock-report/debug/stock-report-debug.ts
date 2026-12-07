import { useMemo, useState } from "react";
import dayjs from "~/lib/dayjs";
import type { StockReportBatch, StockReportBatchList, StockReportSummary, StockReportApiV1StockReportsBatchesGetRequest } from "~/sdk";

export const STOCK_REPORT_DEBUG_ENABLED = import.meta.env.VITE_STOCK_REPORT_DEBUG_ENABLED === "true";
export const scenarios = {
  normal: "Normal", overscan: "Overscan 150%", unplanned: "Scans without plans",
  empty: "Empty", mixed: "Mixed statuses / invalid", long: "Long text",
  loading: "Loading (5s)", "summary-error": "Summary error / Retry", "table-error": "Table error / Retry",
} as const;
export type Scenario = keyof typeof scenarios;
export type DebugAdapter = {
  key: string;
  config: () => { timezone: string };
  summary: (signal: AbortSignal) => Promise<StockReportSummary>;
  batches: (filters: StockReportApiV1StockReportsBatchesGetRequest, signal: AbortSignal) => Promise<StockReportBatchList>;
};

async function delay(ms: number, signal: AbortSignal) {
  await new Promise<void>((resolve, reject) => {
    const abort = () => { clearTimeout(timer); reject(new DOMException("Aborted", "AbortError")); };
    const timer = setTimeout(() => { signal.removeEventListener("abort", abort); resolve(); }, ms);
    if (signal.aborted) abort();
    else signal.addEventListener("abort", abort, { once: true });
  });
}

function batch(index: number, timezone: string, long: boolean): StockReportBatch {
  const statuses = ["NOT_STARTED", "PARTIAL", "FULL", "NOT_APPLICABLE"] as const;
  const labels = ["Not Started", "Partial", "Full", "N/A"] as const;
  const status = index % 4;
  const valid = status === 3 ? 0 : 4;
  const scanned = status === 1 ? 2 : status === 2 ? 4 : 0;
  const text = long ? "LongProductNameWithoutSpaces".repeat(10) : "JoeGreen Wall Panel";
  return {
    id: `debug-batch-${index}`, batchCode: `BATCH-DEBUG-${index}${long ? "1234567890".repeat(6) : ""}`,
    Item: { id: "debug-item", itemCode: `PANEL-${long ? "LONGCODE".repeat(10) : "100"}`,
      ProductMasterId: "debug-product", lengthMm: 3000,
      ProductMaster: { id: "debug-product", category: "PANEL", name: text, displaySpecification: null } },
    createdAt: dayjs().tz(timezone).startOf("day").toISOString(), totalBundles: 5, totalPieces: 25,
    validBundles: valid, validPieces: valid * 5, invalidBundles: 5 - valid, invalidPieces: (5 - valid) * 5,
    stockIn: { status: statuses[status], statusLabel: labels[status], bundles: scanned, pieces: scanned * 5 },
    lastStockInAt: scanned ? dayjs().toISOString() : null,
  };
}

export function useStockReportDebug(accountId: string) {
  const [active, setActive] = useState(false);
  const [scenario, setScenario] = useState<Scenario>("normal");
  const [revision, setRevision] = useState(0);
  const adapter = useMemo<DebugAdapter | undefined>(() => {
    if (!STOCK_REPORT_DEBUG_ENABLED || !active) return undefined;
    const timezone = "Asia/Singapore";
    let summaryFailed = false;
    let tableFailed = false;
    return {
      key: `${accountId}:${scenario}:${revision}`,
      config: () => ({ timezone }),
      summary: async (signal) => {
        await delay(scenario === "loading" ? 5000 : 300, signal);
        if (scenario === "summary-error" && !summaryFailed) {
          summaryFailed = true;
          throw new Error("Simulated summary failure");
        }
        if (scenario === "empty") return { plannedBundles: 0, scannedInBundles: 0, notScannedBundles: 0, percentageScanned: null };
        if (scenario === "unplanned") return { plannedBundles: 0, scannedInBundles: 3, notScannedBundles: 0, percentageScanned: null };
        if (scenario === "overscan") return { plannedBundles: 4, scannedInBundles: 6, notScannedBundles: 0, percentageScanned: 150 };
        return { plannedBundles: 4, scannedInBundles: 2, notScannedBundles: 2, percentageScanned: 50 };
      },
      batches: async (filters, signal) => {
        await delay(scenario === "loading" ? 5000 : 300, signal);
        if (scenario === "table-error" && !tableFailed) {
          tableFailed = true;
          throw new Error("Simulated table failure");
        }
        const page = filters.page ?? 1, pageSize = filters.pageSize ?? 10;
        const rows = scenario === "empty" ? [] : scenario === "normal" || scenario === "loading" ||
          scenario === "summary-error" || scenario === "table-error" ? [batch(1, timezone, false)] :
          scenario === "overscan" ? [batch(1, timezone, false), batch(2, timezone, false)] :
          scenario === "unplanned" ? [{ ...batch(1, timezone, false),
            stockIn: { bundles: 3, pieces: 15, status: "PARTIAL" as const, statusLabel: "Partial" as const } }] :
          Array.from({ length: 16 }, (_, i) => i === 4 ? {
            ...batch(i, timezone, scenario === "long"), totalBundles: 0, totalPieces: 0,
            validBundles: 0, validPieces: 0, invalidBundles: 0, invalidPieces: 0,
          } : batch(i, timezone, scenario === "long"));
        return { records: rows.slice((page - 1) * pageSize, page * pageSize), count: rows.length,
          page, pageSize, pageNum: Math.ceil(rows.length / pageSize) };
      },
    };
  }, [accountId, active, scenario, revision]);
  return { adapter, active: Boolean(adapter), scenario, change: (enabled: boolean, value = scenario) => {
    setActive(enabled); setScenario(value); setRevision((n) => n + 1);
  } };
}
