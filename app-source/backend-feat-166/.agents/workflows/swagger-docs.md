---
description: Swagger documentation patterns using swagger-autogen
---

# Swagger Documentation Guide

## Configuration

Global config in `consoles/ApiDocsGen.js`

---

## Tags

Define tags for grouping endpoints:

```javascript
tags: [
    { name: "Health", description: "Health check endpoints" },
    { name: "Auth", description: "Authentication endpoints" },
    { name: "Account", description: "Account management" },
    { name: "Email", description: "Email preview and test endpoints" },
],
```

---

## Security Scheme

Bearer token (JWT) configuration:

```javascript
securitySchemes: {
    bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "JWT token from POST /v1/auth/login",
    },
},
```

---

## Global Responses

Reusable responses defined in `components.responses`:

| Code | Description | When to Use |
|------|-------------|-------------|
| 400 | Bad request | Business logic errors (e.g., RoleMustBeCustomer) |
| 401 | Unauthorized | No token, invalid token, account inactive |
| 403 | Forbidden | Valid token but no permission (RBAC) |
| 404 | Not found | Entity not found |
| 409 | Conflict | Unique constraint violation |
| 422 | Validation error | Zod validation failed |
| 500 | Internal error | Unexpected server error |

### 400 vs 422 Guidelines

| Code | Use Case | Example |
|------|----------|---------|
| **400** | Business logic errors | `RoleMustBeCustomer`, `CustomerIdRequired` |
| **422** | Input validation errors | Missing required field, invalid format |

Usage:

```typescript
#swagger.responses[401] = { $ref: '#/components/responses/401' }
#swagger.responses[403] = { $ref: '#/components/responses/403' }
```

---

## Global Parameters

Reusable parameters in `components.parameters`:

| Parameter | Type | Description |
|-----------|------|-------------|
| page | query | Page number (default: 1) |
| pageSize | query | Items per page (default: 10) |
| id | path | Resource ID |

Usage:

```typescript
#swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
```

---

## Data Types & Formats

Always specify proper `type` and `format`:

| Type | Format | Example Value | Description |
|------|--------|---------------|-------------|
| string | uuid | `"01942b3a-1234-7def-8abc-123456789abc"` | UUID/ULID identifiers |
| string | email | `"user@example.com"` | Email addresses |
| string | date-time | `"2024-01-01T10:00:00Z"` | ISO 8601 timestamps |
| string | uri | `"https://example.com/file.pdf"` | URLs |
| string | (none) | `"John Doe"` | Plain text |
| integer | (none) | `50` | Whole numbers |
| boolean | (none) | `true` | True/false |
| array | (none) | - | Use with `items` |
| object | (none) | - | Use with `properties` |

```typescript
id: { type: "string", format: "uuid", example: "01942b3a-1234-7def-8abc-123456789abc", description: "Entity ID" }
email: { type: "string", format: "email", example: "user@example.com", description: "Email address" }
createdAt: { type: "string", format: "date-time", example: "2024-01-01T10:00:00Z", description: "Created timestamp" }
```

---

## Nullable Fields

Use `nullable: true` for optional/null fields:

```typescript
CustomerId: {
    type: "string",
    format: "uuid",
    nullable: true,
    description: "Customer ID (null for internal users)",
    example: "01942b3a-5678-7def-8abc-customer1"
}
```

---

## Enum Values

Use `enum` array for fixed options:

```typescript
status: {
    type: "string",
    enum: ["ACTIVE", "INACTIVE"],
    default: "ACTIVE",
    description: "Account status",
    example: "ACTIVE"
}
```

---

## Controller Annotations

### Public Endpoint (No Auth)

```typescript
async handleLogin(req: Request, res: Response) {
    /*
      #swagger.tags = ['Auth']
      #swagger.summary = 'User login'
      #swagger.description = 'Authenticates user and returns JWT token'

      #swagger.requestBody = { ... }
      #swagger.responses[200] = { ... }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
    */
}
```

### Protected Endpoint (With Auth)

```typescript
async handleCreate(req: Request, res: Response) {
    /*
      #swagger.tags = ['Entity']
      #swagger.summary = 'Create entity'
      #swagger.description = 'Creates a new entity'
      #swagger.security = [{ bearerAuth: [] }]

      #swagger.requestBody = { ... }
      #swagger.responses[201] = { ... }
      #swagger.responses[401] = { $ref: '#/components/responses/401' }
      #swagger.responses[403] = { $ref: '#/components/responses/403' }
      #swagger.responses[422] = { $ref: '#/components/responses/422' }
    */
}
```

### Internal / Test Endpoint

For internal preview/test endpoints:

- still document request and success response clearly
- still provide `description`, `type`, `nullable`, `enum`, and `example`
- mention if the route is non-production only
- document auth if the route still uses `AuthMiddleware`

Example notes:
- preview HTML endpoint for email templates
- test send endpoint for internal QA

---

## Request Body

### Simple Request Body

```typescript
#swagger.requestBody = {
    required: true,
    content: {
        "application/json": {
            schema: {
                type: "object",
                required: ["name"],
                properties: {
                    name: {
                        type: "string",
                        example: "My Name",
                        description: "Entity name"
                    }
                }
            }
        }
    }
}
```

### Request Body with Multiple Examples

For payloads with different scenarios:

