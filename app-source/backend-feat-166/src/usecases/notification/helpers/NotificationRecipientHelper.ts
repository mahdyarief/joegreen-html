import { STATUS } from '../../../constants/AppConstants'
import { QueryTypes } from 'sequelize'

/**
 * Resolve active account IDs that have a specific permission code.
 *
 * @param permissionCode Permission code to match.
 * @returns List of active account IDs whose role has the permission.
 */
export async function resolveActiveUserIdsByPermission(permissionCode: string): Promise<string[]> {
    const { sequelize } = DB_PRIMARY

    const rows = await sequelize.query<{ id: string }>(
        `
        SELECT DISTINCT a.id
        FROM tb_account a
        INNER JOIN tb_role_permission rp ON rp.RoleId = a.RoleId
        INNER JOIN tb_permission p ON p.id = rp.PermissionId
        WHERE a.status = :activeStatus
          AND a.deletedAt IS NULL
          AND p.code = :permissionCode
        `,
        {
            type: QueryTypes.SELECT,
            replacements: {
                activeStatus: STATUS.ACTIVE,
                permissionCode,
            },
        }
    )

    return rows.map((row: { id: string }) => row.id).filter(Boolean)
}

/**
 * Resolve active account emails that have a specific permission code.
 *
 * @param permissionCode Permission code to match.
 * @returns List of active account emails whose role has the permission.
 */
export async function resolveActiveEmailsByPermission(permissionCode: string): Promise<string[]> {
    const { sequelize } = DB_PRIMARY

    const rows = await sequelize.query<{ email: string }>(
        `
        SELECT DISTINCT a.email
        FROM tb_account a
        INNER JOIN tb_role_permission rp ON rp.RoleId = a.RoleId
        INNER JOIN tb_permission p ON p.id = rp.PermissionId
        WHERE a.status = :activeStatus
          AND a.deletedAt IS NULL
          AND p.code = :permissionCode
          AND a.email IS NOT NULL
          AND a.email <> ''
        `,
        {
            type: QueryTypes.SELECT,
            replacements: {
                activeStatus: STATUS.ACTIVE,
                permissionCode,
            },
        }
    )

    return rows.map((row: { email: string }) => row.email).filter(Boolean)
}

/**
 * Resolve active account IDs assigned to project that have a specific permission code.
 *
 * @param projectId - Target project ID.
 * @param permissionCode Permission code to match.
 * @returns List of active account IDs assigned to the project.
 */
export async function resolveActiveProjectUserIdsByPermission(projectId: string, permissionCode: string): Promise<string[]> {
    const { sequelize } = DB_PRIMARY

    const rows = await sequelize.query<{ id: string }>(
        `
        SELECT DISTINCT a.id
        FROM tb_project_account pa
        INNER JOIN tb_account a ON a.id = pa.AccountId
        INNER JOIN tb_role_permission rp ON rp.RoleId = a.RoleId
        INNER JOIN tb_permission p ON p.id = rp.PermissionId
        WHERE pa.ProjectId = :projectId
          AND a.status = :activeStatus
          AND a.deletedAt IS NULL
          AND p.code = :permissionCode
        `,
        {
            type: QueryTypes.SELECT,
            replacements: {
                projectId,
                activeStatus: STATUS.ACTIVE,
                permissionCode,
            },
        }
    )

    return rows.map((row: { id: string }) => row.id).filter(Boolean)
}

/**
 * Wrap creator ID into an array for downstream bulk operations.
 *
 * @param creatorUserId - Order creator account ID.
 * @returns Single-item array or empty array if missing.
 */
export function resolveCreatorUserId(creatorUserId: string): string[] {
    return creatorUserId ? [creatorUserId] : []
}

/**
 * Normalize user IDs by removing falsy values and duplicates.
 *
 * @param userIds - Raw user IDs (may contain duplicates or falsy values).
 * @returns Unique list of valid user IDs.
 */
export function normalizeUserIds(userIds: string[]): string[] {
    return Array.from(new Set(userIds.filter(Boolean)))
}
