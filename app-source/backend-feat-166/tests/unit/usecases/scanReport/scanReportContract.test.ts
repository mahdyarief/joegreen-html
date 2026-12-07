import { describe, expect, it } from 'vitest'
import config from '../../../../src/config/AllConfig'
import { ACCOUNT, PERMISSION } from '../../../../src/constants/AppConstants'
import { PERMISSION_CODE, PERMISSION_REGISTRY } from '../../../../src/constants/permissions'
import { permissionPolicyHelper } from '../../../../src/helpers/PermissionPolicyHelper'
import { ListScanHistoryQuerySchema } from '../../../../src/schemas/ScanReportSchema'
import { ScanReportUsersDropdownQuerySchema } from '../../../../src/schemas/DropdownSchema'

const dates = { dateFrom: '2026-01-31', dateTo: '2026-04-30' }
const permission = PERMISSION_CODE.INVENTORY.SCAN_REPORT

describe('Scan report request contracts', () => {
    it('accepts the clamped three-month range and strips untrusted extra fields', () => {
        expect(ListScanHistoryQuerySchema.parse({ ...dates, permissions: [permission.READ_ALL], actor: {} })).toEqual({
            ...dates, page: 1, pageSize: 10,
        })
        expect(ListScanHistoryQuerySchema.parse({ ...dates, timezone: ' Asia/Jakarta ', page: '2', pageSize: '100' }))
            .toMatchObject({ timezone: 'Asia/Jakarta', page: 2, pageSize: 100 })
    })

    it.each([
        {}, { dateTo: '2026-05-01' }, { dateFrom: '2026-05-01' },
        { dateFrom: '2026-02-30' }, { dateFrom: '1000-12-31' }, { dateTo: '9999-01-01' },
        { timezone: '' }, { timezone: 'Invalid/Zone' }, { timezone: '+07:00' }, { timezone: 'x'.repeat(101) },
        { userId: 'not-uuid' }, { page: '0' }, { page: '-1' }, { page: '1.5' },
        { page: '9007199254740992' }, { page: '9007199254740991', pageSize: 2 },
        { pageSize: '0' }, { pageSize: '101' }, { pageSize: '1.5' },
    ])('rejects invalid history input %j', (overrides) => {
        const input = Object.keys(overrides).length === 0 ? {} : { ...dates, ...overrides }
        expect(ListScanHistoryQuerySchema.safeParse(input).success).toBe(false)
    })

    it.each(['1001-01-01', '9998-12-31'])('accepts supported boundary date %s', (date) => {
        expect(ListScanHistoryQuerySchema.safeParse({ dateFrom: date, dateTo: date }).success).toBe(true)
    })

    it('validates bounded dropdown input and normalizes optional search', () => {
        expect(ScanReportUsersDropdownQuerySchema.parse({ search: '  Rian  ', pageSize: '1' })).toEqual({ search: 'Rian', pageSize: 1 })
        expect(ScanReportUsersDropdownQuerySchema.parse({ search: '   ' }).search).toBeUndefined()
        expect(ScanReportUsersDropdownQuerySchema.safeParse({ search: 'x'.repeat(151) }).success).toBe(false)
        for (const pageSize of [0, -1, 1.5, config.env.DROPDOWN_MAX_PAGE_SIZE + 1]) {
            expect(ScanReportUsersDropdownQuerySchema.safeParse({ pageSize }).success).toBe(false)
        }
    })
})

describe('Scan report permission registry', () => {
    it.each([permission.READ_ALL, permission.READ_OWN])('registers one INTERNAL permission %s', async (code) => {
        const entries = PERMISSION_REGISTRY.filter((entry) => entry.code === code)
        expect(entries).toHaveLength(1)
        expect(entries[0]).toMatchObject({ audience: PERMISSION.AUDIENCE.INTERNAL, path: ['Inventory', 'Scan History'] })
        await expect(Promise.resolve().then(() => permissionPolicyHelper.validateAudience(ACCOUNT.TYPE.EXTERNAL, entries)))
            .rejects.toMatchObject({ num: 400 })
    })

    it('implies All -> Own -> Item Read without granting stock mutations or general movement history', () => {
        const all = permissionPolicyHelper.collectImpliedPermissionCodes([permission.READ_ALL])
        expect(all).toEqual(expect.arrayContaining([permission.READ_OWN, PERMISSION_CODE.INVENTORY.ITEM.READ]))
        const own = permissionPolicyHelper.collectImpliedPermissionCodes([permission.READ_OWN])
        expect(own).toContain(PERMISSION_CODE.INVENTORY.ITEM.READ)
        expect(own).not.toContain(permission.READ_ALL)
        for (const code of Object.values(PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT)) expect(all).not.toContain(code)
    })
})
