import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import config from '../../../../../src/config/AllConfig'
import router from '../../../../../src/routes/v1/CustomerComplaintReportRouter'
import { authHelper } from '../../../../../src/helpers/AuthHelper'
import { createTestInternalAccount } from '../../../../fixtures'
import { createTestRole } from '../../../../fixtures/rbac'

// Execute the real route stack (auth, permission, controller) without opening a server port.
async function request(route: any, token?: string, query: Record<string, unknown> = {}) {
    const req = { cookies: {}, headers: token ? { authorization: `Bearer ${token}` } : {}, query } as any
    const res = { locals: {}, clearCookie: () => undefined, json: (_data: unknown) => undefined } as any
    for (const layer of route.stack) {
        const result = await new Promise<{ error?: any; data?: any }>((resolve) => {
            res.json = (data: unknown) => resolve({ data })
            layer.handle(req, res, (error?: any) => resolve({ error }))
        })
        if (result.error || result.data) return result
    }
    throw new Error('Route stack completed without response')
}

describe('Customer complaint route authentication and permission', () => {
    let adminToken: string
    let deniedToken: string
    const originalEnforcement = config.env.RBAC_ENFORCEMENT
    const routes = (router as any).stack.filter((layer: any) => layer.route).map((layer: any) => layer.route)

    beforeAll(async () => {
        config.env.RBAC_ENFORCEMENT = true
        const deniedRole = await createTestRole({ roleType: 'INTERNAL' })
        const admin = await createTestInternalAccount()
        const denied = await createTestInternalAccount({ RoleId: deniedRole.id })
        adminToken = authHelper.generateToken(admin.id)
        deniedToken = authHelper.generateToken(denied.id)
    })

    afterAll(() => { config.env.RBAC_ENFORCEMENT = originalEnforcement })

    it('protects exactly the four agreed GET paths', () => {
        expect(routes.map((route: any) => route.path)).toEqual([
            '/reports/customer-complaint/summary', '/reports/customer-complaint/trend',
            '/reports/customer-complaint/top-products', '/reports/customer-complaint/details',
        ])
        expect(routes.every((route: any) => route.methods.get && route.stack.length === 3)).toBe(true)
    })

    it('rejects missing/invalid authentication on every route', async () => {
        for (const route of routes) {
            expect((await request(route)).error).toMatchObject({ num: 401 })
            expect((await request(route, 'invalid-token')).error).toMatchObject({ num: 401 })
        }
    })

    it('rejects authenticated role without the new report permission on every route', async () => {
        for (const route of routes) {
            expect((await request(route, deniedToken)).error).toMatchObject({ num: 403 })
        }
    })

    it('lets seeded Admin reach query validation, proving actual permission wiring', async () => {
        for (const route of routes) {
            expect((await request(route, adminToken)).error).toMatchObject({ num: 422 })
        }
    })

    it('returns the report envelope through the actual summary controller', async () => {
        const result = await request(routes[0], adminToken, {
            dateFrom: '2090-01-01', dateTo: '2090-01-02', timezone: 'Asia/Jakarta',
        })
        expect(result.error).toBeUndefined()
        expect(result.data).toMatchObject({ message: expect.any(String), data: {
            totalComplaints: 0, statusCounts: { underReview: 0, approved: 0, rejected: 0, cancelled: 0 },
        } })
    })
})
