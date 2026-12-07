import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Op } from 'sequelize'

import { CustomerModel } from '../../../../src/models/CustomerModel'
import { SearchBcCustomersUseCase } from '../../../../src/usecases/bcIntegration/customer/SearchBcCustomersUseCase'

describe('SearchBcCustomersUseCase', () => {
    const bcApiClient = {
        get: vi.fn(),
    }

    beforeEach(() => {
        vi.restoreAllMocks()
        vi.clearAllMocks()
        vi.spyOn(CustomerModel, 'findAll').mockResolvedValue([] as never)
    })

    it('should search BC with OData filter and annotate local status in one DB lookup', async () => {
        bcApiClient.get.mockResolvedValue({
            value: [
                {
                    no: 'c-00001',
                    name: 'Acme Glass',
                    gstUEN: '202401234H',
                    businessRegistrationNumber: 'OLD-BRN-IGNORED',
                    address: '10 Main Road',
                    address2: 'Unit 02-01',
                    postCode: '408600',
                    phoneNo: '+65 6123 4567',
                    email: 'buyer@example.com',
                },
            ],
        })
        vi.spyOn(CustomerModel, 'findAll').mockResolvedValue([
            {
                id: 'customer-1',
                registrationNumber: 'C-00001',
                externalKey: 'BC:CUSTOMER:C-00001',
                deletedAt: null,
            },
        ] as never)

        const useCase = new SearchBcCustomersUseCase(bcApiClient as never)
        const result = await useCase.execute({
            customerNo: ' c-00001 ',
            customerName: 'Acme',
            businessRegistrationNumber: '202401234H',
            limit: '50',
        })

        expect(bcApiClient.get).toHaveBeenCalledWith('/actJGPCustomers', {
            params: {
                $top: 51,
                $filter: "startswith(no,'C-00001') and name eq '@*Acme*' and gstUEN eq '@*202401234H*'",
            },
        })
        expect(CustomerModel.findAll).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    [Op.or]: [
                        { registrationNumber: { [Op.in]: ['C-00001'] } },
                        { externalKey: { [Op.in]: ['BC:CUSTOMER:C-00001'] } },
                    ],
                },
                paranoid: false,
                raw: true,
            })
        )
        expect(result).toEqual({
            items: [
                {
                    no: 'C-00001',
                    name: 'Acme Glass',
                    businessRegistrationNumber: '202401234H',
                    address: '10 Main Road',
                    address2: 'Unit 02-01',
                    postCode: '408600',
                    phoneNo: '+65 6123 4567',
                    email: 'buyer@example.com',
                    localStatus: {
                        isImported: true,
                        customerId: 'customer-1',
                        externalKey: 'BC:CUSTOMER:C-00001',
                        deletedAt: null,
                    },
                },
            ],
            count: 1,
            hasMore: false,
            limit: 50,
        })
    })

    it('should require at least one search field', async () => {
        const useCase = new SearchBcCustomersUseCase(bcApiClient as never)

        await expect(useCase.execute({ limit: 50 })).rejects.toMatchObject({
            num: 400,
        })
        expect(bcApiClient.get).not.toHaveBeenCalled()
    })

    it('should escape Customer name and gstUEN filters for BC pattern search', async () => {
        bcApiClient.get.mockResolvedValue({ value: [] })

        const useCase = new SearchBcCustomersUseCase(bcApiClient as never)
        await useCase.execute({
            customerName: "Joe's Green",
            businessRegistrationNumber: "UEN'001",
            limit: 10,
        })

        expect(bcApiClient.get).toHaveBeenCalledWith('/actJGPCustomers', {
            params: {
                $top: 11,
                $filter: "name eq '@*Joe''s Green*' and gstUEN eq '@*UEN''001*'",
            },
        })
    })
})
