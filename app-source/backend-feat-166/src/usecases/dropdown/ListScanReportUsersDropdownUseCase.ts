import { QueryTypes, type Sequelize } from 'sequelize'
import { ACCOUNT, STATUS } from '../../constants/AppConstants'
import { PERMISSION_CODE } from '../../constants/permissions'
import { accessDenied } from '../../helpers/ErrorHelper'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { ScanReportUsersDropdownQuerySchema } from '../../schemas/DropdownSchema'
import type { ScanReportQueryInput, ScanReportUserOption } from '../../types/ScanReport'
import { resolveScanReportAccess } from '../scanReport/helpers/ScanReportAccessHelper'
import { resolveDropdownPageSize } from './helpers/DropdownPageSizeHelper'

/** List currently eligible filter options; history intentionally supports a wider set of past actors. */
export class ListScanReportUsersDropdownUseCase {
    /**
     * Return bounded names-only options for Read All callers.
     * Options require Stock In or Stock Out permission, not access to the report itself.
     * Exact UUID lookup retains eligibility and search constraints; it never broadens the filter.
     *
     * @param input Untrusted dropdown filters and separately trusted authenticated actor context.
     * @returns Eligible accounts ordered by current full name and ID, or an empty list.
     * @throws API 422 for invalid filters or 403 when the caller lacks Read All.
     */
    async execute(input: ScanReportQueryInput): Promise<ScanReportUserOption[]> {
        const dto = validateAllOrThrow(ScanReportUsersDropdownQuerySchema, input.query)
        // Enforce All here as well as at the route, including when middleware RBAC is bypassed.
        const access = await resolveScanReportAccess(input.actor)
        if (!access.canReadAll) throw accessDenied('InsufficientPermission')

        const permission = PERMISSION_CODE.INVENTORY.STOCK_MOVEMENT
        const sequelize: Sequelize = DB_PRIMARY.sequelize
        // EXISTS avoids duplicate accounts when their role has both stock operation permissions.
        // Unlike history, filter options exclude inactive/deleted accounts and deleted/external roles.
        const rows = await sequelize.query<ScanReportUserOption>(`SELECT a.id, a.fullName
            FROM tb_account a
            JOIN tb_role r ON r.id = a.RoleId
            WHERE a.status = :status AND a.deletedAt IS NULL
                AND r.roleType = :roleType AND r.deletedAt IS NULL
                AND EXISTS (
                    SELECT 1 FROM tb_role_permission rp
                    JOIN tb_permission p ON p.id = rp.PermissionId
                    WHERE rp.RoleId = r.id AND p.code IN (:permissionCodes)
                )
                ${dto.userId ? 'AND a.id = :userId' : ''}
                ${dto.search ? "AND a.fullName LIKE :search ESCAPE '!'" : ''}
            ORDER BY a.fullName ASC, a.id ASC
            LIMIT :limit`, {
            type: QueryTypes.SELECT,
            replacements: {
                status: STATUS.ACTIVE,
                roleType: ACCOUNT.TYPE.INTERNAL,
                permissionCodes: [permission.STOCK_IN, permission.STOCK_OUT],
                limit: resolveDropdownPageSize(dto.pageSize),
                ...(dto.userId ? { userId: dto.userId } : {}),
                // Escape the escape character as well as LIKE wildcards; search remains literal contains.
                ...(dto.search ? { search: `%${dto.search.replace(/[!%_]/g, '!$&')}%` } : {}),
            },
        })
        return rows.map(({ id, fullName }) => ({ id, fullName }))
    }
}

export const listScanReportUsersDropdownUseCase = new ListScanReportUsersDropdownUseCase()
