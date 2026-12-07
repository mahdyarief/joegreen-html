# Frontend Documentation Guidance

- Start with [docs/README.md](docs/README.md) and read only the feature guidance relevant to the task before exploring source.
- For Production Planning and Stock Report, use their guides in `docs/features/stock_movement/production-planning.md` and `stock-report.md`. Their combined browser QA lives in `docs/testing/stock_movement/production-planning-stock-report-browser-test.md`; reuse the separate Scan History checklist rather than duplicating its cases.
- For Stock Movement Undo, read [the maintenance guide](docs/features/stock_movement/undo.md). It maps affected files, FE/BE ownership, API assumptions, cache/error guards and debug behavior.
- For its QA steps and verification evidence, use [the testing checklist](docs/testing/stock_movement/stock-movement-undo-browser-test.md). Do not duplicate it in feature docs or temporary plans/handoffs.
- For Scan Report / Scan History per User, start with Context At A Glance and Read By Task in [the feature guide](docs/features/stock_movement/scan-report.md); follow only relevant source and BE references. Browser steps/results belong to [the QA checklist](docs/testing/stock_movement/scan-report-browser-test.md), not the feature guide.
- QA owns Debug/browser and real API checklist execution. Developer/owner supplies the safe environment and runs build, typecheck, generators, migrations and server commands. Agent live testing requires explicit permission and a verified LOCAL target.
- Keep Executed, Owner-reported, Pending and Skipped evidence distinct. Source readiness or handoff does not imply QA acceptance. Preserve unverified gaps when handing off.
- Update durable feature docs when behavior changes; keep BE-owned rules/contracts aligned with the permanent BE references. Transfer decisions and outstanding verification into durable docs before removing temporary plans/handoffs.

## Documentation Format

- Keep `docs/README.md` as the feature index and navigation entry point. Do not put detailed feature behavior or test evidence there.
- Put durable FE behavior, scope, source map, ownership, permission/cache/error boundaries, verification limits, and BE references in `docs/features/<module>/`.
- Put browser steps, prerequisites, fixtures, expected results, evidence, and handoff status in `docs/testing/<module>/`.
- Use concise headings and tables where they improve scanning. Record current behavior and accepted decisions, not conversation transcripts or temporary implementation history.
- Keep one source of truth for each contract or evidence set. Cross-reference BE documents instead of copying endpoint schemas, DB evidence, or worker results into FE docs.
- Mark verification explicitly as `Executed`, `Owner-reported`, `Pending`, `Skipped`, `PASS`, `FAIL`, `NOT RUN`, or `DEFERRED` as applicable. Do not infer QA acceptance from source review or build/typecheck results.
