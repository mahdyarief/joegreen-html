import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Op } from 'sequelize'

import { ItemModel } from '../../../../src/models/ItemModel'
import { ProductMasterModel } from '../../../../src/models/ProductMasterModel'
import { SearchBcItemsUseCase } from '../../../../src/usecases/bcIntegration/item/SearchBcItemsUseCase'

describe('SearchBcItemsUseCase', () => {
    const bcApiClient = {
        get: vi.fn(),
    }

    beforeEach(() => {
        vi.restoreAllMocks()
        vi.clearAllMocks()
        vi.spyOn(ProductMasterModel, 'findAll').mockResolvedValue([] as never)
        vi.spyOn(ItemModel, 'findAll').mockResolvedValue([] as never)
    })

    it('should search BC items with bounded OData filters and annotate local status', async () => {
        bcApiClient.get.mockResolvedValue({
            value: [
                {
                    no: 'pc07040086000100n00',
                    description: 'Joe Green Wall Panel',
                    description2: 'Panel 100',
                    baseUOM: 'M2',
                    uom2nd: 'PC',
                    thickness: 70,
                    hollow: 8,
                    diameter: 40,
                    width: 600,
                    length: 100,
                    wiredNonWired: 'Non-Wired',
                    kgPerM2: 137.3,
                    panel: 'U8004',
                    remarks: 'sample',
                },
            ],
        })
        vi.spyOn(ItemModel, 'findAll').mockResolvedValue([
            {
                id: 'item-1',
                itemCode: 'PC07040086000100N00',
                externalKey: 'BC:ITEM:PC07040086000100N00',
            },
        ] as never)

        const useCase = new SearchBcItemsUseCase(bcApiClient as never)
        const result = await useCase.execute({
            no: ' pc ',
            description: 'Panel',
            thickness: '70',
            hollow: '8',
            diameter: '40',
            width: '600',
            length: '100',
            wiredNonWired: 'Non-Wired',
            limit: '20',
        })

        expect(bcApiClient.get).toHaveBeenCalledWith('/actJGPItems', {
            params: expect.objectContaining({
                $top: 21,
                $filter: "startswith(no,'PC') and description eq '@*Panel*' and thickness eq 70 and hollow eq 8 and diameter eq 40 and width eq 600 and length eq 100 and wiredNonWired eq 'Non-Wired'",
            }),
        })
        expect(ProductMasterModel.findAll).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    [Op.or]: [
                        { code: { [Op.in]: ['PC07040086000100N00', 'PX0704008600XXXXN00'] } },
                        { externalKey: { [Op.in]: ['BC:PRODUCT:PC07040086000100N00', 'BC:PRODUCT:PX0704008600XXXXN00'] } },
                    ],
                },
                paranoid: false,
                raw: true,
            })
        )
        expect(ItemModel.findAll).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    [Op.or]: [
                        { externalKey: { [Op.in]: ['BC:ITEM:PC07040086000100N00'] } },
                        { itemCode: { [Op.in]: ['PC07040086000100N00'] } },
                    ],
                },
                raw: true,
            })
        )
        expect(result).toEqual({
            items: [
                {
                    no: 'PC07040086000100N00',
                    description: 'Joe Green Wall Panel',
                    description2: 'Panel 100',
                    baseUOM: 'M2',
                    uom2nd: 'PC',
                    thickness: 70,
                    hollow: 8,
                    diameter: 40,
                    width: 600,
                    length: 100,
                    wiredNonWired: 'Non-Wired',
                    kgPerM2: 137.3,
                    panel: 'U8004',
                    remarks: 'sample',
                    normalizedProductCode: 'PX0704008600XXXXN00',
                    normalizedItemCode: 'PC07040086000100N00',
                    hasDimensionMismatch: false,
                    localStatus: {
                        status: 'IMPORTED',
                        productMasterId: null,
                        itemId: 'item-1',
                        deletedAt: null,
                    },
                },
            ],
            count: 1,
            hasMore: false,
            limit: 20,
        })
    })

    it('should mark confirmed accessory as new when local code can be adopted by BC import', async () => {
        bcApiClient.get.mockResolvedValue({
            value: [
                {
                    no: '20000015',
                    description: 'Kul Plaster',
                    baseUOM: 'BAG',
                    kgPerM2: 10,
                    thickness: 0,
                },
            ],
        })
        vi.spyOn(ProductMasterModel, 'findAll').mockResolvedValue([
            {
                id: 'product-1',
                category: 'ACCESSORY',
                code: '20000015',
                externalKey: null,
                deletedAt: null,
            },
        ] as never)

        const useCase = new SearchBcItemsUseCase(bcApiClient as never)
        const result = await useCase.execute({ no: '20000015' })

        expect(result.items[0].localStatus).toEqual({
            status: 'NEW',
            productMasterId: 'product-1',
            itemId: null,
            deletedAt: null,
        })
    })

    it('should prioritize confirmed accessory code pattern over positive thickness', async () => {
        bcApiClient.get.mockResolvedValue({
            value: [
                {
                    no: '20000015',
                    description: 'Kul Plaster',
                    baseUOM: 'BAG',
                    kgPerM2: 10,
                    thickness: 80,
                    diameter: 40,
                    hollow: 2,
                    width: 200,
                    length: 1000,
                },
            ],
        })
        vi.spyOn(ProductMasterModel, 'findAll').mockResolvedValue([] as never)
        vi.spyOn(ItemModel, 'findAll').mockResolvedValue([] as never)

        const useCase = new SearchBcItemsUseCase(bcApiClient as never)
        const result = await useCase.execute({ no: '20000015' })

        expect(result.items[0]).toMatchObject({
            no: '20000015',
            normalizedProductCode: null,
            normalizedItemCode: null,
            hasDimensionMismatch: false,
            localStatus: {
                status: 'NEW',
                productMasterId: null,
                itemId: null,
                deletedAt: null,
            },
        })
    })

    it('should mark confirmed accessory as imported when BC external key is already linked', async () => {
        bcApiClient.get.mockResolvedValue({
            value: [
                {
                    no: '20000015',
                    description: 'Kul Plaster',
                    baseUOM: 'BAG',
                    kgPerM2: 10,
                    thickness: 0,
                },
            ],
        })
        vi.spyOn(ProductMasterModel, 'findAll').mockResolvedValue([
            {
                id: 'product-1',
                category: 'ACCESSORY',
                code: '20000015',
                externalKey: 'BC:PRODUCT:20000015',
                deletedAt: null,
            },
        ] as never)

        const useCase = new SearchBcItemsUseCase(bcApiClient as never)
        const result = await useCase.execute({ no: '20000015' })

        expect(result.items[0].localStatus).toEqual({
            status: 'IMPORTED',
            productMasterId: 'product-1',
            itemId: null,
            deletedAt: null,
        })
    })

    it('should mark confirmed accessory as conflict when local code is linked to another BC key', async () => {
        bcApiClient.get.mockResolvedValue({
            value: [
                {
                    no: '20000015',
                    description: 'Kul Plaster',
                    baseUOM: 'BAG',
                    kgPerM2: 10,
                    thickness: 0,
                },
            ],
        })
        vi.spyOn(ProductMasterModel, 'findAll').mockResolvedValue([
            {
                id: 'product-1',
                category: 'ACCESSORY',
                code: '20000015',
                externalKey: 'BC:PRODUCT:20000099',
                deletedAt: null,
            },
        ] as never)

        const useCase = new SearchBcItemsUseCase(bcApiClient as never)
        const result = await useCase.execute({ no: '20000015' })

        expect(result.items[0].localStatus).toEqual({
            status: 'CONFLICT',
            productMasterId: 'product-1',
            itemId: null,
            deletedAt: null,
        })
    })

    it('should mark soft-deleted accessory Product Master as skipped', async () => {
        const deletedAt = new Date('2026-07-12T09:50:34.000Z')
        bcApiClient.get.mockResolvedValue({
            value: [
                {
                    no: '20000015',
                    description: 'Kul Plaster',
                    baseUOM: 'BAG',
                    kgPerM2: 10,
                    thickness: 0,
                },
            ],
        })
        vi.spyOn(ProductMasterModel, 'findAll').mockResolvedValue([
            {
                id: 'product-1',
                category: 'ACCESSORY',
                code: '20000015',
                externalKey: 'BC:PRODUCT:20000015',
                deletedAt,
            },
        ] as never)

        const useCase = new SearchBcItemsUseCase(bcApiClient as never)
        const result = await useCase.execute({ no: '20000015' })

        expect(result.items[0].localStatus).toEqual({
            status: 'SKIPPED',
            productMasterId: 'product-1',
            itemId: null,
            deletedAt,
        })
    })

    it('should mark unsupported non-panel rows as skipped and non-importable', async () => {
        bcApiClient.get.mockResolvedValue({
            value: [
                {
                    no: '40000004',
                    description: 'Trading Goods',
                    baseUOM: 'UNIT',
                    thickness: 0,
                },
            ],
        })

        const useCase = new SearchBcItemsUseCase(bcApiClient as never)
        const result = await useCase.execute({ no: '40000004' })

        expect(result.items[0]).toMatchObject({
            no: '40000004',
            normalizedProductCode: null,
            normalizedItemCode: null,
            hasDimensionMismatch: false,
            localStatus: {
                status: 'SKIPPED',
                productMasterId: null,
                itemId: null,
                deletedAt: null,
            },
        })
    })

    it('should mark unknown positive-thickness panel prefixes as skipped', async () => {
        bcApiClient.get.mockResolvedValue({
            value: [
                {
                    no: 'PG08040022001000N00',
                    description: 'Unmapped panel prefix',
                    thickness: 80,
                    diameter: 40,
                    hollow: 2,
                    width: 200,
                    length: 1000,
                },
            ],
        })

        const useCase = new SearchBcItemsUseCase(bcApiClient as never)
        const result = await useCase.execute({ no: 'PG08040022001000N00' })

        expect(result.items[0]).toMatchObject({
            no: 'PG08040022001000N00',
            normalizedProductCode: null,
            normalizedItemCode: null,
            localStatus: {
                status: 'SKIPPED',
                productMasterId: null,
                itemId: null,
                deletedAt: null,
            },
        })
    })

    it('should mark dimension mismatch panel as imported when normalized local item exists', async () => {
        bcApiClient.get.mockResolvedValue({
            value: [
                {
                    no: 'PC20064083006500W60',
                    description: 'Joe Green Wall Panel - Custom Solid (W)',
                    description2: '200mm x 00mm (Dia) x 00 x 600mm x 6500mm x W60',
                    thickness: 200,
                    diameter: 0,
                    hollow: 0,
                    width: 600,
                    length: 6500,
                    wiredNonWired: 'Wired',
                },
            ],
        })
        vi.spyOn(ProductMasterModel, 'findAll').mockResolvedValue([
            {
                id: 'product-200',
                category: 'PANEL',
                code: 'PX2000000600XXXXW60',
                externalKey: 'BC:PRODUCT:PX2000000600XXXXW60',
                panelType: 'XS',
                thicknessMm: 200,
                diameterMm: 0,
                hollowCount: 0,
                widthMm: 600,
                wireType: 'WIRED',
                wiredCode: '60',
                deletedAt: null,
            },
        ] as never)
        vi.spyOn(ItemModel, 'findAll').mockResolvedValue([
            {
                id: 'item-6500',
                ProductMasterId: 'product-200',
                itemCode: 'PC20000006006500W60',
                externalKey: 'BC:ITEM:PC20000006006500W60',
                lengthMm: 6500,
            },
        ] as never)

        const useCase = new SearchBcItemsUseCase(bcApiClient as never)
        const result = await useCase.execute({ no: 'PC20064083006500W60' })

        expect(result.items[0]).toMatchObject({
            no: 'PC20064083006500W60',
            normalizedProductCode: 'PX2000000600XXXXW60',
            normalizedItemCode: 'PC20000006006500W60',
            hasDimensionMismatch: true,
            localStatus: {
                status: 'IMPORTED',
                productMasterId: 'product-200',
                itemId: 'item-6500',
                deletedAt: null,
            },
        })
    })

    it('should mark panel as new when Product Master exists but concrete Item length is missing', async () => {
        bcApiClient.get.mockResolvedValue({
            value: [
                {
                    no: 'PC20000006006500W60',
                    description: 'Joe Green Wall Panel - Custom Solid (W)',
                    thickness: 200,
                    diameter: 0,
                    hollow: 0,
                    width: 600,
                    length: 6500,
                    wiredNonWired: 'Wired',
                },
            ],
        })
        vi.spyOn(ProductMasterModel, 'findAll').mockResolvedValue([
            {
                id: 'product-200',
                category: 'PANEL',
                code: 'PX2000000600XXXXW60',
                externalKey: 'BC:PRODUCT:PX2000000600XXXXW60',
                panelType: 'XS',
                thicknessMm: 200,
                diameterMm: 0,
                hollowCount: 0,
                widthMm: 600,
                wireType: 'WIRED',
                wiredCode: '60',
                deletedAt: null,
            },
        ] as never)

        const useCase = new SearchBcItemsUseCase(bcApiClient as never)
        const result = await useCase.execute({ no: 'PC20000006006500W60' })

        expect(result.items[0].localStatus).toEqual({
            status: 'NEW',
            productMasterId: 'product-200',
            itemId: null,
            deletedAt: null,
        })
    })

    it.each([
        ['PC20000006004050W54', 'PX2000000600XXXXW54', 'PC20000006004050W54', false],
        ['PC10000006000100V30', 'PX1000000600XXXXV30', 'PC10000006000100V30', false],
        ['PC20064063000300V45', 'PX2006403600XXXXV45', 'PC20064036000300V45', true],
        ['PC20040042000200F45', 'PX2004004600XXXXF45', 'PC20040046000200F45', true],
        ['PC10000006000100T54', 'PX1000000600XXXXT54', 'PC10000006000100T54', false],
        ['PC10064076000100N0V', 'PX1006407600XXXXN0V', 'PC10064076000100N0V', false],
    ] as const)(
        'should normalize supported wire tail %s for preview identity',
        async (bcNo, normalizedProductCode, normalizedItemCode, hasDimensionMismatch) => {
            bcApiClient.get.mockResolvedValue({
                value: [
                    {
                        no: bcNo,
                        description: 'Joe Green Wall Panel',
                        thickness: Number(normalizedProductCode.slice(2, 5)),
                        diameter: Number(normalizedProductCode.slice(5, 7)),
                        hollow: Number(normalizedProductCode.slice(7, 9)),
                        width: Number(normalizedProductCode.slice(9, 12)),
                        length: Number(normalizedItemCode.slice(12, 16)),
                        wiredNonWired: bcNo.endsWith('N0V') ? 'Non-Wired' : 'Wired',
                    },
                ],
            })

            const useCase = new SearchBcItemsUseCase(bcApiClient as never)
            const result = await useCase.execute({ no: bcNo })

            expect(result.items[0]).toMatchObject({
                no: bcNo,
                normalizedProductCode,
                normalizedItemCode,
                hasDimensionMismatch,
                localStatus: {
                    status: 'NEW',
                    productMasterId: null,
                    itemId: null,
                    deletedAt: null,
                },
            })
        }
    )

    it.each([
        ['PW10064076003000W30', 'PW1006407600XXXXW30', 'PW10064076003000W30'],
        ['PL10064076003100N00', 'PL1006407600XXXXN00', 'PL10064076003100N00'],
        ['PT10064076003100N00', 'PT1006407600XXXXN00', 'PT10064076003100N00'],
        ['YW10064076003000W30', 'YW1006407600XXXXW30', 'YW10064076003000W30'],
        ['ZL10064076003100N00', 'ZL1006407600XXXXN00', 'ZL10064076003100N00'],
        ['ZT10064076003100N00', 'ZT1006407600XXXXN00', 'ZT10064076003100N00'],
        ['UL10064076003000N00', 'UL1006407600XXXXN00', 'UL10064076003000N00'],
        ['UT10064076003100N00', 'UT1006407600XXXXN00', 'UT10064076003100N00'],
    ] as const)(
        'should normalize special panel prefix %s for preview identity',
        async (bcNo, normalizedProductCode, normalizedItemCode) => {
            bcApiClient.get.mockResolvedValue({
                value: [
                    {
                        no: bcNo,
                        description: 'Joe Green Special Panel',
                        thickness: 100,
                        diameter: 64,
                        hollow: 7,
                        width: 600,
                        length: Number(normalizedItemCode.slice(12, 16)),
                        wiredNonWired: bcNo.endsWith('N00') ? 'Non-Wired' : 'Wired',
                    },
                ],
            })

            const useCase = new SearchBcItemsUseCase(bcApiClient as never)
            const result = await useCase.execute({ no: bcNo })

            expect(result.items[0]).toMatchObject({
                no: bcNo,
                normalizedProductCode,
                normalizedItemCode,
                hasDimensionMismatch: false,
                localStatus: {
                    status: 'NEW',
                    productMasterId: null,
                    itemId: null,
                    deletedAt: null,
                },
            })
        }
    )

    it('should mark unsupported anomaly wire tail as skipped in preview identity', async () => {
        bcApiClient.get.mockResolvedValue({
            value: [
                {
                    no: 'PC10064056001400N0A',
                    description: 'Unsupported anomaly tail',
                    thickness: 100,
                    diameter: 64,
                    hollow: 5,
                    width: 600,
                    length: 1400,
                    wiredNonWired: 'Non-Wired',
                },
            ],
        })

        const useCase = new SearchBcItemsUseCase(bcApiClient as never)
        const result = await useCase.execute({ no: 'PC10064056001400N0A' })

        expect(result.items[0]).toMatchObject({
            no: 'PC10064056001400N0A',
            normalizedProductCode: null,
            normalizedItemCode: null,
            hasDimensionMismatch: false,
            localStatus: {
                status: 'SKIPPED',
                productMasterId: null,
                itemId: null,
                deletedAt: null,
            },
        })
    })

    it('should ignore empty numeric search fields instead of filtering them as zero', async () => {
        bcApiClient.get.mockResolvedValue({
            value: [],
        })

        const useCase = new SearchBcItemsUseCase(bcApiClient as never)
        await useCase.execute({
            no: 'pc',
            thickness: '',
            hollow: '',
            diameter: '',
            width: '',
            length: '',
        })

        expect(bcApiClient.get).toHaveBeenCalledWith('/actJGPItems', {
            params: expect.objectContaining({
                $top: 21,
                $filter: "startswith(no,'PC')",
            }),
        })
    })

    it('should require at least one search field', async () => {
        const useCase = new SearchBcItemsUseCase(bcApiClient as never)

        await expect(useCase.execute({ limit: 20 })).rejects.toMatchObject({
            num: 400,
        })
        expect(bcApiClient.get).not.toHaveBeenCalled()
    })

    it('should escape description for BC case-insensitive pattern search', async () => {
        bcApiClient.get.mockResolvedValue({
            value: [],
        })

        const useCase = new SearchBcItemsUseCase(bcApiClient as never)
        await useCase.execute({
            description: "Joe's Panel",
            limit: 20,
        })

        expect(bcApiClient.get).toHaveBeenCalledWith('/actJGPItems', {
            params: expect.objectContaining({
                $top: 21,
                $filter: "description eq '@*Joe''s Panel*'",
            }),
        })
    })
})
