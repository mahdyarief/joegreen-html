import { describe, expect, it } from 'vitest'
import { v7 as uuidv7 } from 'uuid'
import { assertLaneLimit, buildDetail, resourceLabel } from '../../../../src/usecases/yardConfiguration/YardConfigurationQueryHelper'
import { CreateYardConfigurationSchema, ListYardConfigurationsQuerySchema, UpdateYardConfigurationSchema } from '../../../../src/schemas/YardConfigurationSchema'

const resource = (id = uuidv7()) => ({ id, no: 'M1-01', name: 'Lane', name2: null, availabilityVersion: 2 })
const saved = (r: ReturnType<typeof resource>) => ({
    id: uuidv7(), YardConfigurationId: uuidv7(), BcResourceId: r.id, no: r.no,
    capacityMeters: '10.125', resourceAvailabilityVersion: 2, resourceNameSnapshot: 'Saved label',
})
const header = {
    id: uuidv7(), code: 'M1', name: 'Configured Yard', status: 'ACTIVE' as const,
    version: 1, YardCandidateId: uuidv7(), membershipVersion: 1, availableLaneCount: 1,
}

describe('Yard rules without I/O', () => {
    it('checks mixed union overflow when each input is individually within bounds', () => {
        const resources = Array.from({ length: 501 }, () => resource())
        const history = Array.from({ length: 500 }, () => saved(resource()))
        expect(() => assertLaneLimit(resources, history)).toThrow()
        expect(() => assertLaneLimit(resources, history.slice(0, 499))).not.toThrow()
    })

    it.each([0.001, 9999.999])('accepts inclusive capacity boundary %s in both writers', capacityMeters => {
        const body = { name: 'Yard', membershipVersion: 1, lanes: [{ BcResourceId: uuidv7(), capacityMeters }] }
        expect(CreateYardConfigurationSchema.safeParse({ ...body, YardCandidateId: uuidv7() }).success).toBe(true)
        expect(UpdateYardConfigurationSchema.safeParse({ ...body, version: 1, status: 'ACTIVE' }).success).toBe(true)
    })

    it('accepts 1,000 unique payload lanes and rejects 1,001 in both writers', () => {
        const lanes = Array.from({ length: 1001 }, () => ({ BcResourceId: uuidv7(), capacityMeters: 1 }))
        const create = { YardCandidateId: uuidv7(), membershipVersion: 1, name: 'Yard' }
        const update = { version: 1, membershipVersion: 1, name: 'Yard', status: 'ACTIVE' }
        for (const [schema, body] of [[CreateYardConfigurationSchema, create], [UpdateYardConfigurationSchema, update]] as const) {
            expect(schema.safeParse({ ...body, lanes: lanes.slice(0, 1000) }).success).toBe(true)
            expect(schema.safeParse({ ...body, lanes }).success).toBe(false)
        }
    })

    it('rejects candidate reassignment in Update', () => {
        const update = { version: 1, membershipVersion: 1, name: 'Yard', status: 'INACTIVE', lanes: [] }
        expect(UpdateYardConfigurationSchema.safeParse(update).success).toBe(true)
        expect(UpdateYardConfigurationSchema.safeParse({ ...update, YardCandidateId: uuidv7() }).success).toBe(false)
    })
    it('normalizes DECIMAL and distinguishes Configured/New/returning/Missing', () => {
        const configured = resource(), returning = resource(), fresh = resource(), missing = resource()
        const detail = buildDetail(header, [configured, returning, fresh], [
            saved(configured), { ...saved(returning), resourceAvailabilityVersion: 1 }, saved(missing),
        ])
        expect(detail.lanes.map(l => l.laneStatus)).toEqual(['CONFIGURED', 'NEEDS_CONFIGURATION', 'NEW', 'MISSING_FROM_BC'])
        expect(detail.lanes.map(l => l.capacityMeters)).toEqual([10.125, null, null, null])
        expect(detail.lanes[3]).toMatchObject({ no: 'M1-01', name: 'Saved label' })
        expect(detail.yardCapacityMeters).toBeNull()
        expect(buildDetail(header, [configured], [saved(configured)]).yardCapacityMeters).toBe(10.125)
        expect(buildDetail(header, [], [saved(missing)]).yardCapacityMeters).toBe(0)
    })

    it('counts overlapping identities once and rejects overflow on either side', () => {
        const resources = Array.from({ length: 1000 }, () => resource())
        const history = resources.map(saved)
        expect(() => assertLaneLimit(resources, history)).not.toThrow()
        expect(() => assertLaneLimit([...resources, resource()], [])).toThrow()
        expect(() => assertLaneLimit(resources, [...history, saved(resource())])).toThrow()
        expect(() => assertLaneLimit([], [...history, saved(resource())])).toThrow()
    })

    it.each([
        [' Name ', 'Second', 'Name'], [' ', ' Second ', 'Second'], [null, null, 'M1-01'],
    ])('uses label fallback for name=%s/name2=%s', (name, name2, expected) => {
        expect(resourceLabel({ ...resource(), name, name2 })).toBe(expected)
    })

    it.each([{ page: 1.5 }, { pageSize: 1.5 }, { page: 0 }, { pageSize: 101 }])('rejects invalid pagination %j', query => {
        expect(ListYardConfigurationsQuerySchema.safeParse(query).success).toBe(false)
    })

    it('rejects duplicate identities, invalid capacity and excess precision before any DB work', () => {
        const id = uuidv7()
        const body = { YardCandidateId: uuidv7(), membershipVersion: 1, name: 'Yard', lanes: [{ BcResourceId: id, capacityMeters: 1 }] }
        expect(CreateYardConfigurationSchema.safeParse(body).success).toBe(true)
        expect(CreateYardConfigurationSchema.safeParse({ ...body, lanes: [...body.lanes, ...body.lanes] }).success).toBe(false)
        for (const capacityMeters of [0, -1, 10000, 1.0001, NaN, Infinity, null]) {
            expect(CreateYardConfigurationSchema.safeParse({ ...body, lanes: [{ BcResourceId: id, capacityMeters }] }).success).toBe(false)
        }
    })
})
