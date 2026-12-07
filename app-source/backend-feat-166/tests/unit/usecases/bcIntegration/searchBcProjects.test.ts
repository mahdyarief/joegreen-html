import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Op } from 'sequelize'

import { ProjectModel } from '../../../../src/models/ProjectModel'
import { SearchBcProjectsUseCase } from '../../../../src/usecases/bcIntegration/bso/SearchBcProjectsUseCase'

describe('SearchBcProjectsUseCase', () => {
    const bcApiClient = {
        get: vi.fn(),
    }

    beforeEach(() => {
        vi.restoreAllMocks()
        vi.clearAllMocks()
        vi.spyOn(ProjectModel, 'findAll').mockResolvedValue([] as never)
    })

    it('should search BC projects with prefix filters and case-insensitive projectName pattern', async () => {
        bcApiClient.get.mockResolvedValue({
            value: [
                {
                    no: 'BSO-JGMPL18-00084',
                    projectcode: 'JOE/QF/2896/FR1.6/C',
                    projectName: 'Hampton Court Project',
                    sellToCustomerNo: 'C-00217',
                    status: 'Open',
                    bsoStatus: 'In Progress',
                },
            ],
        })
        vi.spyOn(ProjectModel, 'findAll').mockResolvedValue([
            {
                id: 'project-1',
                externalKey: 'BC:BSO:BSO-JGMPL18-00084',
                status: 'ACTIVE',
                deletedAt: null,
            },
        ] as never)

        const useCase = new SearchBcProjectsUseCase(bcApiClient as never)
        const result = await useCase.execute({
            codePrefix: ' joe/qf ',
            bsoNoPrefix: ' bso-jgmpl18 ',
            projectName: "Hampton's Project",
            customerNoPrefix: ' c-00217 ',
            limit: '10',
        })

        expect(bcApiClient.get).toHaveBeenCalledWith('/actJGPBSOs', {
            params: {
                $top: 11,
                $select: 'id,no,projectcode,sellToCustomerNo,status,bsoStatus,projectName',
                $orderby: 'projectcode asc,no asc',
                $filter:
                    "startswith(projectcode,'JOE/QF') and startswith(no,'BSO-JGMPL18') and projectName eq '@*Hampton''s Project*' and startswith(sellToCustomerNo,'C-00217')",
            },
        })
        expect(ProjectModel.findAll).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    externalKey: { [Op.in]: ['BC:BSO:BSO-JGMPL18-00084'] },
                },
                paranoid: false,
                raw: true,
            })
        )
        expect(result).toEqual({
            items: [
                {
                    no: 'BSO-JGMPL18-00084',
                    projectCode: 'JOE/QF/2896/FR1.6/C',
                    projectName: 'Hampton Court Project',
                    displayName: 'Hampton Court Project',
                    sellToCustomerNo: 'C-00217',
                    status: 'Open',
                    bsoStatus: 'IN_PROGRESS',
                    localStatus: {
                        isImported: true,
                        projectId: 'project-1',
                        externalKey: 'BC:BSO:BSO-JGMPL18-00084',
                        status: 'ACTIVE',
                        deletedAt: null,
                    },
                },
            ],
            count: 1,
            hasMore: false,
            limit: 10,
        })
    })

    it('should require at least one search field', async () => {
        const useCase = new SearchBcProjectsUseCase(bcApiClient as never)

        await expect(useCase.execute({ limit: 10 })).rejects.toMatchObject({
            num: 400,
        })
        expect(bcApiClient.get).not.toHaveBeenCalled()
    })
})
