import { useState } from "react";
import dayjs from "~/lib/dayjs";
import type { ScanReportApiV1ScanReportsHistoryGetRequest, V1ScanReportsHistoryGet200ResponseData } from "~/sdk";

export const SCAN_HISTORY_DEBUG_ENABLED = import.meta.env.VITE_SCAN_HISTORY_DEBUG_ENABLED === "true";
export function useScanHistoryDebug() {
  const [active, setActive] = useState(false);
  return { active: SCAN_HISTORY_DEBUG_ENABLED && active, setActive };
}

export function debugHistory(filters: ScanReportApiV1ScanReportsHistoryGetRequest, accountId: string): V1ScanReportsHistoryGet200ResponseData {
  const rows = Array.from({ length: 14 }, (_, i) => ({
    activityId: i + 1, movementId: i + 1, createdAt: dayjs().toISOString(),
    movementType: i % 2 === 0 ? "IN" as const : "OUT" as const, piecesCount: i % 3 === 0 ? 0 : 5,
    user: { id: filters.userId ?? accountId, fullName: "Debug Warehouse Operator With A Very Long Name ".repeat(4),
      roleName: "ProductionAndWarehouseRoleWithoutSpaces".repeat(5) },
    bundle: { id: `debug-bundle-${i}`, bundleCode: `QR-${"1234567890".repeat(8)}-${i}` },
    batch: { id: `debug-batch-${i}`, batchCode: `BATCH-${"1234567890".repeat(7)}` },
    item: { id: "debug-item", itemCode: "DEBUG", name: i % 2 ? "PrecastPanelProductWithoutSpaces".repeat(8) : "Eco Friendly Precast Wall Panel Long Product Name ".repeat(5) },
  }));
  const page = filters.page ?? 1, pageSize = filters.pageSize ?? 10;
  return { records: rows.slice((page - 1) * pageSize, page * pageSize), count: rows.length, page, pageSize, pageNum: Math.ceil(rows.length / pageSize) };
}
