---
description: Error handling patterns, HTTP codes, and translation
---

# Error Handling Guide

## Error Helper Functions

Located in `src/helpers/ErrorHelper.ts`:

> **🌐 Auto-Translation**: Most error helpers automatically translate using `langHelper.t()`. Just pass the translation key!

| Function | HTTP | Auto Translate | Usage |
|----------|------|----------------|-------|
| `internalError(key)` | 500 | ✅ Yes | Pass translation key |
| `badRequest(key)` | 400 | ✅ Yes | Pass translation key (e.g., `'RoleMustBeCustomer'`) |
| `unauthorized(key)` | 401 | ✅ Yes | Pass translation key (e.g., `'InvalidCredentials'`) |
| `accessDenied(key)` | 403 | ✅ Yes | Pass translation key |
| `notFound(key)` | 404 | ✅ Yes | Pass translation key |
| `entityNotFound(entity)` | 404 | ✅ Yes | Pass entity name, uses `EntityNotFound` key with interpolation |
| `conflictError(field, value)` | 409 | ✅ Yes | Uses `FieldAlreadyExists` key with interpolation |
| `validationError(msg, errors)` | 422 | ❌ No | Message already translated by ZodHelper |

---

## Usage Examples

### Not Found (Generic)

```typescript
import { entityNotFound } from '../../helpers/ErrorHelper'

if (!note) {
    throw entityNotFound('Note')  // → "Note not found" (from locales)
}
```

### Bad Request (with translation key)

```typescript
import { badRequest } from '../../helpers/ErrorHelper'

// Pass translation key - automatically translated
throw badRequest('RoleMustBeCustomer')  // → "Role must be Customer for this operation"
throw badRequest('CustomerIdRequired')  // → "Customer ID is required for this role"
```

### Conflict Error

```typescript
import { conflictError } from '../../helpers/ErrorHelper'

// Automatically uses FieldAlreadyExists key with interpolation
throw conflictError('email', 'test@example.com')  // → "email 'test@example.com' already exists"
```

---

## HTTP Status Codes

| Code | Name | When to use |
|------|------|-------------|
| 200 | OK | GET, PUT, PATCH, DELETE success |
| 201 | Created | POST success |
| 400 | Bad Request | Malformed request |
| 401 | Unauthorized | No token, invalid token |
| 403 | Forbidden | Valid token but no permission |
| 404 | Not Found | Resource doesn't exist |
| 409 | Conflict | Unique constraint violation |
| 422 | Unprocessable Entity | Validation error |
| 500 | Internal Server Error | Server error |

---

## Error Response Format

### Standard Error

```json
{
  "message": "Error message"
}
```

### Validation Error (422)

```json
{
  "message": "title: Title is required",
  "errors": [
    { "path": "title", "message": "Title is required" }
  ]
}
```

### Conflict Error (409)

```json
{
  "message": "title 'My Note' already exists"
}
```

---

## Translation

Use `langHelper.t()` for translatable messages:

```typescript
import { langHelper } from '../../helpers/LangHelper'

// Simple key
const msg = langHelper.t('DataCreatedSuccessfully')

// With params
const msg = langHelper.t('EntityNotFound', { entity: 'Note' })
```

Translation files: `locales/en.json`, `locales/id.json`

---

## Sequelize Errors

Handled automatically in `src/app.ts`:

| Error | HTTP | Message |
|-------|------|---------|
| UniqueConstraintError | 409 | `field 'value' already exists` |

---

## Error Flow

```
UseCase throws error
    ↓
Express error handler catches
    ↓
Check if TApiError → respond with HTTP code
    ↓
Check if SequelizeError → respond with 409
    ↓
Otherwise → 500 Internal Server Error
```

---

## Reference

- Helper: `src/helpers/ErrorHelper.ts`
- Handler: `src/app.ts` (error middleware)
- Translations: `locales/en.json`, `locales/id.json`