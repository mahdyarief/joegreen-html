import { describe, expect, it } from 'vitest'
import { ACCOUNT, PERMISSION, STOCK_REPORT } from '../../../../src/constants/AppConstants'
import { createPermission, PERMISSION_CODE, PERMISSION_REGISTRY } from '../../../../src/constants/permissions'
import { permissionPolicyHelper } from '../../../../src/helpers/PermissionPolicyHelper'

const inventory = PERMISSION_CODE.INVENTORY

describe('Stock Report permission foundation', () => {
    it('adds exactly one internal report-read permission with only Item Read implied', () => {
        expect(inventory.STOCK_REPORT).toEqual({ READ: 'inventory.stock_report.read' })
        const entries = PERMISSION_REGISTRY.filter((entry) => entry.code.startsWith('inventory.stock_report.'))
        expect(entries).toHaveLength(1)
        expect(entries[0]).toMatchObject({
            code: inventory.STOCK_REPORT.READ,
            name: 'Read Stock Report',
            description: 'View batch stock-in progress and summary metrics for a selected reporting period.',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Inventory', 'Stock Report'],
            implies: [inventory.ITEM.READ],
        })
        expect(permissionPolicyHelper.collectImpliedPermissionCodes([inventory.STOCK_REPORT.READ]))
            .toEqual([inventory.ITEM.READ])
    })

    it('does not grant the report through existing scan or production permissions', () => {
        for (const code of [
            ...Object.values(inventory.SCAN_REPORT),
            ...Object.values(inventory.QR_BATCH),
            ...Object.values(inventory.QR_BUNDLE),
            ...Object.values(inventory.STOCK_MOVEMENT),
            ...Object.values(inventory.REPACKING),
            inventory.ITEM.READ,
        ]) {
            expect(permissionPolicyHelper.collectImpliedPermissionCodes([code]))
                .not.toContain(inventory.STOCK_REPORT.READ)
        }
    })

    it('rejects report assignment to an external role', async () => {
        const entries = PERMISSION_REGISTRY.filter((entry) => entry.code === inventory.STOCK_REPORT.READ)
        await expect(Promise.resolve().then(() =>
            permissionPolicyHelper.validateAudience(ACCOUNT.TYPE.EXTERNAL, entries)
        )).rejects.toMatchObject({ num: 400 })
    })

    it.each([
        { code: inventory.QR_BATCH.READ, expectedCode: 'inventory.qr_batch.read', oldName: 'Read QR Batches', name: 'Read Production Plans', oldPath: 'QR Generator', path: 'Production Planning', implies: [] },
        { code: inventory.QR_BATCH.CREATE, expectedCode: 'inventory.qr_batch.create', oldName: 'Create QR Batch', name: 'Create Production Plan', oldPath: 'QR Generator', path: 'Production Planning', implies: [inventory.QR_BATCH.READ] },
        { code: inventory.QR_BATCH.PRINT, expectedCode: 'inventory.qr_batch.print', oldName: 'Print QR Batch', name: 'Print QR Batch', oldPath: 'QR Generator', path: 'Production Planning', implies: [inventory.QR_BATCH.READ] },
        { code: inventory.QR_BATCH.DOWNLOAD, expectedCode: 'inventory.qr_batch.download', oldName: 'Download QR Batch', name: 'Download QR Batch', oldPath: 'QR Generator', path: 'Production Planning', implies: [inventory.QR_BATCH.READ] },
        { code: inventory.QR_BUNDLE.READ, expectedCode: 'inventory.qr_bundle.read', oldName: 'Read QR Bundles', name: 'Read QR Bundles', oldPath: 'QR Generator', path: 'Production Planning', implies: [inventory.QR_BATCH.READ] },
        { code: inventory.SCAN_REPORT.READ_ALL, expectedCode: 'inventory.scan_report.read_all', oldName: 'Read All Scan Reports', name: 'Read All Scan History', oldPath: 'Scan Report', path: 'Scan History', implies: [inventory.SCAN_REPORT.READ_OWN] },
        { code: inventory.SCAN_REPORT.READ_OWN, expectedCode: 'inventory.scan_report.read_own', oldName: 'Read Own Scan History', name: 'Read Own Scan History', oldPath: 'Scan Report', path: 'Scan History', implies: [inventory.ITEM.READ] },
    ])('preserves the identity and dependencies of $expectedCode while aligning its metadata', ({
        code, expectedCode, oldName, name, oldPath, path, implies,
    }) => {
        expect(code).toBe(expectedCode)
        const entries = PERMISSION_REGISTRY.filter((entry) => entry.code === code)
        expect(entries).toHaveLength(1)
        const entry = entries[0]
        expect(entry).toMatchObject({ name, audience: PERMISSION.AUDIENCE.INTERNAL, path: ['Inventory', path], implies })
        expect(entry.id).toBe(createPermission({
            code: expectedCode,
            name: oldName,
            description: 'Legacy permission description',
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Inventory', oldPath],
            implies,
        }).id)
    })

    it('centralizes report bounds without introducing a fixed business timezone', () => {
        expect(STOCK_REPORT).toEqual({
            MAX_DATE_RANGE_MONTHS: 3,
            MIN_DATE: '1001-01-01', MAX_DATE: '9998-12-31',
            DEFAULT_PAGE_SIZE: 10, MAX_PAGE_SIZE: 100,
            TIMEZONE_MAX_LENGTH: 100, PERCENTAGE_DECIMALS: 2,
        })
    })
})