```typescript
#swagger.requestBody = {
    required: true,
    content: {
        "application/json": {
            schema: {
                type: "object",
                required: ["email", "RoleId"],
                properties: {
                    email: { type: "string", format: "email", description: "Email address", example: "user@example.com" },
                    RoleId: { type: "string", format: "uuid", description: "Role ID", example: "01942b3a-1234-7def-8abc-role12345" },
                    CustomerId: { type: "string", format: "uuid", nullable: true, description: "Customer ID (for customer roles)", example: "01942b3a-5678-7def-8abc-customer1" }
                }
            },
            examples: {
                "Internal User": {
                    summary: "Create internal/admin user",
                    description: "Internal users do not have CustomerId",
                    value: {
                        email: "admin@company.com",
                        RoleId: "01942b3a-1234-7def-8abc-adminrole1",
                        CustomerId: null
                    }
                },
                "Customer User": {
                    summary: "Create customer user",
                    description: "Customer users must have CustomerId",
                    value: {
                        email: "customer@client.com",
                        RoleId: "01942b3a-cust-7def-8abc-customerrole1",
                        CustomerId: "01942b3a-5678-7def-8abc-customer1"
                    }
                }
            }
        }
    }
}
```

---

## Success Responses

### Standard Success Response

```typescript
#swagger.responses[200] = {
    description: 'Success',
    content: {
        "application/json": {
            schema: {
                type: "object",
                properties: {
                    message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                    data: {
                        type: "object",
                        description: "Response data",
                        properties: {
                            id: { type: "string", format: "uuid", example: "uuid-xxx", description: "Entity ID" },
                            name: { type: "string", example: "Entity Name", description: "Entity name" }
                        }
                    }
                }
            }
        }
    }
}
```

### Paginated List Response

```typescript
#swagger.responses[200] = {
    description: 'List retrieved successfully',
    content: {
        "application/json": {
            schema: {
                type: "object",
                properties: {
                    message: { type: "string", example: "Data retrieved successfully", description: "Success message" },
                    data: {
                        type: "object",
                        properties: {
                            count: { type: "integer", example: 50, description: "Total records" },
                            records: {
                                type: "array",
                                description: "List of items",
                                items: {
                                    type: "object",
                                    properties: {
                                        id: { type: "string", format: "uuid", example: "uuid-xxx", description: "Item ID" },
                                        name: { type: "string", example: "Item Name", description: "Item name" }
                                    }
                                }
                            },
                            page: { type: "integer", example: 1, description: "Current page" },
                            pageSize: { type: "integer", example: 10, description: "Items per page" },
                            pageNum: { type: "integer", example: 5, description: "Total pages" }
                        }
                    }
                }
            }
        }
    }
}
```

---

## Nested Objects

For objects containing other objects:

```typescript
data: {
    type: "object",
    description: "Account details",
    properties: {
        id: { type: "string", format: "uuid", example: "uuid-xxx", description: "Account ID" },
        Role: {
            type: "object",
            description: "Role details",
            properties: {
                id: { type: "string", format: "uuid", example: "uuid-role", description: "Role ID" },
                name: { type: "string", example: "Admin", description: "Role name" }
            }
        },
        Customer: {
            type: "object",
            nullable: true,
            description: "Customer details (if customer user)",
            properties: {
                id: { type: "string", format: "uuid", example: "uuid-cust", description: "Customer ID" },
                company: { type: "string", example: "PT Acme Corp", description: "Company name" }
            }
        }
    }
}
```

---

## Array of Objects

For arrays containing objects:

```typescript
Projects: {
    type: "array",
    description: "Assigned projects",
    items: {
        type: "object",
        properties: {
            id: { type: "string", format: "uuid", example: "uuid-project", description: "Project ID" },
            name: { type: "string", example: "Project Alpha", description: "Project name" }
        }
    }
}
```

---

## Query Parameters

### Inline Parameter

```typescript
#swagger.parameters['search'] = {
    in: 'query',
    type: 'string',
    description: 'Search keyword',
    example: 'john'
}
```

### Reference Parameter

```typescript
#swagger.parameters['page'] = { $ref: '#/components/parameters/page' }
#swagger.parameters['pageSize'] = { $ref: '#/components/parameters/pageSize' }
```

### Enum Query Parameter

Useful for preview/test selectors:

```typescript
#swagger.parameters['eventType'] = {
    in: 'query',
    type: 'string',
    enum: ['ORDER_CREATED', 'ORDER_APPROVED_ADMIN', 'ORDER_EDITING_ALLOWED_BY_ADMIN', 'ORDER_UPDATED'],
    description: 'Email event type to preview',
    example: 'ORDER_CREATED'
}
```

---

## Repo Notes

For this repo specifically:

- Email preview/test endpoints belong under tag `Email`
- Non-production preview endpoints should still be documented if they are intentionally exposed in dev/test
- When documenting event selector inputs such as email preview event types:
  - add `enum`
  - add realistic `example`
  - explain what the selector controls
- Keep request/response docs aligned with Zod schema names when possible

---

## Best Practices Checklist

> Always add these to every field.

- [ ] `type`
- [ ] `description`
- [ ] `example`
- [ ] `format` for special types
- [ ] `nullable: true` if field can be null
- [ ] `enum` if field has fixed options
- [ ] `default` if field has default value
- [ ] Internal/test endpoints mention environment limitations
- [ ] Query/path/body fields are all documented

---

## Swagger UI Options

Configured in `src/app.ts`:

```typescript
swaggerUi.setup(swaggerDocument, {
    swaggerOptions: {
        docExpansion: "none",
        defaultModelsExpandDepth: 1,
    },
})
```

---

## Reference

- Config: `consoles/ApiDocsGen.js`
- Sample (Complete): `src/controllers/api/AccountController.ts`
- Sample (Basic): `src/controllers/api/NoteController.ts`
- Output: `public/api-docs.json`
- UI: `http://localhost:3000/api-docs`
