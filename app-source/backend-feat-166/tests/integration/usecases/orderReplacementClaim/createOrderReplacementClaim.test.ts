import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { cleanTables, cleanTablesAndReseed } from '../../../setup'
import {
    assignProductsToProject,
    createTestAccessoryProduct,
    createTestCustomer,
    createTestCustomerAccount,
    createTestOrder,
    createTestPanelProduct,
    createTestPendingUploadWithFile,
    createTestProject,
    createTestSystemSetting,
    createTestTruck,
    ROLE_ID,
} from '../../../fixtures'
import { createOrderReplacementClaimUseCase } from '../../../../src/usecases/orderReplacementClaim/CreateOrderReplacementClaimUseCase'
import { listOrderStatusLogsUseCase } from '../../../../src/usecases/orderStatusLog'
import { ORDER, ORDER_LOG_EVENT_TYPE, ORDER_REPLACEMENT_CLAIM } from '../../../../src/constants/AppConstants'
import { mockStorageProvider } from '../../../mocks/MockStorageProvider'

describe.sequential('CreateOrderReplacementClaimUseCase', () => {
    let customer: { id: string }
    let project: { id: string }
    let account: { id: string }
    let truck: { id: string }
    let panelProduct: { id: string }
    let accessoryProduct: { id: string }

    const getDb = () => (global as any).DB_PRIMARY

    const createConfirmedOrder = async (includeAccessory = false) => {
        const orders = await createTestOrder(
            {
                projectId: project.id,
                accountId: account.id,
                truckId: truck.id,
                panelProductId: panelProduct.id,
            },
            includeAccessory ? {
                items: [
                    { ProductMasterId: panelProduct.id, lengthMm: 3000, quantity: 5 },
                    { ProductMasterId: accessoryProduct.id, quantity: 8 },
                ],
            } : {}
        )
        const orderId = orders[0].id

        const { Order, OrderItem } = getDb()
        await Order.update(
            { status: ORDER.STATUS.ORDER_CONFIRMED },
            { where: { id: orderId } }
        )

        const orderItems = await OrderItem.findAll({
            where: { OrderId: orderId },
            attributes: ['id', 'quantity', 'category'],
            order: [['displayOrder', 'ASC']],
        })

        return { orderId, orderItems }
    }

    const createPendingClaimPhotos = async (count: number) => {
        const uploads: Array<{ id: string; objectKey: string }> = []

        for (let i = 0; i < count; i++) {
            const upload = await createTestPendingUploadWithFile(account.id, {
                objectKey: `temp/orders/replacement-claim/photo-${i + 1}.jpg`,
                originalName: `photo-${i + 1}.jpg`,
                contentType: 'image/jpeg',
                isPublic: false,
            })
            await upload.update({ context: 'order:replacement-claim-photo' })
            uploads.push({ id: upload.id, objectKey: upload.objectKey })
        }

        return uploads
    }

    const submitClaim = (orderId: number, items: Array<Record<string, unknown>>, type: string) =>
        createOrderReplacementClaimUseCase.execute({
            data: { OrderId: orderId, type, items },
            CreatedByAccountId: account.id,
            customerId: customer.id,
            activeProjectId: project.id,
        })

    beforeAll(async () => {
        await cleanTablesAndReseed(
            'tb_order_replacement_claim_item_photo',
            'tb_order_replacement_claim_item',
            'tb_order_replacement_claim',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
            'tb_notification',
            'tb_project_allowed_product',
            'tb_project_account',
            'tb_account',
            'tb_project',
            'tb_customer',
            'tb_truck',
            'tb_upload',
            'tb_product_master',
            'tb_system_setting',
            'tb_sequence'
        )

        await createTestSystemSetting({
            key: 'delivery.leadTimeDays',
            value: '7',
            valueType: 'INT',
            status: 'ACTIVE',
        })

        customer = await createTestCustomer()
        project = await createTestProject(customer.id)
        account = await createTestCustomerAccount(customer.id, {
            RoleId: ROLE_ID.CUSTOMER_CREATOR,
            ProjectIds: [project.id],
        })
        truck = await createTestTruck()
        panelProduct = await createTestPanelProduct()
        accessoryProduct = await createTestAccessoryProduct()
        await assignProductsToProject(project.id, [panelProduct.id, accessoryProduct.id])
    })

    beforeEach(async () => {
        await cleanTables(
            'tb_order_replacement_claim_item_photo',
            'tb_order_replacement_claim_item',
            'tb_order_replacement_claim',
            'tb_order_status_log',
            'tb_order_item',
            'tb_order',
            'tb_notification',
            'tb_upload'
        )
        mockStorageProvider.reset()
    })

    describe('Happy Path', () => {
        it.each([
            ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT,
            ORDER_REPLACEMENT_CLAIM.TYPE.CREDIT,
        ])('should persist category-specific reason codes for %s claims', async (type) => {
            const { orderId, orderItems } = await createConfirmedOrder(true)
            const panelItem = orderItems.find((item: any) => item.category === 'PANEL')
            const accessoryItem = orderItems.find((item: any) => item.category === 'ACCESSORY')

            const claim = await submitClaim(orderId, [
                {
                    OrderItemId: panelItem.id,
                    claimQty: 1,
                    displayOrder: 1,
                    reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.POROUS_SURFACE,
                },
                {
                    OrderItemId: accessoryItem.id,
                    claimQty: 1,
                    displayOrder: 2,
                    reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.ACCESSORY.TOO_COARSE,
                },
            ], type)

            const { OrderReplacementClaimItem } = getDb()
            const items = await OrderReplacementClaimItem.findAll({
                where: { OrderReplacementClaimId: claim.id },
                order: [['displayOrder', 'ASC']],
            })
            expect(claim.type).toBe(type)
            expect(items.map((item: any) => [item.reasonCode, item.reason])).toEqual([
                [ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.POROUS_SURFACE, null],
                [ORDER_REPLACEMENT_CLAIM.REASON_CODE.ACCESSORY.TOO_COARSE, null],
            ])
        })

        it.each([
            ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT,
            ORDER_REPLACEMENT_CLAIM.TYPE.CREDIT,
        ])('should persist accessory Others without free text for %s claims', async (type) => {
            const { orderId, orderItems } = await createConfirmedOrder(true)
            const accessoryItem = orderItems.find((item: any) => item.category === 'ACCESSORY')
            const claim = await submitClaim(orderId, [{
                OrderItemId: accessoryItem.id,
                claimQty: 1,
                displayOrder: 1,
                reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.ACCESSORY.OTHERS,
            }], type)

            const { OrderReplacementClaimItem } = getDb()
            const item = await OrderReplacementClaimItem.findOne({
                where: { OrderReplacementClaimId: claim.id },
            })
            expect(item.reasonCode).toBe(ORDER_REPLACEMENT_CLAIM.REASON_CODE.ACCESSORY.OTHERS)
            expect(item.reason).toBeNull()
        })

        it('should create replacement claim without photos', async () => {
            const { orderId, orderItems } = await createConfirmedOrder()

            const result = await createOrderReplacementClaimUseCase.execute({
                data: {
                    OrderId: orderId,
                    type: ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT,
                    items: [
                        {
                            OrderItemId: orderItems[0].id,
                            claimQty: 2,
                            displayOrder: 1,
                            reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.SURFACE_FLATNESS,
                        },
                    ],
                },
                CreatedByAccountId: account.id,
                customerId: customer.id,
                activeProjectId: project.id,
            })

            expect(result.OrderId).toBe(orderId)
            expect(result.totalItems).toBe(1)
            expect(result.type).toBe(ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT)
            expect(result.status).toBe(ORDER_REPLACEMENT_CLAIM.STATUS.SUBMITTED)

            const { OrderReplacementClaim, OrderReplacementClaimItem, OrderReplacementClaimItemPhoto } = getDb()
            const claim = await OrderReplacementClaim.findByPk(result.id)
            expect(claim).toBeDefined()

            const claimItems = await OrderReplacementClaimItem.findAll({
                where: { OrderReplacementClaimId: result.id },
            })
            expect(claimItems).toHaveLength(1)
            expect(claimItems[0].reasonCode).toBe(ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.SURFACE_FLATNESS)
            expect(claimItems[0].reason).toBeNull()

            const photos = await OrderReplacementClaimItemPhoto.findAll({
                where: { OrderReplacementClaimItemId: claimItems[0].id },
            })
            expect(photos).toHaveLength(0)

            const logs = await listOrderStatusLogsUseCase.execute({
                orderId,
                query: { sortBy: 'id', sortOrder: 'DESC' },
            })
            // PM update 18/05/2026: replacement claim timeline logs are kept as constants/contracts
            // but temporarily disabled from persistence.
            expect(logs.records.some((log: any) => log.eventTypeCode === ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_SUBMITTED)).toBe(false)
            expect(logs.records.some((log: any) => log.OrderReplacementClaimId === result.id)).toBe(false)
        })

        it('should create replacement claim with valid photos and persist item-photo mappings', async () => {
            const { orderId, orderItems } = await createConfirmedOrder()
            const uploads = await createPendingClaimPhotos(2)

            const result = await createOrderReplacementClaimUseCase.execute({
                data: {
                    OrderId: orderId,
                    type: ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT,
                    items: [
                        {
                            OrderItemId: orderItems[0].id,
                            claimQty: 1,
                            displayOrder: 1,
                            reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.CHIPPED_EDGES,
                            photoUploadIds: uploads.map((upload) => upload.id),
                        },
                    ],
                },
                CreatedByAccountId: account.id,
                customerId: customer.id,
                activeProjectId: project.id,
            })

            const { OrderReplacementClaimItem, OrderReplacementClaimItemPhoto, Upload } = getDb()
            const claimItem = await OrderReplacementClaimItem.findOne({
                where: { OrderReplacementClaimId: result.id },
            })
            expect(claimItem).toBeDefined()
            expect(result.type).toBe(ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT)
            expect(claimItem.reasonCode).toBe(ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.CHIPPED_EDGES)
            expect(claimItem.reason).toBeNull()

            const mappings = await OrderReplacementClaimItemPhoto.findAll({
                where: { OrderReplacementClaimItemId: claimItem.id },
            })
            expect(mappings).toHaveLength(2)
            expect(new Set(mappings.map((row: any) => row.UploadId)).size).toBe(2)

            const updatedUploads = await Upload.findAll({
                where: { id: uploads.map((upload) => upload.id) },
                order: [['id', 'ASC']],
            })
            expect(updatedUploads).toHaveLength(2)
            for (const upload of updatedUploads) {
                expect(upload.status).toBe('CONFIRMED')
                expect(upload.objectKey.startsWith('permanent/')).toBe(true)
            }
        })
    })

    describe('Validation / Guardrails', () => {
        it.each([
            { name: 'missing code', category: 'PANEL', reasonCode: undefined, status: 422 },
            { name: 'unknown code', category: 'PANEL', reasonCode: 'UNKNOWN', status: 422 },
            { name: 'accessory code on panel', category: 'PANEL', reasonCode: 'TOO_COARSE', status: 400 },
            { name: 'panel code on accessory', category: 'ACCESSORY', reasonCode: 'CHIPPED_EDGES', status: 400 },
            { name: 'Others on panel', category: 'PANEL', reasonCode: 'OTHERS', status: 400 },
        ])('should reject $name', async ({ category, reasonCode, status }) => {
            const { orderId, orderItems } = await createConfirmedOrder(true)
            const orderItem = orderItems.find((item: any) => item.category === category)

            await expect(submitClaim(orderId, [{
                OrderItemId: orderItem.id,
                claimQty: 1,
                displayOrder: 1,
                reasonCode,
            }], ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT)).rejects.toMatchObject({ num: status })

            const { OrderReplacementClaim } = getDb()
            expect(await OrderReplacementClaim.count()).toBe(0)
        })

        it('should reject when photo count per item exceeds 5', async () => {
            const { orderId, orderItems } = await createConfirmedOrder()
            const uploads = await createPendingClaimPhotos(6)

            await expect(
                createOrderReplacementClaimUseCase.execute({
                    data: {
                        OrderId: orderId,
                        type: ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT,
                        items: [
                            {
                                OrderItemId: orderItems[0].id,
                                claimQty: 1,
                                displayOrder: 1,
                                reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.CHIPPED_EDGES,
                                photoUploadIds: uploads.map((upload) => upload.id),
                            },
                        ],
                    },
                    CreatedByAccountId: account.id,
                    customerId: customer.id,
                    activeProjectId: project.id,
                })
            ).rejects.toThrow()

            const { OrderReplacementClaim } = getDb()
            const count = await OrderReplacementClaim.count()
            expect(count).toBe(0)
        })

        it('should reject when upload context is invalid and keep uploads pending', async () => {
            const { orderId, orderItems } = await createConfirmedOrder()
            const upload = await createTestPendingUploadWithFile(account.id, {
                objectKey: 'temp/orders/replacement-claim/wrong-context.jpg',
                contentType: 'image/jpeg',
                isPublic: false,
            })
            await upload.update({ context: 'truck:image' })

            await expect(
                createOrderReplacementClaimUseCase.execute({
                    data: {
                        OrderId: orderId,
                        type: ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT,
                        items: [
                            {
                                OrderItemId: orderItems[0].id,
                                claimQty: 1,
                                displayOrder: 1,
                                reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.CHIPPED_EDGES,
                                photoUploadIds: [upload.id],
                            },
                        ],
                    },
                    CreatedByAccountId: account.id,
                    customerId: customer.id,
                    activeProjectId: project.id,
                })
            ).rejects.toThrow()

            const { Upload, OrderReplacementClaim } = getDb()
            const unchangedUpload = await Upload.findByPk(upload.id)
            expect(unchangedUpload.status).toBe('PENDING')
            expect(unchangedUpload.objectKey.startsWith('temp/')).toBe(true)
            expect(await OrderReplacementClaim.count()).toBe(0)
        })

        it('should reject when upload status is not pending', async () => {
            const { orderId, orderItems } = await createConfirmedOrder()
            const upload = await createTestPendingUploadWithFile(account.id, {
                objectKey: 'temp/orders/replacement-claim/already-confirmed.jpg',
                contentType: 'image/jpeg',
                isPublic: false,
            })
            await upload.update({
                context: 'order:replacement-claim-photo',
                status: 'CONFIRMED',
                objectKey: 'permanent/orders/replacement-claim/already-confirmed.jpg',
            })

            await expect(
                createOrderReplacementClaimUseCase.execute({
                    data: {
                        OrderId: orderId,
                        type: ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT,
                        items: [
                            {
                                OrderItemId: orderItems[0].id,
                                claimQty: 1,
                                displayOrder: 1,
                                reasonCode: ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL.CHIPPED_EDGES,
                                photoUploadIds: [upload.id],
                            },
                        ],
                    },
                    CreatedByAccountId: account.id,
                    customerId: customer.id,
                    activeProjectId: project.id,
                })
            ).rejects.toThrow()

            const { OrderReplacementClaim } = getDb()
            expect(await OrderReplacementClaim.count()).toBe(0)
        })
    })
})
