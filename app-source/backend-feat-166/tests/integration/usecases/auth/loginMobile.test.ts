/**
 * LoginMobileUseCase Integration Tests
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { PERMISSION_CODE } from '../../../../src/constants/permissions'
import { cacheHelper } from '../../../../src/helpers/CacheHelper'
import { authHelper } from '../../../../src/helpers/AuthHelper'
import { loginMobileUseCase } from '../../../../src/usecases/auth'
import {
    assignPermissionToRole,
    createTestCustomer,
    createTestCustomerAccount,
    createTestInternalAccount,
    createTestProject,
    createTestRole,
} from '../../../fixtures'
import { cleanTables } from '../../../setup'

const getDb = () => (global as any).DB_PRIMARY

describe.sequential('Auth - LoginMobileUseCase', () => {
    const runSuffix = Date.now()
    const shared = {
        stockInEmail: 'mobile-stock-in@test.com',
        stockOutEmail: 'mobile-stock-out@test.com',
        noPermissionEmail: 'mobile-no-permission@test.com',
        inactiveEmail: 'mobile-inactive@test.com',
        customerEmail: 'mobile-customer@test.com',
        stockInAccountId: '',
    }

    beforeAll(async () => {
        await cleanTables('tb_project_account', 'tb_account', 'tb_project', 'tb_customer', 'tb_sequence')
        await cacheHelper.clear()

        const { Permission } = getDb()
        const permissionRows = await Permission.findAll({
            where: {
                code: [
                    PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_IN,
                    PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_OUT,
                ],
            },
            attributes: ['id', 'code'],
        })
        const permissionIdByCode = new Map<string, string>(
            permissionRows.map((row: any) => [row.code, row.id])
        )

        const stockInPermissionId = permissionIdByCode.get(PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_IN)
        const stockOutPermissionId = permissionIdByCode.get(PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT.STOCK_OUT)
        if (!stockInPermissionId || !stockOutPermissionId) {
            throw new Error('Stock movement permissions not found in baseline seed')
        }

        const roleStockInOnly = await createTestRole({
            name: `Mobile Test Role Stock In ${runSuffix}`,
            roleType: 'INTERNAL',
        })
        const roleStockOutOnly = await createTestRole({
            name: `Mobile Test Role Stock Out ${runSuffix}`,
            roleType: 'INTERNAL',
        })
        const roleNoPermission = await createTestRole({
            name: `Mobile Test Role No Permission ${runSuffix}`,
            roleType: 'INTERNAL',
        })

        await assignPermissionToRole(roleStockInOnly.id, stockInPermissionId)
        await assignPermissionToRole(roleStockOutOnly.id, stockOutPermissionId)

        const stockInAccount = await createTestInternalAccount({
            email: shared.stockInEmail,
            RoleId: roleStockInOnly.id,
        })
        shared.stockInAccountId = stockInAccount.id

        await createTestInternalAccount({
            email: shared.stockOutEmail,
            RoleId: roleStockOutOnly.id,
        })
        await createTestInternalAccount({
            email: shared.noPermissionEmail,
            RoleId: roleNoPermission.id,
        })
        await createTestInternalAccount({
            email: shared.inactiveEmail,
            RoleId: roleStockInOnly.id,
            status: 'INACTIVE',
        })

        const customer = await createTestCustomer()
        const customerProject = await createTestProject(customer.id)
        await createTestCustomerAccount(customer.id, {
            email: shared.customerEmail,
            ProjectIds: [customerProject.id],
        })
    })

    beforeEach(async () => {
        await cacheHelper.clear()
    })

    it('should login successfully when account has STOCK_IN permission only', async () => {
        const result = await loginMobileUseCase.execute({
            email: shared.stockInEmail,
            password: 'TestPassword123!',
        })

        expect(result.accessToken).toBeTruthy()
        expect(result.expiresIn).toBeGreaterThan(0)
        expect(result.user.email).toBe(shared.stockInEmail)
        expect((result as any).context).toBeUndefined()
    })

    it('should login successfully when account has STOCK_OUT permission only', async () => {
        const result = await loginMobileUseCase.execute({
            email: shared.stockOutEmail,
            password: 'TestPassword123!',
        })

        expect(result.accessToken).toBeTruthy()
        expect(result.expiresIn).toBeGreaterThan(0)
        expect(result.user.email).toBe(shared.stockOutEmail)
        expect((result as any).context).toBeUndefined()
    })

    it('should reject login when account has no required stock movement permissions', async () => {
        await expect(
            loginMobileUseCase.execute({
                email: shared.noPermissionEmail,
                password: 'TestPassword123!',
            })
        ).rejects.toThrow('Access denied')
    })

    it('should reject login for customer account', async () => {
        await expect(
            loginMobileUseCase.execute({
                email: shared.customerEmail,
                password: 'TestPassword123!',
            })
        ).rejects.toThrow('Access denied')
    })

    it('should reject login for inactive account', async () => {
        await expect(
            loginMobileUseCase.execute({
                email: shared.inactiveEmail,
                password: 'TestPassword123!',
            })
        ).rejects.toThrow('Your account is inactive. Please contact administrator.')
    })

    it('should reject login for invalid credentials', async () => {
        await expect(
            loginMobileUseCase.execute({
                email: shared.stockInEmail,
                password: 'WrongPassword123!',
            })
        ).rejects.toThrow('Invalid email or password')
    })

    it('should clear existing context on successful mobile login', async () => {
        await authHelper.setActiveProject(shared.stockInAccountId, 'project-to-clear')
        const stateBefore = await authHelper.getFullUserState(shared.stockInAccountId)
        expect(stateBefore.context?.activeProjectId).toBe('project-to-clear')

        await loginMobileUseCase.execute({
            email: shared.stockInEmail,
            password: 'TestPassword123!',
        })

        const stateAfter = await authHelper.getFullUserState(shared.stockInAccountId)
        expect(stateAfter.context?.activeProjectId).toBeUndefined()
    })
})
