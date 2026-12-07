---
description: Contract-first workflow for non-trivial fullstack features covering scoped audit, planning, BE/FE coordination, API contract freeze, batch execution, verification, and token-efficient AI usage.
---

# Fullstack Feature Workflow

## Purpose

Use this workflow for non-trivial fullstack features involving backend, frontend, database, API contracts, workers, or multiple implementation steps.

Goals:

* senior-level, production-grade, and industry-standard solutions;
* efficient, effective, and pragmatic implementation;
* minimal sufficient context;
* contract-first BE/FE development;
* scoped implementation;
* low token/context waste.

---

## Principles

* Prefer the simplest correct solution.
* Follow existing architecture, conventions, rules, and patterns.
* Keep solutions KISS, DRY, clean, maintainable, and proportionally scalable.
* Avoid premature abstraction, optimization, and unrelated refactors.
* Keep DB queries lightweight and efficient.
* Avoid N+1, unnecessary queries, full scans, and excessive round trips.
* Use bulk/chunk operations only when volume requires them.
* Add indexes only for clear query paths and real needs.
* Prioritize correctness, readability, reliability, performance, and maintainability.
* Optimize only where it provides clear practical value.

---

## Context

Do not scan the whole repository by default.

Start with:

1. applicable project rules;
2. task requirements or handoff;
3. relevant module or entry point;
4. direct dependencies as needed.

Expand context progressively.

Use existing plans, contracts, and handoffs as compressed source-of-truth instead of rereading long history.

---

## Workflow

### 1. Understand

Identify:

* confirmed requirements;
* assumptions;
* open questions;
* constraints;
* out-of-scope items.

If the user says **"Diskusi dulu"**:

* respond briefly and directly;
* do not edit files;
* do not start implementation.

### 2. Scoped Audit

Inspect only relevant execution paths.

Summarize:

* current flow;
* affected areas;
* gaps;
* risks;
* open questions;
* recommended safe MVP;
* relevant performance concerns.

### 3. Decision Gate

Lock relevant decisions before implementation:

* schema/types/nullability;
* lifecycle/status;
* validation;
* API contract;
* permissions;
* idempotency;
* retry/error behavior;
* transaction/concurrency;
* worker and FE impact.

Do not silently convert critical open questions into assumptions.

### 4. Implementation Plan

Create or update the feature plan (for example, `crt-integration-plan.md`).

Split work into small, dependency-aware batches, for example:

* foundation/contract;
* DB/model;
* schema/constants/API;
* frontend;
* backend service/usecase;
* controller/router;
* worker;
* tests;
* verification;
* documentation.

Each batch should have a clear scope and verification checklist.

Plan by dependency, not by a fixed number of batches:

* complete foundation and decisions first, including constants, migration files, and models where needed;
* complete the HTTP contract next: schema/DTO, controller and route wiring, and final OpenAPI/Swagger definitions; business logic may follow in backend batches;
* place an explicit SDK-generation checkpoint after the HTTP contract is final;
* then split backend and frontend into independent, parallel batch sequences, with as many batches as each side needs;
* end with a frontend handoff and a main-thread integration check.

Example sequence (illustrative, not a required batch count):

* Batch 0, main: decisions, plan, constants, migration file, and model changes.
* Batch 1, main: final schema/DTO, controller, route wiring, and Swagger contract. Business logic may remain for later batches.
* Checkpoint 1: the user generates the SDK, then forks the main thread for FE work.
* A2-A4, main BE track: implement validation/use cases, persistence and response mapping, then backend tests and documentation.
* B2-B4, forked FE track in parallel: implement form/API integration, views, then a browser-test Markdown file with expected-result checkboxes.
* Checkpoint 2: the user runs the backend commands reported by the main thread and the frontend commands reported by the FE thread; each thread handles its own results.
* FE handoff to main, then final main-thread BE/FE cross-check. Close the FE thread only after the handoff is accepted.

### 5. Contract Freeze

Before FE work diverges, freeze:

* endpoint/method;
* request/response;
* field names;
* types;
* required/optional;
* nullability;
* enums/status;
* errors;
* pagination if applicable.

