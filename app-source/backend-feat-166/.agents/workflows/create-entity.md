---
description: Step-by-step guide to create a new entity from scratch
---

# Create New Entity

> **📚 Library Documentation**: When using any library (zod, sequelize, etc), always check documentation first using **context7 MCP** tool (`mcp_context7_query-docs`).

> **🌐 Translation**: All user-facing messages must be added to `locales/en.json` and `locales/id.json`. Use `langHelper.t('Key')` in code.

## Naming rules

* **Foreign Key (FK)** field names use **PascalCase**

  * Example: `UserId`, `CustomerId`, `ProductCategoryId`
* **Normal fields** (non-FK) use **camelCase**

  * Example: `fullName`, `email`, `registrationNumber`, `createdAt`

## ID Convention

* Use **UUID v7** (time-ordered) for all primary keys
* Import: `import { v7 as uuidv7 } from 'uuid'`
* Column type: `CHAR(36)` in migration (fixed-length, more efficient than VARCHAR)
* Benefits: time-ordered (better indexing), sortable, no hotspot

---

## Pre-check

Before starting, decide:
- [ ] Entity name (singular): e.g., `Product`
- [ ] Table name: `tb_{entity}` e.g., `tb_product`
- [ ] Fields/columns with types
- [ ] Unique constraints (if any)
- [ ] Relationships (if any)

---

## Steps

### 1. Create Migration

Create file: `migrations/{timestamp}-create-tb_{entity}.js`

> **💡 Column Comments**: Add `comment` property to **ALL columns** for better database documentation.

> **⚡ Data Type Optimization**: Use the most efficient data type for each column:
> 
> | Type | Use Case | Example |
> |------|----------|---------|
> | `CHAR(n)` | Fixed-length strings | `code CHAR(14)` for INV-2026-0001 |
> | `SMALLINT.UNSIGNED` | Year, small positive numbers (0-65535) | `year`, `sortOrder` |
> | `TINYINT.UNSIGNED` | Very small numbers (0-255) | `priority`, `level` |
> | `INTEGER.UNSIGNED` | Positive integers | `quantity`, `counter` |
> | `BIGINT.UNSIGNED` | Large positive integers | `sequence values` |
> | `DECIMAL(15,2)` | Money/currency (avoid FLOAT) | `price`, `totalAmount` |

```javascript
'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('tb_{entity}', {
            id: {
                type: Sequelize.CHAR(36),
                primaryKey: true,
                allowNull: false,
                comment: 'Primary key (UUID v7)',
            },
            name: {
                type: Sequelize.STRING(255),
                allowNull: false,
                comment: 'Entity name',
            },
            // FK example
            CustomerId: {
                type: Sequelize.CHAR(36),
                allowNull: false,
                comment: 'FK to tb_customer',
            },
            status: {
                type: Sequelize.ENUM('ACTIVE', 'INACTIVE'),
                allowNull: false,
                defaultValue: 'ACTIVE',
                comment: 'Entity status',
            },
            siteAddress: {
                type: Sequelize.STRING(500),
                allowNull: false,
                comment: 'Delivery address',
            },
            notes: {
                type: Sequelize.TEXT,
                allowNull: true,
                comment: 'Additional notes',
            },
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
                comment: 'Record creation timestamp',
            },
            updatedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: 'Record last update timestamp',
            },
        });

        // Add unique index if needed
        await queryInterface.addIndex('tb_{entity}', ['name'], {
            unique: true,
            name: 'idx_{entity}_name_unique'
        });
    },

    async down(queryInterface) {
        await queryInterface.dropTable('tb_{entity}');
    }
};
```

Run: `yarn db:migrate`

---

### 2. Create Model

Create file: `src/models/{Entity}Model.ts`

```typescript
import {
    Model,
    DataTypes,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional,
    Sequelize,
} from 'sequelize'

class {Entity}Model extends Model<
    InferAttributes<{Entity}Model>,
    InferCreationAttributes<{Entity}Model>
> {
    declare id: string
    declare name: string
    declare createdAt: CreationOptional<Date>
    declare updatedAt: CreationOptional<Date>
}

const load = (sequelize: Sequelize) => {
    return {Entity}Model.init(
        {
            id: {
                type: DataTypes.CHAR(36),
                primaryKey: true,
            },
            name: {
                type: DataTypes.STRING(255),
                allowNull: false,
                unique: true,
            },
            createdAt: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
            },
            updatedAt: DataTypes.DATE,
        },
        {
            sequelize,
            tableName: 'tb_{entity}',
            timestamps: true,
        }
    )
}

const associates = () => {
    // Define associations here
}

export { {Entity}Model }

export default {
    load,
    associates,
}
```

Register model in `src/models/index.ts`

---

### 2b. Using Sequences (Optional)

If your entity needs **auto-generated codes** (e.g., `CUST-0001`, `INV-2026-0001`):

> **📋 Prerequisites**: Define sequence constants in `src/constants/AppConstants.ts`

```typescript
export const MY_ENTITY = {
    CODE_PREFIX: 'ENT',
    CODE_PAD_LENGTH: 4,
    SEQUENCE_NAME: 'my_entity_code',
} as const
```

**Use SequenceHelper in your UseCase:**

