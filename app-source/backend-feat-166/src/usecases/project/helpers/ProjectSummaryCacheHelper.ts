/**
 * ProjectSummaryCacheHelper - Cached project summary lookup for profile/bootstrap flows.
 *
 * This helper keeps project-level data separate from auth/session cache so
 * invalidation stays localized to project mutations.
 */
import { QueryTypes } from 'sequelize'
import { entityNotFound } from '../../../helpers/ErrorHelper'
import { CACHE_ENTITY, CACHE_KEYS, CACHE_TTL, cacheFn, tagDetail } from '../../../helpers/cache'

/**
 * Supported self-collection mode for a project.
 *
 * - `NONE`: no self-collection-enabled products
 * - `ACCESSORY_ONLY`: only accessory products are enabled
 * - `PANEL_ONLY`: only panel products are enabled
 * - `BOTH`: both panel and accessory products are enabled
 */
export type SelfCollectionMode = 'NONE' | 'ACCESSORY_ONLY' | 'PANEL_ONLY' | 'BOTH'

/**
 * Cached summary for a project selected by the user.
 */
export interface ProjectSummary {
    id: string
    code: string
    name: string
    bsoStatus: string
    siteAddress: string
    postalCode: string | null
    shipToContact: string | null
    selfCollectionMode: SelfCollectionMode
}

interface ProjectSummaryRow extends ProjectSummary {}

/**
 * Small helper that loads a project summary with a cache-aside strategy.
 */
class ProjectSummaryCacheHelper {
    /**
     * Get a project summary by project ID.
     *
     * Cache policy:
     * - key is scoped per projectId
     * - TTL is `CACHE_TTL.MEDIUM` (5 minutes)
     * - invalidation is tagged by project detail
     */
    async getById(projectId: string): Promise<ProjectSummary> {
        return cacheFn(
            CACHE_KEYS.project.summary(projectId),
            () => this.queryProjectSummary(projectId),
            {
                ttl: CACHE_TTL.MEDIUM,
                tags: [tagDetail(CACHE_ENTITY.project, projectId)],
            }
        )
    }

    /**
     * Read project summary and derive self-collection mode in a single SQL query.
     *
     * The query is intentionally narrow:
     * - reads only the active project row
     * - joins allowed products that have self-collection enabled
     * - groups by project fields and derives category presence with CASE
     */
    private async queryProjectSummary(projectId: string): Promise<ProjectSummary> {
        const { sequelize } = DB_PRIMARY

        const rows = await sequelize.query<ProjectSummaryRow>(
            `
            SELECT
                p.id AS id,
                p.code AS code,
                p.name AS name,
                p.bsoStatus AS bsoStatus,
                p.siteAddress AS siteAddress,
                p.postalCode AS postalCode,
                p.shipToContact AS shipToContact,
                CASE
                    WHEN MAX(CASE WHEN pm.category = 'PANEL' THEN 1 ELSE 0 END) = 1
                     AND MAX(CASE WHEN pm.category = 'ACCESSORY' THEN 1 ELSE 0 END) = 1 THEN 'BOTH'
                    WHEN MAX(CASE WHEN pm.category = 'PANEL' THEN 1 ELSE 0 END) = 1 THEN 'PANEL_ONLY'
                    WHEN MAX(CASE WHEN pm.category = 'ACCESSORY' THEN 1 ELSE 0 END) = 1 THEN 'ACCESSORY_ONLY'
                    ELSE 'NONE'
                END AS selfCollectionMode
            FROM tb_project p
            LEFT JOIN tb_project_allowed_product pap
                ON pap.ProjectId = p.id
               AND pap.selfCollectionEnabled = 1
            LEFT JOIN tb_product_master pm
                ON pm.id = pap.ProductMasterId
               AND pm.deletedAt IS NULL
            WHERE p.id = :projectId
              AND p.deletedAt IS NULL
            GROUP BY p.id, p.code, p.name, p.bsoStatus, p.siteAddress, p.postalCode, p.shipToContact
            `,
            {
                replacements: { projectId },
                type: QueryTypes.SELECT,
            }
        )

        const row = rows[0]
        if (!row) {
            throw entityNotFound('Project')
        }

        return {
            id: row.id,
            code: row.code,
            name: row.name,
            bsoStatus: row.bsoStatus,
            siteAddress: row.siteAddress,
            postalCode: row.postalCode,
            shipToContact: row.shipToContact,
            selfCollectionMode: row.selfCollectionMode,
        }
    }
}

export const projectSummaryCacheHelper = new ProjectSummaryCacheHelper()
