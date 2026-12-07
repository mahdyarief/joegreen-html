import { ROLE_ID } from '../../src/constants/AppConstants'
import { PERMISSION_CODE } from '../../src/constants/permissions'
import { syncPermissionsUseCase } from '../../src/usecases/permission'
import { v7 as uuidv7 } from 'uuid'

interface TestRoleInput {
    id?: string
    name?: string
    roleType?: 'INTERNAL' | 'EXTERNAL'
}

interface TestPermissionInput {
    id?: string
    code: string
    name?: string
    description?: string | null
    audience?: 'INTERNAL' | 'EXTERNAL' | 'BOTH'
    path?: string[]
}

interface RolePermissionPairInput {
    RoleId: string
    PermissionId: string
}

const SEEDED_ROLE_PERMISSION_CODE_MAP: Record<string, string[]> = {
    [ROLE_ID.ADMIN]: [],
    [ROLE_ID.CUSTOMER_CREATOR]: [
        PERMISSION_CODE.ORDER.ORDER.CREATE,
        PERMISSION_CODE.ORDER.ORDER.READ_ACTIVE_PROJECT,
        PERMISSION_CODE.ORDER.ORDER.UPDATE_OWN,
        PERMISSION_CODE.ORDER.ORDER.UPDATE_SHIPPING,
        PERMISSION_CODE.ORDER.ORDER.PRINT_DETAIL,
        PERMISSION_CODE.ORDER.REPLACEMENT_CLAIM.CREATE,
        PERMISSION_CODE.ORDER.REPLACEMENT_CLAIM.READ_ACTIVE_PROJECT,
    ],
    [ROLE_ID.CUSTOMER_APPROVER]: [
        PERMISSION_CODE.ORDER.ORDER.READ_ACTIVE_PROJECT,
        PERMISSION_CODE.ORDER.ORDER.APPROVE_CUSTOMER,
        PERMISSION_CODE.ORDER.ORDER.PRINT_DETAIL,
        PERMISSION_CODE.ORDER.REPLACEMENT_CLAIM.READ_ACTIVE_PROJECT,
    ],
}

/**
 * Create a test role record.
 */
export async function createTestRole(input: TestRoleInput = {}) {
    const { Role } = (global as any).DB_PRIMARY
    const id = input.id || uuidv7()
    const roleType = input.roleType || 'INTERNAL'

    const role = await Role.create({
        id,
        name: input.name || `Role ${id}`,
        roleType,
    })

    return role
}

/**
 * Create test roles in bulk.
 */
export async function createTestRolesBulk(inputs: TestRoleInput[]) {
    const { Role } = (global as any).DB_PRIMARY

    const rows = inputs.map((input) => {
        const id = input.id || uuidv7()
        return {
            id,
            name: input.name || `Role ${id}`,
            roleType: input.roleType || 'INTERNAL',
        }
    })

    await Role.bulkCreate(rows)
    return rows
}

/**
 * Create a test permission record.
 */
export async function createTestPermission(input: TestPermissionInput) {
    const { Permission } = (global as any).DB_PRIMARY
    const id = input.id || uuidv7()

    const permission = await Permission.create({
        id,
        code: input.code,
        name: input.name || input.code,
        description: input.description ?? null,
        audience: input.audience || 'INTERNAL',
        path: input.path || ['Test', 'Permission'],
    })

    return permission
}

/**
 * Create test permissions in bulk.
 */
export async function createTestPermissionsBulk(inputs: TestPermissionInput[]) {
    const { Permission } = (global as any).DB_PRIMARY

    const rows = inputs.map((input) => {
        const id = input.id || uuidv7()
        return {
            id,
            code: input.code,
            name: input.name || input.code,
            description: input.description ?? null,
            audience: input.audience || 'INTERNAL',
            path: input.path || ['Test', 'Permission'],
        }
    })

    await Permission.bulkCreate(rows)
    return rows
}

/**
 * Assign a permission to a role.
 */
export async function assignPermissionToRole(RoleId: string, PermissionId: string) {
    const { RolePermission } = (global as any).DB_PRIMARY
    await RolePermission.create({ RoleId, PermissionId })
}

/**
 * Assign permissions to roles in bulk.
 */
export async function assignPermissionsToRoleBulk(
    pairs: RolePermissionPairInput[],
    options: { ignoreDuplicates?: boolean } = {}
) {
    const { RolePermission } = (global as any).DB_PRIMARY
    await RolePermission.bulkCreate(pairs, {
        ignoreDuplicates: options.ignoreDuplicates ?? true,
    })
}

/**
 * Ensure base seeded roles exist for test runtime.
 * Idempotent by primary key (ignoreDuplicates).
 */
export async function ensureBaseRoles() {
    const { Role } = (global as any).DB_PRIMARY
    const now = new Date()

    await Role.bulkCreate(
        [
            {
                id: ROLE_ID.ADMIN,
                name: 'Admin',
                roleType: 'INTERNAL',
                createdAt: now,
                updatedAt: null,
            },
            {
                id: ROLE_ID.CUSTOMER_CREATOR,
                name: 'Customer Creator',
                roleType: 'EXTERNAL',
                createdAt: now,
                updatedAt: null,
            },
            {
                id: ROLE_ID.CUSTOMER_APPROVER,
                name: 'Customer Approver',
                roleType: 'EXTERNAL',
                createdAt: now,
                updatedAt: null,
            },
        ],
        {
            ignoreDuplicates: true,
        }
    )
}

/**
 * Ensure permission baseline exists and admin role gets INTERNAL/BOTH permissions.
 * Idempotent via permission sync upsert.
 */
export async function ensureBasePermissions() {
    await syncPermissionsUseCase.execute({ removeInUse: false })
    await ensureSeededRolePermissionBaseline()
}

/**
 * Ensure base RBAC baseline (roles + permissions) exists.
 */
export async function ensureBaseRbacSeed() {
    await ensureBaseRoles()
    await ensureBasePermissions()
}

/**
 * Ensure seeded roles have baseline permission mapping.
 * - Admin mapping remains managed by syncPermissionsUseCase (INTERNAL/BOTH auto-merge).
 * - Customer roles get explicit minimal permission set for common test flows.
 */
export async function ensureSeededRolePermissionBaseline() {
    const { Permission, RolePermission } = (global as any).DB_PRIMARY

    const roleIds = Object.keys(SEEDED_ROLE_PERMISSION_CODE_MAP)
    const allCodes = Array.from(
        new Set(roleIds.flatMap((roleId) => SEEDED_ROLE_PERMISSION_CODE_MAP[roleId] || []))
    )

    if (allCodes.length === 0) return

    const permissions = await Permission.findAll({
        where: { code: allCodes },
        attributes: ['id', 'code'],
    })
    const permissionIdByCode = new Map<string, string>(
        permissions.map((permission: any) => [permission.code, permission.id])
    )

    const pairs: RolePermissionPairInput[] = []
    for (const roleId of roleIds) {
        for (const code of SEEDED_ROLE_PERMISSION_CODE_MAP[roleId] || []) {
            const permissionId = permissionIdByCode.get(code)
            if (!permissionId) continue
            pairs.push({ RoleId: roleId, PermissionId: permissionId })
        }
    }

    if (pairs.length === 0) return

    await RolePermission.bulkCreate(pairs, { ignoreDuplicates: true })
}
