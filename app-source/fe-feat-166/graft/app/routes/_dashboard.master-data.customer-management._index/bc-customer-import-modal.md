# app/routes/_dashboard.master-data.customer-management._index/bc-customer-import-modal.tsx

- SearchValues · type · L33-L37 — type SearchValues = { customerNo?: string; customerName?: string; businessRegistrationNumber?: string; };
- BcCustomerImportModalProps · interface · L39-L42 — interface BcCustomerImportModalProps
- normalizeSearchValues · function · L78-L83 — normalizeSearchValues = (values: SearchValues)
- ImportResultSummary · type · L85-L93 — type ImportResultSummary = { foundCustomerNos?: unknown[]; missingCustomerNos?: unknown[]; synced?: number; merged?: number; conflicted?: number; skipped?: number; failed?: number; };
- toNumber · function · L95-L96 — toNumber = (value: unknown)
- getImportResultSummary · function · L98-L129 — getImportResultSummary = (result: unknown)
- BcCustomerImportModal · function · L131-L538 — BcCustomerImportModal = ({ open, onClose, }: BcCustomerImportModalProps)
- stopPolling · function · L152-L157 — stopPolling = ()
- refreshCustomerList · function · L165-L167 — refreshCustomerList = ()
- clearImportResults · function · L169-L172 — clearImportResults = ()
- pollImportStatus · function · L223-L298 — pollImportStatus = (jobId: string, useDebugStatus: boolean)
- checkStatus · function · L227-L270 — checkStatus = async ()
- handleClose · function · L346-L353 — handleClose = ()