```typescript
import { nextSequenceValue, formatSequenceCode } from '../../helpers/SequenceHelper'
import { MY_ENTITY } from '../../constants/AppConstants'
import { nowSg } from '../../helpers/TimeHelper'

// Inside CreateEntityUseCase.execute(), within a transaction:

// Option 1: Global sequence (never resets)
const value = await nextSequenceValue(MY_ENTITY.SEQUENCE_NAME, '0', transaction)
const code = formatSequenceCode(MY_ENTITY.CODE_PREFIX, value, MY_ENTITY.CODE_PAD_LENGTH)
// Result: ENT-0001, ENT-0002, ...

// Option 2: Yearly sequence (resets each year)
const year = String(nowSg().getFullYear())
const value = await nextSequenceValue(MY_ENTITY.SEQUENCE_NAME, year, transaction)
const code = `${MY_ENTITY.CODE_PREFIX}-${year}-${String(value).padStart(4, '0')}`
// Result: ENT-2026-0001, ENT-2026-0002, ...
```

**Sequence Periods:**

| Period | Value | Behavior | Example Use Case |
|--------|-------|----------|------------------|
| Global | `'0'` | Never resets | Customer registration |
| Yearly | `'2026'` | Resets each year | Project codes |
| Monthly | `'2026-01'` | Resets each month | Invoice numbers |

> **✅ Thread-safe**: Uses atomic `INSERT ON DUPLICATE KEY UPDATE` with `LAST_INSERT_ID()`. Safe for concurrent requests including cold start (first deploy).
>
> **⏱️ Timezone rule**: If the code period depends on month/year, always use `nowSg()` from `TimeHelper` (business timezone), never `new Date()`.

---

### 3. Create Schemas (Zod)

Create file: `src/schemas/{Entity}Schema.ts`

```typescript
import { z } from '../helpers/ZodHelper'

// Create
export const Create{Entity}Schema = z.object({
    name: z.string().min(1).max(255),
})

export type Create{Entity}Dto = z.infer<typeof Create{Entity}Schema>

// Update
export const Update{Entity}Schema = z.object({
    name: z.string().min(1).max(255),
})

export type Update{Entity}Dto = z.infer<typeof Update{Entity}Schema>

// Query params for list
export const List{Entity}QuerySchema = z.object({
    page: z.coerce.number().min(1).default(1),
    pageSize: z.coerce.number().min(1).max(100).default(10),
    search: z.string().optional(),
})

export type List{Entity}QueryDto = z.infer<typeof List{Entity}QuerySchema>
```

---

### 4. Create UseCases

Create folder: `src/usecases/{entity}/`

Create files:
- `Create{Entity}UseCase.ts`
- `Get{Entity}UseCase.ts`
- `List{Entity}UseCase.ts`
- `Update{Entity}UseCase.ts`
- `Delete{Entity}UseCase.ts`

See `src/usecases/note/` as reference.

---

### 5. Create Controller

Create file: `src/controllers/api/{Entity}Controller.ts`

Include swagger annotations for each method:
```typescript
/*
  #swagger.tags = ['{Entity}']
  #swagger.summary = 'Create {entity}'
  #swagger.security = [{ bearerAuth: [] }]
  
  #swagger.responses[201] = { ... }
  #swagger.responses[401] = { $ref: '#/components/responses/401' }
  #swagger.responses[409] = { $ref: '#/components/responses/409' }
  #swagger.responses[422] = { $ref: '#/components/responses/422' }
  #swagger.responses[500] = { $ref: '#/components/responses/500' }
*/
```

See `src/controllers/api/NoteController.ts` as reference.

---

### 6. Create Router

Create file: `src/routes/v1/{Entity}Router.ts`

```typescript
import { Router } from 'express'
import asyncHandler from 'express-async-handler'
import AuthMiddleware from '../../middlewares/AuthMiddleware'
import {Entity}Controller from '../../controllers/api/{Entity}Controller'

const router = Router()
const controller = new {Entity}Controller()

router.get('/{entities}', AuthMiddleware, asyncHandler(controller.handleReadAll.bind(controller)))
router.get('/{entities}/:id', AuthMiddleware, asyncHandler(controller.handleRead.bind(controller)))
router.post('/{entities}', AuthMiddleware, asyncHandler(controller.handleCreate.bind(controller)))
router.put('/{entities}/:id', AuthMiddleware, asyncHandler(controller.handleUpdate.bind(controller)))
router.delete('/{entities}/:id', AuthMiddleware, asyncHandler(controller.handleDelete.bind(controller)))

export default router
```

> **Note**: Use plural for route paths (e.g., `/projects`, `/customers`).

Register in `src/routes/v1/index.ts`

---

### 7. Add Swagger Tag

Update `consoles/ApiDocsGen.js`:

```javascript
tags: [
    // ... existing tags
    { name: "{Entity}", description: "{Entity} management" },
],
```

---

### 8. Add Translations

Update `locales/en.json` and `locales/id.json`:

```json
"{Entity}CreatedSuccessfully": "{Entity} created successfully",
"{Entity}UpdatedSuccessfully": "{Entity} updated successfully",
"{Entity}DeletedSuccessfully": "{Entity} deleted successfully"
```

---

## Validation

After completing all steps:

- [ ] `yarn db:migrate` - Migration success
- [ ] `yarn build` - TypeScript compiles
- [ ] `yarn api:docs:gen` - Swagger generated
- [ ] `yarn start` - Server starts
- [ ] Test all endpoints via Swagger UI

---

## Reference

See `Note` entity as complete sample:
- Migration: `migrations/20260112*-create-tb_note.js`
- Model: `src/models/NoteModel.ts`
- Schema: `src/schemas/NoteSchema.ts`
- UseCases: `src/usecases/note/`
- Controller: `src/controllers/api/NoteController.ts`
- Routes: `src/routes/v1/NoteRouter.ts`
