import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import config from '../../../../src/config/AllConfig'
import { QR_BATCH_PROGRESS_STATUS, QR_BATCH_PROGRESS_STATUS_LABEL } from '../../../../src/constants/AppConstants'
import { PERMISSION_CODE } from '../../../../src/constants/permissions'
import { permissionCheckHelper } from '../../../../src/helpers/PermissionCheckHelper'
import { StockReportSummaryQuerySchema, ListStockReportBatchesQuerySchema } from '../../../../src/schemas/StockReportSchema'
import { GetStockReportSummaryUseCase } from '../../../../src/usecases/stockReport/GetStockReportSummaryUseCase'
import { ListStockReportBatchesUseCase } from '../../../../src/usecases/stockReport/ListStockReportBatchesUseCase'
import { requireStockReportAccess } from '../../../../src/usecases/stockReport/helpers/StockReportAccessHelper'

// Pure schema definitions only; never import ApiDocsGen.js, which runs the generator.
const schemas = require('../../../../consoles/schemas/ProductionPlanningSchemas')
const period = { dateFrom: '2026-01-31', dateTo: '2026-04-30' }
const actor = { id: 'trusted-account', RoleId: 'trusted-role' }

describe('Stock Report request contracts', () => {
    it('shares period filters while only the list retains pagination', () => {
        const query = { ...period, timezone: ' Asia/Jakarta ', page: '2', pageSize: '100', userId: 'untrusted', actor: {} }
        expect(StockReportSummaryQuerySchema.parse(query)).toEqual({ ...period, timezone: 'Asia/Jakarta' })
        expect(ListStockReportBatchesQuerySchema.parse(query)).toEqual({
            ...period, timezone: 'Asia/Jakarta', page: 2, pageSize: 100,
        })
        expect(StockReportSummaryQuerySchema.parse(period)).toEqual(period)
        expect(ListStockReportBatchesQuerySchema.parse(period)).toEqual({ ...period, page: 1, pageSize: 10 })
    })

    it.each([
        { dateFrom: '1001-01-01', dateTo: '1001-01-01' },
        { dateFrom: '9998-12-31', dateTo: '9998-12-31' },
        { dateFrom: '2026-10-01', dateTo: '2027-01-01' },
        { dateFrom: '2028-02-29', dateTo: '2028-05-29' },
    ])('accepts supported one-day/boundary/calendar range %j', (query) => {
        expect(StockReportSummaryQuerySchema.safeParse(query).success).toBe(true)
        expect(ListStockReportBatchesQuerySchema.safeParse(query).success).toBe(true)
    })

    it.each([
        {}, { dateFrom: undefined }, { dateTo: undefined },
        { dateFrom: '2026-02-30' }, { dateFrom: '2026-10-1' },
        { dateFrom: '2026-05-01' }, { dateTo: '2026-05-01' },
        { dateFrom: '1000-12-31' }, { dateTo: '9999-01-01' },
        { dateFrom: '2026-10-01', dateTo: '2027-01-02' },
        { timezone: '' }, { timezone: null }, { timezone: '   ' },
        { timezone: 'Invalid/Zone' }, { timezone: '+07:00' }, { timezone: '-08:00' },
        { timezone: 'x'.repeat(101) },
    ])('rejects invalid period filters on both endpoints %j', (overrides) => {
        const query = Object.keys(overrides).length === 0 ? {} : { ...period, ...overrides }
        expect(StockReportSummaryQuerySchema.safeParse(query).success).toBe(false)
        expect(ListStockReportBatchesQuerySchema.safeParse(query).success).toBe(false)
    })

    it.each([
        { page: '0' }, { page: '-1' }, { page: '1.5' }, { page: 'NaN' },
        { page: '9007199254740992' }, { page: '9007199254740991', pageSize: '2' },
        { pageSize: '0' }, { pageSize: '101' }, { pageSize: '1.5' },
    ])('rejects invalid list pagination without adding summary pagination %j', (pagination) => {
        expect(ListStockReportBatchesQuerySchema.safeParse({ ...period, ...pagination }).success).toBe(false)
        expect(StockReportSummaryQuerySchema.parse({ ...period, ...pagination })).toEqual(period)
    })
})

