// import swaggerAutogen from "swagger-autogen"
const swaggerAutogen = require("swagger-autogen");
const dotenv = require("dotenv");
const pkg = require("../package.json");
const productionPlanningSchemas = require("./schemas/ProductionPlanningSchemas");
const yardConfigurationSchemas = require("./schemas/YardConfigurationSchemas");
const realProductionPlanningSchemas = require("./schemas/RealProductionPlanningSchemas");
const planningCandidateSchemas = require("./schemas/PlanningSalesOrderCandidateSchemas");
const planningInventorySchemas = require("./schemas/PlanningInventorySchemas");

dotenv.config({ quiet: true });

const { APP_NAME, HOST_PROTOCOL, HOST_DOMAIN, HOST_PORT } = process.env;

const doc = {
    info: {
        title: APP_NAME,
        description: `${APP_NAME} API documentation.`,
        version: pkg.version,
    },

    // host: `${HOST_DOMAIN}:${HOST_PORT}`, // Removed to support relative paths
    // schemes: [HOST_PROTOCOL], // Removed to support relative paths
    servers: [
        {
            url: "/", // Relative path suitable for any host (Cloud Run, Local, etc.)
            description: "Current Server",
        },
        {
            url: `http://localhost:${HOST_PORT}`,
            description: "Local Development",
        },
    ],

    // Tags with descriptions
    tags: [
        { name: "Health", description: "Health check endpoints" },
        {
            name: "Auth",
            description: "Authentication (login, logout, profile)",
        },
        { name: "System", description: "System status and diagnostics" },
        {
            name: "Account",
            description: "Account management (Internal & External)",
        },
        { name: "Customer", description: "Customer account management" },
        {
            name: "DeliveryBlackout",
            description: "Delivery blackout date management",
        },
        {
            name: "Dropdown",
            description: "Dropdown data for frontend select inputs",
        },
        {
            name: "Email",
            description: "Manual email testing and preview endpoints",
        },
        { name: "Notification", description: "User notifications" },
        { name: "Order", description: "Order management" },
        {
            name: "Order Replacement Claim",
            description: "Replacement claim submission and review",
        },
        { name: "Item", description: "Item management (warehouse items)" },
        {
            name: "QrBatch",
            description:
                "Create QR batches and view bundle details, label exports, and Stock In and Stock Out progress.",
        },
        { name: "Qr", description: "QR scan endpoints" },
        {
            name: "ProductionPlanning",
            description:
                "Manage production plans for sales orders and custom demand, including bundles, yard and lane allocations, and Draft and Processed states.",
        },
        {
            name: "SalesOrderPlanningMonitor",
            description:
                "View sales order planning progress, planned and remaining panel quantities, and allocations from processed production plans.",
        },
        { name: "QrBundle", description: "QR bundle management" },
        {
            name: "Adjustment",
            description:
                "Adjustment V2 management for repacking, recutting, and crushing flows",
        },
        {
            name: "BcIntegration",
            description:
                "Business Central integration sync and queue endpoints",
        },
        { name: "StockMovement", description: "Stock movement logs" },
        {
            name: "PlanningInventory",
            description:
                "Planning Bundle lookup and new inventory IN/OUT and Item movement history",
        },
        {
            name: "ProductionPlanReport",
            description:
                "Current Planning Stock-In progress reports and irreversible saved-Lane validation",
        },
        { name: "ProductMaster", description: "Product Master management" },
        {
            name: "Project",
            description: "Manage customer projects and delivery locations",
        },
        { name: "Role", description: "Role management for RBAC" },
        {
            name: "Permission",
            description: "Permission catalog and synchronization for RBAC",
        },
        { name: "Reports", description: "Reporting and analytics endpoints" },
        {
            name: "ScanReport",
            description:
                "Scan History: stock-in and stock-out bundle activities",
        },
        {
            name: "StockReport",
            description:
                "Period stock-in summary and historical batch progress",
        },
        { name: "Upload", description: "Upload management" },
        { name: "SystemSetting", description: "System settings management" },
        {
            name: "UserGuide",
            description:
                "Role-scoped PDF and video user guide access and management",
        },
        { name: "Truck", description: "Truck management" },
        {
            name: "YardConfiguration",
            description: "Yard configuration and per-Lane capacities",
        },
        { name: "Note", description: "Note CRUD operations (sample)" },
        {
            name: "JobScheduler",
            description: "BullMQ job scheduler management (admin)",
        },
    ],

    // Security schemes
    securityDefinitions: {
        bearerAuth: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "JWT",
            description:
                "JWT token from POST /v1/auth/login. Example: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
        },
    },

    // Global definitions for reusable schemas
    "@definitions": {
        SuccessResponse: {
            type: "object",
            properties: {
                message: { type: "string", example: "Operation successful" },
            },
        },
        ErrorResponse: {
            type: "object",
            properties: {
                message: { type: "string", example: "Error message" },
            },
        },
        ValidationErrorResponse: {
            type: "object",
            properties: {
                message: { type: "string", example: "Validation failed" },
                errors: {
                    type: "array",
                    items: {
                        type: "object",
                        properties: {
                            path: { type: "string", example: "fieldName" },
                            message: {
                                type: "string",
                                example: "Field error message",
                            },
                        },
                    },
                },
            },
        },
        PaginationMeta: {
            type: "object",
            properties: {
                count: { type: "integer", example: 100 },
                page: { type: "integer", example: 1 },
                pageSize: { type: "integer", example: 10 },
                pageNum: { type: "integer", example: 10 },
            },
        },
    },

    // Components for OpenAPI 3.0
    components: {
        // Preserve explicit OpenAPI schemas instead of inferring schemas from example data.
        "@schemas": {
            ...productionPlanningSchemas,
            ...yardConfigurationSchemas,
            ...realProductionPlanningSchemas,
            ...planningCandidateSchemas,
            ...planningInventorySchemas,
        },
        securitySchemes: {
            bearerAuth: {
                type: "http",
                scheme: "bearer",
                bearerFormat: "JWT",
                description:
                    "JWT token from POST /v1/auth/login. Example: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
            },
        },

        // Reusable responses
        responses: {
            400: {
                description: "Bad request",
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            nullable: false,
                            description: "Business validation error response.",
                            example: { message: "Bad request" },
                            properties: {
                                message: {
                                    type: "string",
                                    nullable: false,
                                    description:
                                        "User-facing business validation message.",
                                    example: "Bad request",
                                },
                            },
                        },
                    },
                },
            },
            401: {
                description: "Unauthorized - Invalid or missing token",
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            nullable: false,
                            description: "Authentication error response.",
                            example: { message: "Unauthorized" },
                            properties: {
                                message: {
                                    type: "string",
                                    nullable: false,
                                    description:
                                        "Reason authentication is required or invalid.",
                                    example: "Unauthorized",
                                },
                            },
                        },
                    },
                },
            },
            403: {
                description: "Access denied - Insufficient permissions",
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            nullable: false,
                            description: "Authorization error response.",
                            example: { message: "Access denied" },
                            properties: {
                                message: {
                                    type: "string",
                                    nullable: false,
                                    description:
                                        "Reason access to this operation is denied.",
                                    example: "Access denied",
                                },
                            },
                        },
                    },
                },
            },
            404: {
                description: "Resource not found",
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            nullable: false,
                            description: "Resource lookup error response",
                            example: { message: "Not found" },
                            properties: {
                                message: {
                                    type: "string",
                                    nullable: false,
                                    description:
                                        "Localized resource-not-found message",
                                    example: "Not found",
                                },
                            },
                        },
                    },
                },
            },
            409: {
                description:
                    "Conflict - Resource already exists (unique constraint)",
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            properties: {
                                message: {
                                    type: "string",
                                    example: "title 'My Note' already exists",
                                },
                            },
                        },
                    },
                },
            },
            422: {
                description: "Validation error - Invalid input data",
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            nullable: false,
                            description:
                                "Request schema validation error response.",
                            example: {
                                message: "Title is required",
                                errors: [
                                    {
                                        path: "title",
                                        message: "Title is required",
                                    },
                                ],
                            },
                            properties: {
                                message: {
                                    type: "string",
                                    nullable: false,
                                    description:
                                        "User-facing request validation message.",
                                    example: "Title is required",
                                },
                                errors: {
                                    type: "array",
                                    nullable: false,
                                    description:
                                        "Validation issues associated with request fields.",
                                    example: [
                                        {
                                            path: "title",
                                            message: "Title is required",
                                        },
                                    ],
                                    items: {
                                        type: "object",
                                        nullable: false,
                                        description:
                                            "One invalid request field and its validation message.",
                                        example: {
                                            path: "title",
                                            message: "Title is required",
                                        },
                                        properties: {
                                            path: {
                                                type: "string",
                                                nullable: false,
                                                description:
                                                    "Path of the invalid request field.",
                                                example: "title",
                                            },
                                            message: {
                                                type: "string",
                                                nullable: false,
                                                description:
                                                    "Validation issue for this field.",
                                                example: "Title is required",
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
            500: {
                description: "Internal server error",
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            nullable: false,
                            description: "Unexpected server error response.",
                            example: { message: "Internal server error" },
                            properties: {
                                message: {
                                    type: "string",
                                    nullable: false,
                                    description:
                                        "User-facing server error message without internal diagnostics.",
                                    example: "Internal server error",
                                },
                            },
                        },
                    },
                },
            },
        },

        // Reusable parameters
        parameters: {
            stockReportDateFrom: {
                name: "dateFrom",
                in: "query",
                required: true,
                description:
                    "Inclusive YYYY-MM-DD in the report timezone, 1001-01-01..9998-12-31. Range must not exceed 3 calendar months with month-end clamp. FE defaults to month start through today using APP_TZ; BE requires explicit dates.",
                schema: {
                    type: "string",
                    format: "date",
                    nullable: false,
                    example: "2026-10-01",
                },
            },
            stockReportDateTo: {
                name: "dateTo",
                in: "query",
                required: true,
                description:
                    "Inclusive YYYY-MM-DD in the report timezone, 1001-01-01..9998-12-31. Must be on/after dateFrom and at most dateFrom + 3 calendar months, clamped to month end. One-day filters are allowed.",
                schema: {
                    type: "string",
                    format: "date",
                    nullable: false,
                    example: "2026-10-07",
                },
            },
            stockReportTimezone: {
                name: "timezone",
                in: "query",
                required: false,
                description:
                    "Supported named IANA timezone, trimmed; numeric offsets rejected. Omitted uses deployment APP_TZ, Asia/Singapore by default. Use the same timezone for summary/list/default dates/display, not automatic browser location. Timestamps remain UTC ISO.",
                schema: {
                    type: "string",
                    nullable: false,
                    minLength: 1,
                    maxLength: 100,
                    example: "Asia/Singapore",
                },
            },
            page: {
                name: "page",
                in: "query",
                required: false,
                description: "Page number for pagination",
                schema: {
                    type: "integer",
                    nullable: false,
                    description: "One-based page number.",
                    default: 1,
                    minimum: 1,
                    example: 1,
                },
            },
            pageSize: {
                name: "pageSize",
                in: "query",
                required: false,
                description: "Number of items per page",
                schema: {
                    type: "integer",
                    nullable: false,
                    description: "Maximum records returned per page.",
                    default: 10,
                    minimum: 1,
                    maximum: 100,
                    example: 10,
                },
            },
            id: {
                name: "id",
                in: "path",
                required: true,
                description: "Resource ID",
                schema: { type: "string" },
            },
        },
    },
};

const outputFile = "./public/api-docs.json";
const endpointsFiles = ["./src/app.ts"];

swaggerAutogen({ openapi: "3.0.0" })(outputFile, endpointsFiles, doc);

console.log(outputFile + " generated");
