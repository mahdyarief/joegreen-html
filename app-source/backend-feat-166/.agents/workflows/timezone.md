---
description: Timezone rules, contracts, and implementation checklist
---

# Timezone Workflow

## Goals
- Business rules are consistent globally.
- Date handling is deterministic.
- FE and BE use the same source of truth.

## Business Timezone
- Business timezone: `Asia/Singapore`.
- All business rules (lead time, blackout, cutoff, reporting) are evaluated in SG time.
- User local timezone does not affect business validation.

## Runtime / Docker
- OS/Docker timezone should be `UTC`.
- Logs are in UTC.
- Do not rely on server local time for business logic.

## Data Storage (DB)
- `DATE` columns store date-only (`YYYY-MM-DD`), no timezone.
- `DATETIME/TIMESTAMP` columns store UTC only.
- Never store local time in DB.

## FE ↔ BE Contract
### FE → BE
- Date-only fields: `YYYY-MM-DD` (assumed SG date).
- Datetime fields: UTC ISO (e.g., `2026-02-04T12:30:00Z`).

### BE → FE
- Date-only fields: return `YYYY-MM-DD` as-is.
- Datetime fields: return UTC ISO.
- FE converts datetime to user timezone if needed.

## Filtering / Queries
- Default filter timezone: SG.
- If FE supplies `timezone`, backend uses it for date-only filters.
- Use `toUtcRangeFromDateOnly(dateOnly, timezone)` for createdAt range.

## Validation Rules
All business validations use SG time:
- Lead time
- Blackout
- Cutoff (if added)

Use `TimeHelper` utilities; do not use `new Date()` for business logic.

## Cron / Queue
- Schedules are computed in SG time.
- Convert SG schedule to UTC for `runAt`/`delay`.
- Store `runAtUtc` in payload if audit is needed.

## Required Helpers
Use these helpers consistently:
- `nowSg()`
- `todaySgDateOnly()`
- `parseDateOnlyInTz()`
- `toUtcRangeFromDateOnly()`
- `formatBusinessDateEnSg()`

## Do / Don’t
**Do**
- Use `nowSg()` for period-based codes (monthly/yearly sequences).
- Validate date-only with SG context.
- Mark audit timestamps with `new Date()` (UTC instant).

**Don’t**
- Use `new Date()` for business rules or date-only comparisons.
- Mix local time into DB fields.
- Expand blackout ranges into per-day lists for validation.

## Checklist
- [ ] Code periods use `nowSg()`.
- [ ] Date-only validation uses `parseDateOnlyInTz()`.
- [ ] Filters use `toUtcRangeFromDateOnly()`.
- [ ] Swagger documents UTC vs date-only clearly.
- [ ] FE respects `GetOrderConfig` response.
