# app/routes/_dashboard.settings.bc-integration-logs._index/integration-log-list.tsx

- BcIntegrationLogDetailRow · type · L65-L71 — type BcIntegrationLogDetailRow = { id: string; label: string; status: BcIntegrationLogStatus; message: string; reference?: string; };
- BcIntegrationLog · type · L73-L98 — type BcIntegrationLog = { id: string; createdAt?: string; startedAt?: string | null; finishedAt?: string | null; activityLabel: string; direction?: BcIntegrationLogDirection; directionLabel: string; domain?: BcIntegrationLogDomain; action?: BcIntegrationLogAction; triggerType?: string; status: BcIntegrationLogStatus; statusLabel: string; summaryText: string; triggeredByLabel: string; retryable: boolean; retryDisabledReason?: string | null; totalCount: number; successCount: number; failedCount: number; skippedCount: number; lastErrorCode?: string | null; lastErrorMessage?: string | null; technicalReference?: string; detailRows: BcIntegrationLogDetailRow[]; };
- BcIntegrationLogApiLike · type · L100-L106 — type BcIntegrationLogApiLike = Partial<BcIntegrationLogRow> & { id?: string | number; actions?: { canRetry?: boolean; retryDisabledReason?: string | null; }; };
- formatDateTime · function · L139-L141 — function formatDateTime(value?: string)
- optionalFilter · function · L143-L145 — function optionalFilter(value: string)
- parseDateRange · function · L147-L153 — function parseDateRange(dateRange: string)
- buildSummaryText · function · L155-L172 — function buildSummaryText(record: { totalCount?: number; successCount?: number; failedCount?: number; skippedCount?: number; })
- mapApiLogToUi · function · L174-L212 — function mapApiLogToUi(record: BcIntegrationLogApiLike): BcIntegrationLog
- mapDetailRows · function · L214-L274 — function mapDetailRows(detail?: BcIntegrationLogDetailData): BcIntegrationLogDetailRow[]
- ColumnTitle · function · L276-L291 — function ColumnTitle({ label, helpText, }: { label: string; helpText: ReactNode; })
- getRetryButtonStyle · function · L293-L305 — function getRetryButtonStyle(retryable: boolean)
- SummaryCard · function · L307-L375 — function SummaryCard({ cardKey, value, }: { cardKey: SummaryCardKey; value: number; })
- IntegrationLogList · function · L377-L893 — IntegrationLogList = ()
- handleRetry · function · L500-L503 — handleRetry = (record: BcIntegrationLog)