describe('Stock Report source response schemas', () => {
    it('documents metadata and examples recursively, including referenced fields', () => {
        type DocumentedSchema = {
            $ref?: string
            type?: string
            nullable?: boolean
            description?: string
            example?: unknown
            enum?: unknown[]
            properties?: Record<string, DocumentedSchema>
            items?: DocumentedSchema
        }
        const definitions = schemas as Record<string, DocumentedSchema>
        const check = (schema: DocumentedSchema) => {
            if (schema.$ref) {
                expect(schema.$ref).toMatch(/^#\/components\/schemas\//)
                const target = definitions[schema.$ref.split('/').pop()!]
                expect(target).toBeDefined()
                check(target)
                return
            }
            expect(schema.type).toBeTruthy()
            expect(typeof schema.nullable).toBe('boolean')
            expect(schema.description?.trim()).toBeTruthy()
            expect(schema).toHaveProperty('example')
            if (schema.enum && schema.example !== null) {
                expect(schema.enum).toContain(schema.example)
            }
            for (const field of Object.values(schema.properties ?? {})) check(field)
            if (schema.items) check(schema.items)
        }
        for (const schema of Object.values(definitions)) check(schema)
    })

    it('keeps required progress enums/labels aligned with the foundation', () => {
        expect(schemas.QrBatchProgress.required).toEqual(['bundles', 'status', 'statusLabel'])
        expect(schemas.QrBatchProgress.properties.status.enum).toEqual(Object.values(QR_BATCH_PROGRESS_STATUS))
        expect(schemas.QrBatchProgress.properties.statusLabel.enum).toEqual(Object.values(QR_BATCH_PROGRESS_STATUS_LABEL))
        expect(schemas.StockReportStockInProgress.required).toEqual(['bundles', 'pieces', 'status', 'statusLabel'])
    })

    it('documents all four summary fields and allows uncapped/null percentage', () => {
        expect(schemas.StockReportSummary.required).toEqual([
            'plannedBundles', 'scannedInBundles', 'notScannedBundles', 'percentageScanned',
        ])
        expect(schemas.StockReportSummary.properties.percentageScanned).toMatchObject({ type: 'number', nullable: true })
        expect(schemas.StockReportSummary.properties.percentageScanned.maximum).toBeUndefined()
        expect(schemas.StockReportSummary.example.percentageScanned).toBe(150)
    })

    it('documents required historical counts and nullable in-period Last Scan', () => {
        expect(schemas.StockReportBatch.required).toEqual([
            'id', 'batchCode', 'Item', 'createdAt', 'totalBundles', 'totalPieces',
            'validBundles', 'validPieces', 'invalidBundles', 'invalidPieces', 'stockIn', 'lastStockInAt',
        ])
        expect(schemas.StockReportBatch.properties.lastStockInAt).toMatchObject({ type: 'string', format: 'date-time', nullable: true })
        expect(schemas.StockReportBatchList.required).toEqual(['count', 'records', 'page', 'pageSize', 'pageNum'])
        for (const schema of Object.values(schemas) as Array<{ required: string[]; properties: Record<string, unknown>; example: Record<string, unknown> }>) {
            for (const field of schema.required) {
                expect(schema.properties).toHaveProperty(field)
                expect(schema.example).toHaveProperty(field)
            }
        }
    })
})

describe('Stock Report authorization boundary', () => {
    const sql = vi.fn()
    const originalEnforcement = config.env.RBAC_ENFORCEMENT
    beforeEach(() => {
        vi.stubGlobal('DB_PRIMARY', { sequelize: { query: sql } })
        vi.spyOn(permissionCheckHelper, 'getRolePermissionCodes').mockResolvedValue([PERMISSION_CODE.INVENTORY.STOCK_REPORT.READ])
        sql.mockReset()
    })
    afterEach(() => {
        config.env.RBAC_ENFORCEMENT = originalEnforcement
        vi.restoreAllMocks()
        vi.unstubAllGlobals()
    })

    it('requires the report permission, not Scan History or caller-supplied claims', async () => {
        vi.mocked(permissionCheckHelper.getRolePermissionCodes).mockResolvedValue([PERMISSION_CODE.INVENTORY.SCAN_REPORT.READ_ALL])
        await expect(requireStockReportAccess(actor)).rejects.toMatchObject({ num: 403 })
        await expect(requireStockReportAccess(undefined)).rejects.toMatchObject({ num: 403 })
        expect(sql).not.toHaveBeenCalled()
    })

    it.each([true, false])('enforces report access even when middleware RBAC enforcement is %s', async (enabled) => {
        config.env.RBAC_ENFORCEMENT = enabled
        vi.mocked(permissionCheckHelper.getRolePermissionCodes).mockResolvedValue([PERMISSION_CODE.INVENTORY.SCAN_REPORT.READ_OWN])
        for (const useCase of [new GetStockReportSummaryUseCase(), new ListStockReportBatchesUseCase()]) {
            await expect(useCase.execute({ query: period, actor })).rejects.toMatchObject({ num: 403 })
        }
        expect(sql).not.toHaveBeenCalled()
    })

    it.each([new GetStockReportSummaryUseCase(), new ListStockReportBatchesUseCase()])(
        'validates and denies unauthorized requests before any report SQL', async (useCase) => {
            await expect(useCase.execute({ query: {}, actor })).rejects.toMatchObject({ num: 422 })
            vi.mocked(permissionCheckHelper.getRolePermissionCodes).mockResolvedValue([])
            await expect(useCase.execute({ query: { ...period, permissions: [PERMISSION_CODE.INVENTORY.STOCK_REPORT.READ] }, actor }))
                .rejects.toMatchObject({ num: 403 })
            expect(sql).not.toHaveBeenCalled()
        }
    )

})
