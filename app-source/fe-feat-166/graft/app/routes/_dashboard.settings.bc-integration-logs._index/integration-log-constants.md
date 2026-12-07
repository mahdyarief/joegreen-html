# app/routes/_dashboard.settings.bc-integration-logs._index/integration-log-constants.ts

- BcIntegrationLogStatus · type · L10-L19 — type BcIntegrationLogStatus = | "PENDING" | "PROCESSING" | "SUCCESS" | "PARTIAL_SUCCESS" | "FAILED" | "RETRY_SCHEDULED" | "CANCELLED" | "SKIPPED" | "STALE";
- BcIntegrationLogDirection · type · L21-L23 — type BcIntegrationLogDirection = | "BC_TO_EORDERING" | "EORDERING_TO_BC";
- BcIntegrationLogAction · type · L25-L25 — type BcIntegrationLogAction = "PULL" | "IMPORT" | "PUSH";
- BcIntegrationLogDomain · type · L27-L36 — type BcIntegrationLogDomain = | "CUSTOMER" | "ITEM" | "BLANKET_SALES_ORDER" | "PRODUCTION_ORDER" | "RESOURCE" | "INVENTORY_BALANCE" | "SO_STAGING" | "PRODUCTION_ENTRY" | "SYSTEM";
- BcIntegrationLogSearchField · type · L38-L44 — type BcIntegrationLogSearchField = | "ALL" | "RUN_ID" | "SOURCE_ID" | "REFERENCE_ID" | "QUEUE_JOB_ID" | "ERROR";
- parseBcIntegrationLogSearchField · function · L70-L76 — function parseBcIntegrationLogSearchField( value: string | null, ): BcIntegrationLogSearchField
- SummaryCardKey · type · L78-L78 — type SummaryCardKey = "total" | "processing" | "partial" | "failed";
- SummaryCardTheme · type · L80-L87 — type SummaryCardTheme = { title: string; helperText: string; icon: ComponentType; accentColor: string; iconBackground: string; borderColor: string; };
- getBcIntegrationLogStatusColor · function · L185-L207 — function getBcIntegrationLogStatusColor( status: BcIntegrationLogStatus, ): TagColor
