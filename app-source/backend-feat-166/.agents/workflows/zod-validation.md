---
description: Zod validation patterns, error handling, and locales usage
---

# Zod Validation Guide

> **📚 Library Documentation**: Check Zod docs using **context7 MCP** tool (`mcp_context7_query-docs`) for latest API.

> **🌐 Translation**: Custom validation messages should use translation keys from `locales/en.json` and `locales/id.json`.

## Helper Functions

Located in `src/helpers/ZodHelper.ts`:

| Function | Use Case |
|----------|----------|
| `validate(schema, data)` | Single error, throws on fail |
| `validateAll(schema, data)` | All errors, returns result object |
| `validateAllOrThrow(schema, data)` | All errors, throws with errors array |

---

## Usage Patterns

### 1. Single Error (Simple)

```typescript
import { validate } from '../../helpers/ZodHelper'
import { CreateNoteSchema } from '../../schemas/NoteSchema'

const dto = validate(CreateNoteSchema, input)
```

Response on error:
```json
{
  "message": "title: String must contain at least 1 character"
}
```

### 2. All Errors (Forms)

```typescript
import { validateAllOrThrow } from '../../helpers/ZodHelper'

const dto = validateAllOrThrow(CreateNoteSchema, input)
```

Response on error:
```json
{
  "message": "title: String must contain at least 1 character",
  "errors": [
    { "path": "title", "message": "String must contain at least 1 character" },
    { "path": "content", "message": "Invalid input" }
  ]
}
```

---

## Error Message Approaches

### Approach 1: Zod Locales (Default)

Use Zod built-in messages, configured in `app.ts`:

```typescript
import { z } from 'zod'
z.config(z.locales.en())  // or z.locales.id()
```

Schema:
```typescript
title: z.string().min(1).max(255)
```

Output: `"String must contain at least 1 character"` (from Zod)

### Approach 2: Custom Keys (Translation)

Use custom error keys translated via LangHelper:

Schema:
```typescript
title: z.string().min(1, { error: 'TitleRequired' }).max(255, { error: 'TitleTooLong' })
```

Translation in `locales/en.json`:
```json
{
  "TitleRequired": "Title is required",
  "TitleTooLong": "Title must not exceed 255 characters"
}
```

Output: `"Title is required"` (from locales)

---

## Schema Examples

### Basic Field Types

> **⚠️ Zod v4**: Use top-level validators like `z.uuid()`, `z.email()` instead of deprecated `z.string().uuid()`.

```typescript
import { z } from '../helpers/ZodHelper'

const Schema = z.object({
    // Required string
    name: z.string().min(1).max(255),
    
    // Optional string
    description: z.string().optional(),
    
    // Number (auto-coerce from query string)
    page: z.coerce.number().min(1).default(1),
    
    // Boolean
    active: z.boolean().default(true),
    
    // Email (Zod v4 top-level)
    email: z.email(),
    
    // UUID (Zod v4 top-level)
    id: z.uuid(),
    
    // Enum
    status: z.enum(['draft', 'published', 'archived']),
    
    // Array
    tags: z.array(z.string()),
    
    // Nested object
    meta: z.object({
        key: z.string(),
        value: z.string(),
    }),
})
```

### Query Params (Pagination) - Using CommonSchema

Use reusable fields from `src/schemas/CommonSchema.ts`:

```typescript
import { listQueryFields, statusField, uuidField } from './CommonSchema'

// Extend listQueryFields for entity-specific filters
export const ListProjectsQuerySchema = listQueryFields.extend({
    CustomerId: uuidField.optional(),
    status: statusField,
})
```

Available reusable fields:
| Field | Description |
|-------|-------------|
| `listQueryFields` | page, pageSize, search |
| `paginationFields` | page, pageSize only |
| `statusField` | ACTIVE/INACTIVE enum, optional |
| `uuidField` | z.uuid() |
| `strongPasswordSchema` | Password with strength rules |
| `passwordFieldsShape` | password + confirmPassword |

---

## Where to Validate

| Location | When to use |
|----------|-------------|
| **UseCase** | Default, recommended |
| **Controller** | Early validation before UseCase |

---

## HTTP Status

Validation errors return **HTTP 422 Unprocessable Entity**

---

## Reference

- Common fields: `src/schemas/CommonSchema.ts`
- Sample schema: `src/schemas/AccountSchema.ts`

