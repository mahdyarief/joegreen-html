---
name: bullmq-scheduling
description: >
  BullMQ job scheduling patterns for this project. Use when creating,
  modifying, or debugging scheduled/repeatable jobs, cron jobs, workers,
  queue prefixes, or queue-based task scheduling.
---

# BullMQ Job Scheduling

## Architecture

- Backend registers startup schedulers in `src/jobs/` through `initJobs()` from `app.ts`.
- Backend exposes non-production admin CRUD API in `src/usecases/jobScheduler/`.
- Queue names are defined in `src/config/BullMQConfig.ts` as `QUEUE_NAMES`.
- Queue instances are created through `src/queues/QueueManager.ts`.
- Flow producers are created through `src/queues/MultiQueueManager.ts`.
- Workers live in the separate `integration` repo and process the jobs.

## Shared Redis Namespace

BullMQ keys are isolated with BullMQ's native `prefix` option, controlled by `BULLMQ_PREFIX`.

```txt
<BULLMQ_PREFIX>:<queue-name>:*
```

Expected prefixes:

- Local example: `jg-local`
- Development example: `jg-dev`
- MYSG: `jg-mysg`
- ID: `jg-id`

Rules:

- Do not use `ioredis` `keyPrefix` for BullMQ.
- Do not create raw queues without applying the project prefix.
- Backend and worker must use the same `BULLMQ_PREFIX` for the same deployment.
- Use `SCAN`, not `KEYS`, when inspecting BullMQ keys.
- Redis `maxmemory-policy` must be `noeviction` for BullMQ reliability.

## Available Queues

Defined in `src/config/BullMQConfig.ts`. Always check that file before adding or referencing a queue.

Common current queues include:

| Queue Name | Purpose |
|------------|---------|
| `BC_MASTER_PULL_SYNC` | BC customer/item pull sync |
| `BC_BSO_PULL_SYNC` | BC blanket sales order pull sync |
| `BC_PROD_ORDER_PULL_SYNC` | BC production order pull sync |
| `UPLOAD_CLEANUP` | Upload cleanup scheduler |
| `QR_BATCH_EXPORT_PDF` | QR batch PDF export |

## Key APIs

```typescript
await queue.upsertJobScheduler(
    schedulerId,
    {
        pattern: '0 0 * * * *',
        tz: 'Asia/Singapore',
    },
    {
        name: 'job-name',
        data: { id: 'small-reference-only' },
        opts: { removeOnComplete: true },
    },
)
```

Use:

- `upsertJobScheduler` for idempotent registration.
- `removeJobScheduler` only for explicit scheduler removal.
- `getJobSchedulers` when comparing existing scheduler config.

## Creating Or Updating A Scheduled Job

1. Add or confirm the queue name in `QUEUE_NAMES`.
2. Add cron/env configuration in `src/config/EnvConfig.ts` and env templates when the schedule must differ per deployment.
3. Create or update the job initializer in `src/jobs/`.
4. Use `QueueManager` to get the queue.
5. Use a stable scheduler ID and small job payload.
6. Upsert the scheduler on startup.
7. If an existing scheduler's pattern or timezone differs from config, upsert it again so deployments can roll schedules forward.
8. Export and call the initializer from `src/jobs/index.ts`.
9. Confirm the worker repo has a matching processor and queue prefix.

## Cron Pattern

Use 6-field cron with seconds:

```txt
sec min hour day-of-month month day-of-week
```

Examples:

| Pattern | Meaning |
|---------|---------|
| `0 0 * * * *` | Every hour at minute 0 |
| `0 30 9 * * 1-5` | Weekdays at 09:30 |
| `0 0 0 * * *` | Daily at midnight |
| `0 30 4 * * *` | Daily at 04:30 |

For shared MYSG/ID deployments, stagger heavy jobs so they do not start together and overload MySQL or BC.

## Admin API Endpoints

Non-production only. Routes live in `src/routes/v1/JobSchedulerRouter.ts`.

| Method | Path | Action |
|--------|------|--------|
| POST | `/v1/job-schedulers` | Upsert scheduler |
| GET | `/v1/job-schedulers` | List all, optional `queueName` filter |
| GET | `/v1/job-schedulers/:schedulerId` | Get one, requires `queueName` |
| DELETE | `/v1/job-schedulers/:schedulerId` | Delete, requires `queueName` |

## Verification

Ask the user to run:

```bash
yarn build
yarn test tests/unit/jobs
```

Manual Redis inspection:

```bash
redis-cli -u "$REDIS_URL" --scan --pattern "jg-local:BC_*"
redis-cli -u "$REDIS_URL" --scan --pattern "jg-local:UPLOAD_CLEANUP:*"
redis-cli -u "$REDIS_URL" --scan --pattern "bull:*"
```

Expected: new queue keys appear under `BULLMQ_PREFIX`; new default `bull:*` keys do not grow.

## Reference Files

| Component | Path |
|-----------|------|
| Entry point | `src/jobs/index.ts` |
| BC schedulers | `src/jobs/BcPullSyncJob.ts` |
| Upload cleanup scheduler | `src/jobs/UploadCleanupJob.ts` |
| Schema | `src/schemas/JobSchedulerSchema.ts` |
| Use cases | `src/usecases/jobScheduler/` |
| Controller | `src/controllers/api/JobSchedulerController.ts` |
| Router | `src/routes/v1/JobSchedulerRouter.ts` |
| Queue config | `src/config/BullMQConfig.ts` |
| Queue manager | `src/queues/QueueManager.ts` |
| Flow manager | `src/queues/MultiQueueManager.ts` |
