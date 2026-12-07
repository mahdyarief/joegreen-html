import { describe, expect, it } from 'vitest'
import { CreateCustomerSchema, UpdateCustomerSchema } from '../../../src/schemas/CustomerSchema'
import { CreateProjectSchema, UpdateProjectSchema } from '../../../src/schemas/ProjectSchema'
import { CreateSystemSettingSchema, UpdateSystemSettingSchema } from '../../../src/schemas/SystemSettingSchema'

const validProjectPayload = {
    code: 'CODE-ZERO_01',
    name: 'Code Zero Project',
    CustomerId: '018f6d2c-8a4b-7000-8000-000000000001',
    siteAddress: '1 Green Road',
}

const validCustomerPayload = {
    registrationNumber: 'REG-001',
    company: 'Code Zero Pte Ltd',
    name: 'Customer PIC',
    email: 'pic@example.com',
}

const validSystemSettingPayload = {
    key: 'delivery.leadTimeDays',
    value: '3',
    valueType: 'INT' as const,
}

describe('Manual identifier schemas', () => {
    it('normalizes project code and rejects unsafe separators', () => {
        const parsed = CreateProjectSchema.parse({
            ...validProjectPayload,
            code: ' code-zero_01 ',
        })

        expect(parsed.code).toBe('CODE-ZERO_01')

        expect(() => CreateProjectSchema.parse({
            ...validProjectPayload,
            code: 'CODE/ZERO',
        })).toThrow()
    })

    it('allows project code up to 20 characters', () => {
        const parsed = CreateProjectSchema.parse({
            ...validProjectPayload,
            code: 'BSO-JGMPL18-00084',
        })

        expect(parsed.code).toBe('BSO-JGMPL18-00084')
    })

    it.each([
        ['empty after trim', '   '],
        ['space inside', 'CODE ZERO'],
        ['dot separator', 'CODE.ZERO'],
        ['slash separator', 'CODE/ZERO'],
        ['symbol', 'CODE@ZERO'],
        ['too long', 'A'.repeat(21)],
    ])('rejects invalid project code: %s', (_case, code) => {
        expect(() => CreateProjectSchema.parse({
            ...validProjectPayload,
            code,
        })).toThrow()
    })

    it('keeps project update scoped to local-owned fields', () => {
        const parsed = UpdateProjectSchema.parse({
            code: ' project-01 ',
            name: 'Updated Project',
            bcBlanketOrderNo: 'BSO-JGP26-00002',
            status: 'ACTIVE',
            siteAddress: '2 Green Road',
            postalCode: '12345',
        })

        expect('code' in parsed).toBe(false)
        expect('name' in parsed).toBe(false)
        expect('bcBlanketOrderNo' in parsed).toBe(false)
        expect(parsed.status).toBe('ACTIVE')
        expect(parsed.siteAddress).toBe('2 Green Road')
    })

    it('normalizes customer registration number and rejects symbols', () => {
        const parsed = CreateCustomerSchema.parse({
            ...validCustomerPayload,
            registrationNumber: ' reg-001 ',
        })

        expect(parsed.registrationNumber).toBe('REG-001')

        expect(() => CreateCustomerSchema.parse({
            ...validCustomerPayload,
            registrationNumber: 'REG 001',
        })).toThrow()
    })

    it.each([
        ['empty after trim', '   '],
        ['space inside', 'REG 001'],
        ['underscore', 'REG_001'],
        ['slash', 'REG/001'],
        ['symbol', 'REG@001'],
        ['too long', 'A'.repeat(21)],
    ])('rejects invalid customer registration number: %s', (_case, registrationNumber) => {
        expect(() => CreateCustomerSchema.parse({
            ...validCustomerPayload,
            registrationNumber,
        })).toThrow()
    })

    it('requires manual customer email on create', () => {
        const { email: _email, ...payloadWithoutEmail } = validCustomerPayload

        expect(() => CreateCustomerSchema.parse(payloadWithoutEmail)).toThrow()
    })

    it('rejects null manual customer email on create', () => {
        expect(() => CreateCustomerSchema.parse({
            ...validCustomerPayload,
            email: null,
        })).toThrow()
    })

    it('normalizes optional customer registration number on update', () => {
        const parsed = UpdateCustomerSchema.parse({
            registrationNumber: ' reg-002 ',
        })

        expect(parsed.registrationNumber).toBe('REG-002')
    })

    it('allows customer email to be omitted on update', () => {
        const parsed = UpdateCustomerSchema.parse({
            name: 'Updated PIC',
        })

        expect(parsed.email).toBeUndefined()
        expect(parsed.name).toBe('Updated PIC')
    })

    it('rejects null customer email on update', () => {
        expect(() => UpdateCustomerSchema.parse({
            email: null,
        })).toThrow()
    })

    it('validates system setting keys as dot notation without uppercasing', () => {
        const parsed = CreateSystemSettingSchema.parse({
            ...validSystemSettingPayload,
            key: ' delivery.leadTimeDays ',
        })

        expect(parsed.key).toBe('delivery.leadTimeDays')

        expect(() => CreateSystemSettingSchema.parse({
            ...validSystemSettingPayload,
            key: 'delivery leadTimeDays',
        })).toThrow()
    })

    it.each([
        ['empty after trim', '   '],
        ['uppercase first segment', 'Delivery.leadTimeDays'],
        ['space inside', 'delivery leadTimeDays'],
        ['double dot', 'delivery..leadTimeDays'],
        ['leading dot', '.delivery.leadTimeDays'],
        ['trailing dot', 'delivery.leadTimeDays.'],
        ['hyphen', 'delivery.lead-time-days'],
        ['too long', `a.${'b'.repeat(99)}`],
    ])('rejects invalid system setting key: %s', (_case, key) => {
        expect(() => CreateSystemSettingSchema.parse({
            ...validSystemSettingPayload,
            key,
        })).toThrow()
    })

    it('trims system setting key on update without uppercasing', () => {
        const parsed = UpdateSystemSettingSchema.parse({
            key: ' collection.leadTimeDays ',
            value: '2',
            valueType: 'INT',
            status: 'ACTIVE',
        })

        expect(parsed.key).toBe('collection.leadTimeDays')
    })
})
