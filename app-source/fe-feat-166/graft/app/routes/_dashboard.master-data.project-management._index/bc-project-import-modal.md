# app/routes/_dashboard.master-data.project-management._index/bc-project-import-modal.tsx

- SearchValues · type · L38-L43 — type SearchValues = { codePrefix?: string; bsoNoPrefix?: string; projectName?: string; customerNoPrefix?: string; };
- BcProjectImportModalProps · interface · L45-L48 — interface BcProjectImportModalProps
- normalizeSearchValues · function · L95-L100 — normalizeSearchValues = (values: SearchValues)
- ImportResultSummary · type · L102-L115 — type ImportResultSummary = { selectedBsoNos?: unknown[]; foundBsoNos?: unknown[]; missingBsoNos?: unknown[]; imported?: number; alreadyImported?: number; skipped?: number; conflicted?: number; failed?: number; synced?: number; merged?: number; skippedCompletedBsos?: number; skippedUnsupportedStatusBsos?: number; };
- toNumber · function · L117-L118 — toNumber = (value: unknown)
- isProjectAlreadyImported · function · L120-L121 — isProjectAlreadyImported = (record: BcProjectSearchRow)
- isProjectBsoStatusImportable · function · L124-L125 — isProjectBsoStatusImportable = (record: BcProjectSearchRow)
- getProjectImportDisableReason · function · L128-L138 — getProjectImportDisableReason = (record: BcProjectSearchRow)
- getProjectImportStatusTag · function · L141-L152 — getProjectImportStatusTag = (record: BcProjectSearchRow)
- getErrorDescription · function · L154-L158 — getErrorDescription = (error: unknown, fallback: string)
- getImportResultSummary · function · L160-L203 — getImportResultSummary = (result: unknown)
- BcProjectImportModal · function · L205-L635 — BcProjectImportModal = ({ open, onClose }: BcProjectImportModalProps)
- stopPolling · function · L221-L226 — stopPolling = ()
- refreshProjectList · function · L234-L236 — refreshProjectList = ()
- clearImportResults · function · L238-L241 — clearImportResults = ()
- pollImportStatus · function · L293-L368 — pollImportStatus = (jobId: string, useDebugStatus: boolean)
- checkStatus · function · L297-L340 — checkStatus = async ()
- handleClose · function · L417-L424 — handleClose = ()
