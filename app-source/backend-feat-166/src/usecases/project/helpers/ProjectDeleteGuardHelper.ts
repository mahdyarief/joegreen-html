import { col, fn, Op } from 'sequelize'
import { badRequestWithParams } from '../../../helpers/ErrorHelper'
import { ProjectModel } from '../../../models/ProjectModel'

const PROJECT_ASSIGNED_TO_ORDERS_KEY = 'ProjectStillAssignedToOrders'
const PROJECT_ASSIGNED_TO_ACCOUNTS_KEY = 'ProjectStillAssignedToAccounts'

interface ReferenceCountRow {
    ProjectId: string
    count: number | string
}

/**
 * ProjectDeleteGuardHelper
 *
 * Encapsulates business guards that must pass before a project can be soft-deleted.
 */
export class ProjectDeleteGuardHelper {
    /**
     * Fail when the target project is still assigned to one or more orders.
     */
    async ensureProjectIsNotAssignedToOrders(projectId: string): Promise<void> {
        const count = await DB_PRIMARY.Order.count({
            where: {
                ProjectId: projectId,
            },
        })

        if (count > 0) {
            throw badRequestWithParams(PROJECT_ASSIGNED_TO_ORDERS_KEY, {
                count: String(count),
            })
        }
    }

    /**
     * Fail when the target project is still assigned to one or more accounts.
     */
    async ensureProjectIsNotAssignedToAccounts(projectId: string): Promise<void> {
        const count = await DB_PRIMARY.ProjectAccount.count({
            where: {
                ProjectId: projectId,
            },
        })

        if (count > 0) {
            throw badRequestWithParams(PROJECT_ASSIGNED_TO_ACCOUNTS_KEY, {
                count: String(count),
            })
        }
    }

    /**
     * Fail when any target project is still assigned to one or more orders.
     * Uses the first offending project to build a deterministic error response.
     */
    async ensureProjectsAreNotAssignedToOrders(projects: ProjectModel[]): Promise<void> {
        const rows = await DB_PRIMARY.Order.findAll({
            where: {
                ProjectId: {
                    [Op.in]: projects.map((project) => project.id),
                },
            },
            attributes: ['ProjectId', [fn('COUNT', col('*')), 'count']],
            group: ['ProjectId'],
            raw: true,
        }) as unknown as ReferenceCountRow[]

        if (rows.length === 0) {
            return
        }

        const countByProjectId = new Map(
            rows.map((row) => [row.ProjectId, Number(row.count)])
        )

        const firstBlockingProject = projects.find((project) => countByProjectId.has(project.id))
        if (!firstBlockingProject) {
            return
        }

        throw badRequestWithParams(PROJECT_ASSIGNED_TO_ORDERS_KEY, {
            count: String(countByProjectId.get(firstBlockingProject.id) || 0),
        })
    }

    /**
     * Fail when any target project is still assigned to one or more accounts.
     * Uses the first offending project to build a deterministic error response.
     */
    async ensureProjectsAreNotAssignedToAccounts(projects: ProjectModel[]): Promise<void> {
        const rows = await DB_PRIMARY.ProjectAccount.findAll({
            where: {
                ProjectId: {
                    [Op.in]: projects.map((project) => project.id),
                },
            },
            attributes: ['ProjectId', [fn('COUNT', col('*')), 'count']],
            group: ['ProjectId'],
            raw: true,
        }) as unknown as ReferenceCountRow[]

        if (rows.length === 0) {
            return
        }

        const countByProjectId = new Map(
            rows.map((row) => [row.ProjectId, Number(row.count)])
        )

        const firstBlockingProject = projects.find((project) => countByProjectId.has(project.id))
        if (!firstBlockingProject) {
            return
        }

        throw badRequestWithParams(PROJECT_ASSIGNED_TO_ACCOUNTS_KEY, {
            count: String(countByProjectId.get(firstBlockingProject.id) || 0),
        })
    }
}

export const projectDeleteGuardHelper = new ProjectDeleteGuardHelper()