When using OpenAPI/Swagger, BE and FE must use the same generated contract/types.

Any later contract change must be explicit and synchronized.
The HTTP contract must be complete before SDK generation; do not publish a provisional Swagger definition that will knowingly change during backend implementation.

### 6. Batch Execution

Execute only the requested batch.

* Patch only relevant files.
* Follow existing patterns.
* Do not work ahead.
* Avoid unrelated refactors.
* Update the batch checklist.

If implementation reveals a design blocker, stop the affected work and return to the decision stage.

---

## FE Fork

After contract freeze and user-run SDK generation, the user forks the main thread to create the FE thread. The fork inherits completed conversation history up to that point, including the agreed contract and plan. Select the FE repository as the fork's working scope; do not assume it shares the backend repository or worktree.

Backend and frontend then proceed in separate threads in parallel. Their batch counts and numbering do not need to match. Do not delay FE implementation until all backend business logic is complete.

The main thread owns foundation, the final HTTP contract, and the SDK checkpoint. After that, the main BE track and the FE thread work in parallel until the FE handoff returns to the main thread.

Main remains the source-of-truth for:

* architecture;
* contract;
* backend;
* worker;
* integration;
* cross-cutting decisions.

FE fork focuses on FE implementation and debugging.

When browser testing is the agreed FE verification method, the final FE batch produces a Markdown file with user-executable test cases: prerequisites, browser steps, and expected results as checkboxes. Do not introduce an FE test framework when that is outside the agreed scope.

New messages and decisions after the fork are not automatically synchronized between threads. Report any contract mismatch to the main thread as soon as it appears. Do not silently change Swagger or regenerate SDK in only one thread.

After FE implementation is complete, the FE thread gives the user its build/run commands and browser-test document. The user runs the commands and reports results in the FE thread; address any failures there before sending a short handoff to the main thread containing:

* contract used;
* completed behavior;
* changed areas;
* verification status;
* assumptions;
* remaining risks.

The main thread acknowledges and validates this handoff, then performs the BE/FE integration check. Close the FE thread only after its handoff is accepted and no FE follow-up remains.

---

## Verification

Before completion, verify relevant areas:

* DB schema, query paths, and indexes;
* backend validation, permissions, lifecycle, and errors;
* worker retry/idempotency;
* FE types, nullability, states, and permissions;
* BE/FE contract consistency.

No undocumented contract drift.

---

## Manual Command Boundary

If the user wants to run commands manually, do not run:

* migrations;
* builds;
* tests;
* SDK/API generation;
* deploys;
* destructive commands.

Group command requests at checkpoints rather than after every batch:

1. After the final HTTP contract, the main thread gives the SDK-generation commands; the user runs them and reports the result before parallel work starts.
2. After backend batches, the main thread gives the relevant migration, backend test, and build commands in dependency order; the user reports results there.
3. After frontend batches, the FE thread gives the frontend build/run commands and browser-test document; the user reports results there.

Each thread follows up on its own command results before the FE handoff and final integration check. Exceptions require a concrete blocker and an explanation to the user.

For debugging, prefer relevant errors and stack traces instead of full logs.

---

## Token Efficiency

* Read only relevant files.
* Avoid repeated repository scans.
* Reuse plan/handoff summaries.
* Do not revisit settled decisions without new evidence.
* Avoid verbose execution commentary.
* Avoid repeated retries without new information.
* Prefer existing patterns over exploring unnecessary alternatives.

> Minimum sufficient context, maximum relevant signal.

---

## Model Strategy

Use the lightest model that can reliably complete the task:

* **Efficient** → mechanical or bounded work.
* **Balanced** → normal implementation.
* **Strong reasoning** → planning, ambiguity, architecture, or hard debugging.

Escalate capability instead of repeatedly retrying a model that clearly does not understand the task.

---

## Definition of Done

A feature is complete when:

* requirements are met;
* important decisions are resolved;
* planned batches are complete;
* BE/FE/worker remain aligned;
* relevant verification passes;
* no known critical regression remains;
* source-of-truth documentation is updated;
* remaining assumptions or risks are recorded.
