import { Op } from 'sequelize'
import { validate, z } from './ZodHelper'
import { deletedScopeField, DeletedScopeType, DELETED_SCOPE } from '../schemas/CommonSchema'

const deletedScopeQuerySchema = z.object({
    deletedScope: deletedScopeField,
})

interface DeletedScopeOptions {
    paranoid: boolean
    where: Record<string, unknown>
}

/**
 * SoftDeleteQueryHelper
 *
 * Converts API-level deleted scope contracts into Sequelize query options.
 */
export const softDeleteQueryHelper = {
    /**
     * Translate deleted scope into base Sequelize query options.
     */
    buildDeletedScopeOptions(deletedScope: DeletedScopeType): DeletedScopeOptions {
        if (deletedScope === DELETED_SCOPE.DELETED) {
            return {
                paranoid: false,
                where: {
                    deletedAt: {
                        [Op.not]: null,
                    },
                },
            }
        }

        if (deletedScope === DELETED_SCOPE.ALL) {
            return {
                paranoid: false,
                where: {},
            }
        }

        return {
            paranoid: true,
            where: {},
        }
    },

    /**
     * Resolve deleted scope from raw query params.
     */
    resolveDeletedScope(query: unknown): DeletedScopeType {
        const dto = validate(deletedScopeQuerySchema, query)
        return dto.deletedScope
    },

    /**
     * Merge caller-provided filters with deleted-scope constraints.
     */
    mergeWhere<T extends Record<string, unknown>>(baseWhere: T, deletedScope: DeletedScopeType): DeletedScopeOptions {
        const scopeOptions = this.buildDeletedScopeOptions(deletedScope)
        return {
            paranoid: scopeOptions.paranoid,
            where: {
                ...baseWhere,
                ...scopeOptions.where,
            },
        }
    },
}
