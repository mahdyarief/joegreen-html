# Frontend Documentation

Read the relevant feature document before exploring source. Follow its file map and open only the modules affected by the requested change.

For AI continuation, use `AGENTS.md` as the entry guidance, this index to select the module, and the feature guide's summary/task routing to load only relevant context. Feature docs retain current behavior and decision rationale, not conversation transcripts. If the receiving AI cannot access the repository, supply the relevant document content with the handoff; a local path alone is not sufficient context.

| Feature | Maintenance guide | QA checklist |
| --- | --- | --- |
| Production Planning | [Feature guide](features/stock_movement/production-planning.md) | [Real Planning B2-B4 and existing QR/Stock QA](testing/stock_movement/production-planning-stock-report-browser-test.md) |
| Yard Configuration | [Feature guide](features/master_data/yard-configuration.md) | [Browser QA](testing/master_data/yard-configuration-browser-test.md) |
| Sales Order Planning Monitor | [Feature guide](features/stock_movement/sales-order-planning-monitor.md) | [Real Monitor B5 checklist](testing/stock_movement/production-planning-stock-report-browser-test.md#real-planning-b5-sales-order-monitor) |
| Stock Movement Undo | [Feature guide](features/stock_movement/undo.md) | [Debug and real API tests](testing/stock_movement/stock-movement-undo-browser-test.md) |
| Stock Movement / Scan History | [Feature guide and developer quick checks](features/stock_movement/scan-report.md) | [Browser-only QA](testing/stock_movement/scan-report-browser-test.md) |
| Stock Report | [Feature guide](features/stock_movement/stock-report.md) | [PL-300 browser QA](testing/stock_movement/production-planning-stock-report-browser-test.md) |
| Order Verification | - | [Browser QA](testing/order/T2610906-flexible-panel-length-browser-test.md) |
