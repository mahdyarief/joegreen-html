---
description: How to write and run unit and integration tests in this repo
---

# Testing Guide

## Test Types

### Unit Test
- Pure logic, no DB, no I/O
- Mock dependencies
- Location: `tests/unit/`
- Run: `yarn test:unit`

### Integration Test
- Real DB in test environment
- Full flow with actual use cases
- Location: `tests/integration/usecases/`
- Run: `yarn test:integration`

## Repo Rules

- Tests are not run in parallel across files for this repo.
- Unit files use isolated module environments so file-specific mocks cannot be bypassed by modules cached in another file. Keep `isolate: true` and `fileParallelism: false` for the unit project.
- Prefer RBAC permission-based flow over bypassing authorization logic.
- Reuse shared fixtures from `tests/fixtures/`.
- Move heavy, shareable setup into `beforeAll` when the data can be reused safely.
- Keep `beforeEach` focused on cleaning mutable tables and resetting mocks.
- Avoid reseeding role/permission data per test.

---

## File Structure

| When | Structure | Example |
|------|-----------|---------|
| Simple CRUD entity | 1 file per entity | `role.test.ts`, `project.test.ts` |
| Complex use case | 1 file per use case | `generateProjectCode.test.ts` |
| Domain email feature | unit helpers + targeted wiring integration tests | `tests/unit/usecases/orderEmail/*`, `tests/integration/usecases/order/orderEmailWiring.test.ts`, `allowCustomerEdit.test.ts`, `updateOrder.test.ts` |

```text
tests/
├── fixtures/
│   ├── index.ts
│   └── rbac.ts
├── setup.ts
├── setupEnv.ts
├── unit/
└── integration/
    └── usecases/
```

---

## Commands

```bash
yarn test:setup
```

```bash
yarn test:unit
```

```bash
yarn test:integration
```

```bash
yarn test:unit -- tests/unit/usecases/orderEmail
```

```bash
yarn test:integration -- tests/integration/usecases/order/orderEmailWiring.test.ts
```

```bash
yarn test tests/integration/usecases/project/project.test.ts
```

```bash
yarn test -t "CreateProject"
```

---

## Fixtures

Use centralized fixtures from `tests/fixtures/index.ts`:

```typescript
import {
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    ROLE_ID,
} from '../../../fixtures'

const customer = await createTestCustomer({ company: 'My Company' })

const account = await createTestCustomerAccount(customer.id, {
    fullName: 'John Doe',
    RoleId: ROLE_ID.CUSTOMER_CREATOR,
})

const admin = await createTestInternalAccount({
    RoleId: ROLE_ID.ADMIN,
})
```

## RBAC-first Setup

- `tests/setup.ts` seeds reusable RBAC baseline once.
- `tests/fixtures/rbac.ts` is the source of truth for role IDs and permission sync helpers.
- Prefer `ROLE_ID.*` and fixture helpers over hardcoded role names or ad-hoc inserts.

Rules:
- Do not reseed roles/permissions per test.
- Do not bypass permission rules in permission-sensitive flows.
- Create accounts with the correct seeded role first.

---

## beforeAll vs beforeEach

Use `beforeAll` for:
- customers, projects, trucks, products, and accounts that are read-only in a suite
- expensive setup shared across multiple test cases

Use `beforeEach` for:
- cleaning mutable tables such as orders, notifications, logs, and sequence rows
- resetting spies and mock state

Goal:
- keep tests isolated without repeating heavy setup in every `it()`

---

## Test Structure

Use AAA structure:

```typescript
describe('Entity', () => {
    beforeEach(async () => {
        await cleanTablesAndReseed('tb_table1', 'tb_table2', 'tb_sequence')
    })

    describe('UseCaseName', () => {
        it('should [expected behavior] when [condition]', async () => {
            const customer = await createTestCustomer()

            const result = await createProjectUseCase.execute({
                name: 'Test Project',
                CustomerId: customer.id,
            })

            expect(result.id).toBeDefined()
        })
    })
})
```

---

## Edge Cases Checklist

For each use case, test:
- [ ] Happy path
- [ ] Validation errors
- [ ] Not found
- [ ] Duplicate/conflict
- [ ] Authorization
- [ ] Concurrency if relevant

---

## Email Feature Testing Pattern

For transactional email features in this repo:

- Unit test resolver, builder, and preview logic separately.
- Integration test the business flow wiring that triggers email sending.
- Mock email service and assert:
  - template key
  - recipient emails
  - important payload fields
- For preview rendering, prefer dummy payloads instead of DB reads.
- For multi-recipient flows, assert dedupe behavior.

Recommended split:
- `tests/unit/usecases/orderEmail/`
- `tests/integration/usecases/order/orderEmailWiring.test.ts`
- `tests/integration/usecases/order/allowCustomerEdit.test.ts`
- `tests/integration/usecases/order/updateOrder.test.ts`

---

## Best Practices

### Do
- Use fixtures for test data.
- Use `beforeAll` for heavy reusable setup.
- Clean DB state in `beforeEach`.
- Align test setup with seeded RBAC roles and permissions.
- Test one thing per `it()`.
- Use descriptive test names.
- Test error messages when useful.

### Do Not
- Share mutable state between tests.
- Use hardcoded IDs.
- Reseed roles/permissions per test.
- Bypass permission rules in permission-sensitive flows.
- Leave `console.log` in tests.
- Create test interdependencies.

---

## Cleanup Helpers

```typescript
import { cleanTablesAndReseed, cleanRolesExceptSeeded } from '../../../setup'

await cleanTablesAndReseed('tb_project_account', 'tb_account', 'tb_project', 'tb_sequence')
await cleanRolesExceptSeeded()
```

Note:
- RBAC baseline is seeded in `tests/setup.ts` via reusable helper.

---

## Error Testing

```typescript
it('should throw error when customer not found', async () => {
    await expect(
        createProjectUseCase.execute({
            name: 'Test',
            CustomerId: 'non-existent-id',
        })
    ).rejects.toThrow()
})
```
