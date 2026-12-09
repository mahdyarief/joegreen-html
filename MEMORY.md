# Project Memory — joegreen-html

> Auto-created on first session. Keep this current through the project-memory
> MCP tools (set_project_memory / update_project_memory) — not with Write/Edit.

## Architecture & Why

- (decisions plus the reason behind them)

## Conventions

- (non-obvious rules a newcomer could not infer from the code)

## Gotchas

- `scripts/smoke.mjs` takes the hash path as a positional arg (no `--path`); every run uses Chrome on port 9222, so never run two smoke/journeys-check runs at once (they hijack each other's page and profile).
- Basecoat styles every direct child of an open `<dialog>` as its panel (white 28rem box + transform); anything appended into a dialog (the tour overlay) needs its own tag and `all:unset`.
- `html` from `js/lib/dom.js` escapes interpolated strings, so `${cond ? 'attr="x"' : ""}` breaks; put the condition inside the attribute value.

## Key files

- `path/to/file` — purpose

## Recent Sessions

- 2026-12-06: Journey 0 chapters made step by step with per-step `act` (Skip runs it), Exit stays on the page, searchable /journeys list, page loading spinner, `scripts/journeys-check.mjs` (normal + `--skip`) all PASS; pushed on branch feat/guided-journey-0-steps.
- 2026-12-05: Added shared localStorage stock state for web and mobile scans, including reset; module, inventory and lifecycle checks pass, browser acceptance remains unrun because configured Chrome is unavailable on Linux.
- 2026-12-05: Project memory created.
