import { col, fn, Op, Transaction } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { SyncPermissionsBodySchema } from '../../schemas/PermissionSchema'
import { PERMISSION_REGISTRY } from '../../constants/PermissionRegistry'
import { ACCOUNT, PERMISSION, ROLE_ID } from '../../constants/AppConstants'
import { badRequest, entityNotFound } from '../../helpers/ErrorHelper'

interface ExistingPermissionRow {
    id: string
    code: string
    name: string
    description: string | null
    audience: string
    path: string[]
}

interface CandidateDeleteItem {
    id: string
    code: string
}

interface PermissionUsageRow {
    PermissionId: string
    usageCount: number | string
}

interface SyncPermissionsResult {
    totalRegistry: number
    created: number
    updated: number
    unchanged: number
    deleted: number
    skippedInUse: Array<{ id: string; code: string; usageCount: number }>
    removedInUse: Array<{ id: string; code: string; usageCount: number }>
    affectedRolePermissionRows: number
}

export class SyncPermissionsUseCase {
    /**
     * Sync permission registry into database.
     *
     * Behavior:
     * - Upsert all registry permissions by stable id
     * - Delete DB permissions that no longer exist in registry
     * - If removeInUse=false, keep in-use permissions and return them in skippedInUse
     * - If removeInUse=true, delete in-use permissions as well (FK cascade)
     * - Merge all INTERNAL/BOTH permissions into Admin role
     */
    async execute(input: unknown): Promise<SyncPermissionsResult> {
        // Step 1: Validate input options (removeInUse)
        const dto = validate(SyncPermissionsBodySchema, input || {})

        if (PERMISSION_REGISTRY.length === 0) {
            throw badRequest('PermissionRegistryEmpty')
        }

        const { Permission, Role, RolePermission, sequelize } = DB_PRIMARY

        // Step 2: Snapshot current DB state (used for diff + summary)
        const existing = await Permission.findAll({
            attributes: ['id', 'code', 'name', 'description', 'audience', 'path'],
            raw: true,
        }) as ExistingPermissionRow[]
        const existingById = new Map<string, ExistingPermissionRow>(
            existing.map((p) => [p.id, p])
        )

        // Step 3: Compare registry vs DB by stable id to build summary counters.
        // Note: counters are informational; actual write uses bulk upsert.
        let created = 0
        let updated = 0
        let unchanged = 0
        for (const item of PERMISSION_REGISTRY) {
            const prev = existingById.get(item.id)
            if (!prev) {
                created++
                continue
            }

            const isSame =
                prev.code === item.code &&
                prev.name === item.name &&
                (prev.description ?? null) === (item.description ?? null) &&
                prev.audience === item.audience &&
                JSON.stringify(prev.path) === JSON.stringify(item.path)

            if (isSame) unchanged++
            else updated++
        }

        // Step 4: Find DB permissions that are no longer present in registry.
        // These become deletion candidates.
        const registryIds = new Set(PERMISSION_REGISTRY.map((p) => p.id))
        const candidateDelete = existing
            .filter((p) => !registryIds.has(p.id))
            .map((p): CandidateDeleteItem => ({ id: p.id, code: p.code }))

        // Step 5: Check whether deletion candidates are still referenced by roles.
        // If removeInUse=false, keep referenced rows (safe mode).
        // If removeInUse=true, allow deleting referenced rows (force mode).
        const usageRows: PermissionUsageRow[] = candidateDelete.length
            ? await RolePermission.findAll({
                where: { PermissionId: candidateDelete.map((p) => p.id) },
                attributes: [
                    'PermissionId',
                    [fn('COUNT', col('*')), 'usageCount'],
                ],
                group: ['PermissionId'],
                raw: true,
            }) as PermissionUsageRow[]
            : []

        const usageByPermissionId = new Map<string, number>(
            usageRows.map((r) => [r.PermissionId, Number(r.usageCount)])
        )

        const skippedInUse: Array<{ id: string; code: string; usageCount: number }> = []
        const removedInUse: Array<{ id: string; code: string; usageCount: number }> = []
        const deletableIds: string[] = []

        for (const item of candidateDelete) {
            const usageCount = usageByPermissionId.get(item.id) || 0
            if (usageCount > 0 && !dto.removeInUse) {
                skippedInUse.push({ id: item.id, code: item.code, usageCount })
                continue
            }
            if (usageCount > 0 && dto.removeInUse) {
                removedInUse.push({ id: item.id, code: item.code, usageCount })
            }
            deletableIds.push(item.id)
        }

        // Summary only: estimated amount of pivot rows impacted when force-removing.
        const affectedRolePermissionRows = removedInUse.reduce(
            (acc, curr) => acc + curr.usageCount,
            0
        )

        // Step 6: Persist in one transaction:
        // - upsert all registry records
        // - delete obsolete records that passed deletion policy
        // - merge all INTERNAL/BOTH permissions into Admin role to prevent lockout
        await sequelize.transaction(async (t: Transaction) => {
            const now = new Date()
            await Permission.bulkCreate(
                PERMISSION_REGISTRY.map((item) => ({
                    ...item,
                    createdAt: now,
                    updatedAt: now,
                })),
                {
                    transaction: t,
                    updateOnDuplicate: ['code', 'name', 'description', 'audience', 'path', 'updatedAt'],
                }
            )

            if (deletableIds.length > 0) {
                await Permission.destroy({
                    where: { id: deletableIds },
                    transaction: t,
                })
            }

            const adminRole = await Role.findByPk(ROLE_ID.ADMIN, {

                attributes: ['id'],
                transaction: t,
            })
            if (!adminRole) {
                throw entityNotFound('Role')
            }

            const internalPermissions = await Permission.findAll({
                where: {
                    audience: {
                        [Op.in]: [ACCOUNT.TYPE.INTERNAL, PERMISSION.AUDIENCE.BOTH],
                    },
                },
                attributes: ['id'],
                raw: true,
                transaction: t,
            }) as Array<{ id: string }>

            if (internalPermissions.length > 0) {
                await RolePermission.bulkCreate(
                    internalPermissions.map((p) => ({
                        RoleId: ROLE_ID.ADMIN,
                        PermissionId: p.id,
                    })),
                    {
                        transaction: t,
                        ignoreDuplicates: true,
                    }
                )
            }
        })

        // Step 7: Return operational summary for audit/debug purposes.
        return {
            totalRegistry: PERMISSION_REGISTRY.length,
            created,
            updated,
            unchanged,
            deleted: deletableIds.length,
            skippedInUse,
            removedInUse,
            affectedRolePermissionRows,
        }
    }
}

export const syncPermissionsUseCase = new SyncPermissionsUseCase()
