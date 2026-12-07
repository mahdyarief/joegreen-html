---
description: Backend architecture patterns, folder structure, and development rules
---

# Architecture Guide

> **📚 Library Documentation**: When using any library (zod, sequelize, express, etc), always check documentation first using **context7 MCP** tool (`mcp_context7_query-docs`).

> **🌐 Translation**: Use `locales/en.json` and `locales/id.json` for all user-facing messages. See Translation section below.

## Folder Structure

```
backend/
├── config/               # Environment & app configuration
├── consoles/             # CLI scripts (ApiDocsGen.js)
├── locales/              # Translation files (en.json, id.json)
├── migrations/           # Sequelize migrations
├── public/               # Static files, generated api-docs.json
├── src/
│   ├── config/           # AllConfig.ts
│   ├── controllers/
│   │   ├── api/          # REST API controllers
│   │   └── web/          # Web page controllers
│   ├── helpers/          # Utility functions (ErrorHelper, LangHelper, ZodHelper)
│   ├── middlewares/      # Express middlewares (AuthMiddleware)
│   ├── models/           # Sequelize models
│   ├── routes/
│   │   └── v1/           # API routes per entity
│   ├── schemas/          # Zod validation schemas
│   ├── usecases/         # Business logic (one folder per entity)
│   └── app.ts            # Express app setup
└── .agent/workflows/     # AI/Dev workflows
```

---

## Layer Architecture

```
Request → Controller → UseCase → Model → Database
                ↓
           Response
```

| Layer | Responsibility |
|-------|----------------|
| **Controller** | HTTP handling, request/response formatting |
| **UseCase** | Business logic, validation, orchestration |
| **Model** | Database operations (Sequelize) |
| **Helper** | Shared utilities (errors, translation, validation) |

---

## Import Rules

```
Controller → UseCase          ✅
UseCase → UseCase (one-way)   ✅ (Orchestrator)
UseCase → Helper              ✅
Helper → UseCase              ❌
UseCase ↔ UseCase (circular)  ❌
```

---

## UseCase Patterns

### 1. Simple UseCase (single responsibility)
```typescript
// CreateNoteUseCase.ts
export class CreateNoteUseCase {
    async execute(input: unknown): Promise<Result> {
        const dto = validate(Schema, input)
        // Single operation
        return await Model.create(data)
    }
}
```

### 2. Orchestrator UseCase (multiple operations)
```typescript
// BulkArchiveNotesUseCase.ts
export class BulkArchiveNotesUseCase {
    async execute(input: unknown): Promise<Result> {
        const dto = validate(Schema, input)
        // Loop through items
        for (const id of dto.ids) {
            await archiveNoteUseCase.execute(id)
        }
        return { archived: dto.ids.length }
    }
}
```

### When to use:
- **Simple**: CRUD operations, single entity
- **Orchestrator**: Bulk operations, multi-step process

---

## OneWay Data Flow

```
Controller receives request
    ↓
UseCase validates & processes
    ↓
Model interacts with DB
    ↓
UseCase returns result
    ↓
Controller formats response
```

**Rules:**
- Controller NEVER calls Model directly
- Validation can be in UseCase (default) OR Controller (early fail)
- Errors bubble up (throw) and caught by error handler

---

## Response Format

### 1. GetAll (Pagination)
```json
{
  "message": "Data retrieved successfully",
  "data": {
    "count": 100,
    "records": [...],
    "page": 1,
    "pageSize": 10,
    "pageNum": 10
  }
}
```
**HTTP Status:** 200

**Query params:** `?page=1&pageSize=10`

### 2. FindById
```json
{
  "message": "Data retrieved successfully",
  "data": { ... }
}
```
**HTTP Status:** 200

### 3. Create
```json
{
  "message": "Data created successfully",
  "data": { "id": "uuid-xxx" }
}
```
**HTTP Status:** 201

### 4. Update
```json
{
  "message": "Data updated successfully"
}
```
**HTTP Status:** 200

### 5. Delete
```json
{
  "message": "Data deleted successfully"
}
```
**HTTP Status:** 200

### 6. Error Response
```json
{
  "message": "Error message"
}
```

### 7. Validation Error (422)
```json
{
  "message": "field: Error message",
  "errors": [
    { "path": "field", "message": "Error message" }
  ]
}
```

---

## HTTP Status Codes

| Code | Use Case |
|------|----------|
| 200 | Success (GET, PUT, PATCH, DELETE) |
| 201 | Created (POST) |
| 400 | Bad request |
| 401 | Unauthorized (no/invalid token) |
| 403 | Forbidden (no permission) |
| 404 | Not found |
| 409 | Conflict (unique constraint) |
| 422 | Validation error |
| 500 | Internal server error |

---

## Naming Conventions

| Type | Format | Example |
|------|--------|---------|
| Table | `tb_{entity}` | `tb_note`, `tb_user` |
| Model | `{Entity}Model` | `NoteModel`, `UserModel` |
| UseCase | `{Action}{Entity}UseCase` | `CreateNoteUseCase` |
| Controller | `{Entity}Controller` | `NoteController` |
| Schema | `{Action}{Entity}Schema` | `CreateNoteSchema` |
| Router | `{Entity}Router` | `NoteRouter` |

---

## Translation (LangHelper)

Use `langHelper.t('Key')` for:
- Success messages: `DataCreatedSuccessfully`
- Error messages: `EntityNotFound`
- Validation keys: `TitleRequired`

Template with params: `langHelper.t('EntityNotFound', { entity: 'Note' })`

Files: `locales/en.json`, `locales/id.json`

---

## Database Conventions

| Convention | Example |
|------------|---------|
| Table prefix | `tb_` |
| Primary key | `id` (UUID string) |
| Timestamps | `createdAt`, `updatedAt` |
| Index naming | `idx_{table}_{column}_unique` |

---

## Sample Reference

See `Note` entity as complete sample:

| Component | Path |
|-----------|------|
| Migration | `migrations/20260112*-create-tb_note.js` |
| Model | `src/models/NoteModel.ts` |
| Schema | `src/schemas/NoteSchema.ts` |
| UseCases | `src/usecases/note/` |
| Controller | `src/controllers/api/NoteController.ts` |
| Routes | `src/routes/v1/NoteRouter.ts` |