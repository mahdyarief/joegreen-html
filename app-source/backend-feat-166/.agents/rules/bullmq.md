---
trigger: manual
description: BullMQ conventions and constraints for this project
---

# BullMQ Constraints

## MUST

- Use 6-field cron patterns with seconds, for example `0 0 * * * *`.
- Use `upsertJobScheduler` for idempotent recurring job registration.
- Queue names must come from `QUEUE_NAMES` in `src/config/BullMQConfig.ts`.
- Create queues through `QueueManager` / `MultiQueueManager` so `BULLMQ_PREFIX` is applied consistently.
- Keep startup scheduler registration idempotent and safe for multi-instance deployments.
- Update an existing scheduler when the saved cron pattern or timezone differs from config.
- Keep `BULLMQ_PREFIX` set in any shared Redis deployment.
- Keep Redis `maxmemory-policy` as `noeviction` for BullMQ reliability.
- Confirm the worker repo uses the same queue names and `BULLMQ_PREFIX`.

## DO NOT

- Do not use `ioredis` `keyPrefix` for BullMQ.
- Do not create raw `new Queue(...)`, `new Worker(...)`, or `new FlowProducer(...)` without the project prefix config.
- Do not use `node-cron`, `node-schedule`, or `setInterval` for recurring jobs.
- Do not store large business payloads in job data; pass references/IDs and fetch details in the worker.
- Do not run Redis `FLUSHALL`, `FLUSHDB`, or production `KEYS` cleanup against shared Redis.

## Shared Redis Namespace

BullMQ keys are isolated by BullMQ's native `prefix` option:

```txt
<BULLMQ_PREFIX>:<queue-name>:*
```

Expected prefixes:

- Local/development examples: `jg-local` or `jg-dev`
- MYSG: `jg-mysg`
- ID: `jg-id`

Use `SCAN` for manual verification:

```bash
redis-cli -u "$REDIS_URL" --scan --pattern "jg-local:*"
redis-cli -u "$REDIS_URL" --scan --pattern "bull:*"
```

New deployments should create BullMQ keys under the configured prefix and should not grow new `bull:*` keys.

## Ownership

- Backend dispatches and schedules jobs.
- Worker repo processes jobs.
- Both repos must agree on queue names, job names, payload contracts, timezone, and `BULLMQ_PREFIX`.
