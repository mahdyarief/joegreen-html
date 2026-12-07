import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ORDER } from '../../../../src/constants/AppConstants'
import { buildOrderCustomerPoNumber, buildOrderCustomerPoSuffix, requireOrderPoEnvironment, resolveOrderCustomerPoUpdate } from '../../../../src/usecases/order/helpers/OrderCustomerPoHelper'
import { logError } from '../../../../src/telemetry/logger'

// Bind the helper and logger to the same mock instead of another file's cached module.
vi.hoisted(() => vi.resetModules())
vi.mock('../../../../src/telemetry/logger', () => ({ logError: vi.fn() }))
beforeEach(() => vi.mocked(logError).mockClear())

describe('OrderCustomerPoHelper', () => {
    it('logs missing environment configuration without exposing it in the user message', () => {
        let error: any
        try { requireOrderPoEnvironment(null) } catch (caught) { error = caught }
        expect(error).toMatchObject({ num: 500 })
        expect(error.message).not.toContain('ORDER_PO_ENV_CODE')
        expect(logError).toHaveBeenCalledWith('Order.CustomerPo', 'requireEnvironment', expect.any(Error))
    })

    it('logs invalid structure without including the customer PO itself', () => {
        let error: any
        try { buildOrderCustomerPoNumber('PRIVATE-CUSTOMER-REF', 'BAD') } catch (caught) { error = caught }
        expect(error).toMatchObject({ num: 500 })
        const logged = vi.mocked(logError).mock.calls[0][2] as Error
        expect(logged.message).toContain('baseLength=')
        expect(logged.message).not.toContain('PRIVATE-CUSTOMER-REF')
        expect(error.message).not.toContain('suffixLength')
    })
    it.each([123, '123', BigInt(123)])('encodes the full order ID %s', (id) => {
        expect(buildOrderCustomerPoSuffix(id, 'PID')).toBe('PID00003F')
    })

    it('supports the maximum six-character ID without truncation', () => {
        expect(buildOrderCustomerPoSuffix(ORDER.CUSTOMER_PO.MAX_ORDER_ID, 'PID')).toBe('PIDZZZZZZ')
    })

    it.each([0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1, '1.5', 'abc', ORDER.CUSTOMER_PO.MAX_ORDER_ID + 1])(
        'rejects invalid or overflowing ID %s', (id) => {
            let error: unknown
            try { buildOrderCustomerPoSuffix(id, 'PID') } catch (caught) { error = caught }
            expect(error).toMatchObject({ isApiError: true, num: 500 })
        }
    )

    it('distinguishes all deployment prefixes for the same order ID', () => {
        const suffixes = ORDER.CUSTOMER_PO.ENV_CODES.map((code) => buildOrderCustomerPoSuffix(123, code))
        expect(new Set(suffixes).size).toBe(9)
        expect(suffixes.every((suffix) => suffix.length === 9)).toBe(true)
    })

    it('builds a final PO with a 25-character base in 35 characters', () => {
        const base = 'a'.repeat(25)
        expect(buildOrderCustomerPoNumber(` ${base} `, 'PID00003F')).toBe(`${base}-PID00003F`)
        expect(buildOrderCustomerPoNumber(base, 'PID00003F')?.length).toBe(35)
    })

    it.each([undefined, null, '', '   '])('has no final PO for blank base %s', (base) => {
        expect(buildOrderCustomerPoNumber(base, 'PID00003F')).toBeNull()
    })

    it('reuses a stored suffix regardless of the base', () => {
        expect(buildOrderCustomerPoNumber('POXYZ', 'SID00003F')).toBe('POXYZ-SID00003F')
        expect(buildOrderCustomerPoNumber('REVISED', 'SID00003F')).toBe('REVISED-SID00003F')
    })
})

describe('resolveOrderCustomerPoUpdate', () => {
    const order = { customerPoBase: 'OLD', customerPoSuffix: 'SID00003F', customerPoNumber: 'OLD-SID00003F' }

    it('preserves omitted PO values without exposing a writable suffix', () => {
        expect(resolveOrderCustomerPoUpdate(order, undefined)).toEqual({
            customerPoBase: 'OLD', customerPoNumber: 'OLD-SID00003F',
        })
    })

    it('uses the saved suffix on base edits and does not regenerate from config', () => {
        expect(resolveOrderCustomerPoUpdate(order, ' Revised ')).toEqual({
            customerPoBase: 'Revised', customerPoNumber: 'Revised-SID00003F',
        })
    })

    it.each([null, '', '   '])('clears the base/final for %s without changing suffix', (base) => {
        expect(resolveOrderCustomerPoUpdate(order, base)).toEqual({ customerPoBase: null, customerPoNumber: null })
        expect(order.customerPoSuffix).toBe('SID00003F')
    })

    it('reuses the suffix when a previously empty base is filled again', () => {
        expect(resolveOrderCustomerPoUpdate({ ...order, customerPoBase: null, customerPoNumber: null }, 'NEW')).toEqual({
            customerPoBase: 'NEW', customerPoNumber: 'NEW-SID00003F',
        })
    })

    it('preserves legacy final references on omission instead of parsing them', () => {
        const legacy = { customerPoBase: null, customerPoSuffix: null, customerPoNumber: 'LEGACY-REFERENCE' }
        expect(resolveOrderCustomerPoUpdate(legacy, undefined)).toEqual({
            customerPoBase: null, customerPoNumber: 'LEGACY-REFERENCE',
        })
    })

    it.each(['NEW', null])('blocks legacy replacement/clearing %s without automatic adoption', (base) => {
        let error: unknown
        try {
            resolveOrderCustomerPoUpdate({ customerPoBase: null, customerPoSuffix: null, customerPoNumber: 'LEGACY' }, base)
        } catch (caught) { error = caught }
        expect(error).toMatchObject({ isApiError: true, num: 400 })
    })
})
