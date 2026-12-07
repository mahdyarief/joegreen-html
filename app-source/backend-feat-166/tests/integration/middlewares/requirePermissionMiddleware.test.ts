import { beforeAll, describe, expect, it } from 'vitest'
import requirePermission from '../../../src/middlewares/RequirePermissionMiddleware'
import { PERMISSION } from '../../../src/constants/AppConstants'
import { PERMISSION_CODE } from '../../../src/constants/permissions'
import {
    assignPermissionsToRoleBulk,
    createTestPermissionsBulk,
    createTestRolesBulk,
} from '../../fixtures/rbac'
import { v7 as uuidv7 } from 'uuid'

const runMiddleware = async (middleware: any, resLocals: any = {}) => {
    const req = {} as any
    const res = { locals: resLocals } as any

    return await new Promise<any>((resolve) => {
        middleware(req, res, (err?: any) => resolve(err))
    })
}

describe('RequirePermissionMiddleware Integration', () => {
    let READ = ''
    let UPDATE_ANY = ''
    let UPDATE_OWN = ''
    let CREATE = ''
    let CREATE_ANY = ''
    let ALLOW_CUSTOMER_EDIT = ''
    let CANCEL_ORDER = ''

    let roleWithReadId = ''
    let roleNoPermissionId = ''
    let roleWithUpdateOwnId = ''
    let roleWithCreateId = ''
    let roleWithCreateAnyId = ''
    let roleWithAllowCustomerEditId = ''
    let roleWithCancelOrderId = ''

    beforeAll(async () => {
        const suffix = uuidv7()
        READ = `test.require_permission.${suffix}.read`
        UPDATE_ANY = PERMISSION_CODE.ORDER.ORDER.UPDATE_ANY
        UPDATE_OWN = PERMISSION_CODE.ORDER.ORDER.UPDATE_OWN
        CREATE = PERMISSION_CODE.ORDER.ORDER.CREATE
        CREATE_ANY = PERMISSION_CODE.ORDER.ORDER.CREATE_ANY
        ALLOW_CUSTOMER_EDIT = PERMISSION_CODE.ORDER.ORDER.ALLOW_CUSTOMER_EDIT
        CANCEL_ORDER = PERMISSION_CODE.ORDER.ORDER.CANCEL

        const [roleWithRead, roleNoPermission, roleWithUpdateOwn, roleWithCreate, roleWithCreateAny, roleWithAllowCustomerEdit, roleWithCancelOrder] = await createTestRolesBulk([
            { roleType: 'INTERNAL' },
            { roleType: 'INTERNAL' },
            { roleType: 'EXTERNAL' },
            { roleType: 'EXTERNAL' },
            { roleType: 'INTERNAL' },
            { roleType: 'INTERNAL' },
            { roleType: 'INTERNAL' },
        ])

        const [readPermission] = await createTestPermissionsBulk([
            {
                code: READ,
                name: 'Read Role',
                audience: PERMISSION.AUDIENCE.INTERNAL,
                path: ['Master Data', 'Role'],
            },
        ])

        const { Permission } = (global as any).DB_PRIMARY
        const [updateOwnPermission, createPermission, createAnyPermission, allowCustomerEditPermission, cancelOrderPermission] = await Promise.all([
            Permission.findOne({ where: { code: UPDATE_OWN }, attributes: ['id'] }),
            Permission.findOne({ where: { code: CREATE }, attributes: ['id'] }),
            Permission.findOne({ where: { code: CREATE_ANY }, attributes: ['id'] }),
            Permission.findOne({ where: { code: ALLOW_CUSTOMER_EDIT }, attributes: ['id'] }),
            Permission.findOne({ where: { code: CANCEL_ORDER }, attributes: ['id'] }),
        ])

        await assignPermissionsToRoleBulk([
            { RoleId: roleWithRead.id, PermissionId: readPermission.id },
            { RoleId: roleWithUpdateOwn.id, PermissionId: updateOwnPermission.id },
            { RoleId: roleWithCreate.id, PermissionId: createPermission.id },
            { RoleId: roleWithCreateAny.id, PermissionId: createAnyPermission.id },
            { RoleId: roleWithAllowCustomerEdit.id, PermissionId: allowCustomerEditPermission.id },
            { RoleId: roleWithCancelOrder.id, PermissionId: cancelOrderPermission.id },
        ])

        roleWithReadId = roleWithRead.id
        roleNoPermissionId = roleNoPermission.id
        roleWithUpdateOwnId = roleWithUpdateOwn.id
        roleWithCreateId = roleWithCreate.id
        roleWithCreateAnyId = roleWithCreateAny.id
        roleWithAllowCustomerEditId = roleWithAllowCustomerEdit.id
        roleWithCancelOrderId = roleWithCancelOrder.id
    })

    it('should allow request when role has required permission from DB', async () => {
        const middleware = requirePermission(READ)
        const error = await runMiddleware(middleware, {
            userActive: { RoleId: roleWithReadId },
        })

        expect(error).toBeUndefined()
    })

    it('should deny request when role id is missing', async () => {
        const middleware = requirePermission(READ)
        const error = await runMiddleware(middleware, {
            userActive: {},
        })

        expect(error).toBeTruthy()
        expect(error.num).toBe(403)
    })

    it('should allow request when required permission list is empty after normalization', async () => {
        const middleware = requirePermission(['', '   '])
        const error = await runMiddleware(middleware, {
            userActive: {},
        })

        expect(error).toBeUndefined()
    })

    it('should allow request in ANY mode when role has at least one required permission', async () => {
        const middleware = requirePermission(
            [READ, UPDATE_ANY],
            PERMISSION.CHECK_MODE.ANY
        )
        const error = await runMiddleware(middleware, {
            userActive: { RoleId: roleWithReadId },
        })

        expect(error).toBeUndefined()
    })

    it('should deny request in ALL mode when role only has partial required permissions', async () => {
        const middleware = requirePermission(
            [READ, UPDATE_ANY],
            PERMISSION.CHECK_MODE.ALL
        )
        const error = await runMiddleware(middleware, {
            userActive: { RoleId: roleWithReadId },
        })

        expect(error).toBeTruthy()
        expect(error.num).toBe(403)
    })

    it('should deny request when role does not have required permission', async () => {
        const middleware = requirePermission(READ)
        const error = await runMiddleware(middleware, {
            userActive: { RoleId: roleNoPermissionId },
        })

        expect(error).toBeTruthy()
        expect(error.num).toBe(403)
    })

    it('should allow request in ANY mode for split order update permissions', async () => {
        const middleware = requirePermission(
            [UPDATE_ANY, UPDATE_OWN],
            PERMISSION.CHECK_MODE.ANY
        )
        const error = await runMiddleware(middleware, {
            userActive: { RoleId: roleWithUpdateOwnId },
        })

        expect(error).toBeUndefined()
    })

    it('should allow request in ANY mode for split order create permissions', async () => {
        const middleware = requirePermission(
            [CREATE, CREATE_ANY],
            PERMISSION.CHECK_MODE.ANY
        )
        const error = await runMiddleware(middleware, {
            userActive: { RoleId: roleWithCreateAnyId },
        })

        expect(error).toBeUndefined()
    })

    it('should allow available-products permission list for create_any users', async () => {
        const middleware = requirePermission(
            [CREATE, CREATE_ANY, UPDATE_ANY, UPDATE_OWN],
            PERMISSION.CHECK_MODE.ANY
        )
        const error = await runMiddleware(middleware, {
            userActive: { RoleId: roleWithCreateAnyId },
        })

        expect(error).toBeUndefined()
    })

    it('should allow request in ANY mode for existing customer create permission', async () => {
        const middleware = requirePermission(
            [CREATE, CREATE_ANY],
            PERMISSION.CHECK_MODE.ANY
        )
        const error = await runMiddleware(middleware, {
            userActive: { RoleId: roleWithCreateId },
        })

        expect(error).toBeUndefined()
    })

    it('should deny request in ANY mode when role lacks split order create permissions', async () => {
        const middleware = requirePermission(
            [CREATE, CREATE_ANY],
            PERMISSION.CHECK_MODE.ANY
        )
        const error = await runMiddleware(middleware, {
            userActive: { RoleId: roleNoPermissionId },
        })

        expect(error).toBeTruthy()
        expect(error.num).toBe(403)
    })

    it('should allow request when role has allow_customer_edit permission', async () => {
        const middleware = requirePermission(ALLOW_CUSTOMER_EDIT)
        const error = await runMiddleware(middleware, {
            userActive: { RoleId: roleWithAllowCustomerEditId },
        })

        expect(error).toBeUndefined()
    })

    it('should deny request when role lacks allow_customer_edit permission', async () => {
        const middleware = requirePermission(ALLOW_CUSTOMER_EDIT)
        const error = await runMiddleware(middleware, {
            userActive: { RoleId: roleNoPermissionId },
        })

        expect(error).toBeTruthy()
        expect(error.num).toBe(403)
    })

    it('should allow request when role has cancel order permission', async () => {
        const middleware = requirePermission(CANCEL_ORDER)
        const error = await runMiddleware(middleware, {
            userActive: { RoleId: roleWithCancelOrderId },
        })

        expect(error).toBeUndefined()
    })
})
