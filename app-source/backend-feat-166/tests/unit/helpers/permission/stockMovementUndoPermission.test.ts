import { describe, expect, it } from 'vitest'
import { ACCOUNT, PERMISSION, STOCK_MOVEMENT } from '../../../../src/constants/AppConstants'
import { PERMISSION_CODE, PERMISSION_REGISTRY } from '../../../../src/constants/permissions'
import { permissionPolicyHelper } from '../../../../src/helpers/PermissionPolicyHelper'

describe('Stock movement undo foundation', () => {
    const undoCode = PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.UNDO

    it('registers one internal undo permission without a separate backfill permission', () => {
        const records = PERMISSION_REGISTRY.filter((permission) => permission.code === undoCode)
        expect(records).toHaveLength(1)
        expect(records[0]).toMatchObject({
            audience: PERMISSION.AUDIENCE.INTERNAL,
            path: ['Inventory', 'Stock Management'],
            implies: [PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.READ],
        })
        expect(PERMISSION_REGISTRY.some((permission) => permission.code.includes('stock_movement') && permission.code.includes('backfill'))).toBe(false)
    })

    it('implies history and Item read without granting either scan permission', () => {
        const implied = permissionPolicyHelper.collectImpliedPermissionCodes([undoCode])
        expect(implied).toEqual(expect.arrayContaining([
            PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.READ,
            PERMISSION_CODE.INVENTORY.ITEM.READ,
        ]))
        expect(implied).not.toContain(PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_IN)
        expect(implied).not.toContain(PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_OUT)
        expect(implied).not.toContain(PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_OUT_MANUAL)
    })

    it('rejects assignment to an external role with the existing API error shape', () => {
        expect.assertions(2)
        try {
            permissionPolicyHelper.validateAudience(ACCOUNT.TYPE.EXTERNAL, [PERMISSION_REGISTRY.find((permission) => permission.code === undoCode)!])
        } catch (err: unknown) {
            const apiError = err as { num?: number; message?: string }
            expect(apiError.num).toBe(400)
            expect(Boolean(apiError.message)).toBe(true)
        }
    })

    it('keeps approved numbering, bounds, reasons and blockers centralized', () => {
        expect(STOCK_MOVEMENT).toMatchObject({
            CODE_PREFIX: 'MOV', CODE_PAD_LENGTH: 5, SEQUENCE_NAME: 'stock_movement_code',
            BACKFILL_DEFAULT_LIMIT: 100, BACKFILL_MAX_LIMIT: 500, MAX_QTY: 4294967295,
            FIELD_MAX_LENGTH: { MOVEMENT_CODE: 30, UNDO_REASON_CODE: 32, UNDO_NOTE: 255 },
        })
        expect(Object.values(STOCK_MOVEMENT.UNDO_REASON)).toEqual([
            'WRONG_ITEM_SCANNED', 'WRONG_QUANTITY', 'DUPLICATE_ENTRY', 'DELIVERY_CANCELLED', 'OTHER',
        ])
        expect(Object.values(STOCK_MOVEMENT.UNDO_BLOCKER)).toEqual([
            'UNDO_PERMISSION_REQUIRED', 'UNSUPPORTED_MOVEMENT', 'ALREADY_UNDONE', 'MOVEMENT_CODE_MISSING',
            'INSUFFICIENT_STOCK', 'STOCK_LIMIT_EXCEEDED', 'BUNDLE_DATA_MISMATCH', 'BUNDLE_STATUS_MISMATCH',
            'BC_UNDO_BLOCKED', 'SUBSEQUENT_BC_UNDO_BLOCKED',
        ])
    })
})
